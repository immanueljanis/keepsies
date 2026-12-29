<div align="center">

# Keepsies

**Spend dollars. Keep your XLM.**

Pay a shop or cash out dollars against the XLM, the bonds or any other supported asset you hold. Repay later, and everything you locked comes back.

[![Stellar testnet](https://img.shields.io/badge/Stellar-testnet-17191B?logo=stellar&logoColor=white)](https://stellar.expert/explorer/testnet/contract/CABJVFPOLORV4GMIZMKTUR4BUXXNETIGN2B4FVV5FPX4PJJ5R3BT3TSE)
[![Blend v2](https://img.shields.io/badge/lending-Blend_v2-82A6C4)](https://docs.blend.capital/)

Stellar Hacks: Full Orbit

</div>

## What it does

1. **Keep.** Choose what to keep: XLM, CETES or TESOURO, tokens of Mexican and Brazilian government bonds. It gets locked, not sold.
2. **Pay.** Scan the shop's QR code. A lending pool pays the shop in USDC, in one transaction. You can also cash out.
3. **Repay.** Pay back any day. Everything you locked comes back.

The list of assets is not in the code. Keepsies reads it from the lending pool, so a new asset in the pool appears in the app by itself.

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
| USDC, CETES and TESOURO | Circle's test dollar and two Etherfuse sandbox bonds, all as Stellar assets. |
| SEP-7 and SEP-29 | Reads the payment QR codes of Stellar wallets and respects addresses that need a memo. |
| SEP-10 and SEP-24 | Wallet sign-in and withdrawal with a cash-out service. |

## Proof on testnet

| What | Transaction |
| --- | --- |
| Contract `CABJVFPOLORV4GMIZMKTUR4BUXXNETIGN2B4FVV5FPX4PJJ5R3BT3TSE` | [deploy](https://stellar.expert/explorer/testnet/tx/85fbd4897c92d6734a0550f702b83ac707f59ab851853d038a3e14faac28a7a9) |
| Lock CETES and pay a shop 5 USDC | [ad629f7c…](https://stellar.expert/explorer/testnet/tx/ad629f7c9cce3049b065c8e66f191f4059e0397c26f0a7f07321b951f3694d75) |
| Lock TESOURO and pay 2 USDC more | [fc2316b8…](https://stellar.expert/explorer/testnet/tx/fc2316b86c5dd156ab385207b9d6d0bae35c2a374611f21d490a17e54fb2e422) |
| Pay 2 USDC to a plain wallet that never used Keepsies | [6332a4ec…](https://stellar.expert/explorer/testnet/tx/6332a4ecbb4e3dd45b81b8daef1abac2c540d4a9e0a2599edaa4a1bb086c4c9f) |
| Shop withdraws its whole balance | [6124e95f…](https://stellar.expert/explorer/testnet/tx/6124e95f8f81d56b3a3074bf354dbe5ef72bf082e152fa8a1fac3ba156ad6519) |
| Repay everything and take both bonds back | [1270a842…](https://stellar.expert/explorer/testnet/tx/1270a842cae170eed5ebadd8e80d8dc77ec5cf6154d7d2eb9630682919913beb) |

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
| `apps/api` | The API: payment history, bill names and test tokens. It reads payments and repayments from Stellar and stores them in PostgreSQL. |

The history does not depend on the browser. The API reads it from the chain, so a payment is stored even if the buyer closes the tab, and nobody can add a false one. Only the wallet that owns a history can read it: each request carries a signature that is valid for five minutes. Payments and repayments still work when the API or the database is down.

The test tokens come from one small wallet, so the API limits them: three gifts an hour and four a day for one person, and eight of each kind a day for everybody. It also limits bills and history reads for each minute. The website tells the API the address of the visitor, and a shared secret proves that the website wrote it.

## What is simulated

- Everything runs on Stellar testnet. No real money moves.
- CETES, TESOURO, USDC and their prices are test versions. A public test pool lends the dollars.
- The Keepsies wallets are test keys in the browser. Google login will replace them.
- The cash-out service is Stellar's test anchor. It follows the real steps but pays no cash.

## Run it locally

1. Install Node 24.2 or later and Docker, then run `npm install`.
2. Copy `apps/api/.env.example` to `apps/api/.env`. `TREASURY_SECRET` is the secret key of a testnet wallet that holds test CETES, TESOURO and USDC. Without it, only the test-token route stops working. Leave `WEB_SECRET` empty on your computer.
3. Run `npm run dev` and open `http://localhost:3000`. It starts PostgreSQL, the API on port 4000 and the web app.

| Command | What it does |
| --- | --- |
| `npm run check` | Contract tests, unit tests, types, lint and build. It needs Rust with `cargo` on the path. |
| `npm run test:testnet` | Real payments, a repayment and a cash-out transfer on testnet. It needs the Stellar CLI key `keepsies-treasury`. |
| `npx wrangler deploy --config apps/api/wrangler.jsonc` | Publishes the Cloudflare Worker that stands in front of the API. |
| `stellar contract build --package keepsies` | Builds the contract. |
