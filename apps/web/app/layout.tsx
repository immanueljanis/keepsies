import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Keepsies",
  description: "Spend or cash out dollars without selling your XLM or your bonds.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
