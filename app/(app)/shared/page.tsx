import { redirect } from "next/navigation";

// Classes and notes now live in the Plan page.
export default function Page() {
  redirect("/plan#classes");
}
