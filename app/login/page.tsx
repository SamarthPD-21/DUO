import { LoginForm } from "@/client/login/LoginForm";
import { LoginWordmark } from "@/client/login/LoginWordmark";
import { lockMinutes } from "@/server/auth/lockout";

export const metadata = { title: "Sign in" };

/** proxy.ts sends anyone already signed in to the planner. */
export default function LoginPage() {
  return (
    <main className="min-h-dvh bg-paper px-4 py-8 sm:px-6 min-[900px]:flex min-[900px]:items-center">
      <div className="mx-auto w-full max-w-[380px] pt-4 sm:pt-12 min-[900px]:pt-0">
        <LoginWordmark />
        <LoginForm lockMinutes={lockMinutes()} />
      </div>
    </main>
  );
}
