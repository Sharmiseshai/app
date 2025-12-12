// Permit2 Types for EIP-712 signatures

export interface PermitDetails {
  token: string;      // ERC20 token address
  amount: bigint;     // Maximum amount allowed to spend (uint160)
  expiration: bigint; // Unix timestamp when the permit expires (uint48)
  nonce: bigint;      // Unique nonce for replay protection (uint48)
}

export interface PermitSingle {
  details: PermitDetails;
  spender: string;    // Address allowed to spend the tokens
  sigDeadline: bigint; // Signature deadline
}

export interface PermitBatch {
  details: PermitDetails[];
  spender: string;
  sigDeadline: bigint;
}

export interface PermitTransferFrom {
  permitted: {
    token: string;
    amount: bigint;
  };
  nonce: bigint;
  deadline: bigint;
}

export interface PermitTransferFromBatch {
  permitted: {
    token: string;
    amount: bigint;
  }[];
  nonce: bigint;
  deadline: bigint;
}

export interface SignatureTransferDetails {
  to: string;
  requestedAmount: bigint;
}

// EIP-712 typed data structures
export const PERMIT_DETAILS_TYPE = {
  PermitDetails: [
    { name: "token", type: "address" },
    { name: "amount", type: "uint160" },
    { name: "expiration", type: "uint48" },
    { name: "nonce", type: "uint48" },
  ],
};

export const PERMIT_SINGLE_TYPE = {
  PermitSingle: [
    { name: "details", type: "PermitDetails" },
    { name: "spender", type: "address" },
    { name: "sigDeadline", type: "uint256" },
  ],
  ...PERMIT_DETAILS_TYPE,
};

export const PERMIT_BATCH_TYPE = {
  PermitBatch: [
    { name: "details", type: "PermitDetails[]" },
    { name: "spender", type: "address" },
    { name: "sigDeadline", type: "uint256" },
  ],
  ...PERMIT_DETAILS_TYPE,
};

export const PERMIT_TRANSFER_FROM_TYPE = {
  PermitTransferFrom: [
    { name: "permitted", type: "TokenPermissions" },
    { name: "spender", type: "address" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  TokenPermissions: [
    { name: "token", type: "address" },
    { name: "amount", type: "uint256" },
  ],
};

export const PERMIT_BATCH_TRANSFER_FROM_TYPE = {
  PermitBatchTransferFrom: [
    { name: "permitted", type: "TokenPermissions[]" },
    { name: "spender", type: "address" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  TokenPermissions: [
    { name: "token", type: "address" },
    { name: "amount", type: "uint256" },
  ],
};
