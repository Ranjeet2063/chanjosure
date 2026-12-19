#![no_std]
mod events;
mod storage;
mod types;
pub use types::*;

use soroban_sdk::{
    contract, contractimpl, token::TokenClient, Address, Bytes, BytesN, Env, String, Symbol, Vec,
};
use storage::Key;

/// "Available", like a code, is good for 24 hours.
const DAY: u64 = 86_400;
/// Time a caregiver has to collect a refund.
const CLAIM_WINDOW: u64 = 7 * DAY;
/// One family, one trip.
const MAX_CHILDREN: u32 = 5;
/// Keeps every list small enough for one transaction.
const MAX_VACCINES: u32 = 20;

#[contract]
pub struct GuaranteedTrip;

#[contractimpl]
impl GuaranteedTrip {
    /// Opens a refund program. The admin then approves clinics and pay points.
    pub fn create_program(
        env: Env,
        admin: Address,
        token: Address,
        amount: i128,
        daily_cap: u32,
    ) -> Result<u32, Error> {
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        admin.require_auth();
        let id = storage::next_program(&env);
        storage::put(
            &env,
            &Key::Program(id),
            &Program {
                admin: admin.clone(),
                token,
                amount,
                daily_cap,
            },
        );
        events::Opened {
            program: id,
            admin,
            amount,
            daily_cap,
        }
        .publish(&env);
        Ok(id)
    }

    /// Approves a clinic. The name is public: never use a person's name.
    pub fn add_center(env: Env, program: u32, center: Address, name: String) -> Result<(), Error> {
        storage::program(&env, program)?.admin.require_auth();
        put_center(&env, program, center, Center { name, active: true });
        Ok(())
    }

    /// Approves a pay point, such as a shop or a mobile money agent.
    pub fn add_agent(env: Env, program: u32, agent: Address) -> Result<(), Error> {
        storage::program(&env, program)?.admin.require_auth();
        put_agent(&env, program, agent, true);
        Ok(())
    }

    /// Suspends or restores a clinic. Suspended, it makes no new promise, but
    /// families who already hold a code keep their guarantee.
    pub fn set_center_active(
        env: Env,
        program: u32,
        center: Address,
        active: bool,
    ) -> Result<(), Error> {
        storage::program(&env, program)?.admin.require_auth();
        let Center { name, .. } = storage::center(&env, program, &center).ok_or(Error::NotFound)?;
        put_center(&env, program, center, Center { name, active });
        Ok(())
    }

    /// Suspends or restores a pay point.
    pub fn set_agent_active(
        env: Env,
        program: u32,
        agent: Address,
        active: bool,
    ) -> Result<(), Error> {
        storage::program(&env, program)?.admin.require_auth();
        storage::agent(&env, program, &agent).ok_or(Error::NotFound)?;
        put_agent(&env, program, agent, active);
        Ok(())
    }

    /// Changes how many codes each clinic can give per UTC day.
    pub fn set_daily_cap(env: Env, program: u32, daily_cap: u32) -> Result<(), Error> {
        let mut entry = storage::program(&env, program)?;
        entry.admin.require_auth();
        entry.daily_cap = daily_cap;
        storage::put(&env, &Key::Program(program), &entry);
        events::CapChanged { program, daily_cap }.publish(&env);
        Ok(())
    }

    pub fn program(env: Env, program: u32) -> Result<Program, Error> {
        storage::program(&env, program)
    }

    pub fn center_active(env: Env, program: u32, center: Address) -> bool {
        storage::center(&env, program, &center).is_some_and(|c| c.active)
    }

    pub fn agent_active(env: Env, program: u32, agent: Address) -> bool {
        storage::agent(&env, program, &agent) == Some(true)
    }

    /// The clinic lists the vaccines given in its area. Past announcements are
    /// kept, so taking a vaccine off the list does not erase a stockout.
    pub fn set_offered(
        env: Env,
        program: u32,
        center: Address,
        vaccines: Vec<Symbol>,
    ) -> Result<(), Error> {
        storage::require_active_center(&env, program, &center)?;
        check_list(&vaccines)?;
        storage::put(&env, &Key::Offered(program, center.clone()), &vaccines);
        events::OfferedChanged {
            program,
            center,
            vaccines,
        }
        .publish(&env);
        Ok(())
    }

    pub fn offered(env: Env, program: u32, center: Address) -> Vec<Symbol> {
        storage::offered(&env, program, &center)
    }

    /// The clinic's announcement for the day, in one signature.
    pub fn announce(
        env: Env,
        program: u32,
        center: Address,
        available: Vec<Symbol>,
        absent: Vec<Symbol>,
    ) -> Result<(), Error> {
        storage::require_active_center(&env, program, &center)?;
        let offered = storage::offered(&env, program, &center);
        for (list, here) in [(available, true), (absent, false)] {
            check_list(&list)?;
            for vaccine in list {
                if !offered.contains(&vaccine) {
                    return Err(Error::NotOffered);
                }
                record_stock(&env, program, &center, vaccine, here);
            }
        }
        Ok(())
    }

    /// "Available" is good for 24 hours. "Absent" lasts until the vaccine is
    /// back, so a clinic has nothing to repeat during a long stockout.
    pub fn stock(env: Env, program: u32, center: Address, vaccine: Symbol) -> StockView {
        if !storage::offered(&env, program, &center).contains(&vaccine) {
            return StockView {
                state: Stock::NotOffered,
                since: 0,
            };
        }
        let active = Self::center_active(env.clone(), program, center.clone());
        match storage::announcement(&env, program, &center, &vaccine) {
            Some(a) => StockView {
                state: if !a.available {
                    Stock::Absent
                } else if active && env.ledger().timestamp() < a.at + DAY {
                    Stock::Available
                } else {
                    Stock::Unconfirmed
                },
                since: a.at,
            },
            None => StockView {
                state: Stock::Unconfirmed,
                since: 0,
            },
        }
    }

    /// Adds money to the program. Anyone can be a donor.
    pub fn fund(env: Env, program: u32, from: Address, amount: i128) -> Result<(), Error> {
        let token = storage::program(&env, program)?.token;
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        from.require_auth();
        TokenClient::new(&env, &token).transfer(&from, env.current_contract_address(), &amount);
        let mut funds = storage::funds(&env, program);
        funds.balance += amount;
        storage::put(&env, &Key::Funds(program), &funds);
        events::Funded {
            program,
            from,
            amount,
        }
        .publish(&env);
        Ok(())
    }

    /// Takes one guarantee code for a family trip, with every vaccine it counts
    /// on. Only the code's SHA-256 hash is published, and the caregiver signs
    /// nothing.
    pub fn take_code(
        env: Env,
        program: u32,
        center: Address,
        vaccines: Vec<Symbol>,
        children: u32,
        code_hash: BytesN<32>,
    ) -> Result<(), Error> {
        let Program {
            amount, daily_cap, ..
        } = storage::program(&env, program)?;
        if storage::code(&env, program, &code_hash).is_ok() {
            return Err(Error::CodeTaken);
        }
        check_list(&vaccines)?;
        if vaccines.is_empty() || !(1..=MAX_CHILDREN).contains(&children) {
            return Err(Error::InvalidRequest);
        }
        if !Self::center_active(env.clone(), program, center.clone()) {
            return Err(Error::NotApproved);
        }
        for vaccine in vaccines.iter() {
            let stock = Self::stock(env.clone(), program, center.clone(), vaccine);
            if stock.state != Stock::Available {
                return Err(Error::NotAvailable);
            }
        }
        let now = env.ledger().timestamp();
        let day_key = Key::DayCount(program, center.clone(), now / DAY);
        let given: u32 = storage::get(&env, &day_key).unwrap_or(0);
        if given >= daily_cap {
            return Err(Error::CapReached);
        }
        let mut funds = storage::funds(&env, program);
        if funds.balance - funds.reserved < amount {
            return Err(Error::InsufficientFunds);
        }

        funds.reserved += amount;
        storage::put(&env, &Key::Funds(program), &funds);
        storage::put(&env, &day_key, &(given + 1));
        let code = Code {
            center: center.clone(),
            vaccines: vaccines.clone(),
            children,
            state: CodeState::Reserved,
            deadline: now + DAY,
        };
        storage::put(&env, &Key::Code(program, code_hash.clone()), &code);
        events::Taken {
            program,
            center,
            code_hash,
            vaccines,
            children,
        }
        .publish(&env);
        Ok(())
    }

    pub fn funds(env: Env, program: u32) -> Result<Funds, Error> {
        storage::program(&env, program)?;
        Ok(storage::funds(&env, program))
    }

    pub fn code(env: Env, program: u32, code_hash: BytesN<32>) -> Result<Code, Error> {
        storage::code(&env, program, &code_hash)
    }

    /// Every vaccine was there: the code closes and nothing is paid.
    pub fn mark_vaccinated(
        env: Env,
        program: u32,
        center: Address,
        code_hash: BytesN<32>,
    ) -> Result<(), Error> {
        let mut code = open_code(&env, program, &center, &code_hash)?;
        code.state = CodeState::Vaccinated;
        storage::put(&env, &Key::Code(program, code_hash.clone()), &code);
        release(&env, program, storage::program(&env, program)?.amount);
        let mut record = Self::record(env.clone(), program, center.clone());
        record.kept += 1;
        storage::put(&env, &Key::Record(program, center.clone()), &record);
        events::Kept {
            program,
            center,
            code_hash,
        }
        .publish(&env);
        Ok(())
    }

    /// A promised vaccine is missing, so the family must travel again. The refund
    /// opens for 7 days and the missing vaccines become absent for everyone.
    pub fn mark_wasted_trip(
        env: Env,
        program: u32,
        center: Address,
        code_hash: BytesN<32>,
        missing: Vec<Symbol>,
    ) -> Result<(), Error> {
        let mut code = open_code(&env, program, &center, &code_hash)?;
        check_list(&missing)?;
        if missing.is_empty() || missing.iter().any(|v| !code.vaccines.contains(&v)) {
            return Err(Error::InvalidRequest);
        }
        code.state = CodeState::Claimable;
        code.deadline = env.ledger().timestamp() + CLAIM_WINDOW;
        storage::put(&env, &Key::Code(program, code_hash.clone()), &code);
        let mut record = Self::record(env.clone(), program, center.clone());
        record.broken += 1;
        storage::put(&env, &Key::Record(program, center.clone()), &record);
        events::Wasted {
            program,
            center: center.clone(),
            code_hash,
            missing: missing.clone(),
        }
        .publish(&env);
        for vaccine in missing {
            record_stock(&env, program, &center, vaccine, false);
        }
        Ok(())
    }

    /// The pay point types the caregiver's code and receives the refund it
    /// hands over in cash.
    pub fn redeem(env: Env, program: u32, agent: Address, code: Bytes) -> Result<i128, Error> {
        storage::require_agent(&env, program, &agent)?;
        let code_hash = env.crypto().sha256(&code).to_bytes();
        let mut entry = storage::code(&env, program, &code_hash)?;
        if entry.state != CodeState::Claimable {
            return Err(Error::WrongState);
        }
        if env.ledger().timestamp() >= entry.deadline {
            return Err(Error::Expired);
        }
        entry.state = CodeState::Paid;
        storage::put(&env, &Key::Code(program, code_hash.clone()), &entry);
        let Program { token, amount, .. } = storage::program(&env, program)?;
        let mut funds = storage::funds(&env, program);
        funds.balance -= amount;
        funds.reserved -= amount;
        storage::put(&env, &Key::Funds(program), &funds);
        TokenClient::new(&env, &token).transfer(&env.current_contract_address(), &agent, &amount);
        events::Paid {
            program,
            agent,
            code_hash,
            amount,
        }
        .publish(&env);
        Ok(amount)
    }

    /// Frees the money of a code nobody used in time. Anyone can call it.
    pub fn expire(env: Env, program: u32, code_hash: BytesN<32>) -> Result<(), Error> {
        let mut code = storage::code(&env, program, &code_hash)?;
        if !matches!(code.state, CodeState::Reserved | CodeState::Claimable) {
            return Err(Error::WrongState);
        }
        if env.ledger().timestamp() < code.deadline {
            return Err(Error::NotExpired);
        }
        code.state = CodeState::Expired;
        storage::put(&env, &Key::Code(program, code_hash.clone()), &code);
        release(&env, program, storage::program(&env, program)?.amount);
        events::CodeExpired { program, code_hash }.publish(&env);
        Ok(())
    }

    pub fn record(env: Env, program: u32, center: Address) -> Record {
        storage::get(&env, &Key::Record(program, center)).unwrap_or_default()
    }
}

/// A short list where each vaccine is named once.
fn check_list(vaccines: &Vec<Symbol>) -> Result<(), Error> {
    let repeated = || {
        vaccines
            .iter()
            .enumerate()
            .any(|(i, v)| vaccines.first_index_of(&v) != Some(i as u32))
    };
    if vaccines.len() > MAX_VACCINES || repeated() {
        return Err(Error::InvalidRequest);
    }
    Ok(())
}

fn put_center(env: &Env, program: u32, center: Address, value: Center) {
    storage::put(env, &Key::Center(program, center.clone()), &value);
    let Center { name, active } = value;
    events::CenterChanged {
        program,
        center,
        name,
        active,
    }
    .publish(env);
}

fn put_agent(env: &Env, program: u32, agent: Address, active: bool) {
    storage::put(env, &Key::Agent(program, agent.clone()), &active);
    events::AgentChanged {
        program,
        agent,
        active,
    }
    .publish(env);
}

/// A code this clinic can still settle: its own, not settled yet, less than 24 hours old.
fn open_code(env: &Env, program: u32, center: &Address, hash: &BytesN<32>) -> Result<Code, Error> {
    storage::require_center(env, program, center)?;
    let code = storage::code(env, program, hash)?;
    if code.center != *center {
        return Err(Error::NotApproved);
    }
    if code.state != CodeState::Reserved {
        return Err(Error::WrongState);
    }
    if env.ledger().timestamp() >= code.deadline {
        return Err(Error::Expired);
    }
    Ok(code)
}

fn release(env: &Env, program: u32, amount: i128) {
    let mut funds = storage::funds(env, program);
    funds.reserved -= amount;
    storage::put(env, &Key::Funds(program), &funds);
}

fn record_stock(env: &Env, program: u32, center: &Address, vaccine: Symbol, available: bool) {
    let key = Key::Announcement(program, center.clone(), vaccine.clone());
    let at = match storage::announcement(env, program, center, &vaccine) {
        // A stockout is dated from its first day.
        Some(last) if !last.available && !available => last.at,
        _ => env.ledger().timestamp(),
    };
    storage::put(env, &key, &Announcement { available, at });
    events::StockChanged {
        program,
        center: center.clone(),
        vaccine,
        available,
    }
    .publish(env);
}

#[cfg(test)]
mod test;
