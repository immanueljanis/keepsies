import { Asset, Networks } from "@stellar/stellar-sdk";

export const RPC_URL = "https://soroban-testnet.stellar.org";
export const PASSPHRASE = Networks.TESTNET;
export const KEEPSIES = "CABJVFPOLORV4GMIZMKTUR4BUXXNETIGN2B4FVV5FPX4PJJ5R3BT3TSE";
export const BLEND_POOL = "CAPBMXIQTICKWFPWFDJWMAKBXBPJZUKLNONQH3MLPLLBKQ643CYN5PRW";

export const UNIT = 10_000_000n;

const token = (asset: Asset) => ({ asset, contract: asset.contractId(PASSPHRASE) });

export const TOKENS = {
  XLM: token(Asset.native()),
  CETES: token(new Asset("CETES", "GC3CW7EDYRTWQ635VDIGY6S4ZUF5L6TQ7AA4MWS7LEQDBLUSZXV7UPS4")),
  TESOURO: token(new Asset("TESOURO", "GC3CW7EDYRTWQ635VDIGY6S4ZUF5L6TQ7AA4MWS7LEQDBLUSZXV7UPS4")),
  USDC: token(new Asset("USDC", "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5")),
};
