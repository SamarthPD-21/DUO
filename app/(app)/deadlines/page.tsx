import { redirect } from "next/navigation";

// Deadlines now live in the shared space.
export default function Page() {
  redirect("/shared#deadlines");
}
