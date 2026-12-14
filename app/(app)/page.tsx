import type { Metadata } from "next";
import TodayPage from "@/components/today/TodayPage";

export const metadata: Metadata = {
  title: "Today",
  description: "Today's DSA target, goals and tasks, side by side with your partner.",
};

export default function Page() {
  return <TodayPage />;
}
