#![no_std]

use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    contract, contractclient, contracterror, contractevent, contractimpl, contracttype,
    token::TokenClient,
    vec, Address, Env, IntoVal, Symbol, Vec,
};

#[allow(dead_code)]
#[path = "../../keepsies/src/blend.rs"]
mod blend;
#[cfg(test)]
mod test;

use blend::{Asset, OracleClient, PoolClient, Request};

const BPS: i128 = 10_000;
const WITHDRAW_COLLATERAL: u32 = 3;
const REPAY: u32 = 5;
/// More than anybody can lock. The pool then gives back all that is left.
const EVERYTHING: i128 = 1 << 86;
/// A sale needs a newer price than a payment does.
const MAX_PRICE_AGE: u64 = 60 * 60;
const TTL_EXTEND_TO: u32 = 3_110_400;
const TTL_THRESHOLD: u32 = TTL_EXTEND_TO / 2;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum Error {
    TooEarly = 3001,
    Stopped = 3002,
    NoPrice = 3003,
    NotEnough = 3004,
    InvalidAsset = 3005,
    DebtLeft = 3006,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    pub keepsies: Address,
    pub pool: Address,
    pub dollar: Address,
}

/// The rules that Keepsies was made with.
#[contracttype]
#[derive(Clone)]
pub struct KeepsiesConfig {
    pub pool: Address,
    pub dollar: Address,
    pub limit_bps: u32,
}

/// What a wallet locked and what it owes, both at the prices of the pool.
#[contracttype]
#[derive(Clone)]
pub struct Standing {
    pub collateral: i128,
    pub debt: i128,
}

#[allow(dead_code)]
#[contractclient(name = "KeepsiesClient")]
pub trait Keepsies {
    fn config(env: Env) -> KeepsiesConfig;
    fn standing(env: Env, user: Address) -> Standing;
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Config,
    Round(Address),
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Sold {
    #[topic]
    pub owner: Address,
    #[topic]
    pub asset: Address,
    pub amount: i128,
}

#[contract]
pub struct Guard;

#[contractimpl]
impl Guard {
    pub fn __constructor(env: Env, keepsies: Address) {
        let KeepsiesConfig { pool, dollar, .. } = KeepsiesClient::new(&env, &keepsies).config();
        env.storage().instance().set(
            &DataKey::Config,
            &Config {
                keepsies,
                pool,
                dollar,
            },
        );
    }

    /// Repays the whole debt of `owner` with the dollars of `buyer`, sells the buyer just enough of what was locked, and
    /// gives the rest to the owner. The owner signs this long before, without knowing the buyer. It works only when the
    /// debt has grown to `at_bps` of the locked value, and only once.
    pub fn protect(
        env: Env,
        buyer: Address,
        owner: Address,
        at_bps: u32,
        round: u32,
        most: i128,
        assets: Vec<Address>,
    ) -> Result<i128, Error> {
        owner.require_auth_for_args((at_bps, round, most, assets.clone()).into_val(&env));
        buyer.require_auth();
        if round != Self::round(env.clone(), owner.clone()) {
            return Err(Error::Stopped);
        }
        let config = Self::config(env.clone());
        if assets.contains(&config.dollar) {
            return Err(Error::InvalidAsset);
        }
        let standing = KeepsiesClient::new(&env, &config.keepsies).standing(&owner);
        if standing.debt == 0 || standing.debt * BPS < standing.collateral * i128::from(at_bps) {
            return Err(Error::TooEarly);
        }
        next_round(&env, &owner, round);

        let guard = env.current_contract_address();
        let dollar = TokenClient::new(&env, &config.dollar);
        let pool = PoolClient::new(&env, &config.pool);
        dollar.transfer(&buyer, &guard, &most);
        env.authorize_as_current_contract(vec![
            &env,
            InvokerContractAuthEntry::Contract(SubContractInvocation {
                context: ContractContext {
                    contract: config.dollar.clone(),
                    fn_name: Symbol::new(&env, "transfer"),
                    args: (&guard, &config.pool, most).into_val(&env),
                },
                sub_invocations: vec![&env],
            }),
        ]);
        let mut requests = vec![
            &env,
            Request {
                address: config.dollar.clone(),
                amount: most,
                request_type: REPAY,
            },
        ];
        for asset in assets.iter() {
            requests.push_back(Request {
                address: asset,
                amount: EVERYTHING,
                request_type: WITHDRAW_COLLATERAL,
            });
        }
        let left = pool.submit(&owner, &guard, &guard, &requests);
        if !left.liabilities.is_empty() {
            return Err(Error::DebtLeft);
        }

        let change = dollar.balance(&guard);
        let repaid = most - change;
        if change > 0 {
            dollar.transfer(&guard, &buyer, &change);
        }

        let oracle = OracleClient::new(&env, &pool.get_config().oracle);
        let mut owed = repaid * price_of(&env, &oracle, &config.dollar)?;
        let dollar_unit = 10i128.pow(dollar.decimals());
        for asset in assets.iter() {
            let token = TokenClient::new(&env, &asset);
            let held = token.balance(&guard);
            let value = price_of(&env, &oracle, &asset)? * dollar_unit;
            let unit = 10i128.pow(token.decimals());
            let sold = held.min((owed * unit + value - 1) / value).max(0);
            if sold > 0 {
                token.transfer(&guard, &buyer, &sold);
                owed -= sold * value / unit;
                Sold {
                    owner: owner.clone(),
                    asset,
                    amount: sold,
                }
                .publish(&env);
            }
            if held > sold {
                token.transfer(&guard, &owner, &(held - sold));
            }
        }
        if owed > 0 {
            return Err(Error::NotEnough);
        }
        Ok(repaid)
    }

    /// Ends every permission that `owner` signed until now.
    pub fn stop(env: Env, owner: Address) {
        owner.require_auth();
        let round = Self::round(env.clone(), owner.clone());
        next_round(&env, &owner, round);
    }

    /// The number that the next permission of `owner` must carry.
    pub fn round(env: Env, owner: Address) -> u32 {
        env.storage()
            .persistent()
            .get(&DataKey::Round(owner))
            .unwrap_or(0)
    }

    pub fn config(env: Env) -> Config {
        env.storage().instance().get(&DataKey::Config).unwrap()
    }
}

fn next_round(env: &Env, owner: &Address, round: u32) {
    let key = DataKey::Round(owner.clone());
    let storage = env.storage().persistent();
    storage.set(&key, &(round + 1));
    storage.extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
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
