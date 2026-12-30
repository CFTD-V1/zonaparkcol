"use client";

import { useActionState } from "react";
import { LoaderCircle, LockKeyhole } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { initialLoginState } from "@/modules/identity/action-types";
import { loginAction } from "@/modules/identity/actions";

type LoginFormProps = {
  nextPath: string | null;
};

export function LoginForm({ nextPath }: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(loginAction, initialLoginState);

  return (
    <Card className="border-ink/10 bg-card w-full max-w-md gap-0 overflow-visible border py-0 shadow-[0_24px_60px_-30px_rgba(22,26,38,0.45)] ring-0">
      <div aria-hidden="true" className="parking-line h-1.5 w-full rounded-t-xl" />

      <CardHeader className="gap-2 px-6 pt-7 pb-2 sm:px-8">
        <p className="signage text-muted-foreground">Acceso para parqueaderos</p>
        <h1 className="font-display text-ink text-2xl font-extrabold tracking-[-0.02em] sm:text-[1.7rem]">
          Entra a tu caja
        </h1>
        <CardDescription className="text-[0.95rem] leading-relaxed">
          Usa el correo y la contraseña que te entregó el administrador de tu parqueadero.
        </CardDescription>
      </CardHeader>

      <form action={formAction} method="post" noValidate>
        <CardContent className="space-y-5 px-6 pt-4 pb-2 sm:px-8">
          {state.error ? (
            <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          ) : null}

          {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}

          <div className="space-y-2">
            <Label htmlFor="email" className="text-ink">
              Correo electrónico
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="nombre@parqueadero.co"
              defaultValue={state.email ?? ""}
              required
              aria-invalid={Boolean(state.fieldErrors.email)}
              aria-describedby={state.fieldErrors.email ? "email-error" : undefined}
              className="bg-paper h-11 rounded-xl px-3.5 text-base md:text-base"
            />
            {state.fieldErrors.email ? (
              <p id="email-error" className="text-destructive text-sm font-medium">
                {state.fieldErrors.email}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-ink">
              Contraseña
            </Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Mínimo 8 caracteres"
              required
              aria-invalid={Boolean(state.fieldErrors.password)}
              aria-describedby={state.fieldErrors.password ? "password-error" : undefined}
              className="bg-paper h-11 rounded-xl px-3.5 text-base md:text-base"
            />
            {state.fieldErrors.password ? (
              <p id="password-error" className="text-destructive text-sm font-medium">
                {state.fieldErrors.password}
              </p>
            ) : null}
          </div>
        </CardContent>

        <CardFooter className="border-ink/10 bg-muted/50 mt-4 flex-col items-stretch gap-4 border-t px-6 py-5 sm:px-8">
          <Button
            type="submit"
            disabled={isPending}
            className="bg-ink text-paper hover:bg-ink-soft h-12 w-full rounded-xl text-base font-semibold"
          >
            {isPending ? (
              <>
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                Ingresando…
              </>
            ) : (
              "Entrar a mi parqueadero"
            )}
          </Button>

          <p className="text-muted-foreground flex items-start gap-2 text-xs leading-relaxed">
            <LockKeyhole className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>
              ¿Olvidaste tu contraseña o aún no tienes acceso? Pídele ayuda al dueño o administrador
              de tu parqueadero.
            </span>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
