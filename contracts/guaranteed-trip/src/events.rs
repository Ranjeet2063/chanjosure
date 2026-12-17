use soroban_sdk::{contractevent, Address, BytesN, Symbol};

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
