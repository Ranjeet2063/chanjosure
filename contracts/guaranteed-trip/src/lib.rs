#![no_std]
mod events;
mod storage;
mod types;
pub use types::*;

use soroban_sdk::{
    contract, contractimpl, token::TokenClient, Address, Bytes, BytesN, Env, String, Symbol,
};
use storage::Key;

/// "Available", like a code, is good for 24 hours.
const DAY: u64 = 86_400;
/// Time a caregiver has to collect a refund.
const CLAIM_WINDOW: u64 = 7 * DAY;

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
                admin,
                token,
                amount,
                daily_cap,
            },
        );
        Ok(id)
    }

    /// Approves a clinic. The name is public: never use a person's name.
    pub fn add_center(env: Env, program: u32, center: Address, name: String) -> Result<(), Error> {
        storage::program(&env, program)?.admin.require_auth();
        storage::put(&env, &Key::Center(program, center), &name);
        Ok(())
    }

    /// Approves a pay point, such as a shop or a mobile money agent.
    pub fn add_agent(env: Env, program: u32, agent: Address) -> Result<(), Error> {
        storage::program(&env, program)?.admin.require_auth();
        storage::put(&env, &Key::Agent(program, agent), &true);
        Ok(())
    }

    /// The clinic's announcement for one vaccine.
    pub fn confirm(
        env: Env,
        program: u32,
        center: Address,
        vaccine: Symbol,
        available: bool,
    ) -> Result<(), Error> {
        storage::require_center(&env, program, &center)?;
        announce(&env, program, center, vaccine, available);
        Ok(())
    }

    /// "Available" is good for 24 hours. "Absent" lasts until the vaccine is
    /// back, so a clinic has nothing to repeat during a long stockout.
    pub fn stock(env: Env, program: u32, center: Address, vaccine: Symbol) -> StockView {
        match storage::announcement(&env, program, &center, &vaccine) {
            Some(a) => StockView {
                state: if !a.available {
                    Stock::Absent
                } else if env.ledger().timestamp() < a.at + DAY {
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
        Ok(())
    }

    /// Takes a guarantee code before the trip. Only the code's SHA-256 hash is
    /// published, and the caregiver signs nothing.
    pub fn take_code(
        env: Env,
        program: u32,
        center: Address,
        vaccine: Symbol,
        code_hash: BytesN<32>,
    ) -> Result<(), Error> {
        let Program {
            amount, daily_cap, ..
        } = storage::program(&env, program)?;
        if storage::code(&env, program, &code_hash).is_ok() {
            return Err(Error::CodeTaken);
        }
        let stock = Self::stock(env.clone(), program, center.clone(), vaccine.clone());
        if stock.state != Stock::Available {
            return Err(Error::NotAvailable);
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
            vaccine,
            state: CodeState::Reserved,
            deadline: now + DAY,
        };
        storage::put(&env, &Key::Code(program, code_hash.clone()), &code);
        events::Taken {
            program,
            center,
            code_hash,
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

    /// The vaccine was there: the code closes and nothing is paid.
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

    /// The caregiver came for nothing. The refund opens for 7 days and the
    /// vaccine becomes absent for everyone, in the same step.
    pub fn mark_wasted_trip(
        env: Env,
        program: u32,
        center: Address,
        code_hash: BytesN<32>,
    ) -> Result<(), Error> {
        let mut code = open_code(&env, program, &center, &code_hash)?;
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
        }
        .publish(&env);
        announce(&env, program, center, code.vaccine, false);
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

fn announce(env: &Env, program: u32, center: Address, vaccine: Symbol, available: bool) {
    let key = Key::Announcement(program, center.clone(), vaccine.clone());
    let at = match storage::announcement(env, program, &center, &vaccine) {
        // A stockout is dated from its first day.
        Some(last) if !last.available && !available => last.at,
        _ => env.ledger().timestamp(),
    };
    storage::put(env, &key, &Announcement { available, at });
    events::StockChanged {
        program,
        center,
        vaccine,
        available,
    }
    .publish(env);
}

#[cfg(test)]
mod test;
