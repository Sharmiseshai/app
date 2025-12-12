// Main exports for Permit2 Signatures library
export { Permit2Signer, formatPermit, parseSignature } from "./permit2-signer.js";
export type { SignedPermit, SignedPermitTransfer, Permit2SignerConfig } from "./permit2-signer.js";

export {
  PERMIT2_ADDRESS,
  BASE_SEPOLIA_CHAIN_ID,
  PERMIT2_DOMAIN_NAME,
  MAX_UINT160,
  MAX_UINT48,
  DEFAULT_EXPIRATION_DAYS,
} from "./constants.js";

export type {
  PermitDetails,
  PermitSingle,
  PermitBatch,
  PermitTransferFrom,
  PermitTransferFromBatch,
  SignatureTransferDetails,
} from "./types.js";

export {
  PERMIT_DETAILS_TYPE,
  PERMIT_SINGLE_TYPE,
  PERMIT_BATCH_TYPE,
  PERMIT_TRANSFER_FROM_TYPE,
  PERMIT_BATCH_TRANSFER_FROM_TYPE,
} from "./types.js";

export { PERMIT2_ABI } from "./abi/permit2.js";
export { ERC20_ABI } from "./abi/erc20.js";
