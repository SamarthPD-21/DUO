import type { ReactNode } from "react";
import { connection } from "next/server";
import Shell from "@/components/Shell";

export default async function AppLayout({ children }: { children: ReactNode }) {
  // Render per request: pages compute "today" and must never be frozen at build time.
  await connection();
  return <Shell>{children}</Shell>;
}
