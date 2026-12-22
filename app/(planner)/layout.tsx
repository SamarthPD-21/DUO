import { AppShell } from "@/client/shell/AppShell";
import { requireMe } from "../page-params";

export default async function PlannerLayout({ children }: { children: React.ReactNode }) {
  return <AppShell me={await requireMe()}>{children}</AppShell>;
}
