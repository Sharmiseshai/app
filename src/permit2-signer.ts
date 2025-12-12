import { ethers, TypedDataDomain, TypedDataField } from "ethers";
import {
  PERMIT2_ADDRESS,
  BASE_SEPOLIA_CHAIN_ID,
  PERMIT2_DOMAIN_NAME,
  MAX_UINT160,
  DEFAULT_EXPIRATION_DAYS,
} from "./constants.js";
import {
  PermitDetails,
  PermitSingle,
  PermitBatch,
  PermitTransferFrom,
  PERMIT_SINGLE_TYPE,
  PERMIT_BATCH_TYPE,
  PERMIT_TRANSFER_FROM_TYPE,
  PERMIT_BATCH_TRANSFER_FROM_TYPE,
} from "./types.js";
import { PERMIT2_ABI } from "./abi/permit2.js";

export interface Permit2SignerConfig {
  chainId?: number;
  permit2Address?: string;
}

export interface SignedPermit {
  permit: PermitSingle | PermitBatch;
  signature: string;
}

export interface SignedPermitTransfer {
  permit: PermitTransferFrom & { spender: string };
  signature: string;
}

/**
 * Permit2Signer - Generate Permit2 signatures for ERC20 token approvals
 */
export class Permit2Signer {
  private signer: ethers.Signer;
  private chainId: number;
  private permit2Address: string;
  private domain: TypedDataDomain;

  constructor(signer: ethers.Signer, config?: Permit2SignerConfig) {
    this.signer = signer;
    this.chainId = config?.chainId ?? BASE_SEPOLIA_CHAIN_ID;
    this.permit2Address = config?.permit2Address ?? PERMIT2_ADDRESS;
    this.domain = {
      name: PERMIT2_DOMAIN_NAME,
      chainId: this.chainId,
      verifyingContract: this.permit2Address,
    };
  }

  /**
   * Get the current nonce for a token approval from Permit2
   */
  async getNonce(
    provider: ethers.Provider,
    owner: string,
    token: string,
    spender: string
  ): Promise<bigint> {
    const permit2 = new ethers.Contract(
      this.permit2Address,
      PERMIT2_ABI,
      provider
    );
    const allowance = await permit2.allowance(owner, token, spender);
    return BigInt(allowance.nonce);
  }

  /**
   * Get current allowance details from Permit2
   */
  async getAllowance(
    provider: ethers.Provider,
    owner: string,
    token: string,
    spender: string
  ): Promise<{ amount: bigint; expiration: bigint; nonce: bigint }> {
    const permit2 = new ethers.Contract(
      this.permit2Address,
      PERMIT2_ABI,
      provider
    );
    const allowance = await permit2.allowance(owner, token, spender);
    return {
      amount: BigInt(allowance.amount),
      expiration: BigInt(allowance.expiration),
      nonce: BigInt(allowance.nonce),
    };
  }

  /**
   * Create permit details with default values
   */
  createPermitDetails(
    token: string,
    amount?: bigint,
    expirationDays?: number,
    nonce?: bigint
  ): PermitDetails {
    const now = Math.floor(Date.now() / 1000);
    const expDays = expirationDays ?? DEFAULT_EXPIRATION_DAYS;
    const expiration = BigInt(now + expDays * 24 * 60 * 60);

    return {
      token,
      amount: amount ?? MAX_UINT160,
      expiration,
      nonce: nonce ?? 0n,
    };
  }

  /**
   * Sign a PermitSingle - approve a single token for a spender
   */
  async signPermitSingle(
    token: string,
    spender: string,
    options?: {
      amount?: bigint;
      expiration?: bigint;
      nonce?: bigint;
      sigDeadline?: bigint;
    }
  ): Promise<SignedPermit> {
    const now = Math.floor(Date.now() / 1000);
    const sigDeadline =
      options?.sigDeadline ?? BigInt(now + 30 * 60); // 30 minutes default

    const details: PermitDetails = {
      token,
      amount: options?.amount ?? MAX_UINT160,
      expiration:
        options?.expiration ??
        BigInt(now + DEFAULT_EXPIRATION_DAYS * 24 * 60 * 60),
      nonce: options?.nonce ?? 0n,
    };

    const permit: PermitSingle = {
      details,
      spender,
      sigDeadline,
    };

    const signature = await this.signer.signTypedData(
      this.domain,
      PERMIT_SINGLE_TYPE as Record<string, TypedDataField[]>,
      {
        details: {
          token: permit.details.token,
          amount: permit.details.amount.toString(),
          expiration: permit.details.expiration.toString(),
          nonce: permit.details.nonce.toString(),
        },
        spender: permit.spender,
        sigDeadline: permit.sigDeadline.toString(),
      }
    );

    return { permit, signature };
  }

  /**
   * Sign a PermitBatch - approve multiple tokens for a spender
   */
  async signPermitBatch(
    tokens: string[],
    spender: string,
    options?: {
      amounts?: bigint[];
      expirations?: bigint[];
      nonces?: bigint[];
      sigDeadline?: bigint;
    }
  ): Promise<SignedPermit> {
    const now = Math.floor(Date.now() / 1000);
    const sigDeadline = options?.sigDeadline ?? BigInt(now + 30 * 60);

    const details: PermitDetails[] = tokens.map((token, i) => ({
      token,
      amount: options?.amounts?.[i] ?? MAX_UINT160,
      expiration:
        options?.expirations?.[i] ??
        BigInt(now + DEFAULT_EXPIRATION_DAYS * 24 * 60 * 60),
      nonce: options?.nonces?.[i] ?? 0n,
    }));

    const permit: PermitBatch = {
      details,
      spender,
      sigDeadline,
    };

    const signature = await this.signer.signTypedData(
      this.domain,
      PERMIT_BATCH_TYPE as Record<string, TypedDataField[]>,
      {
        details: permit.details.map((d) => ({
          token: d.token,
          amount: d.amount.toString(),
          expiration: d.expiration.toString(),
          nonce: d.nonce.toString(),
        })),
        spender: permit.spender,
        sigDeadline: permit.sigDeadline.toString(),
      }
    );

    return { permit, signature };
  }

  /**
   * Sign a PermitTransferFrom - signature-based one-time transfer
   */
  async signPermitTransferFrom(
    token: string,
    amount: bigint,
    spender: string,
    options?: {
      nonce?: bigint;
      deadline?: bigint;
    }
  ): Promise<SignedPermitTransfer> {
    const now = Math.floor(Date.now() / 1000);
    const deadline = options?.deadline ?? BigInt(now + 30 * 60);
    const nonce = options?.nonce ?? BigInt(Math.floor(Math.random() * 1e18));

    const permit = {
      permitted: {
        token,
        amount,
      },
      spender,
      nonce,
      deadline,
    };

    const signature = await this.signer.signTypedData(
      this.domain,
      PERMIT_TRANSFER_FROM_TYPE as Record<string, TypedDataField[]>,
      {
        permitted: {
          token: permit.permitted.token,
          amount: permit.permitted.amount.toString(),
        },
        spender: permit.spender,
        nonce: permit.nonce.toString(),
        deadline: permit.deadline.toString(),
      }
    );

    return { permit, signature };
  }

  /**
   * Sign a batch permit transfer from
   */
  async signPermitBatchTransferFrom(
    tokens: { token: string; amount: bigint }[],
    spender: string,
    options?: {
      nonce?: bigint;
      deadline?: bigint;
    }
  ): Promise<{
    permit: {
      permitted: { token: string; amount: bigint }[];
      spender: string;
      nonce: bigint;
      deadline: bigint;
    };
    signature: string;
  }> {
    const now = Math.floor(Date.now() / 1000);
    const deadline = options?.deadline ?? BigInt(now + 30 * 60);
    const nonce = options?.nonce ?? BigInt(Math.floor(Math.random() * 1e18));

    const permit = {
      permitted: tokens,
      spender,
      nonce,
      deadline,
    };

    const signature = await this.signer.signTypedData(
      this.domain,
      PERMIT_BATCH_TRANSFER_FROM_TYPE as Record<string, TypedDataField[]>,
      {
        permitted: permit.permitted.map((p) => ({
          token: p.token,
          amount: p.amount.toString(),
        })),
        spender: permit.spender,
        nonce: permit.nonce.toString(),
        deadline: permit.deadline.toString(),
      }
    );

    return { permit, signature };
  }
}

/**
 * Utility function to parse a permit signature
 */
export function parseSignature(signature: string): {
  r: string;
  s: string;
  v: number;
} {
  const sig = ethers.Signature.from(signature);
  return {
    r: sig.r,
    s: sig.s,
    v: sig.v,
  };
}

/**
 * Utility to format permit for logging/display
 */
export function formatPermit(permit: PermitSingle | PermitBatch): string {
  if ("details" in permit && !Array.isArray(permit.details)) {
    // PermitSingle
    const single = permit as PermitSingle;
    return JSON.stringify(
      {
        type: "PermitSingle",
        details: {
          token: single.details.token,
          amount: single.details.amount.toString(),
          expiration: new Date(
            Number(single.details.expiration) * 1000
          ).toISOString(),
          nonce: single.details.nonce.toString(),
        },
        spender: single.spender,
        sigDeadline: new Date(Number(single.sigDeadline) * 1000).toISOString(),
      },
      null,
      2
    );
  } else {
    // PermitBatch
    const batch = permit as PermitBatch;
    return JSON.stringify(
      {
        type: "PermitBatch",
        details: batch.details.map((d) => ({
          token: d.token,
          amount: d.amount.toString(),
          expiration: new Date(Number(d.expiration) * 1000).toISOString(),
          nonce: d.nonce.toString(),
        })),
        spender: batch.spender,
        sigDeadline: new Date(Number(batch.sigDeadline) * 1000).toISOString(),
      },
      null,
      2
    );
  }
}
