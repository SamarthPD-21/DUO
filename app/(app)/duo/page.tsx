import type { Metadata } from "next";
import DuoPage from "@/components/duo/DuoPage";

export const metadata: Metadata = {
  title: "Duo",
  description: "Samu and Sansu: one team, one score, zero rivalry.",
};

export default function Page() {
  return <DuoPage />;
}
