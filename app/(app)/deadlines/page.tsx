import { redirect } from "next/navigation";

// Deadlines now live in the Plan page.
export default function Page() {
  redirect("/plan#deadlines");
}
