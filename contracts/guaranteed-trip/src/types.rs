use soroban_sdk::{contracterror, contracttype, Address};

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
}

/// What a caregiver sees for one vaccine at one clinic.
#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Stock {
    Available,
    Absent,
    /// Never announced, or announced 24 hours ago or more.
    Unconfirmed,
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

/// Last announcement made by a clinic for a vaccine.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Announcement {
    pub available: bool,
    pub at: u64,
}
