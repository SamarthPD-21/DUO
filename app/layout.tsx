import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  axes: ["opsz", "wdth"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "DUO — Samu + Sansu vs The World",
    template: "%s · DUO",
  },
  description:
    "A private basecamp for Samu and Sansu. Tasks, focus, goals and deadlines — one team against the world.",
  applicationName: "DUO",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#12151f",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} h-full antialiased`}
    >
      <body className="min-h-dvh font-sans text-chalk">{children}</body>
    </html>
  );
}
