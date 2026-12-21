//! Play Dollar (tUSD): a play-money token for the Watch demo, in dollars and cents.
//!
//! Anyone can mint up to `FAUCET_MAX` per call. It has no value and must never
//! be deployed to mainnet.
#![no_std]
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error,
    token::TokenInterface, Address, Env, MuxedAddress, String,
};

pub const DECIMALS: u32 = 2;
/// 10,000.00 tUSD per mint
pub const FAUCET_MAX: i128 = 1_000_000;
const TTL_LOW: u32 = 17_280 * 14;
const TTL_HIGH: u32 = 17_280 * 60;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum TokenError {
    BadAmount = 1,
    LowBalance = 2,
    LowAllowance = 3,
    BadExpiry = 4,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    Balance(Address),
    Allowance(Address, Address),
}

#[contracttype]
#[derive(Clone)]
struct Allowance {
    amount: i128,
    live_until: u32,
}

#[contractevent]
pub struct Mint {
    #[topic]
    pub to: Address,
    pub amount: i128,
}

#[contractevent]
pub struct Transfer {
    #[topic]
    pub from: Address,
    #[topic]
    pub to: Address,
    pub amount: i128,
}

#[contractevent]
pub struct Burn {
    #[topic]
    pub from: Address,
    pub amount: i128,
}

#[contractevent]
pub struct Approve {
    #[topic]
    pub from: Address,
    #[topic]
    pub spender: Address,
    pub amount: i128,
    pub live_until: u32,
}

#[contract]
pub struct TestDollar;

fn check(e: &Env, amount: i128) {
    if amount < 0 {
        panic_with_error!(e, TokenError::BadAmount);
    }
}

fn read(e: &Env, id: &Address) -> i128 {
    e.storage()
        .persistent()
        .get(&Key::Balance(id.clone()))
        .unwrap_or(0)
}

fn write(e: &Env, id: &Address, amount: i128) {
    let key = Key::Balance(id.clone());
    e.storage().persistent().set(&key, &amount);
    e.storage().persistent().extend_ttl(&key, TTL_LOW, TTL_HIGH);
    e.storage().instance().extend_ttl(TTL_LOW, TTL_HIGH);
}

fn take(e: &Env, id: &Address, amount: i128) {
    let have = read(e, id);
    if have < amount {
        panic_with_error!(e, TokenError::LowBalance);
    }
    write(e, id, have - amount);
}

fn spend(e: &Env, from: &Address, spender: &Address, amount: i128) {
    let left = TestDollar::allowance(e.clone(), from.clone(), spender.clone());
    if left < amount {
        panic_with_error!(e, TokenError::LowAllowance);
    }
    if amount > 0 {
        let key = Key::Allowance(from.clone(), spender.clone());
        let mut a: Allowance = e.storage().temporary().get(&key).unwrap();
        a.amount = left - amount;
        e.storage().temporary().set(&key, &a);
    }
}

#[contractimpl]
impl TestDollar {
    /// Open faucet. Play money only.
    pub fn mint(e: Env, to: Address, amount: i128) {
        if amount <= 0 || amount > FAUCET_MAX {
            panic_with_error!(&e, TokenError::BadAmount);
        }
        write(&e, &to, read(&e, &to) + amount);
        Mint { to, amount }.publish(&e);
    }
}

#[contractimpl]
impl TokenInterface for TestDollar {
    fn allowance(e: Env, from: Address, spender: Address) -> i128 {
        match e
            .storage()
            .temporary()
            .get::<_, Allowance>(&Key::Allowance(from, spender))
        {
            Some(a) if a.live_until >= e.ledger().sequence() => a.amount,
            _ => 0,
        }
    }
    fn approve(e: Env, from: Address, spender: Address, amount: i128, live_until: u32) {
        from.require_auth();
        check(&e, amount);
        let now = e.ledger().sequence();
        if amount > 0 && live_until < now {
            panic_with_error!(&e, TokenError::BadExpiry);
        }
        let key = Key::Allowance(from.clone(), spender.clone());
        e.storage()
            .temporary()
            .set(&key, &Allowance { amount, live_until });
        if amount > 0 {
            let ttl = live_until - now;
            e.storage().temporary().extend_ttl(&key, ttl, ttl);
        }
        Approve {
            from,
            spender,
            amount,
            live_until,
        }
        .publish(&e);
    }
    fn balance(e: Env, id: Address) -> i128 {
        read(&e, &id)
    }
    fn transfer(e: Env, from: Address, to: MuxedAddress, amount: i128) {
        from.require_auth();
        check(&e, amount);
        take(&e, &from, amount);
        let to = to.address();
        write(&e, &to, read(&e, &to) + amount);
        Transfer { from, to, amount }.publish(&e);
    }
    fn transfer_from(e: Env, spender: Address, from: Address, to: Address, amount: i128) {
        spender.require_auth();
        check(&e, amount);
        spend(&e, &from, &spender, amount);
        take(&e, &from, amount);
        write(&e, &to, read(&e, &to) + amount);
        Transfer { from, to, amount }.publish(&e);
    }
    fn burn(e: Env, from: Address, amount: i128) {
        from.require_auth();
        check(&e, amount);
        take(&e, &from, amount);
        Burn { from, amount }.publish(&e);
    }
    fn burn_from(e: Env, spender: Address, from: Address, amount: i128) {
        spender.require_auth();
        check(&e, amount);
        spend(&e, &from, &spender, amount);
        take(&e, &from, amount);
        Burn { from, amount }.publish(&e);
    }
    fn decimals(_e: Env) -> u32 {
        DECIMALS
    }
    fn name(e: Env) -> String {
        String::from_str(&e, "Play Dollar")
    }
    fn symbol(e: Env) -> String {
        String::from_str(&e, "tUSD")
    }
}
