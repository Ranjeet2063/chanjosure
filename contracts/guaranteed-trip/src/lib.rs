#![no_std]
mod storage;
mod types;
pub use types::*;

use soroban_sdk::{
    contract, contractimpl, token::TokenClient, Address, BytesN, Env, String, Symbol,
};
use storage::Key;

/// An announcement, like a code, is good for 24 hours.
const DAY: u64 = 86_400;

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

    /// The clinic's morning announcement for one vaccine.
    pub fn confirm(
        env: Env,
        program: u32,
        center: Address,
        vaccine: Symbol,
        available: bool,
    ) -> Result<(), Error> {
        storage::require_center(&env, program, &center)?;
        let at = env.ledger().timestamp();
        let key = Key::Announcement(program, center, vaccine);
        storage::put(&env, &key, &Announcement { available, at });
        Ok(())
    }

    pub fn stock(env: Env, program: u32, center: Address, vaccine: Symbol) -> Stock {
        match storage::announcement(&env, program, &center, &vaccine) {
            Some(a) if env.ledger().timestamp() < a.at + DAY => {
                if a.available {
                    Stock::Available
                } else {
                    Stock::Absent
                }
            }
            _ => Stock::Unconfirmed,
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
        if Self::stock(env.clone(), program, center.clone(), vaccine.clone()) != Stock::Available {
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
            center,
            vaccine,
            state: CodeState::Reserved,
            deadline: now + DAY,
        };
        storage::put(&env, &Key::Code(program, code_hash), &code);
        Ok(())
    }

    pub fn funds(env: Env, program: u32) -> Result<Funds, Error> {
        storage::program(&env, program)?;
        Ok(storage::funds(&env, program))
    }

    pub fn code(env: Env, program: u32, code_hash: BytesN<32>) -> Result<Code, Error> {
        storage::code(&env, program, &code_hash)
    }
}

#[cfg(test)]
mod test;
