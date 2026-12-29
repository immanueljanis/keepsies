import type { Metadata } from "next";
import { readBill } from "@keepsies/core/bill.ts";
import { AppFrame } from "@/components/app/app-frame";
import { TopBar } from "@/components/app/top-bar";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Screen } from "@/components/ui/screen";
import { PayBill } from "./pay-bill";

export const metadata: Metadata = { title: "Pay", robots: { index: false } };

export default async function PayPage({ searchParams }: PageProps<"/pay">) {
  const bill = readBill(await searchParams);
  return (
    <AppFrame>
      {bill ? (
        <PayBill bill={bill} />
      ) : (
        <Screen header={<TopBar title="Pay" back="/scan" />} footer={<ButtonLink href="/scan" block>Scan again</ButtonLink>}>
          <Notice title="This bill link is broken. Ask the shop for a new QR code." />
        </Screen>
      )}
    </AppFrame>
  );
}
