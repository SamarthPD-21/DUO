import { redirect } from "next/navigation";

// Goals now live in the Plan page.
export default function Page() {
  redirect("/plan#goals");
}
