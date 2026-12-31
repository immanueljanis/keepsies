<div align="center">

<img src="apps/web/public/icon.svg" width="96" alt="Keepsies logo">

# Keepsies

**Spend dollars. Keep what's yours.**

Pay a shop or cash out dollars against what you hold: XLM, bonds, euros, Bitcoin or Ether. Repay later, and everything you locked comes back.

[![Stellar testnet](https://img.shields.io/badge/Stellar-testnet-17191B?logo=stellar&logoColor=white)](https://stellar.expert/explorer/testnet/contract/CCD6B54FTAPKSEIVDXKFHLSBGWRNCJ2G3R4KLO7IQNVYE3JSUNGYK3V5)
[![Contract verified](https://img.shields.io/badge/contract-verified-1A56F0)](https://stellar.expert/explorer/testnet/contract/CCD6B54FTAPKSEIVDXKFHLSBGWRNCJ2G3R4KLO7IQNVYE3JSUNGYK3V5)
[![Check](https://github.com/immanueljanis/keepsies/actions/workflows/check.yml/badge.svg)](https://github.com/immanueljanis/keepsies/actions/workflows/check.yml)
[![Blend v2](https://img.shields.io/badge/lending-Blend_v2-82A6C4)](https://docs.blend.capital/)

Stellar Hacks: Full Orbit

</div>

## Who it is for

- **People who hold an asset for the long term and need dollars now.** A sale ends the position, often when the price is low. Keepsies lends against it instead.
- **Shops that want the full price in dollars.** They need no account, carry no debt and wait for nobody.

## What it does

1. **Keep.** Choose what to keep. It gets locked, not sold.
2. **Pay.** Scan the shop's QR code. A lending pool pays the shop in USDC, in one transaction. You can also cash out.
3. **Repay.** Pay back any day with dollars, and everything you locked comes back. No dollars? Sell just enough of what you locked, and the rest comes back. If its price went up, you sell less of it.
4. **Sleep.** Turn on Auto-protect and choose a level, for example a fall of 35%. If prices fall that far, it sells just enough to repay and gives you the rest, before the pool can sell.

You can keep eight assets today:

| Kind | Assets |
| --- | --- |
| Crypto | XLM, BTC, ETH |
| Government bonds | CETES (Mexico), TESOURO (Brazil), USTRY (United States) |
| Digital money | EURC, PYUSD |

This list is not in the code. Keepsies reads it from the lending pool, so a new asset in the pool appears in the app by itself. The test pool also needs a mainnet price for it, in `apps/api/prices.ts`.

The shop gets the full price and carries no debt. It needs no account:

| The shop has | What it shows | What the buyer does |
| --- | --- | --- |
| Its own Stellar wallet with USDC | The receive QR code of that wallet. The shop never opens Keepsies. | Scans it in Keepsies, types the amount and pays. |
| No wallet | A QR code from the Keepsies shop page, which also makes the wallet. | Scans it with any phone camera. The amount is already in it. |

A shop with a Keepsies wallet sees its balance and its purchases, and withdraws everything to its own Stellar wallet with one form.

A shop can type its price in rupiah, Mexican or Philippine pesos, reais or euros. The bill is always in USDC, rounded up to the next cent, and it repeats the local price for the buyer. If that price does not fit the dollars, Keepsies warns the buyer.

Keepsies cannot send a memo, so it refuses an address that asks for one, as many exchanges do.

**A locked bond keeps paying you.** To spend $5 you lock about $17. On 30 December 2026 one year of that paid $0.92 on CETES, $2.02 on TESOURO and $0.63 on USTRY, and the loan cost $0.35 at the rate of Blend on mainnet. Keepsies shows both numbers before you pay. The rates change every day, and CETES and TESOURO also move with the peso and the real.

Keepsies also says when a sale would have been better. A loan costs interest, and the pool can sell what you locked if its price falls too far. Auto-protect sells before that, but only while our server runs.

## How Stellar is used

| Part | What it does |
| --- | --- |
| Keepsies contract (Soroban) | Locks the asset, borrows USDC and pays the shop in one call. It refuses a payment that takes the debt above 30% of what is locked, and it accepts each bill only once. It holds no funds and has no admin. |
| [Blend v2](https://docs.blend.capital/) | The lending pool and its price oracle. Repayment goes directly to Blend, so the Keepsies contract cannot block it. |
| Soroban authorization | To repay without dollars, a buyer signs a permission for one exact call to the pool. That call pays the debt and gives the buyer the sold part, so both happen or neither. The app checks the amounts before you sign. |
| Guard contract (Soroban) | Auto-protect. You sign one permission in advance, and it works for about 170 days. It names the level, the assets and one exact call to the pool, but no buyer and no price. The contract checks the level on chain, so nobody can use the permission too early, twice or for something else. Your assets stay yours, and you can end every permission with one call. |
| Stellar assets | Circle's test USDC, two Etherfuse sandbox bonds and our test copies of the other assets. |
| [Reflector](https://reflector.network/) | The API reads its prices on Stellar mainnet and copies them to the test pool every ten minutes. It also gives the exchange rates of the shop page, except the rupiah, which comes from the European Central Bank. |
| SEP-7 and SEP-29 | Reads the payment QR codes of Stellar wallets and respects addresses that need a memo. |
| SEP-10 and SEP-24 | Wallet sign-in and withdrawal with a cash-out service. |

## Proof on testnet

| What | Transaction |
| --- | --- |
| Keepsies contract `CCD6B54FTAPKSEIVDXKFHLSBGWRNCJ2G3R4KLO7IQNVYE3JSUNGYK3V5` | [5214db04…](https://stellar.expert/explorer/testnet/tx/5214db04f1a02ff00c0be8b8b76922ed8713d85155dcfbd85a2b08a1fa3a31d3) |
| Guard contract for Auto-protect `CACKNJK2WUUEJMVVJ3LFH52IGS4HVG4PVOOKLXIBDPBBHRNZCN3B7GAL` | [2cb98a7e…](https://stellar.expert/explorer/testnet/tx/2cb98a7ecad9227e3dcffd6f8434dead34fa5006b20b4418f69bb30cc6761301) |
| Our Blend test pool `CDVRAT5PUH4UZXECCJXHYVIX57FN2GDX7554WCIJPUD2BB5QL2KLUIUM` | [9c686649…](https://stellar.expert/explorer/testnet/tx/9c686649516637d383bea2602f4005b60bdc037177b7a4c03b5a6cc2a42969e9) |
| Price oracle of the pool `CDJJ7FDIX3T5TO443V3L3AU73JZFLADRIQEWYAPV7OFMXQNBGGC4CWOU` | [d6d3d0a5…](https://stellar.expert/explorer/testnet/tx/d6d3d0a5f8eb68a185f41655a00a479f5a8acd4a25554849e56074d74ee2dc5d) |
| Lock XLM and pay a shop 1 USDC | [4252787e…](https://stellar.expert/explorer/testnet/tx/4252787e84ad032b4ddf7db7f836d938b70a55fe666856189f40797832ebd343) |
| Lock CETES and pay a shop 1 USDC | [81028087…](https://stellar.expert/explorer/testnet/tx/81028087b124a0689e66285e6707c1e41b6bb0e615ef6039426574f43234bac0) |
| Lock TESOURO and pay a shop 1 USDC | [0fccf75a…](https://stellar.expert/explorer/testnet/tx/0fccf75a40aa8ecc8131953a74932fe0fb4e0e81ead50cb6ff726b6b1af06e01) |
| Lock USTRY and pay a shop 1 USDC | [6e554aba…](https://stellar.expert/explorer/testnet/tx/6e554aba5e0a6dcefcc64b70c83511b5e27e62e26f4bb9d73677e0114c411125) |
| Lock EURC and pay a shop 1 USDC | [9bd7e8c5…](https://stellar.expert/explorer/testnet/tx/9bd7e8c5d182ca8badd9e8597dc895366a3e750ca4acfb99d2b405f54a3c9d67) |
| Lock PYUSD and pay a shop 1 USDC | [17233364…](https://stellar.expert/explorer/testnet/tx/17233364bb669ba5ccfbf2ce072d3f686887c41c35e78b06f80d6090738df0b8) |
| Lock BTC and pay a shop 1 USDC | [88eced1b…](https://stellar.expert/explorer/testnet/tx/88eced1bb741b74417705e898c26712d6a3761664457d5fbc9f5682974e2c3bf) |
| Lock ETH and pay a shop 1 USDC | [8fb2dbf0…](https://stellar.expert/explorer/testnet/tx/8fb2dbf01665c9624512b555789b38eae17a7be2cd3a457546de3336af7b6c44) |
| Repay once and take all eight assets back | [9f070eab…](https://stellar.expert/explorer/testnet/tx/9f070eab2870cbb9034bbcaed47ae6cae030e9683fd8477bc28d90955d56ca8d) |
| Sell a part of the locked XLM and repay 5 USDC with it, in one transaction | [20413445…](https://stellar.expert/explorer/testnet/tx/20413445fe38185c7155946a7b041b223d2f726e1a52b7ad9f49a448f47e562f) |
| Auto-protect repays 5 USDC and gives 111 of 156 XLM back | [6268d892…](https://stellar.expert/explorer/testnet/tx/6268d8920576ba83dfcd198f83c322333664fd2ad591882ac53a4adeb31661a2) |
| Auto-protect for a wallet that locked all eight assets | [81ddb24a…](https://stellar.expert/explorer/testnet/tx/81ddb24a7e877ac43316d5212810b0815d53c11e4dcf5d7ad17cbf32a4e9e96d) |
| The live server uses a permission by itself, 5 seconds after a new price: it repays 7 USDC and gives 93 of 157 XLM back | [6682cbb1…](https://stellar.expert/explorer/testnet/tx/6682cbb1f15569d9bd497d36c553f0df551006d0ab73a5d3f15544ccbeb5bd9c) |
| The owner turns Auto-protect off | [3252cfa8…](https://stellar.expert/explorer/testnet/tx/3252cfa89ae3750d93f8bd00f2f5db4fb2644247715eaab9b1de4eead5dbb6c8) |
| Borrow for a cash-out and send it to the cash-out service | [3f11ccd2…](https://stellar.expert/explorer/testnet/tx/3f11ccd20681e7f37751b8cff45054103702b8d61c91aee5f81ebd6513cf0ff2) |

### Check the contracts yourself

The Keepsies contract is [verified on Stellar Expert](https://stellar.expert/explorer/testnet/contract/CCD6B54FTAPKSEIVDXKFHLSBGWRNCJ2G3R4KLO7IQNVYE3JSUNGYK3V5). GitHub Actions built and [signed](https://github.com/immanueljanis/keepsies/attestations/88340902) it from the tag `v0.1.0-signed`, and that file is on testnet. `rust-toolchain.toml` fixes the compiler, so every build gives the same file. You need Rust and the Stellar CLI 30.1.0.

```sh
git checkout v0.1.0-signed
stellar contract build --package keepsies --optimize --out-dir out \
  --meta source_repo=github:immanueljanis/keepsies --meta home_domain=keepsies-pay.vercel.app
stellar contract fetch --network testnet --out-file out/onchain.wasm --id CCD6B54FTAPKSEIVDXKFHLSBGWRNCJ2G3R4KLO7IQNVYE3JSUNGYK3V5
shasum -a 256 out/*.wasm
```

Both files must show `8e3d30d0978a060c578da759a2c3f493afb1078b46a621d9ae03ca05b308059b`.

The guard is [verified](https://stellar.expert/explorer/testnet/contract/CACKNJK2WUUEJMVVJ3LFH52IGS4HVG4PVOOKLXIBDPBBHRNZCN3B7GAL) too. For it, use the tag `guard-v0.1.0`, the package `keepsies-guard` and the address `CACKNJK2WUUEJMVVJ3LFH52IGS4HVG4PVOOKLXIBDPBBHRNZCN3B7GAL`. Both files must show `5e5cbf841c93b87d243e186218dbf8845753970d39a33e9bda55c316c3f5b954`.

## Architecture

```mermaid
flowchart LR
  buyer["Buyer<br/>phone browser"]
  shop["Shop<br/>any browser"]
  web["apps/web<br/>Next.js"]
  core["packages/core<br/>runs in the browser"]
  gateway["Cloudflare Worker<br/>flood limit"]
  api["apps/api<br/>Hono"]
  db[("PostgreSQL")]
  keepsies["Keepsies contract"]
  guard["Guard contract"]
  blend["Blend v2 pool"]
  anchor["Cash-out service<br/>SEP-24"]
  reflector["Reflector prices<br/>Stellar mainnet"]

  buyer --> web
  shop --> web
  web --> core
  core -- "pay, receipt, standing" --> keepsies
  keepsies -- "lock and borrow" --> blend
  core -- "repay, sell and unlock" --> blend
  core -- "cash out" --> anchor
  web -- "/api: history, bills, sales, Auto-protect, test tokens" --> gateway
  gateway --> api
  api --> db
  keepsies -. "payment events" .-> api
  blend -. "repayment events" .-> api
  reflector -. "prices, read only" .-> api
  api -- "copy of the prices" --> blend
  api -- "Auto-protect, when prices fell" --> guard
  guard -- "repay and unlock" --> blend
```

A payment with a QR code from the shop page, from scan to "Paid":

```mermaid
sequenceDiagram
  participant S as Shop page
  participant B as Buyer
  participant K as Keepsies contract
  participant P as Blend pool
  S-->>B: QR code with address, amount and order
  B->>K: pay(shop, asset to keep, lock, amount, order)
  K->>P: lock the asset, borrow USDC
  P-->>S: USDC
  K->>K: check the 30% limit, store the receipt
  S->>K: receipt(order)
  K-->>S: paid
```

| Folder | What it holds |
| --- | --- |
| `contracts/keepsies` | The Soroban contract that pays, and its tests, in Rust. |
| `contracts/guard` | The Soroban contract for Auto-protect, and its tests. |
| `packages/core` | Chain calls, money rules, bill links and cash-out, in TypeScript. |
| `apps/web` | The Next.js web app. It holds no key of a wallet and sends every `/api` call to the API. |
| `apps/api` | The API: payment history, bill names, offers to buy locked assets, the Auto-protect permissions, test tokens and the prices of the test pool. It reads payments and repayments from Stellar and stores them in PostgreSQL. |

The history does not depend on the browser. The API reads it from the chain, so a payment is stored even if the buyer closes the tab, and nobody can add a false one. Only the wallet that owns a history can read it: each request carries a signature that is valid for five minutes. Payments and repayments with dollars still work when the API or the database is down. On testnet the API also copies the prices, so after 24 hours without it the contract refuses new payments.

After each copy of the prices the API looks at every Auto-protect permission and uses the ones whose level is reached. A stolen permission can do only what its owner signed: repay the loan at the chosen level and give the rest back to the owner. Auto-protect has limits:

- It looks every ten minutes. A price that falls faster can reach the pool's limit first.
- It repays a whole loan, of less than $100.
- It sells only assets that were locked when you turned it on. Assets that you lock later stay locked, and you unlock them yourself.
- A new payment never causes a sale: every level is above the 30% that Keepsies lends.
- It needs the pool to have enough of the locked asset left to pay out.

The test tokens come from one small wallet, so the API limits them to three gifts an hour for one internet address. An asset that runs out is left out of the gift. The same wallet buys what you sell to repay, at most $100 at a time and five times an hour. The API also limits bills and history reads for each minute. The website tells the API the address of the visitor, and a shared secret proves that the website wrote it.

## What is simulated

- Everything runs on Stellar testnet. No real money moves.
- The lending pool is our own copy of Blend v2 on testnet, made from the contracts that Blend published. We lent the dollars in it. A pool of other people would set its own assets and limits.
- USDC, CETES and TESOURO are the test tokens of Circle and Etherfuse. USTRY, EURC, PYUSD, BTC and ETH are test copies that we made. They are worth nothing.
- Our test copies pay nothing by themselves. The bond rates on screen are what Etherfuse pays on the real bonds today, and the test price follows the real one. The test pool charges less interest than mainnet, so in the app the loan looks cheaper than on the front page.
- The prices are real. Our API copies them from mainnet, so on testnet you have to trust us for them. On mainnet the pool reads its oracle itself.
- When you repay with a part of what you locked, our own test wallet buys it at the mainnet price. The open market on testnet has no real prices. On mainnet a market maker or an exchange would take that place. The same wallet is the buyer for Auto-protect. The contract lets anybody be the buyer, but it pays no reward yet, which mainnet would need.
- A test wallet is a key in the browser. If you continue with Google, [Privy](https://privy.io) holds the key. Shops cannot use Google yet: they use a test wallet or their own address.
- The cash-out service is Stellar's test anchor. It follows the real steps but pays no cash.

## How to run

**In the browser, without an install:**

1. Open [keepsies.online/home](https://keepsies.online/home) and make a test wallet. Test assets arrive by themselves.
2. Choose **Scan to pay**, then **Try a sample shop**, and pay $5.
3. Choose **Repay**, then **Repay with 46 XLM**. The number follows the price.
4. Or choose **Auto-protect** and turn it on. **Try it: sell and repay now** acts as if prices already fell.

To see the side of the shop, open [keepsies.online/shop](https://keepsies.online/shop) in another window, make a bill, and scan or click its QR code.

**On your computer:** `npm install && cp apps/api/.env.example apps/api/.env && npm run dev`, with Docker running. It needs no key.

1. Install Node 24.2 or later and Docker, then run `npm install`.
2. Copy `apps/api/.env.example` to `apps/api/.env`. `TREASURY_SECRET` is the key of the wallet that made the test pool. It gives the test tokens and writes the prices. Without it you can still make a wallet with test XLM, pay and see the history, because our live API keeps the prices of the pool fresh. Only the free test tokens and the sale of locked assets are missing. Without any API that copies the prices, the contract refuses payments after 24 hours. Leave `WEB_SECRET` empty on your computer. The Google button shows only if `apps/web/.env.local` has a `NEXT_PUBLIC_PRIVY_APP_ID`.
3. Run `npm run dev` and open `http://localhost:3000`. It starts PostgreSQL, the API on port 4000 and the web app.

| Command | What it does |
| --- | --- |
| `npm run check` | Contract tests, unit tests, types, lint and build. GitHub runs the same checks on each push. It needs Rust with `cargo` on the path. |
| `npm run test:testnet` | Real payments with every asset, repayments, a sale of a locked asset, a cash-out transfer and Auto-protect on testnet. It needs the Stellar CLI key `keepsies-treasury`. |
| `node apps/api/scripts/test-pool.ts 1000` | Makes a new test pool that lends 1,000 USDC, with its oracle, its assets and a Keepsies contract. |
| `railway up --service api` | Publishes the API on Railway, from `apps/api/Dockerfile`. PostgreSQL runs next to it and has no public address. |
| `npx wrangler deploy --config apps/api/wrangler.jsonc` | Publishes the Cloudflare Worker that stands in front of the API. |
| `stellar contract build` | Builds both contracts. |

## License

[MIT](LICENSE)
