import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { Address, Asset, Keypair, Operation, StrKey, hash, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { address, invoke, read, submit, type Signer } from "@keepsies/core/chain.ts";
import { PASSPHRASE, TOKENS, UNIT, type TokenCode } from "@keepsies/core/config.ts";
import { copyPrices } from "../prices.ts";

/**
 * Makes the test pool of Keepsies: the test copies of the assets, a price oracle, our own copy of Blend v2 and the
 * Keepsies contract on top of the pool. The Blend contracts are the published ones, already installed on testnet by Blend.
 * Prints the two addresses for `config.ts`. Afterwards the API copies the prices from mainnet every ten minutes.
 *
 * `node apps/api/scripts/test-pool.ts <USDC to lend>`
 */
const WASM = {
  comet: "8abc28913035c07411ed5d134e6bfeab4723d97ddd4d1a22a0605d35c94d1a36",
  oracle: "66c0b87b5eb481be594175d59e66ec9a9ac8945be0fec4e09f6c28bf7a1708be",
  factory: "31328050548831f63d2b72e37bcfd0bb7371b7907135755dbe09ed434d755ca9",
  backstop: "c1f4502a757e25c611f5a159bc1ab0eef64085adac6c68123dca66e87faffbc2",
  pool: "a41fc53d6753b6c04eb15b021c55052366a4c8e0e21bc72700f461264ec1350e",
  keepsies: "4672dbeb23c17a89c7872657e3923e012da01826a25412417657c579650d087d",
};

/** The share of its value that Blend counts for each asset: XLM, CETES, TESOURO, BTC and ETH as in the public Blend test pools. */
const SHARES: Record<TokenCode, number> = { USDC: 0.98, XLM: 0.98, CETES: 0.98, TESOURO: 0.9, EURC: 0.95, USTRY: 0.95, PYUSD: 0.95, BTC: 0.9, ETH: 0.85 };
const RATES = { util: 9_000_000, max_util: 9_800_000, r_base: 50_000, r_one: 500_000, r_two: 1_000_000, r_three: 10_000_000, reactivity: 1_000 };
const LIMIT_BPS = 3_000;
const LEND = 0;

const dollars = Number(process.argv[2]);
if (!(dollars > 0)) throw new Error("Say how many USDC to lend, for example 1000.");

const key = Keypair.fromSecret(execFileSync("stellar", ["keys", "secret", "keepsies-treasury"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim());
const owner: Signer = { address: key.publicKey(), signHash: async (hash) => key.sign(Buffer.from(hash)) };
const me = address(owner.address);

const i128 = (value: bigint) => nativeToScVal(value, { type: "i128" });
const u32 = (value: number) => xdr.ScVal.scvU32(value);
const symbol = (value: string) => xdr.ScVal.scvSymbol(value);
const list = (values: xdr.ScVal[]) => xdr.ScVal.scvVec(values);
const bytes = (value: Buffer) => xdr.ScVal.scvBytes(value);
const record = (fields: Record<string, xdr.ScVal>) => xdr.ScVal.scvMap(Object.keys(fields).sort().map((name) => new xdr.ScMapEntry({ key: symbol(name), val: fields[name] })));

async function step(name: string, run: Promise<string>): Promise<void> {
  console.log(`${name.padEnd(24)} ${await run}`);
}

function addressOf(salt: Buffer): string {
  const from = xdr.ContractIdPreimage.contractIdPreimageFromAddress(new xdr.ContractIdPreimageFromAddress({ address: new Address(owner.address).toScAddress(), salt }));
  return StrKey.encodeContract(hash(xdr.HashIdPreimage.envelopeTypeContractId(new xdr.HashIdPreimageContractId({ networkId: hash(Buffer.from(PASSPHRASE)), contractIdPreimage: from })).toXdr()));
}

async function deploy(name: keyof typeof WASM, salt: Buffer, ...constructorArgs: xdr.ScVal[]): Promise<void> {
  await step(`deploy ${name}`, submit(owner, [Operation.createCustomContract({ address: new Address(owner.address), wasmHash: Buffer.from(WASM[name], "hex"), salt, constructorArgs })], { simulate: true }));
}

async function openAsset(asset: Asset): Promise<string> {
  const contract = asset.contractId(PASSPHRASE);
  const exists = await read(contract, "decimals").then(() => true, () => false);
  if (!exists) await step(`open ${asset.getCode()}`, submit(owner, [Operation.createStellarAssetContract({ asset })], { simulate: true }));
  return contract;
}

const codes = Object.keys(TOKENS) as TokenCode[];
for (const code of codes) await openAsset(TOKENS[code].asset);
const blnd = await openAsset(new Asset("BLND", owner.address));
const partner = await openAsset(new Asset("BUSD", owner.address));

const salts = { comet: randomBytes(32), oracle: randomBytes(32), factory: randomBytes(32), backstop: randomBytes(32), pool: randomBytes(32), keepsies: randomBytes(32) };
const [comet, oracle, factory, backstop, keepsies] = [salts.comet, salts.oracle, salts.factory, salts.backstop, salts.keepsies].map(addressOf);
await deploy("comet", salts.comet);
await deploy("oracle", salts.oracle);
await deploy("factory", salts.factory, record({ backstop: address(backstop), blnd_id: address(blnd), pool_hash: bytes(Buffer.from(WASM.pool, "hex")) }));
await deploy("backstop", salts.backstop, address(comet), me, address(blnd), address(partner), address(factory), list([]));
await step("fill the backstop token", invoke(owner, comet, "init", me, list([address(blnd), address(partner)]), list([i128(8_000_000n), i128(2_000_000n)]), list([i128(10_000_000n * UNIT), i128(25n * UNIT)]), i128(30_000n)));

const known = codes.map((code) => list([symbol("Stellar"), address(TOKENS[code].contract)]));
await step("name the assets", invoke(owner, oracle, "set_data", me, list([symbol("Other"), symbol("USD")]), list(known), u32(7), u32(300)));
await step("copy the prices", copyPrices(owner, oracle));

const poolArgs = [me, nativeToScVal("Keepsies"), bytes(salts.pool), address(oracle), u32(1_000_000), u32(codes.length + 1), i128(0n)];
const pool = await read<string>(factory, "deploy", ...poolArgs);
await step("make the pool", invoke(owner, factory, "deploy", ...poolArgs));

for (const [index, code] of codes.entries()) {
  const rules = Object.fromEntries(Object.entries(RATES).map(([name, value]) => [name, u32(value)]));
  const share = u32(Math.round(SHARES[code] * 1e7));
  const config = record({ ...rules, index: u32(index), decimals: u32(7), c_factor: share, l_factor: share, supply_cap: i128(2n ** 126n), enabled: xdr.ScVal.scvBool(true) });
  await step(`propose ${code}`, invoke(owner, pool, "queue_set_reserve", address(TOKENS[code].contract), config));
  await step(`add ${code}`, invoke(owner, pool, "set_reserve", address(TOKENS[code].contract)));
}

await step("fill the backstop", invoke(owner, backstop, "deposit", me, address(pool), i128(100n * UNIT)));
await step("open the pool", invoke(owner, pool, "set_status", u32(0)));
const loan = record({ address: address(TOKENS.USDC.contract), amount: i128(BigInt(Math.round(dollars * 1e7))), request_type: u32(LEND) });
await step(`lend ${dollars} USDC`, invoke(owner, pool, "submit", me, me, me, list([loan])));
await deploy("keepsies", salts.keepsies, address(pool), address(TOKENS.USDC.contract), u32(LIMIT_BPS));

console.log(`\nKEEPSIES   ${keepsies}\nBLEND_POOL ${pool}\noracle     ${oracle}`);
process.exit(0);
