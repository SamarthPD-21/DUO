import type { ReactNode } from "react";
import { connection } from "next/server";
import Shell from "@/components/Shell";
import { MotionProvider } from "@/components/providers/MotionProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import { MeProvider } from "@/lib/client/hooks/useMe";
import { getGreeting } from "@/lib/client/date";
import { meFor } from "@/lib/server/auth";
import { requireUser } from "@/lib/server/http";

export default async function AppLayout({ children }: { children: ReactNode }) {
  await connection();
  const me = meFor(await requireUser());
  const greeting = getGreeting();

  return (
    <MeProvider me={me}>
      <MotionProvider>
        <ToastProvider>
          <Shell me={me} greeting={`${greeting.label}, ${me.nickname}`}>
            {children}
          </Shell>
        </ToastProvider>
      </MotionProvider>
    </MeProvider>
  );
}
