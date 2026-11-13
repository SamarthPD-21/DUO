import type { Metadata } from "next";
import GoalsPage from "@/components/goals/GoalsPage";

export const metadata: Metadata = {
  title: "Goals",
  description: "Long-game goals and milestones for Samu and Sansu.",
};

export default function Page() {
  return <GoalsPage />;
}
