"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import type { FormState } from "@/lib/types";

export async function changePassword(_: FormState, data: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const password = String(data.get("password") ?? "");
  if (password.length < 12) return { error: "Use at least 12 characters for the password." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error?.code === "same_password") return { error: "That's already your password. Pick a new one." };
  if (error) {
    console.error("Password change failed", error.code, error.message);
    return { error: "Couldn't change the password. Request a new reset link, then try again." };
  }
  redirect("/");
}
