import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { sanitizeNextPath } from "@/modules/identity/access";
import { getSessionUser } from "@/modules/identity/queries";

import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Iniciar sesión",
  description: "Entra al panel de tu parqueadero en ZonaParkCol.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getSessionUser();
  if (user) {
    redirect("/app");
  }

  const params = await searchParams;
  const rawNext = params.next;
  const nextPath = sanitizeNextPath(Array.isArray(rawNext) ? rawNext[0] : rawNext);

  return <LoginForm nextPath={nextPath} />;
}
