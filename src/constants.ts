// Permit2 is deployed at the same address across all chains
export const PERMIT2_ADDRESS = "0x000000000022D473030F116dDEE9F6B43aC78BA3";

// Base Testnet (Sepolia) Chain ID
export const BASE_SEPOLIA_CHAIN_ID = 84532;

// EIP-712 Domain for Permit2
export const PERMIT2_DOMAIN_NAME = "Permit2";

// Type hashes for Permit2
export const PERMIT_SINGLE_TYPEHASH = "PermitSingle(PermitDetails details,address spender,uint256 sigDeadline)PermitDetails(address token,uint160 amount,uint48 expiration,uint48 nonce)";
export const PERMIT_BATCH_TYPEHASH = "PermitBatch(PermitDetails[] details,address spender,uint256 sigDeadline)PermitDetails(address token,uint160 amount,uint48 expiration,uint48 nonce)";
export const PERMIT_DETAILS_TYPEHASH = "PermitDetails(address token,uint160 amount,uint48 expiration,uint48 nonce)";

// Maximum uint160 value for unlimited approval
export const MAX_UINT160 = BigInt("0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF");
export const MAX_UINT48 = BigInt("0xFFFFFFFFFFFF");

// Default expiration: 30 days from now
export const DEFAULT_EXPIRATION_DAYS = 30;
