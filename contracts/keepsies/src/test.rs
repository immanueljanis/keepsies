use soroban_sdk::{
    contract, contractimpl, contracttype,
    testutils::{Address as _, AuthorizedFunction, Events as _, Ledger as _},
    token::{StellarAssetClient, TokenClient},
    Address, BytesN, Env, Event as _, IntoVal, Map, Symbol, Vec,
};

use crate::blend::{
    Asset, PoolConfig, Positions, PriceData, Request, Reserve, ReserveConfig, ReserveData, BORROW,
    RATE_SCALE, SUPPLY_COLLATERAL,
};
use crate::{Error, Keepsies, KeepsiesClient, Paid, Standing, MAX_PRICE_AGE};

const UNIT: i128 = 10_000_000;
const XLM_PRICE: i128 = 1_000_000;
const DOLLAR_PRICE: i128 = 10_000_000;

#[contracttype]
enum Key {
    Reserves,
    Position(Address),
    CollateralRate,
    DebtRate,
    Price(Address),
}

#[contract]
struct MockPool;

#[contractimpl]
impl MockPool {
    pub fn __constructor(env: Env, reserves: Vec<Address>) {
        env.storage().instance().set(&Key::Reserves, &reserves);
        Self::set_rates(env, RATE_SCALE, RATE_SCALE);
    }

    pub fn set_price(env: Env, asset: Address, price: i128) {
        env.storage().instance().set(&Key::Price(asset), &price);
    }

    pub fn set_rates(env: Env, collateral: i128, debt: i128) {
        env.storage()
            .instance()
            .set(&Key::CollateralRate, &collateral);
        env.storage().instance().set(&Key::DebtRate, &debt);
    }

    pub fn submit(
        env: Env,
        from: Address,
        spender: Address,
        to: Address,
        requests: Vec<Request>,
    ) -> Positions {
        from.require_auth();
        let mut positions = Self::get_positions(env.clone(), from.clone());
        for request in requests.iter() {
            let index = Self::get_reserve_list(env.clone())
                .first_index_of(&request.address)
                .unwrap();
            let token = TokenClient::new(&env, &request.address);
            let pool = env.current_contract_address();
            match request.request_type {
                SUPPLY_COLLATERAL => {
                    token.transfer(&spender, &pool, &request.amount);
                    let held = positions.collateral.get(index).unwrap_or(0);
                    positions.collateral.set(
                        index,
                        held + request.amount * RATE_SCALE / rate(&env, Key::CollateralRate),
                    );
                }
                BORROW => {
                    token.transfer(&pool, &to, &request.amount);
                    let owed = positions.liabilities.get(index).unwrap_or(0);
                    positions.liabilities.set(
                        index,
                        owed + (request.amount * RATE_SCALE + rate(&env, Key::DebtRate) - 1)
                            / rate(&env, Key::DebtRate),
                    );
                }
                _ => panic!("request type not used by Keepsies"),
            }
        }
        env.storage()
            .instance()
            .set(&Key::Position(from), &positions);
        positions
    }

    pub fn get_positions(env: Env, address: Address) -> Positions {
        env.storage()
            .instance()
            .get(&Key::Position(address))
            .unwrap_or(Positions {
                collateral: Map::new(&env),
                liabilities: Map::new(&env),
                supply: Map::new(&env),
            })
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
                index: Self::get_reserve_list(env.clone())
                    .first_index_of(&asset)
                    .unwrap(),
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
                b_rate: rate(&env, Key::CollateralRate),
                b_supply: 0,
                backstop_credit: 0,
                d_rate: rate(&env, Key::DebtRate),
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

fn rate(env: &Env, key: Key) -> i128 {
    env.storage().instance().get(&key).unwrap()
}

struct Setup {
    env: Env,
    keepsies: KeepsiesClient<'static>,
    pool: MockPoolClient<'static>,
    xlm: Address,
    dollar: Address,
    buyer: Address,
    shop: Address,
}

fn setup() -> Setup {
    let env = Env::default();
    env.mock_all_auths();
    let asset = || {
        env.register_stellar_asset_contract_v2(Address::generate(&env))
            .address()
    };
    let (xlm, dollar) = (asset(), asset());
    let pool_id = env.register(
        MockPool,
        (Vec::from_array(&env, [xlm.clone(), dollar.clone()]),),
    );
    let pool = MockPoolClient::new(&env, &pool_id);
    pool.set_price(&xlm, &XLM_PRICE);
    pool.set_price(&dollar, &DOLLAR_PRICE);
    let keepsies = KeepsiesClient::new(
        &env,
        &env.register(Keepsies, (pool_id.clone(), dollar.clone(), 3_000u32)),
    );
    let (buyer, shop) = (Address::generate(&env), Address::generate(&env));
    StellarAssetClient::new(&env, &xlm).mint(&buyer, &(1_000 * UNIT));
    StellarAssetClient::new(&env, &dollar).mint(&pool_id, &(1_000 * UNIT));
    Setup {
        keepsies,
        pool,
        xlm,
        dollar,
        buyer,
        shop,
        env,
    }
}

impl Setup {
    fn order(&self, id: u8) -> BytesN<32> {
        BytesN::from_array(&self.env, &[id; 32])
    }

    fn balance(&self, asset: &Address, owner: &Address) -> i128 {
        TokenClient::new(&self.env, asset).balance(owner)
    }

    fn try_pay(&self, lock: i128, amount: i128, order: u8) -> Result<(), Error> {
        match self.keepsies.try_pay(
            &self.buyer,
            &self.shop,
            &self.xlm,
            &lock,
            &amount,
            &self.order(order),
        ) {
            Ok(_) => Ok(()),
            Err(error) => Err(error.unwrap()),
        }
    }
}

#[test]
fn pays_the_shop_and_keeps_a_receipt() {
    let s = setup();
    assert_eq!(s.keepsies.receipt(&s.shop, &s.order(1), &(5 * UNIT)), None);

    let receipt = s.keepsies.pay(
        &s.buyer,
        &s.shop,
        &s.xlm,
        &(200 * UNIT),
        &(5 * UNIT),
        &s.order(1),
    );

    assert_eq!(s.balance(&s.dollar, &s.shop), 5 * UNIT);
    assert_eq!(s.balance(&s.xlm, &s.buyer), 800 * UNIT);
    assert_eq!(
        (receipt.locked, receipt.amount, receipt.price),
        (200 * UNIT, 5 * UNIT, XLM_PRICE)
    );
    assert_eq!(
        s.keepsies.receipt(&s.shop, &s.order(1), &(5 * UNIT)),
        Some(receipt)
    );
    assert_eq!(
        s.keepsies.standing(&s.buyer),
        Standing {
            collateral: 20 * UNIT,
            debt: 5 * UNIT
        }
    );
}

#[test]
fn allows_the_limit_and_rejects_one_unit_more() {
    let s = setup();
    assert_eq!(
        s.try_pay(1_000 * UNIT, 30 * UNIT + 1, 1),
        Err(Error::OverLimit)
    );
    assert_eq!(s.balance(&s.xlm, &s.buyer), 1_000 * UNIT);
    assert_eq!(s.balance(&s.dollar, &s.shop), 0);
    assert_eq!(s.try_pay(1_000 * UNIT, 30 * UNIT, 1), Ok(()));
}

#[test]
fn the_limit_covers_the_whole_position_and_its_interest() {
    let s = setup();
    assert_eq!(s.try_pay(1_000 * UNIT, 20 * UNIT, 1), Ok(()));
    s.pool.set_rates(&RATE_SCALE, &(RATE_SCALE * 11 / 10));
    assert_eq!(s.try_pay(0, 8 * UNIT + 1, 2), Err(Error::OverLimit));
    assert_eq!(s.try_pay(0, 8 * UNIT - 1, 2), Ok(()));
}

#[test]
fn collateral_yield_raises_the_room_to_spend() {
    let s = setup();
    assert_eq!(s.try_pay(1_000 * UNIT, 30 * UNIT, 1), Ok(()));
    s.pool.set_rates(&(RATE_SCALE * 2), &RATE_SCALE);
    assert_eq!(s.try_pay(0, 30 * UNIT, 2), Ok(()));
    assert_eq!(s.try_pay(0, 1, 3), Err(Error::OverLimit));
}

#[test]
fn rounding_never_helps_the_buyer() {
    let s = setup();
    assert_eq!(s.try_pay(1_000, 10, 1), Ok(()));
    s.pool.set_rates(&(RATE_SCALE - 1), &(RATE_SCALE + 1));
    s.pool.set_price(&s.xlm, &(DOLLAR_PRICE - 1));
    s.pool.set_price(&s.dollar, &(DOLLAR_PRICE + 1));
    assert_eq!(
        s.keepsies.standing(&s.buyer),
        Standing {
            collateral: 998,
            debt: 12
        }
    );
}

#[test]
fn a_bill_is_paid_once() {
    let s = setup();
    assert_eq!(s.try_pay(1_000 * UNIT, 5 * UNIT, 1), Ok(()));
    assert_eq!(s.try_pay(0, 5 * UNIT, 1), Err(Error::AlreadyPaid));
    assert_eq!(s.balance(&s.dollar, &s.shop), 5 * UNIT);
}

#[test]
fn a_tiny_payment_does_not_block_the_real_bill() {
    let s = setup();
    assert_eq!(s.try_pay(1_000 * UNIT, 1, 1), Ok(()));
    assert_eq!(s.keepsies.receipt(&s.shop, &s.order(1), &(5 * UNIT)), None);
    assert_eq!(s.try_pay(0, 5 * UNIT, 1), Ok(()));
}

#[test]
fn rejects_bad_amounts() {
    let s = setup();
    for (lock, amount) in [(UNIT, 0), (UNIT, -1), (-1, UNIT)] {
        assert_eq!(s.try_pay(lock, amount, 1), Err(Error::InvalidAmount));
    }
}

#[test]
fn rejects_a_zero_or_old_price() {
    let s = setup();
    assert_eq!(s.try_pay(1_000 * UNIT, UNIT, 1), Ok(()));
    s.env.ledger().set_timestamp(MAX_PRICE_AGE);
    assert!(s.keepsies.try_standing(&s.buyer).is_ok());
    s.env.ledger().set_timestamp(MAX_PRICE_AGE + 1);
    assert_eq!(s.keepsies.try_standing(&s.buyer), Err(Ok(Error::NoPrice)));
    s.env.ledger().set_timestamp(0);
    s.pool.set_price(&s.xlm, &0);
    assert_eq!(s.keepsies.try_standing(&s.buyer), Err(Ok(Error::NoPrice)));
}

#[test]
fn the_kept_asset_must_be_collateral() {
    let s = setup();
    assert_eq!(s.try_pay(1_000 * UNIT, UNIT, 1), Ok(()));
    for asset in [s.dollar.clone(), Address::generate(&s.env)] {
        let result = s
            .keepsies
            .try_pay(&s.buyer, &s.shop, &asset, &0, &UNIT, &s.order(2));
        assert_eq!(result.unwrap_err(), Ok(Error::NotKept));
    }
}

#[test]
fn dollars_cannot_get_stuck_in_the_contract() {
    let s = setup();
    let payee = s.keepsies.address.clone();
    let result = s
        .keepsies
        .try_pay(&s.buyer, &payee, &s.xlm, &(200 * UNIT), &UNIT, &s.order(1));
    assert_eq!(result.unwrap_err(), Ok(Error::InvalidPayee));
}

#[test]
fn the_buyer_signs_the_exact_payment_and_an_event_reports_it() {
    let s = setup();
    let order = s.order(1);
    s.keepsies
        .pay(&s.buyer, &s.shop, &s.xlm, &(200 * UNIT), &UNIT, &order);

    let paid = Paid {
        payee: s.shop.clone(),
        order: order.clone(),
        buyer: s.buyer.clone(),
        amount: UNIT,
    };
    let events = s.env.events().all().filter_by_contract(&s.keepsies.address);
    assert_eq!(events, [paid.to_xdr(&s.env, &s.keepsies.address)]);

    let auths = s.env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, s.buyer);
    let args = (&s.buyer, &s.shop, &s.xlm, 200 * UNIT, UNIT, &order).into_val(&s.env);
    let call = AuthorizedFunction::Contract((
        s.keepsies.address.clone(),
        Symbol::new(&s.env, "pay"),
        args,
    ));
    assert_eq!(auths[0].1.function, call);
}

#[test]
fn only_the_buyer_can_spend() {
    let s = setup();
    s.env.set_auths(&[]);
    let result = s
        .keepsies
        .try_pay(&s.buyer, &s.shop, &s.xlm, &(200 * UNIT), &UNIT, &s.order(1));
    assert!(result.is_err());
    assert_eq!(s.balance(&s.xlm, &s.buyer), 1_000 * UNIT);
}

#[test]
#[should_panic(expected = "Error(Contract, #2005)")]
fn rejects_a_limit_above_the_collateral() {
    let s = setup();
    s.env.register(
        Keepsies,
        (s.pool.address.clone(), s.dollar.clone(), 10_001u32),
    );
}

#[test]
#[should_panic(expected = "Error(Contract, #2005)")]
fn rejects_a_zero_limit() {
    let s = setup();
    s.env
        .register(Keepsies, (s.pool.address.clone(), s.dollar.clone(), 0u32));
}
