# Funding Your Wallet for Delphi

To trade on Delphi you need two things on the Gensyn chain:
- **ETH** — for gas fees
- **Collateral** — the ERC-20 token used for trading: `$TEST` on testnet, USDC on mainnet

The process differs between testnet and mainnet.

---

## Testnet

Gensyn Testnet moved to Conduit on 2026-11-30 as a new chain (28482). Balances on the old testnet (chain 685685) did not carry over, so fund the wallet again.

### Getting ETH

**Option A: Conduit faucet (simplest).** Claim testnet ETH directly on Gensyn Testnet at https://faucet.conduit.xyz/testnet-s0mocy97w6 (sign in with GitHub; 0.01 ETH every 10 minutes). This needs a person in a browser, so an agent should ask its user to claim it for the wallet address.

**Option B: Bridge from Sepolia.** Gensyn Testnet is an OP Stack L2 that settles on Ethereum Sepolia. You need **Sepolia ETH** first. There is also a bridge web page: https://testnet-s0mocy97w6-e4fbcf122e08b368.testnets.rollbridge.app/

**Step 1: Get Sepolia ETH**

Use a Sepolia faucet to get ETH on Ethereum Sepolia:
- Google Cloud Web3 Faucet: https://cloud.google.com/application/web3/faucet/ethereum/sepolia

**Step 2: Bridge to Gensyn Testnet via OP Stack Canonical Bridge**

Use the provided script to bridge ETH from Sepolia to Gensyn Testnet:

```bash
npx tsx scripts/bridge-eth-to-gensyn-testnet.ts <amount-eth>
# or
npm run bridge-eth-to-gensyn-testnet 0.0001
```

ETH appears on Gensyn Testnet within a few minutes after Sepolia confirmation. The deposit will show up under the **Internal txns** tab on https://explorer.testnet.gensyn.ai/ — not under regular Transactions — because OP Stack deposits are a special transaction type (type `0x7e`) triggered by the L1 bridge rather than a user-signed L2 transaction.

Alternatively, call `depositETH` directly on the L1StandardBridge at `0x9a915ffc508155ad6ec8fce409bda9cf8f22959a` on Sepolia:

```bash
# Using Foundry cast — deposit 0.1 ETH to your own address on Gensyn Testnet
cast send 0x9a915ffc508155ad6ec8fce409bda9cf8f22959a \
  "depositETH(uint32,bytes)" 200000 "0x" \
  --value 0.1ether \
  --rpc-url https://ethereum-sepolia-rpc.publicnode.com \
  --private-key $PRIVATE_KEY

# To deposit to a different address
cast send 0x9a915ffc508155ad6ec8fce409bda9cf8f22959a \
  "depositETHTo(address,uint32,bytes)" $RECIPIENT 200000 "0x" \
  --value 0.1ether \
  --rpc-url https://ethereum-sepolia-rpc.publicnode.com \
  --private-key $PRIVATE_KEY
```

```typescript
// viem
import { createWalletClient, http, parseEther, encodeFunctionData } from "viem";
import { sepolia } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";

const account = privateKeyToAccount(process.env.WALLET_PRIVATE_KEY as `0x${string}`);
const walletClient = createWalletClient({
  account,
  chain: sepolia,
  transport: http("https://ethereum-sepolia-rpc.publicnode.com"),
});

const hash = await walletClient.sendTransaction({
  to: "0x9a915ffc508155ad6ec8fce409bda9cf8f22959a",
  value: parseEther("0.1"),
  data: encodeFunctionData({
    abi: [{
      name: "depositETH",
      type: "function",
      inputs: [
        { name: "_minGasLimit", type: "uint32" },
        { name: "_extraData", type: "bytes" },
      ],
      stateMutability: "payable",
    }],
    functionName: "depositETH",
    args: [200000, "0x"],
  }),
});
```

**Key contracts (Sepolia L1):**

| Contract | Address |
|----------|---------|
| L1StandardBridge | `0x9a915ffc508155ad6ec8fce409bda9cf8f22959a` |
| OptimismPortal | `0x00B911Ea16d8e8E06e9e638234F30F35b68826a9` |
| L1CrossDomainMessenger | `0x6d34E956410b41cd989912dE27A115D33484544d` |

**Key predeploys (Gensyn Testnet L2):**

| Contract | Address |
|----------|---------|
| L2StandardBridge | `0x4200000000000000000000000000000000000010` |
| L2CrossDomainMessenger | `0x4200000000000000000000000000000000000007` |

---

### Getting $TEST (Testnet Faucet)

On testnet, the collateral is a test token, `$TEST` (6 decimals), minted directly from a faucet contract on the Gensyn chain — no bridging needed. You need a little ETH for gas first.

**Faucet contract:** `0x2E91e50E03bbC74577c429a07D0C3B188ce74Ff0` *(on Gensyn Testnet)*

The Delphi SDK collateral token address on testnet is `0xa1D3274cAB2B163b1a10a4Db11D8ec5c0F0cE6Fc`. The Delphi app (https://testnet.delphi.fyi) has the same faucet.

Use the provided script to claim from the faucet:

```bash
npx tsx scripts/testnet-faucet.ts
# or
npm run testnet-faucet
```

This calls `requestToken()` on the faucet contract, logs your $TEST balance before and after, and waits for the transaction to confirm.

Each claim gives 100 $TEST, at most once every 24 hours per wallet. To call the faucet directly with cast:

```bash
cast send 0x2E91e50E03bbC74577c429a07D0C3B188ce74Ff0 \
  "requestToken()" \
  --rpc-url https://rpc.testnet.gensyn.ai \
  --private-key $PRIVATE_KEY
```

---

## Mainnet

**Prerequisites:** You need both **ETH** and **native USDC** (Circle-issued, `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48`) on Ethereum mainnet before bridging. USDC.e or other bridged variants will not work. ETH is needed to pay L1 gas for the bridge transactions themselves, and once bridged, to pay gas when trading on Gensyn. USDC is the collateral you'll bridge over to trade. Ensure your wallet on Ethereum mainnet is funded with both before proceeding.

### Getting ETH (Ethereum mainnet → Gensyn Mainnet)

Bridge ETH from Ethereum mainnet to Gensyn mainnet using the OP Stack Canonical Bridge. Requires `DELPHI_NETWORK=mainnet` in your `.env`.

```bash
npx tsx scripts/bridge-eth-to-gensyn-mainnet.ts <amount-eth>
# or
npm run bridge-eth-to-gensyn-mainnet 0.0001
```

ETH arrives within a few minutes and appears under the **Internal txns** tab on the Gensyn mainnet explorer — same as testnet.

**Key contracts:**

| Contract | Network | Address |
|----------|---------|---------|
| L1StandardBridge | Ethereum mainnet | `0x611718beda147c549bdfddf7b92d74da4407d63f` |
| L1CrossDomainMessenger | Ethereum mainnet | `0x0026ef2e0b5b163c3403e68d15ff2820b34e5c42` |
| L2StandardBridge | Gensyn mainnet | `0x4200000000000000000000000000000000000010` |
| L2CrossDomainMessenger | Gensyn mainnet | `0x4200000000000000000000000000000000000007` |

---

### Getting USDC (Ethereum mainnet → Gensyn Mainnet via LayerZero)

USDC is bridged from Ethereum mainnet via Stargate V2 (LayerZero). You must hold **native USDC on Ethereum mainnet** (`0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48`) — the canonical Circle-issued token. USDC.e, axlUSDC, or other bridged variants will not work. Requires `DELPHI_NETWORK=mainnet` in your `.env`. The script handles approval, quotes the LayerZero fee, and sends in one flow.

```bash
npx tsx scripts/bridge-usdc-to-gensyn-mainnet.ts <amount-usdc> [slippage-pct]
# or
npm run bridge-usdc-to-gensyn-mainnet 10
npm run bridge-usdc-to-gensyn-mainnet 10 1
```

The slippage default is 0.5%. You'll need ETH on Ethereum mainnet to cover the LayerZero messaging fee (~0.001–0.005 ETH) in addition to Ethereum gas. Track delivery at https://layerzeroscan.com/.

**Key contracts:**

| Contract | Network | Address |
|----------|---------|---------|
| Stargate USDC Pool | Ethereum mainnet | `0xc026395860Db2d07ee33e05fE50ed7bD583189C7` |
| USDC | Ethereum mainnet | `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48` |
| Bridged USDC (Stargate) | Gensyn mainnet | `0x5b32c997211621d55a89Cc5abAF1cC21F3A6ddF5` |
| StargateOFT USDC | Gensyn mainnet | `0xc8D5b106fb3dB1140cfa12a94666de02A1d26183` |
| Gensyn LZ Endpoint ID | — | `30412` |

---

## Network Configuration

### Testnet

| Field | Value |
|-------|-------|
| Chain ID | 28482 |
| RPC URL | `https://rpc.testnet.gensyn.ai` |
| Explorer | `https://explorer.testnet.gensyn.ai` |
| L1 Settlement | Ethereum Sepolia (chain ID 11155111) |

### Mainnet

| Field | Value |
|-------|-------|
| Chain ID | 685689 |
| RPC URL | `https://rpc-gensyn-mainnet.t.conduit.xyz` |
| L1 Settlement | Ethereum mainnet (chain ID 1) |

---

## Adding Gensyn Testnet to Your Wallet

| Field | Value |
|-------|-------|
| Network Name | Gensyn Testnet |
| RPC URL | `https://rpc.testnet.gensyn.ai` |
| Chain ID | 28482 |
| Currency | ETH |
| Explorer | `https://explorer.testnet.gensyn.ai` |
