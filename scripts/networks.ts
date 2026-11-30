/** Gensyn Mainnet RPC. Served by Conduit; keyless, 25 requests per second per client IP. */
export const MAINNET_RPC_URL = "https://rpc-gensyn-mainnet.t.conduit.xyz";

/**
 * Gensyn Testnet on Conduit (chain 28482) since 2026-11-30. It started from scratch with a
 * single oracle-settled LMSR deployment and $TEST collateral; nothing carried over from the
 * old Alchemy testnet (chain 685685). No subgraph indexes it yet.
 */
export const TESTNET = {
  rpcUrl: "https://rpc.testnet.gensyn.ai",
  chainId: 28482,
  gatewayAddress: "0xa06A0B5Ca1dF8bcC1aBDAff101505366B56d46D8",
  factoryAddress: "0x2fc709DF2fb31D362355D1be3F81EEAB8d238C5f",
  tokenAddress: "0xa1D3274cAB2B163b1a10a4Db11D8ec5c0F0cE6Fc",
} as const;

/**
 * The RPC URL to hand to `DelphiClient` for a network, or `undefined` to let
 * the SDK use its own default.
 *
 * SDK releases up to 2.1.0 default mainnet to Alchemy's public endpoint, which
 * stops on 2026-11-23 when Gensyn Mainnet moves to Conduit. Until the pinned SDK
 * ships the Conduit default, mainnet is pinned here. `GENSYN_RPC_URL` still wins:
 * the SDK reads it when no `rpcUrl` is passed, so it is returned explicitly.
 */
export function rpcUrlFor(network: string | undefined): string | undefined {
  if (process.env.GENSYN_RPC_URL) return process.env.GENSYN_RPC_URL;
  if (network === "mainnet") return MAINNET_RPC_URL;
  if (isTestnet(network)) return TESTNET.rpcUrl;
  return undefined;
}

/** Plain testnet, which is also the SDK's default when DELPHI_NETWORK is unset. */
export function isTestnet(network: string | undefined): boolean {
  return network === undefined || network === "" || network === "testnet";
}

/**
 * Extra `DelphiClient` config for testnet. SDK 2.5.0 and older still default testnet
 * to the old chain, so until the pinned SDK defaults to chain 28482 the testnet
 * contracts are pinned here. Each value is passed only when its env variable is unset,
 * because config beats env in the SDK. Pinning the gateway also turns off the SDK's
 * per-market routing, which testnet does not need: it has one deployment.
 * `subgraphUrl: ""` stops the SDK from using the old testnet subgraph; subgraph calls
 * then ask for DELPHI_SUBGRAPH_URL.
 */
export function testnetConfigFor(network: string | undefined) {
  if (!isTestnet(network)) return {};
  const env = process.env;
  return {
    ...(env.GENSYN_CHAIN_ID ? {} : { chainId: TESTNET.chainId }),
    ...(env.DELPHI_GATEWAY_CONTRACT ? {} : { gatewayAddress: TESTNET.gatewayAddress }),
    ...(env.DELPHI_FACTORY_CONTRACT ? {} : { factoryAddress: TESTNET.factoryAddress }),
    ...(env.DELPHI_TOKEN_ADDRESS ? {} : { tokenAddress: TESTNET.tokenAddress }),
    ...(env.DELPHI_SUBGRAPH_URL ? {} : { subgraphUrl: "" }),
  } as const;
}
