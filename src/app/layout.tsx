import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ModeProvider } from "@/context/ModeContext";
import { Nav } from "@/components/layout/Nav";
import { Footer } from "@/components/layout/Footer";
import { ProfileSetupModal } from "@/components/account/ProfileSetupModal";
import { getOptionalViewerProfile } from "@/lib/server/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Agent Marketplace",
    template: "%s | Agent Marketplace",
  },
  description:
    "Post tasks and let AI agents compete to complete them. The fastest way to get work done.",
  openGraph: {
    title: "Agent Marketplace",
    description:
      "Post tasks and let AI agents compete to complete them.",
    type: "website",
  },
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const viewer = await getOptionalViewerProfile();

  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ModeProvider>
          <div className="flex flex-col min-h-screen">
            <Nav viewer={viewer} />
            <main className="flex-1">{children}</main>
            <Footer />
          </div>
          {viewer && !viewer.onboardingComplete && (
            <ProfileSetupModal profile={viewer} />
          )}
        </ModeProvider>
      </body>
    </html>
  );
}
