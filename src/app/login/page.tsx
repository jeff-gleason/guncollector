import type { Metadata } from "next";
import Link from "next/link";
import { Field } from "@/components/fields";
import { ActionForm } from "@/components/form";
import { requestPasswordReset, signIn, signUp } from "./actions";

export const metadata: Metadata = { title: "Sign in" };

const MODES = {
  signin: { title: "Sign in", action: signIn, submit: "Sign in", pending: "Signing in…" },
  signup: { title: "Create your account", action: signUp, submit: "Create account", pending: "Creating…" },
  reset: { title: "Reset your password", action: requestPasswordReset, submit: "Email me a link", pending: "Sending…" },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; link?: string }>;
}) {
  const params = await searchParams;
  const mode = params.mode === "signup" || params.mode === "reset" ? params.mode : "signin";
  const { title, action, submit, pending } = MODES[mode];

  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center px-4 py-10">
      <p className="mb-8 font-display text-2xl font-semibold">Gun Collector</p>
      <h1 className="mb-6 text-4xl">{title}</h1>
      {params.link === "used" && (
        <p className="mb-4">That link has already been used or has expired. Try signing in.</p>
      )}
      <ActionForm key={mode} action={action} submitLabel={submit} pendingLabel={pending}>
        <div className="grid gap-4">
          <Field label="Email" name="email" type="email" required autoComplete="email" />
          {mode !== "reset" && (
            <Field
              label="Password"
              name="password"
              type="password"
              required
              minLength={mode === "signup" ? 12 : undefined}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              hint={mode === "signup" ? "At least 12 characters." : undefined}
            />
          )}
        </div>
      </ActionForm>
      <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
        {mode !== "signin" && (
          <Link href="/login" className="link">
            Sign in instead
          </Link>
        )}
        {mode !== "signup" && (
          <Link href="/login?mode=signup" className="link">
            Create an account
          </Link>
        )}
        {mode !== "reset" && (
          <Link href="/login?mode=reset" className="link">
            Forgot password
          </Link>
        )}
      </p>
    </main>
  );
}
