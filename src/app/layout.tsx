import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./mgl.css";
import SiteHeader from "@/components/SiteHeader";
import { getCurrentProfile } from "@/lib/supabase-server";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Mzansi Gaming League",
    template: "%s — MGL",
  },
  description:
    "Where South Africa competes. Structured esports leagues, teams and tournaments across Mzansi.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const profile = await getCurrentProfile();

  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/favicon.svg" type="image/svg+xml"></link>
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <SiteHeader
          user={
            profile
              ? {
                  handle: profile.handle,
                  display_name: profile.display_name,
                  avatar_url: profile.avatar_url,
                  is_admin: profile.is_admin,
                }
              : null
          }
        />
        {children}
      </body>
    </html>
  );
}
