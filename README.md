<div align="center">

# Keepsies

**Spend dollars. Keep your XLM.**

Pay a shop or cash out dollars against the XLM, the bonds or any other supported asset you hold. Repay later, and everything you locked comes back.

[![Stellar testnet](https://img.shields.io/badge/Stellar-testnet-17191B?logo=stellar&logoColor=white)](https://stellar.expert/explorer/testnet/contract/CCQDHBBXFT4PD6QIW2EJUDJVEWCWMJT6AFMJ3FFIHKJYE6KK346KAIKF)
[![Blend v2](https://img.shields.io/badge/lending-Blend_v2-82A6C4)](https://docs.blend.capital/)

Stellar Hacks: Full Orbit

</div>

## What it does

1. **Keep.** Choose what to keep. It gets locked, not sold.
2. **Pay.** Scan the shop's QR code. A lending pool pays the shop in USDC, in one transaction. You can also cash out.
3. **Repay.** Pay back any day. Everything you locked comes back.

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

Keepsies cannot send a memo, so it refuses an address that asks for one, as many exchanges do.

Keepsies also says when a sale would have been better. A loan costs interest, and the pool can sell what you locked if its price falls too far.

## How Stellar is used

| Part | What it does |
| --- | --- |
| Keepsies contract (Soroban) | Locks the asset, borrows USDC and pays the shop in one call. It refuses a payment that takes the debt above 30% of what is locked, and it accepts each bill only once. It holds no funds and has no admin. |
| [Blend v2](https://docs.blend.capital/) | The lending pool and its price oracle. Repayment goes directly to Blend, so the Keepsies contract cannot block it. |
| Stellar assets | Circle's test USDC, two Etherfuse sandbox bonds and our test copies of the other assets. |
| [Reflector](https://reflector.network/) | The API reads its prices on Stellar mainnet and copies them to the test pool every ten minutes. |
| SEP-7 and SEP-29 | Reads the payment QR codes of Stellar wallets and respects addresses that need a memo. |
| SEP-10 and SEP-24 | Wallet sign-in and withdrawal with a cash-out service. |

## Proof on testnet

| What | Transaction |
| --- | --- |
| Keepsies contract `CCQDHBBXFT4PD6QIW2EJUDJVEWCWMJT6AFMJ3FFIHKJYE6KK346KAIKF` | [488a1c24…](https://stellar.expert/explorer/testnet/tx/488a1c24af0d210aa0262d248a7cd5ae2072d83611335c498e6dfbab7f301bc2) |
| Our Blend test pool `CDVRAT5PUH4UZXECCJXHYVIX57FN2GDX7554WCIJPUD2BB5QL2KLUIUM` | [9c686649…](https://stellar.expert/explorer/testnet/tx/9c686649516637d383bea2602f4005b60bdc037177b7a4c03b5a6cc2a42969e9) |
| Price oracle of the pool `CDJJ7FDIX3T5TO443V3L3AU73JZFLADRIQEWYAPV7OFMXQNBGGC4CWOU` | [d6d3d0a5…](https://stellar.expert/explorer/testnet/tx/d6d3d0a5f8eb68a185f41655a00a479f5a8acd4a25554849e56074d74ee2dc5d) |
| Lock XLM and pay a shop 1 USDC | [3989676b…](https://stellar.expert/explorer/testnet/tx/3989676bcd633db6eec85e5ef4b43671b7a2c99c5f83e6fab2a789d19bee7206) |
| Lock CETES and pay a shop 1 USDC | [3de4462b…](https://stellar.expert/explorer/testnet/tx/3de4462b4ec62502ccb3f57069424a507dfc43465ae5e48cb6b5ec499df0faec) |
| Lock TESOURO and pay a shop 1 USDC | [81d77a54…](https://stellar.expert/explorer/testnet/tx/81d77a54cceeb660b5bf0cd621ce74e94b23b0fffc3fb2705a19093a2f80570c) |
| Lock USTRY and pay a shop 1 USDC | [fcab591e…](https://stellar.expert/explorer/testnet/tx/fcab591e36439a39f752f1c7de2e2993ad96b02f1d56382d16d865f4d49b868f) |
| Lock EURC and pay a shop 1 USDC | [fa559276…](https://stellar.expert/explorer/testnet/tx/fa559276093b2d878083de5c7811d303b76244dee98a2aae9c26426760ce2732) |
| Lock PYUSD and pay a shop 1 USDC | [768c7a03…](https://stellar.expert/explorer/testnet/tx/768c7a0311a32aba0bc984a598d13d31bb012bac963bb493587bd26a911e9a93) |
| Lock BTC and pay a shop 1 USDC | [f22c5c0f…](https://stellar.expert/explorer/testnet/tx/f22c5c0f42c4ce61a09be6b5e6552827299e089abeaa457f1af1bdc20042b49c) |
| Lock ETH and pay a shop 1 USDC | [060dec1a…](https://stellar.expert/explorer/testnet/tx/060dec1a14f48c0479d393948fcf22345596053314d0f63bccbf65159222fa58) |
| Repay once and take all eight assets back | [850c7722…](https://stellar.expert/explorer/testnet/tx/850c7722a83a0a73254cd11f5a7dd67f445e5632f33421fa8d494f5fbe844beb) |
| Borrow for a cash-out and send it to the cash-out service | [41a1faa4…](https://stellar.expert/explorer/testnet/tx/41a1faa49f5c805a3b360f7a2b07bb0064d250fb3f8d9da12ace7542c1d2ecfb) |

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
  blend["Blend v2 pool"]
  anchor["Cash-out service<br/>SEP-24"]
  reflector["Reflector prices<br/>Stellar mainnet"]

  buyer --> web
  shop --> web
  web --> core
  core -- "pay, receipt, standing" --> keepsies
  keepsies -- "lock and borrow" --> blend
  core -- "repay and unlock" --> blend
  core -- "cash out" --> anchor
  web -- "/api: history, bills, test tokens" --> gateway
  gateway --> api
  api --> db
  keepsies -. "payment events" .-> api
  blend -. "repayment events" .-> api
  reflector -. "prices, read only" .-> api
  api -- "copy of the prices" --> blend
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
| `contracts/keepsies` | The Soroban contract and its tests, in Rust. |
| `packages/core` | Chain calls, money rules, bill links and cash-out, in TypeScript. |
| `apps/web` | The Next.js web app. It holds no key of a wallet and sends every `/api` call to the API. |
| `apps/api` | The API: payment history, bill names, test tokens and the prices of the test pool. It reads payments and repayments from Stellar and stores them in PostgreSQL. |

The history does not depend on the browser. The API reads it from the chain, so a payment is stored even if the buyer closes the tab, and nobody can add a false one. Only the wallet that owns a history can read it: each request carries a signature that is valid for five minutes. Payments and repayments still work when the API or the database is down. On testnet the API also copies the prices, so after 24 hours without it the contract refuses new payments.

The test tokens come from one small wallet, so the API limits them: three gifts an hour and four a day for one person, and eight of each kind a day for everybody. It also limits bills and history reads for each minute. The website tells the API the address of the visitor, and a shared secret proves that the website wrote it.

## What is simulated

- Everything runs on Stellar testnet. No real money moves.
- The lending pool is our own copy of Blend v2 on testnet, made from the contracts that Blend published. We lent the dollars in it. A pool of other people would set its own assets and limits.
- USDC, CETES and TESOURO are the test tokens of Circle and Etherfuse. USTRY, EURC, PYUSD, BTC and ETH are test copies that we made. They are worth nothing.
- The prices are real. Our API copies them from mainnet, so on testnet you have to trust us for them. On mainnet the pool reads its oracle itself.
- The Keepsies wallets are test keys in the browser. Google login will replace them.
- The cash-out service is Stellar's test anchor. It follows the real steps but pays no cash.

## Run it locally

1. Install Node 24.2 or later and Docker, then run `npm install`.
2. Copy `apps/api/.env.example` to `apps/api/.env`. `TREASURY_SECRET` is the key of the wallet that made the test pool. It gives the test tokens and writes the prices. Without it there are no test tokens, and after 24 hours without a new price the contract refuses payments. Leave `WEB_SECRET` empty on your computer.
3. Run `npm run dev` and open `http://localhost:3000`. It starts PostgreSQL, the API on port 4000 and the web app.

| Command | What it does |
| --- | --- |
| `npm run check` | Contract tests, unit tests, types, lint and build. It needs Rust with `cargo` on the path. |
| `npm run test:testnet` | Real payments with every asset, repayments and a cash-out transfer on testnet. It needs the Stellar CLI key `keepsies-treasury`. |
| `node apps/api/scripts/test-pool.ts 1000` | Makes a new test pool that lends 1,000 USDC, with its oracle, its assets and a Keepsies contract. |
| `npx wrangler deploy --config apps/api/wrangler.jsonc` | Publishes the Cloudflare Worker that stands in front of the API. |
| `stellar contract build --package keepsies` | Builds the contract. |
