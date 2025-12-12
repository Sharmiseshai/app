import "dotenv/config";
import { ethers } from "ethers";
import { Permit2Signer, formatPermit } from "./permit2-signer.js";
import { PermitSingle } from "./types.js";
import { BASE_SEPOLIA_CHAIN_ID, PERMIT2_ADDRESS, MAX_UINT160 } from "./constants.js";
import { PERMIT2_ABI } from "./abi/permit2.js";
import { ERC20_ABI } from "./abi/erc20.js";

/**
 * This script demonstrates the full flow of using Permit2:
 * 1. Approve ERC20 token to Permit2 (one-time)
 * 2. Generate Permit2 signature
 * 3. Use the signature to set up allowance via Permit2
 * 4. Transfer tokens using Permit2
 */
async function main() {
  console.log("=".repeat(60));
  console.log("Permit2 Full Flow Demo - Base Testnet (Sepolia)");
  console.log("=".repeat(60));
  console.log();

  // Configuration
  const rpcUrl = process.env.RPC_URL || "https://sepolia.base.org";
  const privateKey = process.env.PRIVATE_KEY;
  const tokenAddress = process.env.TOKEN_ADDRESS;
  const spenderAddress = process.env.SPENDER_ADDRESS;

  if (!privateKey) {
    console.error("❌ Error: PRIVATE_KEY not set in .env file");
    process.exit(1);
  }

  if (!tokenAddress) {
    console.error("❌ Error: TOKEN_ADDRESS not set in .env file");
    console.log("Please set the ERC20 token address you want to use");
    process.exit(1);
  }

  // Connect to Base Testnet
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const wallet = new ethers.Wallet(privateKey, provider);
  
  console.log("📡 Connected to Base Testnet (Sepolia)");
  console.log(`   Wallet: ${wallet.address}`);
  console.log(`   Token: ${tokenAddress}`);
  console.log(`   Permit2: ${PERMIT2_ADDRESS}`);
  console.log();

  // Initialize contracts
  const token = new ethers.Contract(tokenAddress, ERC20_ABI, wallet);
  const permit2 = new ethers.Contract(PERMIT2_ADDRESS, PERMIT2_ABI, wallet);

  // Get token info
  const [name, symbol, decimals] = await Promise.all([
    token.name().catch(() => "Unknown"),
    token.symbol().catch(() => "???"),
    token.decimals().catch(() => 18),
  ]);
  console.log(`🪙 Token: ${name} (${symbol})`);
  console.log();

  // Check balances
  const ethBalance = await provider.getBalance(wallet.address);
  const tokenBalance = await token.balanceOf(wallet.address);
  console.log("💰 Balances:");
  console.log(`   ETH: ${ethers.formatEther(ethBalance)} ETH`);
  console.log(`   ${symbol}: ${ethers.formatUnits(tokenBalance, decimals)} ${symbol}`);
  console.log();

  if (tokenBalance === 0n) {
    console.log("⚠️  Warning: You have no tokens. You'll need some to test transfers.");
    console.log();
  }

  // The spender is typically another contract, but for demo we'll use self or provided address
  const spender = spenderAddress || wallet.address;
  console.log(`🎯 Spender Address: ${spender}`);
  console.log();

  // Create Permit2 signer
  const permit2Signer = new Permit2Signer(wallet, {
    chainId: BASE_SEPOLIA_CHAIN_ID,
  });

  // STEP 1: Check/Set ERC20 approval to Permit2
  console.log("=".repeat(60));
  console.log("STEP 1: ERC20 Approval to Permit2");
  console.log("=".repeat(60));
  console.log();

  const currentAllowance = await token.allowance(wallet.address, PERMIT2_ADDRESS);
  console.log(`Current allowance to Permit2: ${ethers.formatUnits(currentAllowance, decimals)} ${symbol}`);

  if (currentAllowance === 0n) {
    console.log();
    console.log("Approving token to Permit2 (unlimited)...");
    try {
      const approveTx = await token.approve(
        PERMIT2_ADDRESS,
        ethers.MaxUint256 // Unlimited approval to Permit2
      );
      console.log(`   Transaction: ${approveTx.hash}`);
      console.log("   Waiting for confirmation...");
      await approveTx.wait();
      console.log("   ✅ Approval confirmed!");
    } catch (error: any) {
      console.error("   ❌ Approval failed:", error.message);
      if (error.message.includes("insufficient funds")) {
        console.log("   You need ETH to pay for gas");
      }
      return;
    }
  } else {
    console.log("✅ Token already approved to Permit2");
  }
  console.log();

  // STEP 2: Check current Permit2 allowance for spender
  console.log("=".repeat(60));
  console.log("STEP 2: Current Permit2 Allowance for Spender");
  console.log("=".repeat(60));
  console.log();

  const permit2Allowance = await permit2Signer.getAllowance(
    provider,
    wallet.address,
    tokenAddress,
    spender
  );
  console.log("Current Permit2 allowance:");
  console.log(`   Amount: ${ethers.formatUnits(permit2Allowance.amount, decimals)} ${symbol}`);
  console.log(`   Expiration: ${permit2Allowance.expiration === 0n ? "Not set" : new Date(Number(permit2Allowance.expiration) * 1000).toISOString()}`);
  console.log(`   Nonce: ${permit2Allowance.nonce}`);
  console.log();

  // STEP 3: Generate and submit PermitSingle
  console.log("=".repeat(60));
  console.log("STEP 3: Generate & Submit PermitSingle Signature");
  console.log("=".repeat(60));
  console.log();

  const permitAmount = ethers.parseUnits("1000", decimals); // 1000 tokens
  
  console.log("Generating PermitSingle signature...");
  const { permit, signature } = await permit2Signer.signPermitSingle(
    tokenAddress,
    spender,
    {
      amount: permitAmount,
      nonce: permit2Allowance.nonce,
    }
  );

  // Cast to PermitSingle since we know signPermitSingle returns PermitSingle
  const permitSingle = permit as PermitSingle;

  console.log("✅ Signature generated:");
  console.log(formatPermit(permitSingle).split("\n").map(l => "   " + l).join("\n"));
  console.log();
  console.log("   Signature:", signature);
  console.log();

  // Submit the permit to blockchain
  console.log("Submitting permit to Permit2 contract...");
  try {
    const permitTx = await permit2.permit(
      wallet.address, // owner
      [
        [
          permitSingle.details.token,
          permitSingle.details.amount,
          permitSingle.details.expiration,
          permitSingle.details.nonce,
        ],
        permitSingle.spender,
        permitSingle.sigDeadline,
      ],
      signature
    );
    console.log(`   Transaction: ${permitTx.hash}`);
    console.log("   Waiting for confirmation...");
    await permitTx.wait();
    console.log("   ✅ Permit confirmed on-chain!");
  } catch (error: any) {
    console.error("   ❌ Permit submission failed:", error.message);
    if (error.message.includes("INVALID_SIGNATURE")) {
      console.log("   The signature validation failed on-chain");
    } else if (error.message.includes("SIGNATURE_EXPIRED")) {
      console.log("   The signature has expired");
    }
    return;
  }
  console.log();

  // STEP 4: Verify the new allowance
  console.log("=".repeat(60));
  console.log("STEP 4: Verify New Permit2 Allowance");
  console.log("=".repeat(60));
  console.log();

  const newPermit2Allowance = await permit2Signer.getAllowance(
    provider,
    wallet.address,
    tokenAddress,
    spender
  );
  console.log("New Permit2 allowance:");
  console.log(`   Amount: ${ethers.formatUnits(newPermit2Allowance.amount, decimals)} ${symbol}`);
  console.log(`   Expiration: ${new Date(Number(newPermit2Allowance.expiration) * 1000).toISOString()}`);
  console.log(`   Nonce: ${newPermit2Allowance.nonce}`);
  console.log();

  // STEP 5: Demo transferFrom (if spender is self)
  if (spender.toLowerCase() === wallet.address.toLowerCase() && tokenBalance > 0n) {
    console.log("=".repeat(60));
    console.log("STEP 5: Demo Transfer via Permit2");
    console.log("=".repeat(60));
    console.log();

    const transferAmount = ethers.parseUnits("1", decimals); // 1 token
    console.log(`Transferring ${ethers.formatUnits(transferAmount, decimals)} ${symbol} via Permit2...`);

    try {
      // Transfer to self as demo
      const transferTx = await permit2.transferFrom(
        wallet.address, // from
        wallet.address, // to (self for demo)
        transferAmount,
        tokenAddress
      );
      console.log(`   Transaction: ${transferTx.hash}`);
      console.log("   Waiting for confirmation...");
      await transferTx.wait();
      console.log("   ✅ Transfer confirmed!");
    } catch (error: any) {
      console.error("   ❌ Transfer failed:", error.message);
    }
  }

  console.log();
  console.log("=".repeat(60));
  console.log("✅ Demo Complete!");
  console.log("=".repeat(60));
  console.log();
  console.log("Summary:");
  console.log("1. ERC20 approved to Permit2 (one-time unlimited approval)");
  console.log("2. Generated PermitSingle signature off-chain");
  console.log("3. Submitted signature to Permit2 to set spender allowance");
  console.log("4. Verified new allowance on Permit2");
  console.log();
  console.log("The spender can now use Permit2.transferFrom() to move tokens");
  console.log("within the approved amount until expiration.");
}

main().catch(console.error);
