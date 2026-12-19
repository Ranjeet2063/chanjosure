use soroban_sdk::{contractevent, Address, BytesN, String, Symbol, Vec};

#[contractevent(topics = ["opened"])]
pub struct Opened {
    #[topic]
    pub program: u32,
    #[topic]
    pub admin: Address,
    pub amount: i128,
    pub daily_cap: u32,
}

/// A clinic or pay point was approved, suspended or restored by the donor.
#[contractevent(topics = ["center"])]
pub struct CenterChanged {
    #[topic]
    pub program: u32,
    #[topic]
    pub center: Address,
    pub name: String,
    pub active: bool,
}

#[contractevent(topics = ["agent"])]
pub struct AgentChanged {
    #[topic]
    pub program: u32,
    #[topic]
    pub agent: Address,
    pub active: bool,
}

#[contractevent(topics = ["cap"])]
pub struct CapChanged {
    #[topic]
    pub program: u32,
    pub daily_cap: u32,
}

#[contractevent(topics = ["funded"])]
pub struct Funded {
    #[topic]
    pub program: u32,
    #[topic]
    pub from: Address,
    pub amount: i128,
}

/// The vaccines a clinic gives in its area.
#[contractevent(topics = ["offered"])]
pub struct OfferedChanged {
    #[topic]
    pub program: u32,
    #[topic]
    pub center: Address,
    pub vaccines: Vec<Symbol>,
}

/// A clinic announced a vaccine as available or absent.
#[contractevent(topics = ["stock"])]
pub struct StockChanged {
    #[topic]
    pub program: u32,
    #[topic]
    pub center: Address,
    pub vaccine: Symbol,
    pub available: bool,
}

#[contractevent(topics = ["taken"])]
pub struct Taken {
    #[topic]
    pub program: u32,
    #[topic]
    pub center: Address,
    pub code_hash: BytesN<32>,
    pub vaccines: Vec<Symbol>,
    pub children: u32,
}

#[contractevent(topics = ["kept"])]
pub struct Kept {
    #[topic]
    pub program: u32,
    #[topic]
    pub center: Address,
    pub code_hash: BytesN<32>,
}

#[contractevent(topics = ["wasted"])]
pub struct Wasted {
    #[topic]
    pub program: u32,
    #[topic]
    pub center: Address,
    pub code_hash: BytesN<32>,
    pub missing: Vec<Symbol>,
}

#[contractevent(topics = ["paid"])]
pub struct Paid {
    #[topic]
    pub program: u32,
    #[topic]
    pub agent: Address,
    pub code_hash: BytesN<32>,
    pub amount: i128,
}

#[contractevent(topics = ["expired"])]
pub struct CodeExpired {
    #[topic]
    pub program: u32,
    pub code_hash: BytesN<32>,
}
