import "dotenv/config";
import { ethers } from "ethers";
import { Permit2Signer, formatPermit, parseSignature } from "./permit2-signer.js";
import { BASE_SEPOLIA_CHAIN_ID, PERMIT2_ADDRESS, MAX_UINT160 } from "./constants.js";
import { ERC20_ABI } from "./abi/erc20.js";

async function main() {
  console.log("=".repeat(60));
  console.log("Permit2 Signature Generator for Base Testnet (Sepolia)");
  console.log("=".repeat(60));
  console.log();

  // Configuration
  const rpcUrl = process.env.RPC_URL || "https://sepolia.base.org";
  const privateKey = process.env.PRIVATE_KEY;
  const tokenAddress = process.env.TOKEN_ADDRESS;
  const spenderAddress = process.env.SPENDER_ADDRESS;

  if (!privateKey) {
    console.error("❌ Error: PRIVATE_KEY not set in .env file");
    console.log("Please copy .env.example to .env and fill in your private key");
    process.exit(1);
  }

  // Connect to Base Testnet
  console.log("📡 Connecting to Base Testnet (Sepolia)...");
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const wallet = new ethers.Wallet(privateKey, provider);

  console.log(`   Wallet Address: ${wallet.address}`);
  console.log(`   Chain ID: ${BASE_SEPOLIA_CHAIN_ID}`);
  console.log(`   Permit2 Address: ${PERMIT2_ADDRESS}`);
  console.log();

  // Check balance
  const balance = await provider.getBalance(wallet.address);
  console.log(`💰 ETH Balance: ${ethers.formatEther(balance)} ETH`);

  // Create Permit2 signer
  const permit2Signer = new Permit2Signer(wallet, {
    chainId: BASE_SEPOLIA_CHAIN_ID,
  });

  // Use a sample token if not provided (you can use any ERC20 on Base Sepolia)
  const token = tokenAddress || "0x4200000000000000000000000000000000000006"; // WETH on Base
  const spender = spenderAddress || wallet.address; // Default to self for testing

  console.log();
  console.log("🪙 Token Configuration:");
  console.log(`   Token: ${token}`);
  console.log(`   Spender: ${spender}`);
  console.log();

  // Check if token exists and get details
  try {
    const tokenContract = new ethers.Contract(token, ERC20_ABI, provider);
    const [name, symbol, decimals] = await Promise.all([
      tokenContract.name().catch(() => "Unknown"),
      tokenContract.symbol().catch(() => "???"),
      tokenContract.decimals().catch(() => 18),
    ]);
    console.log(`   Token Name: ${name}`);
    console.log(`   Token Symbol: ${symbol}`);
    console.log(`   Decimals: ${decimals}`);

    // Check token balance
    const tokenBalance = await tokenContract.balanceOf(wallet.address);
    console.log(`   Your Balance: ${ethers.formatUnits(tokenBalance, decimals)} ${symbol}`);

    // Check current allowance to Permit2
    const permit2Allowance = await tokenContract.allowance(wallet.address, PERMIT2_ADDRESS);
    console.log(`   Permit2 Allowance: ${ethers.formatUnits(permit2Allowance, decimals)} ${symbol}`);

    if (permit2Allowance === 0n) {
      console.log();
      console.log("⚠️  Note: Token not approved to Permit2 yet.");
      console.log("   You need to approve the token to Permit2 first with:");
      console.log(`   token.approve("${PERMIT2_ADDRESS}", MAX_UINT256)`);
    }
  } catch (error) {
    console.log("   (Could not fetch token details - token may not exist)");
  }

  console.log();
  console.log("=".repeat(60));
  console.log("GENERATING PERMIT2 SIGNATURES");
  console.log("=".repeat(60));
  console.log();

  // Get current nonce
  try {
    const allowance = await permit2Signer.getAllowance(provider, wallet.address, token, spender);
    console.log("📊 Current Permit2 Allowance:");
    console.log(`   Amount: ${allowance.amount.toString()}`);
    console.log(`   Expiration: ${new Date(Number(allowance.expiration) * 1000).toISOString()}`);
    console.log(`   Nonce: ${allowance.nonce.toString()}`);
    console.log();

    // Generate PermitSingle signature
    console.log("1️⃣  Generating PermitSingle Signature...");
    console.log("   (Approves a single token for a spender via Permit2)");
    console.log();

    const amount = ethers.parseUnits("1000", 18); // 1000 tokens
    const { permit: permitSingle, signature: signatureSingle } = await permit2Signer.signPermitSingle(
      token,
      spender,
      {
        amount,
        nonce: allowance.nonce,
      }
    );

    console.log("   ✅ PermitSingle Generated:");
    console.log(formatPermit(permitSingle).split("\n").map(l => "   " + l).join("\n"));
    console.log();
    console.log("   Signature:", signatureSingle);
    console.log();
    
    const parsedSig = parseSignature(signatureSingle);
    console.log("   Parsed Signature:");
    console.log(`     r: ${parsedSig.r}`);
    console.log(`     s: ${parsedSig.s}`);
    console.log(`     v: ${parsedSig.v}`);
    console.log();

    // Generate PermitTransferFrom signature  
    console.log("2️⃣  Generating PermitTransferFrom Signature...");
    console.log("   (One-time signature-based transfer without prior approval)");
    console.log();

    const transferAmount = ethers.parseUnits("100", 18); // 100 tokens
    const { permit: permitTransfer, signature: signatureTransfer } = await permit2Signer.signPermitTransferFrom(
      token,
      transferAmount,
      spender,
    );

    console.log("   ✅ PermitTransferFrom Generated:");
    console.log(JSON.stringify({
      permitted: {
        token: permitTransfer.permitted.token,
        amount: permitTransfer.permitted.amount.toString(),
      },
      spender: permitTransfer.spender,
      nonce: permitTransfer.nonce.toString(),
      deadline: new Date(Number(permitTransfer.deadline) * 1000).toISOString(),
    }, null, 2).split("\n").map(l => "   " + l).join("\n"));
    console.log();
    console.log("   Signature:", signatureTransfer);
    console.log();

  } catch (error: any) {
    console.error("❌ Error generating signatures:", error.message);
    if (error.message.includes("could not coalesce error")) {
      console.log("   This might be an RPC connection issue. Try using a different RPC URL.");
    }
  }

  console.log("=".repeat(60));
  console.log("USAGE EXAMPLES");
  console.log("=".repeat(60));
  console.log();
  console.log("To use the PermitSingle signature on-chain:");
  console.log();
  console.log("```solidity");
  console.log("// Call Permit2.permit() with the signature");
  console.log("IPermit2(PERMIT2_ADDRESS).permit(");
  console.log("    owner,        // The address that signed the permit");
  console.log("    permitSingle, // The PermitSingle struct");
  console.log("    signature     // The signature bytes");
  console.log(");");
  console.log("```");
  console.log();
  console.log("To use the PermitTransferFrom signature:");
  console.log();
  console.log("```solidity");
  console.log("// Call Permit2.permitTransferFrom() with the signature");
  console.log("IPermit2(PERMIT2_ADDRESS).permitTransferFrom(");
  console.log("    permit,          // The permit struct");
  console.log("    transferDetails, // Where to send the tokens");
  console.log("    owner,           // The signer");
  console.log("    signature        // The signature bytes");
  console.log(");");
  console.log("```");
  console.log();
}

main().catch(console.error);
