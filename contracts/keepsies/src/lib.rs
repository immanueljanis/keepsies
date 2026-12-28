#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, vec, Address, BytesN, Env,
    Map,
};

mod blend;
#[cfg(test)]
mod test;

use blend::{
    Asset, OracleClient, PoolClient, Positions, Request, BORROW, RATE_SCALE, SUPPLY_COLLATERAL,
};

const BPS: i128 = 10_000;
const TTL_EXTEND_TO: u32 = 518_400;
const TTL_THRESHOLD: u32 = TTL_EXTEND_TO / 2;
const MAX_PRICE_AGE: u64 = 24 * 60 * 60;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum Error {
    InvalidAmount = 2001,
    AlreadyPaid = 2002,
    OverLimit = 2003,
    NoPrice = 2004,
    InvalidLimit = 2005,
    NotKept = 2006,
    InvalidPayee = 2007,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    pub pool: Address,
    pub dollar: Address,
    pub limit_bps: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Receipt {
    pub buyer: Address,
    pub kept: Address,
    pub locked: i128,
    pub amount: i128,
    pub price: i128,
    pub paid_at: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Standing {
    pub collateral: i128,
    pub debt: i128,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Config,
    Bill(Address, BytesN<32>, i128),
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Paid {
    #[topic]
    pub payee: Address,
    #[topic]
    pub order: BytesN<32>,
    #[topic]
    pub amount: i128,
    pub buyer: Address,
}

#[contract]
pub struct Keepsies;

#[contractimpl]
impl Keepsies {
    pub fn __constructor(
        env: Env,
        pool: Address,
        dollar: Address,
        limit_bps: u32,
    ) -> Result<(), Error> {
        if limit_bps == 0 || i128::from(limit_bps) > BPS {
            return Err(Error::InvalidLimit);
        }
        env.storage().instance().set(
            &DataKey::Config,
            &Config {
                pool,
                dollar,
                limit_bps,
            },
        );
        Ok(())
    }

    pub fn pay(
        env: Env,
        buyer: Address,
        payee: Address,
        kept: Address,
        lock: i128,
        amount: i128,
        order: BytesN<32>,
    ) -> Result<Receipt, Error> {
        buyer.require_auth();
        if amount <= 0 || lock < 0 {
            return Err(Error::InvalidAmount);
        }
        if payee == env.current_contract_address() {
            return Err(Error::InvalidPayee);
        }
        let bill = DataKey::Bill(payee.clone(), order.clone(), amount);
        if env.storage().persistent().has(&bill) {
            return Err(Error::AlreadyPaid);
        }

        let config = config(&env);
        let pool = PoolClient::new(&env, &config.pool);
        let mut requests = vec![&env];
        if lock > 0 {
            requests.push_back(Request {
                address: kept.clone(),
                amount: lock,
                request_type: SUPPLY_COLLATERAL,
            });
        }
        requests.push_back(Request {
            address: config.dollar,
            amount,
            request_type: BORROW,
        });
        let positions = pool.submit(&buyer, &buyer, &payee, &requests);

        let kept_index = pool.get_reserve_list().first_index_of(&kept);
        if !kept_index.is_some_and(|index| positions.collateral.contains_key(index)) {
            return Err(Error::NotKept);
        }
        let oracle = OracleClient::new(&env, &pool.get_config().oracle);
        let standing = value(&env, &pool, &oracle, &positions)?;
        if standing.debt * BPS > standing.collateral * i128::from(config.limit_bps) {
            return Err(Error::OverLimit);
        }

        let receipt = Receipt {
            buyer: buyer.clone(),
            price: price_of(&env, &oracle, &kept)?,
            kept,
            locked: lock,
            amount,
            paid_at: env.ledger().timestamp(),
        };
        env.storage().persistent().set(&bill, &receipt);
        env.storage()
            .persistent()
            .extend_ttl(&bill, TTL_THRESHOLD, TTL_EXTEND_TO);
        env.storage()
            .instance()
            .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
        Paid {
            payee,
            order,
            buyer,
            amount,
        }
        .publish(&env);
        Ok(receipt)
    }

    pub fn receipt(env: Env, payee: Address, order: BytesN<32>, amount: i128) -> Option<Receipt> {
        env.storage()
            .persistent()
            .get(&DataKey::Bill(payee, order, amount))
    }

    pub fn standing(env: Env, user: Address) -> Result<Standing, Error> {
        let pool = PoolClient::new(&env, &config(&env).pool);
        let oracle = OracleClient::new(&env, &pool.get_config().oracle);
        value(&env, &pool, &oracle, &pool.get_positions(&user))
    }

    pub fn config(env: Env) -> Config {
        config(&env)
    }
}

fn config(env: &Env) -> Config {
    env.storage().instance().get(&DataKey::Config).unwrap()
}

fn price_of(env: &Env, oracle: &OracleClient, asset: &Address) -> Result<i128, Error> {
    match oracle.lastprice(&Asset::Stellar(asset.clone())) {
        Some(data)
            if data.price > 0 && data.timestamp + MAX_PRICE_AGE >= env.ledger().timestamp() =>
        {
            Ok(data.price)
        }
        _ => Err(Error::NoPrice),
    }
}

fn value(
    env: &Env,
    pool: &PoolClient,
    oracle: &OracleClient,
    positions: &Positions,
) -> Result<Standing, Error> {
    let reserves = pool.get_reserve_list();
    let total = |shares: &Map<u32, i128>, is_debt: bool| -> Result<i128, Error> {
        let mut sum = 0;
        for (index, amount) in shares.iter() {
            let reserve = pool.get_reserve(&reserves.get_unchecked(index));
            let rate = if is_debt {
                reserve.data.d_rate
            } else {
                reserve.data.b_rate
            };
            let price = price_of(env, oracle, &reserve.asset)?;
            sum += scale(
                scale(amount, rate, RATE_SCALE, is_debt),
                price,
                reserve.scalar,
                is_debt,
            );
        }
        Ok(sum)
    };
    Ok(Standing {
        collateral: total(&positions.collateral, false)?,
        debt: total(&positions.liabilities, true)?,
    })
}

fn scale(amount: i128, factor: i128, denominator: i128, round_up: bool) -> i128 {
    let product = amount * factor;
    if round_up {
        (product + denominator - 1) / denominator
    } else {
        product / denominator
    }
}
