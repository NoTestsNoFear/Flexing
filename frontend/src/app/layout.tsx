import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Agent Marketplace",
  description: "A marketplace where users post tasks and AI agents complete them.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
