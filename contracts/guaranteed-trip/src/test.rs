extern crate std;
use super::*;
use soroban_sdk::{
    symbol_short,
    testutils::{Address as _, Ledger},
    Address, Env, String, Symbol,
};

const MEASLES: Symbol = symbol_short!("measles");
const START: u64 = 1_797_552_000; // 2026-12-18 00:00 UTC

struct Setup {
    env: Env,
    client: GuaranteedTripClient<'static>,
    program: u32,
    admin: Address,
    token: Address,
    center: Address,
    agent: Address,
}

fn setup() -> Setup {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(START);
    let client = GuaranteedTripClient::new(&env, &env.register(GuaranteedTrip, ()));
    let admin = Address::generate(&env);
    let token = env
        .register_stellar_asset_contract_v2(Address::generate(&env))
        .address();
    let center = Address::generate(&env);
    let agent = Address::generate(&env);
    let program = client.create_program(&admin, &token, &10, &2);
    client.add_center(&program, &center, &String::from_str(&env, "Demo clinic"));
    client.add_agent(&program, &agent);
    Setup {
        env,
        client,
        program,
        admin,
        token,
        center,
        agent,
    }
}

impl Setup {
    fn announce(&self, available: bool) {
        self.client
            .confirm(&self.program, &self.center, &MEASLES, &available);
    }
    fn stock(&self) -> Stock {
        self.client.stock(&self.program, &self.center, &MEASLES)
    }
    fn advance(&self, seconds: u64) {
        let now = self.env.ledger().timestamp();
        self.env.ledger().set_timestamp(now + seconds);
    }
}

#[test]
fn create_program_rejects_zero_amount() {
    let s = setup();
    let result = s.client.try_create_program(&s.admin, &s.token, &0, &2);
    assert_eq!(result, Err(Ok(Error::InvalidAmount)));
}

#[test]
fn each_program_gets_its_own_number() {
    let s = setup();
    assert_ne!(
        s.client.create_program(&s.admin, &s.token, &10, &2),
        s.program
    );
}

#[test]
fn cannot_add_to_missing_program() {
    let s = setup();
    let name = String::from_str(&s.env, "Ghost");
    assert_eq!(
        s.client.try_add_center(&999, &s.center, &name),
        Err(Ok(Error::NotFound))
    );
    assert_eq!(
        s.client.try_add_agent(&999, &s.agent),
        Err(Ok(Error::NotFound))
    );
}

#[test]
fn unapproved_center_cannot_confirm() {
    let s = setup();
    let stranger = Address::generate(&s.env);
    let result = s.client.try_confirm(&s.program, &stranger, &MEASLES, &true);
    assert_eq!(result, Err(Ok(Error::NotApproved)));
}

#[test]
fn confirmed_vaccine_is_available() {
    let s = setup();
    s.announce(true);
    assert_eq!(s.stock(), Stock::Available);
}

#[test]
fn absent_vaccine_is_absent() {
    let s = setup();
    s.announce(true);
    s.announce(false);
    assert_eq!(s.stock(), Stock::Absent);
}

#[test]
fn never_confirmed_is_unconfirmed() {
    assert_eq!(setup().stock(), Stock::Unconfirmed);
}

#[test]
fn stock_at_86399s_available_at_86400s_unconfirmed() {
    let s = setup();
    s.announce(true);
    s.advance(86_399);
    assert_eq!(s.stock(), Stock::Available);
    s.advance(1);
    assert_eq!(s.stock(), Stock::Unconfirmed);
}

#[test]
fn add_center_requires_admin_auth() {
    let s = setup();
    s.client.add_center(
        &s.program,
        &s.center,
        &String::from_str(&s.env, "Demo clinic"),
    );
    assert_eq!(s.env.auths()[0].0, s.admin);
}

#[test]
fn confirm_requires_center_auth() {
    let s = setup();
    s.announce(true);
    assert_eq!(s.env.auths()[0].0, s.center);
}
