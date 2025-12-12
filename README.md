# Permit2 Signatures for Base Testnet

This project demonstrates how to generate and use [Permit2](https://github.com/Uniswap/permit2) signatures for ERC20 token operations on Base Testnet (Sepolia).

## What is Permit2?

Permit2 is Uniswap's universal token approval mechanism that provides:

- **Signature-based approvals**: Users sign a message instead of making an on-chain transaction to approve tokens
- **Time-bound approvals**: Approvals can have expiration times
- **Nonce-based replay protection**: Each signature can only be used once
- **Batch operations**: Approve multiple tokens in a single signature

The canonical Permit2 contract is deployed at `0x000000000022D473030F116dDEE9F6B43aC78BA3` across all chains.

## Installation

```bash
npm install
```

## Configuration

1. Copy the example environment file:

```bash
cp .env.example .env
```

2. Fill in your configuration:

```env
# Base Testnet (Sepolia) RPC URL
RPC_URL=https://sepolia.base.org

# Your private key (without 0x prefix)
PRIVATE_KEY=your_private_key_here

# ERC20 token address on Base Testnet
TOKEN_ADDRESS=0xYourTokenAddress

# Spender address (contract that will use the approval)
SPENDER_ADDRESS=0xSpenderAddress
```

## Usage

### Generate Permit2 Signatures

Generate and display Permit2 signatures without submitting to the blockchain:

```bash
npm run generate
```

This will:
- Connect to Base Testnet
- Show your wallet and token balances
- Generate a `PermitSingle` signature (for single token approval)
- Generate a `PermitTransferFrom` signature (for one-time transfers)

### Full Permit2 Flow Demo

Run the complete flow including on-chain transactions:

```bash
npm run use-permit
```

This will:
1. Approve your ERC20 token to Permit2 (if not already done)
2. Generate a PermitSingle signature
3. Submit the signature to Permit2 contract
4. Verify the new allowance on-chain
5. (Optionally) Demo a transfer via Permit2

## Permit2 Concepts

### Two-Step Approval Process

1. **ERC20 → Permit2**: One-time unlimited approval from your token to Permit2
2. **Permit2 → Spender**: Signature-based approval for specific amounts/times

### Signature Types

#### PermitSingle
Approves a single token for a spender with:
- Amount limit (uint160)
- Expiration time (uint48)
- Nonce for replay protection (uint48)

```typescript
const { permit, signature } = await permit2Signer.signPermitSingle(
  tokenAddress,
  spenderAddress,
  {
    amount: ethers.parseUnits("1000", 18),
    nonce: currentNonce,
  }
);
```

#### PermitBatch
Approves multiple tokens in a single signature:

```typescript
const { permit, signature } = await permit2Signer.signPermitBatch(
  [token1, token2, token3],
  spenderAddress,
  {
    amounts: [amount1, amount2, amount3],
  }
);
```

#### PermitTransferFrom
One-time signature-based transfer (no prior Permit2 approval needed):

```typescript
const { permit, signature } = await permit2Signer.signPermitTransferFrom(
  tokenAddress,
  amount,
  spenderAddress,
);
```

## API Reference

### Permit2Signer

```typescript
import { Permit2Signer } from "./src/permit2-signer";

const signer = new Permit2Signer(wallet, {
  chainId: 84532, // Base Sepolia
});

// Get current nonce
const nonce = await signer.getNonce(provider, owner, token, spender);

// Get full allowance details
const allowance = await signer.getAllowance(provider, owner, token, spender);

// Sign permits
const { permit, signature } = await signer.signPermitSingle(...);
const { permit, signature } = await signer.signPermitBatch(...);
const { permit, signature } = await signer.signPermitTransferFrom(...);
```

## Network Information

| Network | Chain ID | RPC URL | Block Explorer |
|---------|----------|---------|----------------|
| Base Sepolia | 84532 | https://sepolia.base.org | https://sepolia.basescan.org |

## Permit2 Contract

- **Address**: `0x000000000022D473030F116dDEE9F6B43aC78BA3`
- **Deployed on**: All major EVM chains including Base

## Important Notes

1. **Gas Costs**: While generating signatures is free, submitting them on-chain requires gas
2. **Token Approval**: You must first approve your ERC20 to Permit2 before using PermitSingle/PermitBatch
3. **Signature Expiry**: All signatures have a `sigDeadline` after which they're invalid
4. **Nonce Management**: Each PermitSingle uses a nonce that increments on use

## Example Output

```
============================================================
Permit2 Signature Generator for Base Testnet (Sepolia)
============================================================

📡 Connecting to Base Testnet (Sepolia)...
   Wallet Address: 0x...
   Chain ID: 84532
   Permit2 Address: 0x000000000022D473030F116dDEE9F6B43aC78BA3

🪙 Token Configuration:
   Token: 0x...
   Token Name: MyToken
   Token Symbol: MTK

1️⃣  Generating PermitSingle Signature...
   ✅ PermitSingle Generated:
   {
     "type": "PermitSingle",
     "details": {
       "token": "0x...",
       "amount": "1000000000000000000000",
       "expiration": "2024-01-15T00:00:00.000Z",
       "nonce": "0"
     },
     "spender": "0x...",
     "sigDeadline": "2024-01-01T00:30:00.000Z"
   }

   Signature: 0x...
```

## License

MIT
