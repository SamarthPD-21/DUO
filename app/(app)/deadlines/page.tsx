import type { Metadata } from "next";
import DeadlinesPage from "@/components/deadlines/DeadlinesPage";

export const metadata: Metadata = {
  title: "Deadlines",
  description: "The shared calendar, counted down honestly.",
};

export default function Page() {
  return <DeadlinesPage />;
}
