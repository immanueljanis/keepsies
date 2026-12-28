import { readBill } from "@keepsies/core/bill.ts";
import { PayBill } from "./pay-bill";

export default async function PayPage({ searchParams }: PageProps<"/pay">) {
  const bill = readBill(await searchParams);
  return (
    <main>
      <h1>Pay</h1>
      {bill ? <PayBill bill={bill} /> : <p role="alert">This bill link is broken. Ask the shop for a new QR code.</p>}
    </main>
  );
}
