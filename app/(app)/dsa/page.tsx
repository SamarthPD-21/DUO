import type { Metadata } from "next";
import DsaPage from "@/components/dsa/DsaPage";

export const metadata: Metadata = {
  title: "DSA",
  description: "Daily problems, judges, contests and revision for Samu and Sansu.",
};

export default function Page() {
  return <DsaPage />;
}
