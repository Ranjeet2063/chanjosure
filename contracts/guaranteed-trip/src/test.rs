extern crate std;
use super::*;
use soroban_sdk::{
    symbol_short,
    testutils::{Address as _, Events as _, Ledger},
    token::{StellarAssetClient, TokenClient},
    vec, Address, Bytes, BytesN, Env, String, Symbol, Vec,
};

const MEASLES: Symbol = symbol_short!("measles");
const BCG: Symbol = symbol_short!("bcg");
const MALARIA: Symbol = symbol_short!("malaria");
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
    client.set_offered(&program, &center, &vec![&env, BCG, MEASLES]);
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
    fn none(&self) -> Vec<Symbol> {
        Vec::new(&self.env)
    }
    fn only(&self, vaccine: Symbol) -> Vec<Symbol> {
        vec![&self.env, vaccine]
    }
    fn both(&self) -> Vec<Symbol> {
        vec![&self.env, BCG, MEASLES]
    }
    fn ask(&self, vaccines: &Vec<Symbol>, children: u32, n: u8) -> Result<(), Error> {
        match self.client.try_take_code(
            &self.program,
            &self.center,
            vaccines,
            &children,
            &self.hash(n),
        ) {
            Ok(_) => Ok(()),
            Err(e) => Err(e.unwrap()),
        }
    }
    fn announce(&self, available: bool) {
        let (here, gone) = if available {
            (self.only(MEASLES), self.none())
        } else {
            (self.none(), self.only(MEASLES))
        };
        self.client
            .announce(&self.program, &self.center, &here, &gone);
    }
    fn stock(&self) -> Stock {
        self.view().state
    }
    fn view(&self) -> StockView {
        self.client.stock(&self.program, &self.center, &MEASLES)
    }
    fn fund(&self, amount: i128) {
        let donor = Address::generate(&self.env);
        StellarAssetClient::new(&self.env, &self.token).mint(&donor, &amount);
        self.client.fund(&self.program, &donor, &amount);
    }
    fn hash(&self, n: u8) -> BytesN<32> {
        BytesN::from_array(&self.env, &[n; 32])
    }
    fn take(&self, n: u8) -> Result<(), Error> {
        self.ask(&self.only(MEASLES), 1, n)
    }
    fn funds(&self) -> (i128, i128) {
        let f = self.client.funds(&self.program);
        (f.balance, f.reserved)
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
    let result = s
        .client
        .try_announce(&s.program, &stranger, &s.only(MEASLES), &s.none());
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

#[test]
fn fund_moves_tokens() {
    let s = setup();
    let donor = Address::generate(&s.env);
    StellarAssetClient::new(&s.env, &s.token).mint(&donor, &150);
    s.client.fund(&s.program, &donor, &100);
    let token = TokenClient::new(&s.env, &s.token);
    assert_eq!(token.balance(&donor), 50);
    assert_eq!(token.balance(&s.client.address), 100);
    assert_eq!(s.funds(), (100, 0));
}

#[test]
fn fund_rejects_zero() {
    let s = setup();
    assert_eq!(
        s.client.try_fund(&s.program, &s.admin, &0),
        Err(Ok(Error::InvalidAmount))
    );
}

#[test]
fn take_code_reserves_amount() {
    let s = setup();
    s.fund(100);
    s.announce(true);
    assert_eq!(s.take(1), Ok(()));
    assert_eq!(s.funds(), (100, 10));
    let code = s.client.code(&s.program, &s.hash(1));
    assert_eq!(code.state, CodeState::Reserved);
    assert_eq!(code.center, s.center);
    assert_eq!(code.deadline, START + 86_400);
}

#[test]
fn caregiver_signs_nothing() {
    let s = setup();
    s.fund(100);
    s.announce(true);
    assert_eq!(s.take(1), Ok(()));
    assert!(s.env.auths().is_empty());
}

#[test]
fn no_code_when_absent() {
    let s = setup();
    s.fund(100);
    s.announce(false);
    assert_eq!(s.take(1), Err(Error::NotAvailable));
}

#[test]
fn no_code_when_unconfirmed() {
    let s = setup();
    s.fund(100);
    assert_eq!(s.take(1), Err(Error::NotAvailable));
}

#[test]
fn third_code_same_day_hits_cap() {
    let s = setup();
    s.fund(100);
    s.announce(true);
    assert_eq!(s.take(1), Ok(()));
    assert_eq!(s.take(2), Ok(()));
    assert_eq!(s.take(3), Err(Error::CapReached));
}

#[test]
fn cap_resets_next_utc_day() {
    let s = setup();
    s.fund(100);
    s.announce(true);
    assert_eq!((s.take(1), s.take(2)), (Ok(()), Ok(())));
    s.advance(86_400);
    s.announce(true);
    assert_eq!(s.take(3), Ok(()));
}

#[test]
fn no_code_beyond_free_funds() {
    let s = setup();
    s.fund(15);
    s.announce(true);
    assert_eq!(s.take(1), Ok(()));
    assert_eq!(s.take(2), Err(Error::InsufficientFunds));
}

#[test]
fn same_hash_twice_rejected() {
    let s = setup();
    s.fund(100);
    s.announce(true);
    assert_eq!(s.take(1), Ok(()));
    let first = s.client.code(&s.program, &s.hash(1));
    s.advance(60);
    assert_eq!(s.take(1), Err(Error::CodeTaken));
    assert_eq!(s.client.code(&s.program, &s.hash(1)), first);
    assert_eq!(s.funds(), (100, 10));
}

#[test]
fn programs_do_not_share_funds() {
    let s = setup();
    s.fund(100);
    let other = s.client.create_program(&s.admin, &s.token, &10, &2);
    s.client
        .add_center(&other, &s.center, &String::from_str(&s.env, "Demo clinic"));
    s.client.set_offered(&other, &s.center, &s.both());
    s.client
        .announce(&other, &s.center, &s.only(MEASLES), &s.none());
    let result = s
        .client
        .try_take_code(&other, &s.center, &s.only(MEASLES), &1, &s.hash(1));
    assert_eq!(result, Err(Ok(Error::InsufficientFunds)));
}

const DAY_S: u64 = 86_400;

/// A funded program where code "7K3QX9MZ4T" was taken this morning.
struct Trip {
    s: Setup,
    code: Bytes,
    hash: BytesN<32>,
}

fn trip() -> Trip {
    let s = setup();
    s.fund(100);
    s.announce(true);
    let code = Bytes::from_slice(&s.env, b"7K3QX9MZ4T");
    let hash = s.env.crypto().sha256(&code).to_bytes();
    s.client
        .take_code(&s.program, &s.center, &s.only(MEASLES), &1, &hash);
    Trip { s, code, hash }
}

impl Trip {
    fn vaccinated(&self) {
        self.s
            .client
            .mark_vaccinated(&self.s.program, &self.s.center, &self.hash);
    }
    fn wasted(&self) {
        self.s.client.mark_wasted_trip(
            &self.s.program,
            &self.s.center,
            &self.hash,
            &self.s.only(MEASLES),
        );
    }
    fn redeem(&self) -> Result<i128, Error> {
        match self
            .s
            .client
            .try_redeem(&self.s.program, &self.s.agent, &self.code)
        {
            Ok(v) => Ok(v.unwrap()),
            Err(e) => Err(e.unwrap()),
        }
    }
    fn expire(&self) -> Result<(), Error> {
        match self.s.client.try_expire(&self.s.program, &self.hash) {
            Ok(_) => Ok(()),
            Err(e) => Err(e.unwrap()),
        }
    }
    fn state(&self) -> CodeState {
        self.s.client.code(&self.s.program, &self.hash).state
    }
    fn record(&self) -> (u32, u32) {
        let r = self.s.client.record(&self.s.program, &self.s.center);
        (r.kept, r.broken)
    }
}

#[test]
fn vaccinated_releases_reserve() {
    let t = trip();
    t.vaccinated();
    assert_eq!(t.s.funds(), (100, 0));
    assert_eq!(t.record(), (1, 0));
    assert_eq!(t.state(), CodeState::Vaccinated);
    assert_eq!(t.redeem(), Err(Error::WrongState));
}

#[test]
fn wasted_trip_sets_stock_absent() {
    let t = trip();
    t.wasted();
    assert_eq!(t.s.stock(), Stock::Absent);
    assert_eq!(t.record(), (0, 1));
    assert_eq!(t.s.funds(), (100, 10));
}

#[test]
fn code_taken_before_absent_still_pays() {
    let t = trip();
    t.s.announce(false);
    t.wasted();
    assert_eq!(t.redeem(), Ok(10));
}

#[test]
fn redeem_pays_agent_once() {
    let t = trip();
    t.wasted();
    assert_eq!(t.redeem(), Ok(10));
    assert_eq!(t.redeem(), Err(Error::WrongState));
    assert_eq!(
        TokenClient::new(&t.s.env, &t.s.token).balance(&t.s.agent),
        10
    );
    assert_eq!(t.s.funds(), (90, 0));
    assert_eq!(t.state(), CodeState::Paid);
}

#[test]
fn cannot_mark_twice() {
    let t = trip();
    t.vaccinated();
    let again =
        t.s.client
            .try_mark_wasted_trip(&t.s.program, &t.s.center, &t.hash, &t.s.only(MEASLES));
    assert_eq!(again, Err(Ok(Error::WrongState)));
    assert_eq!(t.record(), (1, 0));
}

#[test]
fn cannot_redeem_reserved_code() {
    assert_eq!(trip().redeem(), Err(Error::WrongState));
}

#[test]
fn unknown_code_is_not_found() {
    let t = trip();
    let wrong = Bytes::from_slice(&t.s.env, b"0000000000");
    let result = t.s.client.try_redeem(&t.s.program, &t.s.agent, &wrong);
    assert_eq!(result, Err(Ok(Error::NotFound)));
}

#[test]
fn unapproved_agent_rejected() {
    let t = trip();
    t.wasted();
    let stranger = Address::generate(&t.s.env);
    let result = t.s.client.try_redeem(&t.s.program, &stranger, &t.code);
    assert_eq!(result, Err(Ok(Error::NotApproved)));
}

#[test]
fn other_center_cannot_mark() {
    let t = trip();
    let other = Address::generate(&t.s.env);
    let name = String::from_str(&t.s.env, "Other clinic");
    t.s.client.add_center(&t.s.program, &other, &name);
    let wasted =
        t.s.client
            .try_mark_wasted_trip(&t.s.program, &other, &t.hash, &t.s.only(MEASLES));
    let vaccinated =
        t.s.client
            .try_mark_vaccinated(&t.s.program, &other, &t.hash);
    assert_eq!(wasted, Err(Ok(Error::NotApproved)));
    assert_eq!(vaccinated, Err(Ok(Error::NotApproved)));
}

#[test]
fn mark_after_24h_rejected() {
    let t = trip();
    t.s.advance(DAY_S);
    let result =
        t.s.client
            .try_mark_wasted_trip(&t.s.program, &t.s.center, &t.hash, &t.s.only(MEASLES));
    assert_eq!(result, Err(Ok(Error::Expired)));
}

#[test]
fn redeem_after_7_days_rejected() {
    let t = trip();
    t.wasted();
    t.s.advance(7 * DAY_S);
    assert_eq!(t.redeem(), Err(Error::Expired));
}

#[test]
fn redeem_just_before_7_days_pays() {
    let t = trip();
    t.wasted();
    t.s.advance(7 * DAY_S - 1);
    assert_eq!(t.redeem(), Ok(10));
}

#[test]
fn expire_before_deadline_rejected() {
    let t = trip();
    t.s.advance(DAY_S - 1);
    assert_eq!(t.expire(), Err(Error::NotExpired));
}

#[test]
fn expire_releases_reserve_once() {
    let t = trip();
    t.s.advance(DAY_S);
    assert_eq!(t.expire(), Ok(()));
    assert_eq!(t.s.funds(), (100, 0));
    assert_eq!(t.state(), CodeState::Expired);
    assert_eq!(t.expire(), Err(Error::WrongState));
}

#[test]
fn unclaimed_refund_expires_after_7_days() {
    let t = trip();
    t.wasted();
    t.s.advance(7 * DAY_S);
    assert_eq!(t.expire(), Ok(()));
    assert_eq!(t.s.funds(), (100, 0));
}

#[test]
fn every_step_is_visible_on_chain() {
    let t = trip();
    let count = || {
        t.s.env
            .events()
            .all()
            .filter_by_contract(&t.s.client.address)
            .events()
            .len()
    };
    assert_eq!(count(), 1); // taken
    t.wasted();
    assert_eq!(count(), 2); // wasted, then stock
    t.redeem().unwrap();
    assert_eq!(count(), 1); // paid
    t.s.announce(true);
    assert_eq!(count(), 1); // stock
}

#[test]
fn marking_and_paying_need_the_right_signature() {
    let t = trip();
    t.wasted();
    assert_eq!(t.s.env.auths()[0].0, t.s.center);
    t.redeem().unwrap();
    assert_eq!(t.s.env.auths()[0].0, t.s.agent);
}

#[test]
fn absent_lasts_until_the_vaccine_is_back() {
    let s = setup();
    s.announce(false);
    s.advance(48 * DAY_S);
    assert_eq!(s.stock(), Stock::Absent);
    s.announce(true);
    assert_eq!(s.stock(), Stock::Available);
}

#[test]
fn stockout_length_counts_from_its_first_day() {
    let s = setup();
    s.announce(false);
    s.advance(21 * DAY_S);
    s.announce(false);
    assert_eq!(s.view().since, START);
    s.announce(true);
    s.advance(DAY_S);
    s.announce(false);
    assert_eq!(s.view().since, START + 22 * DAY_S);
}

#[test]
fn second_wasted_trip_does_not_restart_the_stockout() {
    let t = trip();
    let code = t.s.hash(9);
    t.s.client
        .take_code(&t.s.program, &t.s.center, &t.s.only(MEASLES), &1, &code);
    t.wasted();
    let since = t.s.view().since;
    t.s.advance(3_600);
    t.s.client
        .mark_wasted_trip(&t.s.program, &t.s.center, &code, &t.s.only(MEASLES));
    assert_eq!(t.s.view().since, since);
}

#[test]
fn never_announced_has_no_date() {
    assert_eq!(
        setup().view(),
        StockView {
            state: Stock::Unconfirmed,
            since: 0
        }
    );
}

#[test]
fn a_clinic_lists_only_the_vaccines_of_its_area() {
    let s = setup();
    assert_eq!(s.client.offered(&s.program, &s.center), s.both());
    assert_eq!(
        s.client.stock(&s.program, &s.center, &MALARIA).state,
        Stock::NotOffered
    );
    let result = s
        .client
        .try_announce(&s.program, &s.center, &s.only(MALARIA), &s.none());
    assert_eq!(result, Err(Ok(Error::NotOffered)));
}

#[test]
fn one_signature_announces_the_whole_day() {
    let s = setup();
    s.client
        .announce(&s.program, &s.center, &s.only(BCG), &s.only(MEASLES));
    assert_eq!(s.env.auths().len(), 1);
    assert_eq!(
        s.client.stock(&s.program, &s.center, &BCG).state,
        Stock::Available
    );
    assert_eq!(s.stock(), Stock::Absent);
}

#[test]
fn removing_a_vaccine_does_not_erase_its_stockout() {
    let s = setup();
    s.announce(false);
    s.advance(DAY_S);
    s.client.set_offered(&s.program, &s.center, &s.only(BCG));
    assert_eq!(s.stock(), Stock::NotOffered);
    s.client.set_offered(&s.program, &s.center, &s.both());
    assert_eq!(s.view().since, START);
}

#[test]
fn a_family_takes_one_code_and_gets_one_refund() {
    let s = setup();
    s.fund(100);
    s.client
        .announce(&s.program, &s.center, &s.both(), &s.none());
    assert_eq!(s.ask(&s.both(), 3, 1), Ok(()));
    assert_eq!(s.funds(), (100, 10));
    let code = s.client.code(&s.program, &s.hash(1));
    assert_eq!((code.children, code.vaccines), (3, s.both()));
}

#[test]
fn a_code_covers_one_to_five_children() {
    let s = setup();
    s.fund(100);
    s.announce(true);
    let measles = s.only(MEASLES);
    assert_eq!(s.ask(&measles, 0, 1), Err(Error::InvalidRequest));
    assert_eq!(s.ask(&measles, 6, 1), Err(Error::InvalidRequest));
    assert_eq!(s.ask(&measles, 5, 1), Ok(()));
}

#[test]
fn a_code_needs_vaccines_that_are_all_there() {
    let s = setup();
    s.fund(100);
    s.announce(true);
    assert_eq!(s.ask(&s.none(), 1, 1), Err(Error::InvalidRequest));
    assert_eq!(s.ask(&s.both(), 1, 1), Err(Error::NotAvailable));
    assert_eq!(s.ask(&s.only(MALARIA), 1, 1), Err(Error::NotAvailable));
    assert_eq!(s.funds(), (100, 0));
}

#[test]
fn only_the_missing_vaccine_becomes_absent() {
    let s = setup();
    s.fund(100);
    s.client
        .announce(&s.program, &s.center, &s.both(), &s.none());
    assert_eq!(s.ask(&s.both(), 2, 1), Ok(()));
    s.client
        .mark_wasted_trip(&s.program, &s.center, &s.hash(1), &s.only(BCG));
    assert_eq!(
        s.client.stock(&s.program, &s.center, &BCG).state,
        Stock::Absent
    );
    assert_eq!(s.stock(), Stock::Available);
    assert_eq!(
        s.client.code(&s.program, &s.hash(1)).state,
        CodeState::Claimable
    );
}

#[test]
fn a_refund_names_a_vaccine_promised_on_the_code() {
    let t = trip();
    for missing in [t.s.none(), t.s.only(BCG), t.s.both()] {
        let result =
            t.s.client
                .try_mark_wasted_trip(&t.s.program, &t.s.center, &t.hash, &missing);
        assert_eq!(result, Err(Ok(Error::InvalidRequest)));
    }
    assert_eq!(t.state(), CodeState::Reserved);
}

#[test]
fn a_suspended_clinic_promises_nothing_new_but_settles_what_it_promised() {
    let t = trip();
    t.s.client
        .set_center_active(&t.s.program, &t.s.center, &false);
    assert_eq!(t.s.env.auths()[0].0, t.s.admin);
    assert_eq!(t.s.stock(), Stock::Unconfirmed);
    assert_eq!(t.s.take(2), Err(Error::NotApproved));
    let announce =
        t.s.client
            .try_announce(&t.s.program, &t.s.center, &t.s.only(MEASLES), &t.s.none());
    assert_eq!(announce, Err(Ok(Error::NotApproved)));
    t.wasted();
    assert_eq!(t.redeem(), Ok(10));
    t.s.client
        .set_center_active(&t.s.program, &t.s.center, &true);
    t.s.announce(true);
    assert_eq!(t.s.take(2), Ok(()));
}

#[test]
fn a_suspended_agent_is_not_paid_but_another_agent_can_pay() {
    let t = trip();
    t.wasted();
    let agent = t.s.agent.clone();
    t.s.client.set_agent_active(&t.s.program, &agent, &false);
    assert_eq!(t.s.env.auths()[0].0, t.s.admin);
    assert!(!t.s.client.agent_active(&t.s.program, &agent));
    assert_eq!(t.redeem(), Err(Error::NotApproved));
    let other = Address::generate(&t.s.env);
    t.s.client.add_agent(&t.s.program, &other);
    assert_eq!(t.s.client.redeem(&t.s.program, &other, &t.code), 10);
}

#[test]
fn only_approved_members_can_be_suspended() {
    let s = setup();
    let stranger = Address::generate(&s.env);
    assert_eq!(
        s.client.try_set_center_active(&s.program, &stranger, &true),
        Err(Ok(Error::NotFound))
    );
    assert_eq!(
        s.client.try_set_agent_active(&s.program, &stranger, &true),
        Err(Ok(Error::NotFound))
    );
}

#[test]
fn the_donor_changes_the_daily_limit() {
    let s = setup();
    s.fund(100);
    s.announce(true);
    s.client.set_daily_cap(&s.program, &1);
    assert_eq!(s.env.auths()[0].0, s.admin);
    assert_eq!(s.client.program(&s.program).daily_cap, 1);
    assert_eq!(s.take(1), Ok(()));
    assert_eq!(s.take(2), Err(Error::CapReached));
}
