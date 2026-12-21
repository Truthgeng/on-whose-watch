//! Mediators: the vetted list of people who decide disputes.
//!
//! Anyone can apply with a name and a short note about themselves. The platform
//! (the admin) approves applicants or adds people directly, and can remove them.
//! The list is public, and the Watch contract records on every offer whether the
//! mediator was approved at that moment.
#![no_std]
use soroban_sdk::{contract, contracterror, contractimpl, contracttype, Address, Env, String, Vec};

const TTL_LOW: u32 = 17_280 * 30;
const TTL_HIGH: u32 = 17_280 * 120;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    NotFound = 1,
    AlreadyListed = 2,
    TooLong = 3,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Status {
    Pending = 0,
    Approved = 1,
    Removed = 2,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Mediator {
    pub who: Address,
    pub name: String,
    /// Who they are and why both sides can trust them, in their own words.
    pub note: String,
    pub status: Status,
    /// When they applied or were added.
    pub since: u64,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    Admin,
    All,
    One(Address),
}

#[contract]
pub struct Mediators;

#[contractimpl]
impl Mediators {
    pub fn __constructor(e: Env, admin: Address) {
        e.storage().instance().set(&Key::Admin, &admin);
        e.storage()
            .instance()
            .set(&Key::All, &Vec::<Address>::new(&e));
    }

    /// Ask to join the list. Shown as pending until the platform approves.
    pub fn apply(e: Env, who: Address, name: String, note: String) -> Result<(), Error> {
        who.require_auth();
        if let Some(m) = get(&e, &who) {
            if m.status != Status::Removed {
                return Err(Error::AlreadyListed);
            }
        }
        put(&e, &who, name, note, Status::Pending)
    }

    /// The platform adds someone straight to the approved list.
    pub fn add(e: Env, who: Address, name: String, note: String) -> Result<(), Error> {
        admin(&e).require_auth();
        put(&e, &who, name, note, Status::Approved)
    }

    pub fn approve(e: Env, who: Address) -> Result<(), Error> {
        admin(&e).require_auth();
        set_status(&e, &who, Status::Approved)
    }

    pub fn remove(e: Env, who: Address) -> Result<(), Error> {
        admin(&e).require_auth();
        set_status(&e, &who, Status::Removed)
    }

    /// Hand the list to another wallet, such as the platform's own.
    pub fn set_admin(e: Env, new_admin: Address) {
        admin(&e).require_auth();
        e.storage().instance().set(&Key::Admin, &new_admin);
    }

    pub fn admin(e: Env) -> Address {
        admin(&e)
    }

    pub fn is_approved(e: Env, who: Address) -> bool {
        matches!(get(&e, &who), Some(m) if m.status == Status::Approved)
    }

    pub fn get(e: Env, who: Address) -> Result<Mediator, Error> {
        get(&e, &who).ok_or(Error::NotFound)
    }

    /// Everyone who has applied or been added, in order, with their status.
    pub fn list(e: Env) -> Vec<Mediator> {
        let mut out = Vec::new(&e);
        for who in all(&e).iter() {
            if let Some(m) = get(&e, &who) {
                out.push_back(m);
            }
        }
        out
    }
}

fn admin(e: &Env) -> Address {
    e.storage().instance().extend_ttl(TTL_LOW, TTL_HIGH);
    e.storage().instance().get(&Key::Admin).unwrap()
}

fn all(e: &Env) -> Vec<Address> {
    e.storage().instance().get(&Key::All).unwrap_or(Vec::new(e))
}

fn get(e: &Env, who: &Address) -> Option<Mediator> {
    let k = Key::One(who.clone());
    let m: Option<Mediator> = e.storage().persistent().get(&k);
    if m.is_some() {
        e.storage().persistent().extend_ttl(&k, TTL_LOW, TTL_HIGH);
    }
    m
}

fn put(e: &Env, who: &Address, name: String, note: String, status: Status) -> Result<(), Error> {
    if name.is_empty() || name.len() > 60 || note.len() > 280 {
        return Err(Error::TooLong);
    }
    if get(e, who).is_none() {
        let mut v = all(e);
        v.push_back(who.clone());
        e.storage().instance().set(&Key::All, &v);
    }
    let m = Mediator {
        who: who.clone(),
        name,
        note,
        status,
        since: e.ledger().timestamp(),
    };
    e.storage().persistent().set(&Key::One(who.clone()), &m);
    e.storage().instance().extend_ttl(TTL_LOW, TTL_HIGH);
    Ok(())
}

fn set_status(e: &Env, who: &Address, status: Status) -> Result<(), Error> {
    let mut m = get(e, who).ok_or(Error::NotFound)?;
    m.status = status;
    e.storage().persistent().set(&Key::One(who.clone()), &m);
    Ok(())
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::{testutils::Address as _, Env, String};

    #[test]
    fn apply_approve_remove() {
        let e = Env::default();
        e.mock_all_auths();
        let admin = Address::generate(&e);
        let id = e.register(Mediators, (admin.clone(),));
        let c = MediatorsClient::new(&e, &id);
        let ada = Address::generate(&e);
        c.apply(
            &ada,
            &String::from_str(&e, "Ada"),
            &String::from_str(&e, "Estate lawyer, Lekki"),
        );
        assert!(!c.is_approved(&ada));
        assert_eq!(c.get(&ada).status, Status::Pending);
        assert_eq!(
            c.try_apply(
                &ada,
                &String::from_str(&e, "Ada"),
                &String::from_str(&e, "")
            ),
            Err(Ok(Error::AlreadyListed))
        );
        c.approve(&ada);
        assert!(c.is_approved(&ada));
        let bayo = Address::generate(&e);
        c.add(
            &bayo,
            &String::from_str(&e, "Bayo"),
            &String::from_str(&e, "Property manager"),
        );
        assert_eq!(c.list().len(), 2);
        c.remove(&ada);
        assert!(!c.is_approved(&ada));
        // Removed people may apply again, and go back to pending.
        c.apply(
            &ada,
            &String::from_str(&e, "Ada"),
            &String::from_str(&e, "Back again"),
        );
        assert_eq!(c.get(&ada).status, Status::Pending);
        assert_eq!(c.list().len(), 2);
    }

    #[test]
    fn only_admin_can_approve() {
        let e = Env::default();
        let admin = Address::generate(&e);
        let id = e.register(Mediators, (admin.clone(),));
        let c = MediatorsClient::new(&e, &id);
        let ada = Address::generate(&e);
        e.mock_all_auths();
        c.apply(
            &ada,
            &String::from_str(&e, "Ada"),
            &String::from_str(&e, "x"),
        );
        c.approve(&ada);
        let auths = e.auths();
        assert_eq!(auths[0].0, admin);
        let new_admin = Address::generate(&e);
        c.set_admin(&new_admin);
        assert_eq!(c.admin(), new_admin);
    }
}
