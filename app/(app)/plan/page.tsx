import type { Metadata } from "next";
import PlanPage from "@/components/plan/PlanPage";

export const metadata: Metadata = {
  title: "Plan",
  description: "The week for Samu and Sansu: time blocks, classes, deadlines, goals and notes.",
};

export default function Page() {
  return <PlanPage />;
}
