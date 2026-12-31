import { Asset, Networks } from "@stellar/stellar-sdk";

export const RPC_URL = "https://soroban-testnet.stellar.org";
export const PASSPHRASE = Networks.TESTNET;
export const KEEPSIES = "CCD6B54FTAPKSEIVDXKFHLSBGWRNCJ2G3R4KLO7IQNVYE3JSUNGYK3V5";
/** Sells just enough of what is locked and repays, when its owner allowed that before. */
export const GUARD = "CACKNJK2WUUEJMVVJ3LFH52IGS4HVG4PVOOKLXIBDPBBHRNZCN3B7GAL";
export const BLEND_POOL = "CDVRAT5PUH4UZXECCJXHYVIX57FN2GDX7554WCIJPUD2BB5QL2KLUIUM";

export const UNIT = 10_000_000n;
/** Keepsies lends at most this share of what is locked, in ten thousandths. The contract holds the same number. */
export const MOST_LENT_BPS = 3_000;
/** The largest debt that our test wallet repays, in a sale or for Auto-protect. */
export const MOST_PER_SALE = 100n * UNIT;

/** The wallet that made the test copies, the test pool and its price oracle. It gives the test tokens, and it is the sample shop. */
export const TREASURY = "GAUEOFBHARTDH7RIJIJDVVNMJEIUEA6U3TV7ZC73KFLKFN5YC4SPJESM";

const token = (asset: Asset) => ({ asset, contract: asset.contractId(PASSPHRASE) });

export const TOKENS = {
  XLM: token(Asset.native()),
  CETES: token(new Asset("CETES", "GC3CW7EDYRTWQ635VDIGY6S4ZUF5L6TQ7AA4MWS7LEQDBLUSZXV7UPS4")),
  TESOURO: token(new Asset("TESOURO", "GC3CW7EDYRTWQ635VDIGY6S4ZUF5L6TQ7AA4MWS7LEQDBLUSZXV7UPS4")),
  EURC: token(new Asset("EURC", TREASURY)),
  USTRY: token(new Asset("USTRY", TREASURY)),
  PYUSD: token(new Asset("PYUSD", TREASURY)),
  BTC: token(new Asset("BTC", TREASURY)),
  ETH: token(new Asset("ETH", TREASURY)),
  USDC: token(new Asset("USDC", "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5")),
};

export type TokenCode = keyof typeof TOKENS;
