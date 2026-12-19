use soroban_sdk::{contracttype, Address, BytesN, Env, IntoVal, Symbol, TryFromVal, Val};

use crate::types::{Announcement, Code, Error, Funds, Program};

/// 120 days, at about one ledger every 5 seconds: longer than most stockouts.
const KEEP_LEDGERS: u32 = 120 * 17_280;
const RENEW_BELOW: u32 = KEEP_LEDGERS - 17_280;

#[contracttype]
#[derive(Clone)]
pub enum Key {
    NextProgram,
    Program(u32),
    Center(u32, Address),
    Agent(u32, Address),
    Announcement(u32, Address, Symbol),
    Funds(u32),
    Code(u32, BytesN<32>),
    /// Codes given by a clinic on one UTC day.
    DayCount(u32, Address, u64),
    Record(u32, Address),
}

/// Writes an entry and keeps it, and the contract itself, for 120 more days.
pub fn put<V: IntoVal<Env, Val>>(env: &Env, key: &Key, value: &V) {
    let store = env.storage().persistent();
    store.set(key, value);
    store.extend_ttl(key, RENEW_BELOW, KEEP_LEDGERS);
    env.storage()
        .instance()
        .extend_ttl(RENEW_BELOW, KEEP_LEDGERS);
}

pub fn get<V: TryFromVal<Env, Val>>(env: &Env, key: &Key) -> Option<V> {
    env.storage().persistent().get(key)
}

fn renew(env: &Env, key: &Key) {
    env.storage()
        .persistent()
        .extend_ttl(key, RENEW_BELOW, KEEP_LEDGERS);
}

pub fn next_program(env: &Env) -> u32 {
    let id = get(env, &Key::NextProgram).unwrap_or(0u32) + 1;
    put(env, &Key::NextProgram, &id);
    id
}

pub fn program(env: &Env, id: u32) -> Result<Program, Error> {
    get(env, &Key::Program(id)).ok_or(Error::NotFound)
}

/// Checks that the clinic belongs to the program and signed this call.
pub fn require_center(env: &Env, program: u32, center: &Address) -> Result<(), Error> {
    require_member(env, program, Key::Center(program, center.clone()), center)
}

/// Checks that the pay point belongs to the program and signed this call.
pub fn require_agent(env: &Env, program: u32, agent: &Address) -> Result<(), Error> {
    require_member(env, program, Key::Agent(program, agent.clone()), agent)
}

fn require_member(env: &Env, program: u32, key: Key, who: &Address) -> Result<(), Error> {
    if !env.storage().persistent().has(&key) {
        return Err(Error::NotApproved);
    }
    who.require_auth();
    renew(env, &key);
    renew(env, &Key::Program(program));
    Ok(())
}

pub fn announcement(
    env: &Env,
    program: u32,
    center: &Address,
    vaccine: &Symbol,
) -> Option<Announcement> {
    get(
        env,
        &Key::Announcement(program, center.clone(), vaccine.clone()),
    )
}

pub fn funds(env: &Env, program: u32) -> Funds {
    get(env, &Key::Funds(program)).unwrap_or_default()
}

pub fn code(env: &Env, program: u32, hash: &BytesN<32>) -> Result<Code, Error> {
    get(env, &Key::Code(program, hash.clone())).ok_or(Error::NotFound)
}
