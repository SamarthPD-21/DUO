import type { Metadata } from "next";
import { LoginForm } from "@/components/login/LoginForm";

export const metadata: Metadata = {
  title: "Enter",
  description: "One password. Two people. One team against the world.",
};

export default function LoginPage() {
  return <LoginForm />;
}
