"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import type { LoginState } from "./action-types";
import { resolveLandingPath, sanitizeNextPath } from "./access";
import { loginSchema } from "./schemas";

export async function loginAction(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  const rawEmail = formData.get("email");
  const email = typeof rawEmail === "string" ? rawEmail : undefined;

  if (!parsed.success) {
    const fieldErrors: LoginState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if ((field === "email" || field === "password") && !fieldErrors[field]) {
        fieldErrors[field] = issue.message;
      }
    }

    return { error: "Revisa los datos ingresados.", fieldErrors, email };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error || !data.user) {
    // Mensaje genérico: no revelamos si el correo existe.
    return { error: "Correo o contraseña incorrectos.", fieldErrors: {}, email };
  }

  const [{ count: membershipCount }, { data: adminRow }] = await Promise.all([
    supabase
      .from("memberships")
      .select("id", { count: "exact", head: true })
      .eq("user_id", data.user.id)
      .eq("active", true),
    supabase.from("platform_admins").select("user_id").eq("user_id", data.user.id).maybeSingle(),
  ]);

  const nextPath = sanitizeNextPath(formData.get("next"));
  const destination =
    nextPath ??
    resolveLandingPath({
      hasMembership: (membershipCount ?? 0) > 0,
      isPlatformAdmin: Boolean(adminRow),
    });

  redirect(destination);
}

export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
