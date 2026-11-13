import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const grotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-grotesk",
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
  themeColor: "#0b0b10",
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
      className={`${inter.variable} ${grotesk.variable} h-full antialiased`}
    >
      <body className="min-h-dvh font-sans text-mist">{children}</body>
    </html>
  );
}
