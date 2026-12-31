"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/lib/types";

async function confirmUrl(next: string) {
  const origin = (await headers()).get("origin");
  return origin ? `${origin}/auth/confirm?next=${encodeURIComponent(next)}` : undefined;
}

const read = (data: FormData, name: string) => String(data.get(name) ?? "");

export async function signIn(_: FormState, data: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: read(data, "email").trim(),
    password: read(data, "password"),
  });
  if (error?.code === "email_not_confirmed") {
    return { error: "Confirm your email first, using the link we sent you." };
  }
  if (error?.code === "over_request_rate_limit") {
    return { error: "Too many tries. Wait a few minutes, then try again." };
  }
  if (error) return { error: "That email and password don't match." };
  redirect("/");
}

export async function signUp(_: FormState, data: FormData): Promise<FormState> {
  const password = read(data, "password");
  if (password.length < 12) return { error: "Use at least 12 characters for the password." };
  const supabase = await createClient();
  const { data: result, error } = await supabase.auth.signUp({
    email: read(data, "email").trim(),
    password,
    options: { emailRedirectTo: await confirmUrl("/") },
  });
  if (error) {
    console.error("Sign-up failed", error.code, error.message);
    return {
      error:
        error.code === "weak_password"
          ? "That password is too easy to guess. Pick a longer one."
          : "Couldn't create that account. Only approved email addresses can sign up.",
    };
  }
  if (result.session) redirect("/");
  return { ok: "Check your email for a link to finish setting up your account." };
}

export async function requestPasswordReset(_: FormState, data: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(read(data, "email").trim(), {
    redirectTo: await confirmUrl("/account/password"),
  });
  if (error) {
    console.error("Password reset failed", error.code, error.message);
    return { error: "Couldn't send the email. Wait a minute, then try again." };
  }
  return { ok: "If that address has an account, a reset link is on its way." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
