use soroban_sdk::{contracterror, contracttype, Address, String, Symbol, Vec};

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NotFound = 1,
    NotApproved = 2,
    InvalidAmount = 3,
    NotAvailable = 4,
    CapReached = 5,
    InsufficientFunds = 6,
    CodeTaken = 7,
    WrongState = 8,
    Expired = 9,
    NotExpired = 10,
    /// The clinic does not give this vaccine.
    NotOffered = 11,
    /// Wrong number of children, or a list of vaccines that makes no sense.
    InvalidRequest = 12,
}

/// What a caregiver sees for one vaccine at one clinic.
#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Stock {
    Available,
    Absent,
    /// Never announced, or announced 24 hours ago or more.
    Unconfirmed,
    /// Not given by this clinic, so nobody should wait for it.
    NotOffered,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Program {
    pub admin: Address,
    pub token: Address,
    /// Fixed refund for one wasted trip.
    pub amount: i128,
    /// Codes one clinic can give per UTC day.
    pub daily_cap: u32,
}

/// A clinic. Suspended, it makes no new promise but settles the ones it made.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Center {
    pub name: String,
    pub active: bool,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct StockView {
    pub state: Stock,
    /// Last announcement, or the first day of the stockout when absent.
    /// 0 if never announced.
    pub since: u64,
}

/// Last announcement made by a clinic for a vaccine.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Announcement {
    pub available: bool,
    pub at: u64,
}

#[contracttype]
#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub struct Funds {
    pub balance: i128,
    /// Part of the balance already promised to codes in progress.
    pub reserved: i128,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum CodeState {
    /// Taken before the trip.
    Reserved,
    /// The child was vaccinated: nothing to pay.
    Vaccinated,
    /// The trip was wasted: a pay point can refund it.
    Claimable,
    Paid,
    Expired,
}

/// A guarantee code for one family trip: one fare, so one refund, however many
/// children travel. It is linked to a clinic and vaccines, never to a person.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Code {
    pub center: Address,
    pub vaccines: Vec<Symbol>,
    pub children: u32,
    pub state: CodeState,
    pub deadline: u64,
}

/// How many of a clinic's announcements held when a caregiver came.
#[contracttype]
#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub struct Record {
    pub kept: u32,
    pub broken: u32,
}
