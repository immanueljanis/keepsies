"use client";

import type { SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { billFromLink, billLink } from "@keepsies/core/bill.ts";
import { KeepsiesError } from "@keepsies/core/chain.ts";
import { Problem } from "@/components/problem";
import { useAction } from "@/lib/session";

export function OpenLink() {
  const router = useRouter();
  const { error, run } = useAction();
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get("link") ?? "");
    run("open", async () => {
      const bill = billFromLink(text);
      if (!bill) throw new KeepsiesError("This is not a Keepsies bill link.", null);
      router.push(billLink("", bill));
    });
  };
  return (
    <form onSubmit={submit}>
      <p>To pay, scan the shop&apos;s QR code with your phone camera, or paste the link.</p>
      <label htmlFor="link">Bill link</label> <input id="link" name="link" required autoComplete="off" spellCheck={false} />{" "}
      <button type="submit">Open</button>
      <Problem text={error} />
    </form>
  );
}
