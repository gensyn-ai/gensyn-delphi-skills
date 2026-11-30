/**
 * Claim testnet $TEST from the Gensyn testnet faucet (100 per claim, once every 24 hours).
 * Usage: npx tsx scripts/testnet-faucet.ts
 */
import { client } from "./client.js";

const FAUCET_ADDRESS = "0x2E91e50E03bbC74577c429a07D0C3B188ce74Ff0" as const;
const FAUCET_ABI = [{
  name: "requestToken",
  type: "function",
  inputs: [],
  outputs: [],
  stateMutability: "nonpayable",
}] as const;

const { address, walletClient, publicClient } = await client.getSigner();

console.log("Wallet: " + address);
console.log("Faucet: " + FAUCET_ADDRESS);

const tokenAddress = client.getTokenAddress();
const balanceBefore = await client.getErc20Balance();
console.log("\nBalance before: " + (Number(balanceBefore) / 1e6).toFixed(6) + " $TEST (" + tokenAddress + ")");

console.log("\nClaiming from faucet...");
const hash = await walletClient.writeContract({
  address: FAUCET_ADDRESS,
  abi: FAUCET_ABI,
  functionName: "requestToken",
});
console.log("Transaction: " + hash);

const receipt = await publicClient.waitForTransactionReceipt({ hash });
if (receipt.status === "reverted") {
  console.error("Faucet transaction reverted. No $TEST was minted. Each wallet can claim once every 24 hours.");
  process.exit(1);
}

const balanceAfter = await client.getErc20Balance();
console.log("Balance after:  " + (Number(balanceAfter) / 1e6).toFixed(6) + " $TEST");
console.log("Received:       " + (Number(balanceAfter - balanceBefore) / 1e6).toFixed(6) + " $TEST");
