import type { Metadata } from "next";
import SharedPage from "@/components/shared/SharedPage";

export const metadata: Metadata = {
  title: "Shared",
  description: "Classes, notes and deadlines that belong to both of you.",
};

export default function Page() {
  return <SharedPage />;
}
