#![no_std]
mod storage;
mod types;
pub use types::*;

use soroban_sdk::{contract, contractimpl, Address, Env, String, Symbol};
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
}

#[cfg(test)]
mod test;
