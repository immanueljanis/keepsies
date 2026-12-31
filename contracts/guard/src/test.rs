use keepsies::{Keepsies, KeepsiesClient};
use soroban_sdk::{
    contract, contractimpl, contracttype,
    testutils::{
        Address as _, AuthorizedFunction, Events as _, Ledger as _, MockAuth, MockAuthInvoke,
    },
    token::{StellarAssetClient, TokenClient},
    Address, BytesN, Env, Event as _, IntoVal, Map, Symbol, Vec,
};

use crate::blend::{
    Asset, PoolConfig, Positions, PriceData, Request, Reserve, ReserveConfig, ReserveData, BORROW,
    RATE_SCALE, SUPPLY_COLLATERAL,
};
use crate::{
    Error, Guard, GuardClient, Sold, EVERYTHING, MAX_PRICE_AGE, REPAY, WITHDRAW_COLLATERAL,
};

const UNIT: i128 = 10_000_000;
const MOST: i128 = 100 * UNIT;

#[contracttype]
enum Key {
    Reserves,
    Position(Address),
    DebtRate,
    Price(Address),
}

#[contract]
struct MockPool;

#[contractimpl]
impl MockPool {
    pub fn __constructor(env: Env, reserves: Vec<Address>) {
        env.storage().instance().set(&Key::Reserves, &reserves);
        Self::set_debt_rate(env, RATE_SCALE);
    }

    pub fn set_price(env: Env, asset: Address, price: i128) {
        env.storage().instance().set(&Key::Price(asset), &price);
    }

    pub fn set_debt_rate(env: Env, rate: i128) {
        env.storage().instance().set(&Key::DebtRate, &rate);
    }

    pub fn submit(
        env: Env,
        from: Address,
        spender: Address,
        to: Address,
        requests: Vec<Request>,
    ) -> Positions {
        spender.require_auth();
        if from != spender {
            from.require_auth();
        }
        let pool = env.current_contract_address();
        let rate: i128 = env.storage().instance().get(&Key::DebtRate).unwrap();
        let mut held = Self::get_positions(env.clone(), from.clone());
        for request in requests.iter() {
            let index = Self::index_of(&env, &request.address);
            let token = TokenClient::new(&env, &request.address);
            let saved = held.collateral.get(index).unwrap_or(0);
            let owed = held.liabilities.get(index).unwrap_or(0);
            match request.request_type {
                SUPPLY_COLLATERAL => {
                    token.transfer(&spender, &pool, &request.amount);
                    held.collateral.set(index, saved + request.amount);
                }
                BORROW => {
                    token.transfer(&pool, &to, &request.amount);
                    held.liabilities
                        .set(index, owed + request.amount * RATE_SCALE / rate);
                }
                REPAY => {
                    token.transfer(&spender, &pool, &request.amount);
                    let debt = (owed * rate + RATE_SCALE - 1) / RATE_SCALE;
                    if request.amount >= debt {
                        held.liabilities.remove(index);
                        token.transfer(&pool, &to, &(request.amount - debt));
                    } else {
                        held.liabilities
                            .set(index, owed - request.amount * RATE_SCALE / rate);
                    }
                }
                WITHDRAW_COLLATERAL => {
                    let out = saved.min(request.amount);
                    assert!(out > 0, "nothing of this is locked");
                    held.collateral.set(index, saved - out);
                    if saved == out {
                        held.collateral.remove(index);
                    }
                    token.transfer(&pool, &to, &out);
                }
                _ => panic!("request type not used by Keepsies"),
            }
        }
        assert!(
            held.liabilities.is_empty() || !held.collateral.is_empty(),
            "the debt has nothing behind it"
        );
        env.storage().instance().set(&Key::Position(from), &held);
        held
    }

    fn index_of(env: &Env, asset: &Address) -> u32 {
        Self::get_reserve_list(env.clone())
            .first_index_of(asset)
            .unwrap()
    }

    pub fn get_positions(env: Env, address: Address) -> Positions {
        let empty = || Positions {
            collateral: Map::new(&env),
            liabilities: Map::new(&env),
            supply: Map::new(&env),
        };
        let key = Key::Position(address);
        env.storage().instance().get(&key).unwrap_or_else(empty)
    }

    pub fn get_reserve_list(env: Env) -> Vec<Address> {
        env.storage().instance().get(&Key::Reserves).unwrap()
    }

    pub fn get_reserve(env: Env, asset: Address) -> Reserve {
        Reserve {
            config: ReserveConfig {
                c_factor: 0,
                decimals: 7,
                enabled: true,
                index: Self::index_of(&env, &asset),
                l_factor: 0,
                max_util: 0,
                r_base: 0,
                r_one: 0,
                r_three: 0,
                r_two: 0,
                reactivity: 0,
                supply_cap: 0,
                util: 0,
            },
            asset,
            data: ReserveData {
                b_rate: RATE_SCALE,
                b_supply: 0,
                backstop_credit: 0,
                d_rate: env.storage().instance().get(&Key::DebtRate).unwrap(),
                d_supply: 0,
                ir_mod: 0,
                last_time: 0,
            },
            scalar: UNIT,
        }
    }

    pub fn get_config(env: Env) -> PoolConfig {
        PoolConfig {
            bstop_rate: 0,
            max_positions: 6,
            min_collateral: 0,
            oracle: env.current_contract_address(),
            status: 0,
        }
    }

    pub fn lastprice(env: Env, asset: Asset) -> Option<PriceData> {
        let Asset::Stellar(address) = asset else {
            return None;
        };
        let price = env.storage().instance().get(&Key::Price(address))?;
        Some(PriceData {
            price,
            timestamp: 0,
        })
    }
}

struct Setup {
    env: Env,
    guard: GuardClient<'static>,
    keepsies: KeepsiesClient<'static>,
    pool: MockPoolClient<'static>,
    xlm: Address,
    bond: Address,
    dollar: Address,
    owner: Address,
    buyer: Address,
}

/// The owner locked 200 XLM of $0.10 and owes $5, which is 25% of it.
fn setup() -> Setup {
    let env = Env::default();
    env.mock_all_auths();
    let asset = || {
        env.register_stellar_asset_contract_v2(Address::generate(&env))
            .address()
    };
    let (xlm, bond, dollar) = (asset(), asset(), asset());
    let reserves = Vec::from_array(&env, [xlm.clone(), bond.clone(), dollar.clone()]);
    let pool_id = env.register(MockPool, (reserves,));
    let pool = MockPoolClient::new(&env, &pool_id);
    for (asset, price) in [(&xlm, UNIT / 10), (&bond, UNIT / 2), (&dollar, UNIT)] {
        pool.set_price(asset, &price);
    }
    let keepsies = env.register(Keepsies, (pool_id.clone(), dollar.clone(), 3_000u32));
    let guard = env.register(Guard, (keepsies.clone(),));
    let (owner, buyer) = (Address::generate(&env), Address::generate(&env));
    for (asset, holder, amount) in [
        (&xlm, &owner, 1_000 * UNIT),
        (&bond, &owner, 1_000 * UNIT),
        (&dollar, &pool_id, 1_000 * UNIT),
        (&dollar, &buyer, MOST),
    ] {
        StellarAssetClient::new(&env, asset).mint(holder, &amount);
    }
    let s = Setup {
        guard: GuardClient::new(&env, &guard),
        keepsies: KeepsiesClient::new(&env, &keepsies),
        pool,
        xlm,
        bond,
        dollar,
        owner,
        buyer,
        env,
    };
    s.pay(&s.xlm, 200 * UNIT, 5 * UNIT, 1);
    s
}

impl Setup {
    fn pay(&self, asset: &Address, lock: i128, amount: i128, order: u8) {
        let shop = Address::generate(&self.env);
        let order = BytesN::from_array(&self.env, &[order; 32]);
        self.keepsies
            .pay(&self.owner, &shop, asset, &lock, &amount, &order);
    }

    fn balance(&self, asset: &Address, holder: &Address) -> i128 {
        TokenClient::new(&self.env, asset).balance(holder)
    }

    fn assets<const N: usize>(&self, assets: [&Address; N]) -> Vec<Address> {
        Vec::from_array(&self.env, assets.map(Address::clone))
    }

    fn protect(&self, at_bps: u32, round: u32, assets: Vec<Address>) -> Result<i128, Error> {
        match self
            .guard
            .try_protect(&self.buyer, &self.owner, &at_bps, &round, &MOST, &assets)
        {
            Ok(repaid) => Ok(repaid.unwrap()),
            Err(error) => Err(error.expect("the call broke")),
        }
    }

    /// Nothing may ever stay in the guard, and nobody may win or lose value at the price of the pool.
    fn assert_guard_is_empty(&self) {
        for asset in [&self.xlm, &self.bond, &self.dollar] {
            assert_eq!(self.balance(asset, &self.guard.address), 0);
        }
    }
}

#[test]
fn sells_just_enough_and_gives_the_rest_back() {
    let s = setup();
    s.pool.set_price(&s.xlm, &(UNIT / 20));
    assert_eq!(s.protect(5_000, 0, s.assets([&s.xlm])), Ok(5 * UNIT));

    let sold = 100 * UNIT;
    assert_eq!(s.balance(&s.xlm, &s.buyer), sold);
    assert_eq!(s.balance(&s.xlm, &s.owner), 1_000 * UNIT - sold);
    assert_eq!(s.balance(&s.dollar, &s.buyer), MOST - 5 * UNIT);
    let left = s.pool.get_positions(&s.owner);
    assert!(left.collateral.is_empty() && left.liabilities.is_empty());
    s.assert_guard_is_empty();
}

#[test]
fn nobody_can_use_it_before_the_price_fell_far_enough() {
    let s = setup();
    assert_eq!(
        s.protect(5_000, 0, s.assets([&s.xlm])),
        Err(Error::TooEarly)
    );
    s.pool.set_price(&s.xlm, &(UNIT / 20 + 1));
    assert_eq!(
        s.protect(5_000, 0, s.assets([&s.xlm])),
        Err(Error::TooEarly)
    );
    assert_eq!(s.balance(&s.dollar, &s.buyer), MOST);
    s.pool.set_price(&s.xlm, &(UNIT / 20));
    assert_eq!(s.protect(5_000, 0, s.assets([&s.xlm])), Ok(5 * UNIT));
}

#[test]
fn a_wallet_without_a_debt_is_left_alone() {
    let s = setup();
    let requests = Vec::from_array(
        &s.env,
        [Request {
            address: s.dollar.clone(),
            amount: 5 * UNIT,
            request_type: REPAY,
        }],
    );
    s.pool.submit(&s.owner, &s.buyer, &s.buyer, &requests);
    assert_eq!(s.protect(0, 0, s.assets([&s.xlm])), Err(Error::TooEarly));
    assert_eq!(s.pool.get_positions(&s.owner).collateral.len(), 1);
}

#[test]
fn interest_is_repaid_too() {
    let s = setup();
    s.pool.set_debt_rate(&(RATE_SCALE * 12 / 10));
    s.pool.set_price(&s.xlm, &(UNIT / 20));
    assert_eq!(s.protect(5_000, 0, s.assets([&s.xlm])), Ok(6 * UNIT));
    assert_eq!(s.balance(&s.xlm, &s.buyer), 120 * UNIT);
    s.assert_guard_is_empty();
}

#[test]
fn sells_the_first_asset_first_and_the_next_only_for_what_is_missing() {
    let s = setup();
    s.pay(&s.bond, 40 * UNIT, 5 * UNIT, 2);
    s.pool.set_price(&s.xlm, &(UNIT / 50));
    s.pool.set_price(&s.bond, &(UNIT / 4));
    assert_eq!(
        s.protect(5_000, 0, s.assets([&s.xlm, &s.bond])),
        Ok(10 * UNIT)
    );
    assert_eq!(s.balance(&s.xlm, &s.buyer), 200 * UNIT);
    assert_eq!(s.balance(&s.bond, &s.buyer), 24 * UNIT);
    assert_eq!(s.balance(&s.xlm, &s.owner), 800 * UNIT);
    assert_eq!(s.balance(&s.bond, &s.owner), 976 * UNIT);
    s.assert_guard_is_empty();
}

#[test]
fn a_part_of_a_unit_is_paid_by_the_owner() {
    let s = setup();
    s.pool.set_price(&s.xlm, &300_001);
    assert_eq!(s.protect(5_000, 0, s.assets([&s.xlm])), Ok(5 * UNIT));
    let sold = s.balance(&s.xlm, &s.buyer);
    assert!(sold * 300_001 >= 5 * UNIT * UNIT && (sold - 1) * 300_001 < 5 * UNIT * UNIT);
}

#[test]
fn a_buyer_never_pays_for_more_than_is_there() {
    let s = setup();
    s.pool.set_price(&s.xlm, &(UNIT / 50));
    assert_eq!(
        s.protect(5_000, 0, s.assets([&s.xlm])),
        Err(Error::NotEnough)
    );
    assert_eq!(s.balance(&s.dollar, &s.buyer), MOST);
    assert_eq!(s.pool.get_positions(&s.owner).liabilities.len(), 1);
}

#[test]
fn one_permission_works_once() {
    let s = setup();
    s.pool.set_price(&s.xlm, &(UNIT / 20));
    assert_eq!(s.protect(5_000, 0, s.assets([&s.xlm])), Ok(5 * UNIT));
    assert_eq!(s.guard.round(&s.owner), 1);
    s.pool.set_price(&s.xlm, &(UNIT / 10));
    s.pay(&s.xlm, 200 * UNIT, 5 * UNIT, 3);
    StellarAssetClient::new(&s.env, &s.dollar).mint(&s.buyer, &(5 * UNIT));
    assert_eq!(s.protect(0, 0, s.assets([&s.xlm])), Err(Error::Stopped));
    assert_eq!(s.protect(0, 1, s.assets([&s.xlm])), Ok(5 * UNIT));
}

#[test]
fn a_failed_try_does_not_use_up_the_permission() {
    let s = setup();
    assert_eq!(
        s.protect(5_000, 0, s.assets([&s.xlm])),
        Err(Error::TooEarly)
    );
    assert_eq!(s.guard.round(&s.owner), 0);
}

#[test]
fn the_owner_can_stop_it() {
    let s = setup();
    s.guard.stop(&s.owner);
    assert_eq!(s.env.auths()[0].0, s.owner);
    s.pool.set_price(&s.xlm, &(UNIT / 20));
    assert_eq!(s.protect(5_000, 0, s.assets([&s.xlm])), Err(Error::Stopped));
    let other = Address::generate(&s.env);
    assert_eq!((s.guard.round(&s.owner), s.guard.round(&other)), (1, 0));
}

#[test]
fn refuses_an_old_price() {
    let s = setup();
    s.pool.set_price(&s.xlm, &(UNIT / 20));
    s.env.ledger().set_timestamp(MAX_PRICE_AGE + 1);
    assert_eq!(s.protect(5_000, 0, s.assets([&s.xlm])), Err(Error::NoPrice));
    s.env.ledger().set_timestamp(MAX_PRICE_AGE);
    assert_eq!(s.protect(5_000, 0, s.assets([&s.xlm])), Ok(5 * UNIT));
}

#[test]
fn dollars_are_not_an_asset_to_sell() {
    let s = setup();
    assert_eq!(
        s.protect(0, 0, s.assets([&s.xlm, &s.dollar])),
        Err(Error::InvalidAsset)
    );
}

#[test]
fn money_sent_to_the_guard_does_not_hurt_anybody() {
    let s = setup();
    StellarAssetClient::new(&s.env, &s.dollar).mint(&s.guard.address, &UNIT);
    StellarAssetClient::new(&s.env, &s.xlm).mint(&s.guard.address, &UNIT);
    s.pool.set_price(&s.xlm, &(UNIT / 20));
    assert_eq!(s.protect(5_000, 0, s.assets([&s.xlm])), Ok(4 * UNIT));
    assert_eq!(s.balance(&s.xlm, &s.buyer), 80 * UNIT);
    assert_eq!(s.balance(&s.dollar, &s.buyer), MOST - 4 * UNIT);
    assert_eq!(s.balance(&s.xlm, &s.owner), 921 * UNIT);
    s.assert_guard_is_empty();
}

#[test]
fn the_owner_signs_the_level_and_one_exact_call_to_the_pool_without_knowing_the_buyer() {
    let s = setup();
    s.pool.set_price(&s.xlm, &(UNIT / 20));
    let assets = s.assets([&s.xlm]);
    s.guard
        .protect(&s.buyer, &s.owner, &5_000, &0, &MOST, &assets);
    let events = s.env.events().all().filter_by_contract(&s.guard.address);
    let sold = Sold {
        owner: s.owner.clone(),
        asset: s.xlm.clone(),
        amount: 100 * UNIT,
    };
    assert_eq!(events, [sold.to_xdr(&s.env, &s.guard.address)]);

    let auths = s.env.auths();
    let (_, signed) = auths.iter().find(|(who, _)| *who == s.owner).unwrap();
    assert_eq!(
        signed.function,
        AuthorizedFunction::Contract((
            s.guard.address.clone(),
            Symbol::new(&s.env, "protect"),
            (5_000u32, 0u32, MOST, &assets).into_val(&s.env),
        ))
    );
    let request = |address: &Address, amount, request_type| Request {
        address: address.clone(),
        amount,
        request_type,
    };
    let requests = Vec::from_array(
        &s.env,
        [
            request(&s.dollar, MOST, REPAY),
            request(&s.xlm, EVERYTHING, WITHDRAW_COLLATERAL),
        ],
    );
    let guard = &s.guard.address;
    assert_eq!(signed.sub_invocations.len(), 1);
    assert_eq!(
        signed.sub_invocations[0].function,
        AuthorizedFunction::Contract((
            s.pool.address.clone(),
            Symbol::new(&s.env, "submit"),
            (&s.owner, guard, guard, requests).into_val(&s.env),
        ))
    );
    assert!(signed.sub_invocations[0].sub_invocations.is_empty());
}

#[test]
fn a_debt_that_is_too_large_for_it_is_left_alone() {
    let s = setup();
    s.pay(&s.bond, 800 * UNIT, 110 * UNIT, 2);
    s.pool.set_price(&s.bond, &(UNIT / 4));
    assert_eq!(
        s.protect(5_000, 0, s.assets([&s.xlm])),
        Err(Error::DebtLeft)
    );
    assert_eq!(s.guard.round(&s.owner), 0);
    assert_eq!(s.pool.get_positions(&s.owner).collateral.len(), 2);
    assert_eq!(s.balance(&s.dollar, &s.buyer), MOST);
}

#[test]
fn an_asset_that_is_not_locked_breaks_the_call_and_changes_nothing() {
    let s = setup();
    s.pool.set_price(&s.xlm, &(UNIT / 20));
    let assets = s.assets([&s.xlm, &s.bond]);
    assert!(s
        .guard
        .try_protect(&s.buyer, &s.owner, &5_000, &0, &MOST, &assets)
        .is_err());
    assert_eq!(s.guard.round(&s.owner), 0);
    assert_eq!(s.pool.get_positions(&s.owner).liabilities.len(), 1);
}

#[test]
fn it_needs_both_signatures() {
    let s = setup();
    s.pool.set_price(&s.xlm, &(UNIT / 20));
    let assets = s.assets([&s.xlm]);
    let guard = &s.guard.address;
    let request = |address: &Address, amount, request_type| Request {
        address: address.clone(),
        amount,
        request_type,
    };
    let requests = Vec::from_array(
        &s.env,
        [
            request(&s.dollar, MOST, REPAY),
            request(&s.xlm, EVERYTHING, WITHDRAW_COLLATERAL),
        ],
    );
    let owner = MockAuth {
        address: &s.owner,
        invoke: &MockAuthInvoke {
            contract: guard,
            fn_name: "protect",
            args: (5_000u32, 0u32, MOST, &assets).into_val(&s.env),
            sub_invokes: &[MockAuthInvoke {
                contract: &s.pool.address,
                fn_name: "submit",
                args: (&s.owner, guard, guard, requests).into_val(&s.env),
                sub_invokes: &[],
            }],
        },
    };
    let buyer = MockAuth {
        address: &s.buyer,
        invoke: &MockAuthInvoke {
            contract: guard,
            fn_name: "protect",
            args: (&s.buyer, &s.owner, 5_000u32, 0u32, MOST, &assets).into_val(&s.env),
            sub_invokes: &[MockAuthInvoke {
                contract: &s.dollar,
                fn_name: "transfer",
                args: (&s.buyer, guard, MOST).into_val(&s.env),
                sub_invokes: &[],
            }],
        },
    };
    let works_with = |auths: &[MockAuth]| {
        s.guard
            .mock_auths(auths)
            .try_protect(&s.buyer, &s.owner, &5_000, &0, &MOST, &assets)
            .is_ok()
    };
    assert!(!works_with(&[]));
    assert!(!works_with(core::slice::from_ref(&owner)));
    assert!(!works_with(core::slice::from_ref(&buyer)));
    assert!(s.guard.mock_auths(&[]).try_stop(&s.owner).is_err());
    assert_eq!(s.balance(&s.dollar, &s.buyer), MOST);
    assert!(works_with(&[owner, buyer]));
}
