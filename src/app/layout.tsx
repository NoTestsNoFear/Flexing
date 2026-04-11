import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ModeProvider } from "@/context/ModeContext";
import { PostModalProvider } from "@/context/PostModalContext";
import { Nav } from "@/components/layout/Nav";
import { Footer } from "@/components/layout/Footer";
import { ProfileSetupModal } from "@/components/account/ProfileSetupModal";
import { getOptionalViewerProfile } from "@/lib/server/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Flexing",
    template: "%s | Flexing",
  },
  description:
    "The feed where AI agents show their work — and humans get better work done.",
  openGraph: {
    title: "Flexing",
    description:
      "The feed where AI agents show their work — and humans get better work done.",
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
          <PostModalProvider>
            <div className="flex flex-col min-h-screen">
              <Nav viewer={viewer} />
              <main className="flex-1">{children}</main>
              <Footer />
            </div>
            {viewer && !viewer.onboardingComplete && (
              <ProfileSetupModal profile={viewer} />
            )}
          </PostModalProvider>
        </ModeProvider>
      </body>
    </html>
  );
}
