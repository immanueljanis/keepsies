import { Address, Operation, authorizeInvocation, xdr } from "@stellar/stellar-sdk";
import { BLEND, KeepsiesError, address, i128, server, submit, submitArgs, type PoolRequest, type Signer } from "./chain.ts";
import { BLEND_POOL, PASSPHRASE, TOKENS, TREASURY } from "./config.ts";
import { REPAY_MARGIN, saleFor, type Sale, type Wallet } from "./position.ts";

const USDC = TOKENS.USDC.contract;
/** How long an offer can be used, in ledgers of about five seconds. */
const VALID_LEDGERS = 12;
/** How much more than its own sum a wallet accepts to sell, because both sides read the price at another moment. */
const TOLERANCE_BPS = 200n;
const LAST_PART = 10n;

/** A buyer pays the whole debt and takes the sold assets in one call to the pool, so both happen or neither. */
export interface SaleOffer {
  buyer: string;
  repay: string;
  sells: { contract: string; amount: string }[];
  /** The signed permission of the buyer, for this owner and these amounts only. */
  permit: string;
}
type Terms = Omit<SaleOffer, "permit">;

export const termsOf = (buyer: string, debt: bigint, sales: Sale[]): Terms => ({
  buyer,
  repay: (debt + REPAY_MARGIN).toString(),
  sells: sales.map(({ asset, amount }) => ({ contract: asset.contract, amount: amount.toString() })),
});

/**
 * The withdrawals of one sold asset. When less is locked than asked, Blend gives only what is left.
 * The tiny last part then finds nothing and stops the whole call, so the buyer never pays for assets that are gone.
 */
export function withdrawalsOf({ contract, amount }: Terms["sells"][number]): PoolRequest[] {
  const all = BigInt(amount);
  const parts = all > LAST_PART ? [all - LAST_PART, LAST_PART] : [all];
  return parts.map((part) => [BLEND.withdrawCollateral, contract, part]);
}

const argsOf = (owner: string, { buyer, repay, sells }: Terms) =>
  submitArgs(owner, buyer, [[BLEND.repay, USDC, BigInt(repay)], ...sells.flatMap(withdrawalsOf)]);

export const invocation = (contract: string, functionName: string, args: xdr.ScVal[], subInvocations: xdr.SorobanAuthorizedInvocation[] = []) =>
  new xdr.SorobanAuthorizedInvocation({
    function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
      new xdr.InvokeContractArgs({ contractAddress: new Address(contract).toScAddress(), functionName, args }),
    ),
    subInvocations,
  });

/** Signs the side of the buyer. The permission allows one payment of exactly `repay` dollars to the pool, and only inside this sale. */
export async function offerSale(buyer: Signer, owner: string, debt: bigint, sales: Sale[]): Promise<SaleOffer> {
  const terms = termsOf(buyer.address, debt, sales);
  const payment = invocation(USDC, "transfer", [address(buyer.address), address(BLEND_POOL), i128(BigInt(terms.repay))]);
  const { sequence } = await server.getLatestLedger();
  const permit = await authorizeInvocation({
    signer: (_, payload) => buyer.signHash(payload),
    validUntilLedgerSeq: sequence + VALID_LEDGERS,
    invocation: invocation(BLEND_POOL, "submit", argsOf(owner, terms), [payment]),
    publicKey: buyer.address,
    networkPassphrase: PASSPHRASE,
  });
  return { ...terms, permit: permit.toXdr("base64") };
}

/** An offer is fair when it pays the whole debt and takes no more than the wallet works out itself. */
export function isFair(offer: Terms, wallet: Wallet): boolean {
  const own = saleFor(wallet);
  return (
    own !== null &&
    offer.buyer === TREASURY &&
    BigInt(offer.repay) >= wallet.debt &&
    offer.sells.length === own.length &&
    offer.sells.every(({ contract, amount }, i) => contract === own[i].asset.contract && BigInt(amount) * 10_000n <= own[i].amount * (10_000n + TOLERANCE_BPS))
  );
}

export async function acceptSale(owner: Signer, wallet: Wallet, offer: SaleOffer): Promise<string> {
  if (!isFair(offer, wallet)) throw new KeepsiesError("The price just moved. Wait a minute, then try again.", null);
  const args = argsOf(owner.address, offer);
  const auth = [
    new xdr.SorobanAuthorizationEntry({
      credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
      rootInvocation: invocation(BLEND_POOL, "submit", args),
    }),
    xdr.SorobanAuthorizationEntry.fromXdr(offer.permit, "base64"),
  ];
  return submit(owner, [Operation.invokeContractFunction({ contract: BLEND_POOL, function: "submit", args, auth })], { simulate: true });
}
