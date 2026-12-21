//! Watch: a handover layer for anything that is rented out.
//!
//! A thing always has exactly one person responsible for it. That
//! responsibility (the "watch") passes like a baton, signed by both sides, and
//! the log of who held it cannot be edited. A host can only claim for what
//! happened on the guest's watch; once the watch is back with the host, the
//! deposit goes back to the guest.
#![no_std]

mod store;
mod types;

#[cfg(test)]
mod test;

pub use types::*;

use soroban_sdk::{
    contract, contractclient, contractimpl, token, vec, Address, BytesN, Env, String, Vec,
};

/// The vetted-mediator registry, as seen from this contract.
#[contractclient(name = "RegistryClient")]
pub trait Registry {
    fn is_approved(e: Env, who: Address) -> bool;
}

const MAX_ITEMS: u32 = 40;
const MIN_WINDOW: u64 = 60;
const MAX_WINDOW: u64 = 60 * 60 * 24 * 30;
const BPS: i128 = 10_000;

#[contract]
pub struct Watch;

#[contractimpl]
impl Watch {
    /// `registry` is the vetted-mediator list. Each offer records whether its mediator was on it.
    pub fn __constructor(e: Env, registry: Address) {
        e.storage().instance().set(&Key::Registry, &registry);
    }

    pub fn registry(e: Env) -> Address {
        e.storage().instance().get(&Key::Registry).unwrap()
    }

    // ---------------------------------------------------------------- create

    /// List a thing with its checklist and rules. The watch starts with the host.
    pub fn create(
        e: Env,
        host: Address,
        name: String,
        kind: String,
        items: Vec<String>,
        rules: Rules,
    ) -> Result<u64, Error> {
        host.require_auth();
        if items.is_empty() || items.len() > MAX_ITEMS {
            return Err(Error::BadChecklist);
        }
        check_rules(&rules)?;
        let id = store::next_id(&e, Key::NextThing);
        let mut t = Thing {
            host: host.clone(),
            name,
            kind,
            items,
            rules,
            live: None,
            log_len: 0,
        };
        store::pass_watch(&e, id, &mut t, &host, e.ledger().timestamp());
        store::set_thing(&e, id, &t);
        Ok(id)
    }

    // -------------------------------------------------------------- handover

    /// Host records today's condition, one photo per item, and fixes the terms.
    pub fn offer(e: Env, thing: u64, terms: Terms, photos: Vec<BytesN<32>>) -> Result<u64, Error> {
        let mut t = store::thing(&e, thing)?;
        t.host.require_auth();
        if t.live.is_some() {
            return Err(Error::Busy);
        }
        if photos.len() != t.items.len() {
            return Err(Error::MissingPhotos);
        }
        if terms.deposit < 0 || terms.rent < 0 {
            return Err(Error::BadAmount);
        }
        if terms.return_by <= e.ledger().timestamp() || terms.check_in >= terms.return_by {
            return Err(Error::BadTime);
        }
        if terms.mediator == t.host || terms.mediator == terms.guest || terms.guest == t.host {
            return Err(Error::MediatorNotNeutral);
        }
        let id = store::next_id(&e, Key::NextStay);
        let vetted =
            RegistryClient::new(&e, &Watch::registry(e.clone())).is_approved(&terms.mediator);
        let s = Stay {
            thing,
            holder: t.host.clone(),
            terms,
            step: Step::Offered,
            next_holder: None,
            faults: vec![&e],
            started_at: 0,
            returned_at: 0,
            deadline: 0,
            late_until: 0,
            disputed: 0,
            late_hold: 0,
            claims: vec![&e],
            rent_paid: false,
            vetted,
        };
        t.live = Some(id);
        store::set_thing(&e, thing, &t);
        store::set_photos(&e, id, Phase::Before, &photos);
        store::set_stay(&e, id, &s);
        Ok(id)
    }

    /// Guest books in advance: rent and deposit go into the contract, not to the host.
    /// Rent reaches the host only when the guest checks in.
    pub fn book(e: Env, stay: u64) -> Result<(), Error> {
        let mut s = at_step(&e, stay, Step::Offered)?;
        s.terms.guest.require_auth();
        if s.terms.check_in == 0 || e.ledger().timestamp() >= s.terms.return_by {
            return Err(Error::BadTime);
        }
        s.step = Step::Booked;
        store::set_stay(&e, stay, &s);
        take(&e, &s, s.terms.deposit + s.terms.rent);
        Ok(())
    }

    /// Guest checks every item, marks anything already faulty and pays the deposit.
    ///
    /// With no faults the watch passes at once. Otherwise the host must agree
    /// to the list first, with [`Watch::agree_faults`].
    pub fn accept(
        e: Env,
        stay: u64,
        photos: Vec<BytesN<32>>,
        faults: Vec<u32>,
    ) -> Result<(), Error> {
        let mut s = store::stay(&e, stay)?;
        let paid_ahead = match s.step {
            Step::Offered => false,
            Step::Booked => true,
            _ => return Err(Error::WrongStep),
        };
        s.terms.guest.require_auth();
        let mut t = store::thing(&e, s.thing)?;
        if photos.len() != t.items.len() {
            return Err(Error::MissingPhotos);
        }
        if faults.len() > t.items.len() || faults.iter().any(|i| i >= t.items.len()) {
            return Err(Error::BadChecklist);
        }
        if e.ledger().timestamp() >= s.terms.return_by {
            return Err(Error::BadTime);
        }
        s.faults = faults;
        store::set_photos(&e, stay, Phase::Arrival, &photos);
        if !paid_ahead {
            take(&e, &s, s.terms.deposit + s.terms.rent);
        }
        if s.faults.is_empty() {
            start_watch(&e, stay, &mut t, &mut s);
        } else {
            s.step = Step::FaultsMarked;
            store::set_stay(&e, stay, &s);
        }
        Ok(())
    }

    /// At arrival, before checking in, the guest says the place is not as described.
    /// The deposit comes back now; the mediator decides how much rent, if any, the host keeps.
    pub fn refuse_arrival(e: Env, stay: u64, evidence: BytesN<32>) -> Result<(), Error> {
        let mut s = at_step(&e, stay, Step::Booked)?;
        s.terms.guest.require_auth();
        let t = store::thing(&e, s.thing)?;
        if e.ledger().timestamp() < s.terms.check_in {
            return Err(Error::TooEarly);
        }
        let mut r = store::record(&e, &t.host);
        r.refused += 1;
        store::set_record(&e, &t.host, &r);
        s.claims.push_back(Claim {
            item: u32::MAX,
            amount: s.terms.rent,
            evidence,
            happened_at: e.ledger().timestamp(),
            late: false,
        });
        s.step = Step::ArrivalDispute;
        s.disputed = s.terms.rent;
        s.deadline = e.ledger().timestamp() + t.rules.decide_secs;
        store::set_stay(&e, stay, &s);
        pay(&e, stay, &s, &s.terms.guest, s.terms.deposit);
        Ok(())
    }

    /// The guest never checked in or refused. After the arrival window the host keeps the rent
    /// and the deposit goes back to the guest.
    pub fn no_show(e: Env, stay: u64) -> Result<(), Error> {
        let mut s = at_step(&e, stay, Step::Booked)?;
        let mut t = store::thing(&e, s.thing)?;
        if e.ledger().timestamp() < s.terms.check_in + t.rules.decide_secs {
            return Err(Error::TooEarly);
        }
        s.step = Step::Closed;
        s.rent_paid = true;
        t.live = None;
        store::set_thing(&e, s.thing, &t);
        store::set_stay(&e, stay, &s);
        pay(&e, stay, &s, &t.host, s.terms.rent);
        pay(&e, stay, &s, &s.terms.guest, s.terms.deposit);
        Ok(())
    }

    /// Host agrees with the faults the guest found. The watch passes.
    pub fn agree_faults(e: Env, stay: u64) -> Result<(), Error> {
        let mut s = at_step(&e, stay, Step::FaultsMarked)?;
        let mut t = store::thing(&e, s.thing)?;
        t.host.require_auth();
        start_watch(&e, stay, &mut t, &mut s);
        Ok(())
    }

    /// Walk away before the watch has passed. Everything paid goes back to the guest.
    ///
    /// Before payment either side may cancel. Once booked, the host may always cancel
    /// (and it shows on their record); the guest only before check-in time.
    pub fn cancel(e: Env, stay: u64, by: Address) -> Result<(), Error> {
        by.require_auth();
        let mut s = store::stay(&e, stay)?;
        let mut t = store::thing(&e, s.thing)?;
        if by != t.host && by != s.terms.guest {
            return Err(Error::NotYours);
        }
        let is_host = by == t.host;
        let refund = match s.step {
            Step::Offered => 0,
            Step::FaultsMarked => s.terms.deposit + s.terms.rent,
            Step::Booked if is_host || e.ledger().timestamp() < s.terms.check_in => {
                s.terms.deposit + s.terms.rent
            }
            Step::ArrivalDispute if is_host => s.disputed,
            _ => return Err(Error::WrongStep),
        };
        if is_host && matches!(s.step, Step::Booked | Step::FaultsMarked) {
            let mut r = store::record(&e, &t.host);
            r.cancelled += 1;
            store::set_record(&e, &t.host, &r);
        }
        s.disputed = 0;
        s.step = Step::Cancelled;
        t.live = None;
        store::set_thing(&e, s.thing, &t);
        store::set_stay(&e, stay, &s);
        pay(&e, stay, &s, &s.terms.guest, refund);
        Ok(())
    }

    /// Current holder invites someone to take over (owner to planner to vendor).
    pub fn pass_on(e: Env, stay: u64, to: Address) -> Result<(), Error> {
        let mut s = at_step(&e, stay, Step::OnWatch)?;
        s.holder.require_auth();
        let t = store::thing(&e, s.thing)?;
        if !t.rules.can_pass || to == t.host || to == s.holder {
            return Err(Error::CannotPassOn);
        }
        s.next_holder = Some(to);
        store::set_stay(&e, stay, &s);
        Ok(())
    }

    /// The invited person signs, and the watch is now theirs.
    /// The guest's deposit still covers the whole stay.
    pub fn take_over(e: Env, stay: u64) -> Result<(), Error> {
        let mut s = at_step(&e, stay, Step::OnWatch)?;
        let next = s.next_holder.take().ok_or(Error::CannotPassOn)?;
        next.require_auth();
        let mut t = store::thing(&e, s.thing)?;
        store::pass_watch(&e, s.thing, &mut t, &next, e.ledger().timestamp());
        s.holder = next;
        store::set_thing(&e, s.thing, &t);
        store::set_stay(&e, stay, &s);
        Ok(())
    }

    // ---------------------------------------------------------------- return

    /// Holder hands back with a photo of every item. The inspection clock starts.
    pub fn hand_back(e: Env, stay: u64, photos: Vec<BytesN<32>>) -> Result<(), Error> {
        let mut s = at_step(&e, stay, Step::OnWatch)?;
        s.holder.require_auth();
        let t = store::thing(&e, s.thing)?;
        if photos.len() != t.items.len() {
            return Err(Error::MissingPhotos);
        }
        store::set_photos(&e, stay, Phase::Return, &photos);
        start_inspection(&e, &t, &mut s);
        store::set_stay(&e, stay, &s);
        Ok(())
    }

    /// Guest left without handing back: after `return_by` the host can start the clock.
    pub fn open_overdue(e: Env, stay: u64) -> Result<(), Error> {
        let mut s = at_step(&e, stay, Step::OnWatch)?;
        let t = store::thing(&e, s.thing)?;
        t.host.require_auth();
        if e.ledger().timestamp() <= s.terms.return_by {
            return Err(Error::TooEarly);
        }
        start_inspection(&e, &t, &mut s);
        store::set_stay(&e, stay, &s);
        Ok(())
    }

    /// Host says all is well. Watch returns to the host, deposit to the guest.
    pub fn accept_back(e: Env, stay: u64) -> Result<(), Error> {
        let s = inspecting(&e, stay)?;
        let t = store::thing(&e, s.thing)?;
        t.host.require_auth();
        let mut r = store::record(&e, &t.host);
        r.clean += 1;
        store::set_record(&e, &t.host, &r);
        give_back(&e, stay, t, s, e.ledger().timestamp());
        Ok(())
    }

    // ----------------------------------------------------------------- claim

    /// Host lists everything wrong, once, inside the inspection window.
    ///
    /// Only the claimed sum is held; the rest goes back to the guest now. After
    /// the window this always fails with `WatchEnded`.
    pub fn claim(e: Env, stay: u64, damage: Vec<Damage>) -> Result<(), Error> {
        let mut s = inspecting(&e, stay)?;
        let mut t = store::thing(&e, s.thing)?;
        t.host.require_auth();
        if damage.is_empty() {
            return Err(Error::BadAmount);
        }
        let now = e.ledger().timestamp();
        let mut seen: Vec<u32> = vec![&e];
        let mut total: i128 = 0;
        for d in damage.iter() {
            if d.item >= t.items.len() || seen.contains(d.item) {
                return Err(Error::BadChecklist);
            }
            if s.faults.contains(d.item) {
                return Err(Error::AlreadyFaulty);
            }
            if d.amount <= 0 || d.amount > s.terms.deposit - total {
                return Err(Error::BadAmount);
            }
            total += d.amount;
            seen.push_back(d.item);
            s.claims.push_back(Claim {
                item: d.item,
                amount: d.amount,
                evidence: d.evidence,
                happened_at: now,
                late: false,
            });
        }
        return_watch(&e, &mut t, &mut s, now);
        let spare = s.terms.deposit - total;
        s.late_hold = late_share(&t.rules, s.terms.deposit).min(spare);
        open_claim(&e, &t, &mut s, total);
        store::set_stay(&e, stay, &s);
        pay(&e, stay, &s, &s.terms.guest, spare - s.late_hold);
        Ok(())
    }

    /// A bill that arrives after the return, such as a traffic fine.
    ///
    /// Allowed only if the rules permit it and `happened_at` falls inside this
    /// guest's watch. It can only touch the part kept back for late bills.
    pub fn claim_late(
        e: Env,
        stay: u64,
        amount: i128,
        happened_at: u64,
        evidence: BytesN<32>,
    ) -> Result<(), Error> {
        let mut s = store::stay(&e, stay)?;
        let t = store::thing(&e, s.thing)?;
        t.host.require_auth();
        if t.rules.late_secs == 0 {
            return Err(Error::NoLateClaims);
        }
        if s.step != Step::LateHold {
            return Err(Error::WrongStep);
        }
        if e.ledger().timestamp() >= s.late_until {
            return Err(Error::WatchEnded);
        }
        if happened_at < s.started_at || happened_at >= s.returned_at {
            return Err(Error::NotOnWatch);
        }
        if amount <= 0 || amount > s.late_hold {
            return Err(Error::BadAmount);
        }
        s.late_hold -= amount;
        s.claims.push_back(Claim {
            item: u32::MAX,
            amount,
            evidence,
            happened_at,
            late: true,
        });
        open_claim(&e, &t, &mut s, amount);
        store::set_stay(&e, stay, &s);
        Ok(())
    }

    /// Guest agrees the damage was theirs and pays it from the deposit.
    pub fn agree_claim(e: Env, stay: u64) -> Result<(), Error> {
        let s = at_step(&e, stay, Step::Claimed)?;
        s.terms.guest.require_auth();
        let award = s.disputed;
        resolve(&e, stay, s, award)
    }

    /// Mediator, chosen before the stay began, decides how much the host gets.
    pub fn decide(e: Env, stay: u64, award: i128) -> Result<(), Error> {
        let s = store::stay(&e, stay)?;
        if s.step != Step::Claimed && s.step != Step::ArrivalDispute {
            return Err(Error::WrongStep);
        }
        s.terms.mediator.require_auth();
        if e.ledger().timestamp() >= s.deadline {
            return Err(Error::WatchEnded);
        }
        if award < 0 || award > s.disputed {
            return Err(Error::BadAmount);
        }
        if s.step == Step::ArrivalDispute {
            return end_arrival(&e, stay, s, award);
        }
        resolve(&e, stay, s, award)
    }

    /// When someone stays silent past a deadline, anyone can call this and the
    /// money goes back to the guest.
    pub fn settle(e: Env, stay: u64) -> Result<(), Error> {
        let mut s = store::stay(&e, stay)?;
        let now = e.ledger().timestamp();
        let due = match s.step {
            Step::Inspecting | Step::Claimed | Step::ArrivalDispute => s.deadline,
            Step::LateHold => s.late_until,
            _ => return Err(Error::WrongStep),
        };
        if now < due {
            return Err(Error::TooEarly);
        }
        match s.step {
            Step::Inspecting => {
                let t = store::thing(&e, s.thing)?;
                let mut r = store::record(&e, &t.host);
                r.silent += 1;
                store::set_record(&e, &t.host, &r);
                // Responsibility went back when the clock ran out, not when someone called this.
                give_back(&e, stay, t, s, due);
            }
            Step::Claimed => resolve(&e, stay, s, 0)?,
            Step::ArrivalDispute => end_arrival(&e, stay, s, 0)?,
            _ => {
                let rest = s.late_hold;
                s.late_hold = 0;
                s.step = Step::Closed;
                store::set_stay(&e, stay, &s);
                pay(&e, stay, &s, &s.terms.guest, rest);
            }
        }
        Ok(())
    }

    // ------------------------------------------------------------------ read

    /// On whose watch was it? Returns who was responsible at `at`.
    pub fn who_at(e: Env, thing: u64, at: u64) -> Result<Address, Error> {
        let t = store::thing(&e, thing)?;
        if at > e.ledger().timestamp() {
            return Err(Error::BadTime);
        }
        // An expired inspection means the host has it, even before `settle`.
        if let Some(id) = t.live {
            let s = store::stay(&e, id)?;
            if s.step == Step::Inspecting && at >= s.deadline {
                return Ok(t.host);
            }
        }
        // Last entry with since <= at.
        let (mut lo, mut hi) = (0u32, t.log_len);
        while lo < hi {
            let mid = lo + (hi - lo) / 2;
            if store::log(&e, thing, mid)?.since <= at {
                lo = mid + 1;
            } else {
                hi = mid;
            }
        }
        if lo == 0 {
            return Err(Error::BadTime);
        }
        Ok(store::log(&e, thing, lo - 1)?.holder)
    }

    pub fn get_thing(e: Env, thing: u64) -> Result<Thing, Error> {
        store::thing(&e, thing)
    }
    pub fn get_stay(e: Env, stay: u64) -> Result<Stay, Error> {
        store::stay(&e, stay)
    }
    pub fn get_photos(e: Env, stay: u64, phase: Phase) -> Result<Vec<BytesN<32>>, Error> {
        store::photos(&e, stay, phase)
    }
    pub fn get_log(e: Env, thing: u64, index: u32) -> Result<WatchEntry, Error> {
        store::log(&e, thing, index)
    }
    pub fn get_record(e: Env, host: Address) -> Record {
        store::record(&e, &host)
    }
}

// ------------------------------------------------------------------- helpers

fn check_rules(r: &Rules) -> Result<(), Error> {
    let window = |s: u64| (MIN_WINDOW..=MAX_WINDOW).contains(&s);
    let late_ok = if r.late_secs == 0 {
        r.late_hold_bps == 0
    } else {
        window(r.late_secs) && r.late_hold_bps > 0 && r.late_hold_bps as i128 <= BPS
    };
    if window(r.inspect_secs) && window(r.decide_secs) && late_ok {
        Ok(())
    } else {
        Err(Error::BadRules)
    }
}

fn late_share(r: &Rules, deposit: i128) -> i128 {
    // Split so that a huge deposit cannot overflow the multiplication.
    let bps = r.late_hold_bps as i128;
    deposit / BPS * bps + deposit % BPS * bps / BPS
}

fn at_step(e: &Env, stay: u64, step: Step) -> Result<Stay, Error> {
    let s = store::stay(e, stay)?;
    if s.step == step {
        Ok(s)
    } else {
        Err(Error::WrongStep)
    }
}

/// A stay whose inspection window is still open. Once the watch has gone back
/// to the host the answer is always `WatchEnded`.
fn inspecting(e: &Env, stay: u64) -> Result<Stay, Error> {
    let s = store::stay(e, stay)?;
    match s.step {
        Step::Inspecting if e.ledger().timestamp() < s.deadline => Ok(s),
        Step::Inspecting | Step::Claimed | Step::LateHold | Step::Closed => Err(Error::WatchEnded),
        _ => Err(Error::WrongStep),
    }
}

/// Check-in: the watch passes to the guest and the held rent goes to the host.
fn start_watch(e: &Env, id: u64, t: &mut Thing, s: &mut Stay) {
    let now = e.ledger().timestamp();
    s.step = Step::OnWatch;
    s.started_at = now;
    s.holder = s.terms.guest.clone();
    let rent = if s.rent_paid { 0 } else { s.terms.rent };
    s.rent_paid = true;
    store::pass_watch(e, s.thing, t, &s.holder, now);
    store::set_thing(e, s.thing, t);
    store::set_stay(e, id, s);
    pay(e, id, s, &t.host, rent);
}

/// Mediator (or silence) settles a refused arrival: `award` of the rent to the host, the rest back.
fn end_arrival(e: &Env, id: u64, mut s: Stay, award: i128) -> Result<(), Error> {
    let mut t = store::thing(e, s.thing)?;
    let back = s.disputed - award;
    s.disputed = 0;
    s.step = Step::Cancelled;
    t.live = None;
    store::set_thing(e, s.thing, &t);
    store::set_stay(e, id, &s);
    pay(e, id, &s, &t.host, award);
    pay(e, id, &s, &s.terms.guest, back);
    Ok(())
}

/// Money from the guest into the contract.
fn take(e: &Env, s: &Stay, amount: i128) {
    if amount > 0 {
        token::Client::new(e, &s.terms.token).transfer(
            &s.terms.guest,
            e.current_contract_address(),
            &amount,
        );
    }
}

fn start_inspection(e: &Env, t: &Thing, s: &mut Stay) {
    s.step = Step::Inspecting;
    s.next_holder = None;
    s.deadline = e.ledger().timestamp() + t.rules.inspect_secs;
}

fn return_watch(e: &Env, t: &mut Thing, s: &mut Stay, at: u64) {
    s.holder = t.host.clone();
    s.returned_at = at;
    s.late_until = at + t.rules.late_secs;
    t.live = None;
    store::pass_watch(e, s.thing, t, &s.holder, at);
    store::set_thing(e, s.thing, t);
}

/// Clean end: watch to the host, money to the guest, less any late-bill share.
fn give_back(e: &Env, id: u64, mut t: Thing, mut s: Stay, at: u64) {
    return_watch(e, &mut t, &mut s, at);
    s.late_hold = late_share(&t.rules, s.terms.deposit);
    s.step = if s.late_hold > 0 {
        Step::LateHold
    } else {
        Step::Closed
    };
    store::set_stay(e, id, &s);
    pay(e, id, &s, &s.terms.guest, s.terms.deposit - s.late_hold);
}

fn open_claim(e: &Env, t: &Thing, s: &mut Stay, amount: i128) {
    let mut r = store::record(e, &t.host);
    r.claimed += 1;
    store::set_record(e, &t.host, &r);
    s.step = Step::Claimed;
    s.disputed = amount;
    s.deadline = e.ledger().timestamp() + t.rules.decide_secs;
}

fn resolve(e: &Env, id: u64, mut s: Stay, award: i128) -> Result<(), Error> {
    let host = store::thing(e, s.thing)?.host;
    if award > 0 {
        let mut r = store::record(e, &host);
        r.upheld += 1;
        store::set_record(e, &host, &r);
    }
    let mut back = s.disputed - award;
    s.disputed = 0;
    if s.late_hold > 0 && e.ledger().timestamp() < s.late_until {
        s.step = Step::LateHold;
    } else {
        back += s.late_hold;
        s.late_hold = 0;
        s.step = Step::Closed;
    }
    store::set_stay(e, id, &s);
    pay(e, id, &s, &host, award);
    pay(e, id, &s, &s.terms.guest, back);
    Ok(())
}

/// Always called after state is saved.
fn pay(e: &Env, id: u64, s: &Stay, to: &Address, amount: i128) {
    if amount > 0 {
        token::Client::new(e, &s.terms.token).transfer(&e.current_contract_address(), to, &amount);
        Paid {
            stay: id,
            to: to.clone(),
            amount,
        }
        .publish(e);
    }
}
