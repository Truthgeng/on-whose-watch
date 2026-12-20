//! Storage helpers. Every write also extends the entry's lifetime.
use crate::types::*;
use soroban_sdk::{Address, BytesN, Env, IntoVal, TryFromVal, Val, Vec};

const DAY: u32 = 17_280;
const TTL_LOW: u32 = DAY * 30;
const TTL_HIGH: u32 = DAY * 90;

fn put<V: IntoVal<Env, Val>>(e: &Env, key: &Key, value: &V) {
    let s = e.storage().persistent();
    s.set(key, value);
    s.extend_ttl(key, TTL_LOW, TTL_HIGH);
    e.storage().instance().extend_ttl(TTL_LOW, TTL_HIGH);
}

fn get<V: TryFromVal<Env, Val>>(e: &Env, key: &Key) -> Result<V, Error> {
    e.storage().persistent().get(key).ok_or(Error::NotFound)
}

/// Hands out 1, 2, 3...
pub fn next_id(e: &Env, counter: Key) -> u64 {
    let id = e.storage().instance().get(&counter).unwrap_or(0u64) + 1;
    e.storage().instance().set(&counter, &id);
    id
}

pub fn thing(e: &Env, id: u64) -> Result<Thing, Error> {
    get(e, &Key::Thing(id))
}
pub fn set_thing(e: &Env, id: u64, t: &Thing) {
    put(e, &Key::Thing(id), t)
}
pub fn stay(e: &Env, id: u64) -> Result<Stay, Error> {
    get(e, &Key::Stay(id))
}
pub fn set_stay(e: &Env, id: u64, s: &Stay) {
    put(e, &Key::Stay(id), s);
    StepChanged {
        stay: id,
        step: s.step,
    }
    .publish(e);
}
pub fn photos(e: &Env, id: u64, phase: Phase) -> Result<Vec<BytesN<32>>, Error> {
    get(e, &Key::Photos(id, phase))
}
pub fn set_photos(e: &Env, id: u64, phase: Phase, p: &Vec<BytesN<32>>) {
    put(e, &Key::Photos(id, phase), p)
}
pub fn log(e: &Env, thing: u64, n: u32) -> Result<WatchEntry, Error> {
    get(e, &Key::Log(thing, n))
}
pub fn record(e: &Env, host: &Address) -> Record {
    get(e, &Key::Record(host.clone())).unwrap_or_default()
}
pub fn set_record(e: &Env, host: &Address, r: &Record) {
    put(e, &Key::Record(host.clone()), r)
}

/// Writes a new line in the watch log. The caller saves `t`.
pub fn pass_watch(e: &Env, id: u64, t: &mut Thing, holder: &Address, since: u64) {
    put(
        e,
        &Key::Log(id, t.log_len),
        &WatchEntry {
            holder: holder.clone(),
            since,
        },
    );
    t.log_len += 1;
    WatchPassed {
        thing: id,
        holder: holder.clone(),
        since,
    }
    .publish(e);
}
