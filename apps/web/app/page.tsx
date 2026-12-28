import Link from "next/link";

export default function Landing() {
  return (
    <main>
      <h1>Keepsies</h1>
      <p>Spend dollars. Keep your XLM.</p>
      <ol>
        <li>Choose what to keep. It gets locked, not sold.</li>
        <li>Pay a shop. A lending pool pays it in dollars.</li>
        <li>Repay any day. Everything you locked comes back.</li>
      </ol>
      <p>
        <Link href="/home">I want to pay</Link>
      </p>
      <p>
        <Link href="/shop">I have a shop</Link>
      </p>
      <p>This is a test on Stellar testnet. No real money moves.</p>
    </main>
  );
}
