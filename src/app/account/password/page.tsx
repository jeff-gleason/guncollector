import type { Metadata } from "next";
import { Field } from "@/components/fields";
import { ActionForm } from "@/components/form";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/supabase/server";
import { changePassword } from "./actions";

export const metadata: Metadata = { title: "Change password" };

export default async function PasswordPage() {
  await requireUser();
  return (
    <Shell title="Change password" crumbs={[{ href: "/", label: "Collections" }]}>
      <ActionForm action={changePassword} submitLabel="Save password" className="max-w-sm">
        <Field
          label="New password"
          name="password"
          type="password"
          required
          minLength={12}
          autoComplete="new-password"
          hint="At least 12 characters."
        />
      </ActionForm>
    </Shell>
  );
}
