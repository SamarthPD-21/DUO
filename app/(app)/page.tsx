import type { Metadata } from "next";
import TodayPage from "@/components/today/TodayPage";

export const metadata: Metadata = {
  title: "Today",
  description: "Tasks, focus, check-ins and the team score for today.",
};

export default function Page() {
  return <TodayPage />;
}
