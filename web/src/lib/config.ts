/** Public testnet values. There is no secret in this file. */
const DEPLOYED = 'CDKV5VVLPYERFEO7WVHCNHX5JWADJQOMUPFGPL5JFF26YBWQNBXXXXPO'
/** Automated tests can point at a contract deployed for them. */
export const CONTRACT_ID: string = import.meta.env?.VITE_CONTRACT_ID || globalThis.process?.env?.VITE_CONTRACT_ID || DEPLOYED
/** Native test XLM. */
export const TOKEN_ID = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC'
export const RPC_URL = 'https://soroban-testnet.stellar.org'
export const FRIENDBOT_URL = 'https://friendbot.stellar.org'
export const PASSPHRASE = 'Test SDF Network ; September 2015'
