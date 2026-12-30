"use client";

import { useActionState } from "react";
import { ArrowRight, CheckCircle2, LoaderCircle } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { initialDemoRequestState } from "@/modules/leads/action-types";
import { submitDemoRequest } from "@/modules/leads/actions";
import { COLOMBIAN_CITIES, type DemoRequestCity } from "@/modules/leads/schema";

const FIELD_BASE =
  "h-11 rounded-xl border-ink/15 bg-paper px-3.5 text-base text-ink placeholder:text-muted-foreground/80 md:text-base";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) {
    return null;
  }

  return (
    <p id={id} className="text-destructive text-sm font-medium">
      {message}
    </p>
  );
}

function asCity(value: string | undefined): DemoRequestCity {
  return COLOMBIAN_CITIES.find((city) => city === value) ?? "Neiva";
}

export function DemoRequestForm() {
  const [state, formAction, isPending] = useActionState(submitDemoRequest, initialDemoRequestState);

  if (state.status === "success") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="border-paper/10 bg-card text-ink rounded-3xl border p-6 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.6)] sm:p-8"
      >
        <span className="bg-paid-soft text-paid grid size-12 place-items-center rounded-2xl">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </span>
        <h3 className="font-display text-ink mt-5 text-2xl font-extrabold tracking-[-0.02em]">
          Solicitud recibida
        </h3>
        <p className="text-ink-soft mt-2 text-[0.98rem] leading-relaxed">{state.message}</p>
        <p className="bg-muted text-muted-foreground mt-5 rounded-xl px-4 py-3 text-xs leading-relaxed">
          Mientras tanto puedes seguir conociendo cómo funciona ZonaParkCol. Te escribimos al
          WhatsApp que nos dejaste.
        </p>
      </div>
    );
  }

  const { fieldErrors, values } = state;

  return (
    <div className="border-paper/10 bg-card text-ink rounded-3xl border p-6 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.6)] sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="signage text-muted-foreground">Formulario de demo</p>
          <h3 className="font-display text-ink mt-2 text-2xl font-extrabold tracking-[-0.02em]">
            Agenda tu demo
          </h3>
        </div>
        <span className="bg-signal font-display text-ink rounded-full px-2.5 py-1 text-[0.68rem] font-extrabold tracking-[0.1em] uppercase">
          30 días gratis
        </span>
      </div>

      {/*
        Formulario progresivo: usa la Server Action como action nativo (funciona
        incluso antes de hidratar) y la acción devuelve los valores crudos en caso
        de error para que defaultValue los reponga tras el reset automático de React.
      */}
      <form action={formAction} noValidate className="mt-6 space-y-5">
        {state.status === "error" && state.message ? (
          <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        ) : null}

        {/* Honeypot para bots: invisible para personas y lectores de pantalla. */}
        <div className="absolute -left-[9999px]" aria-hidden="true">
          <label htmlFor="demo-website">No completes este campo</label>
          <input id="demo-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="demo-name" className="text-ink">
              Tu nombre
            </Label>
            <Input
              id="demo-name"
              name="name"
              autoComplete="name"
              placeholder="Marcela Ramírez"
              defaultValue={values?.name ?? ""}
              required
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? "demo-name-error" : undefined}
              className={FIELD_BASE}
            />
            <FieldError id="demo-name-error" message={fieldErrors.name} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="demo-whatsapp" className="text-ink">
              WhatsApp
            </Label>
            <Input
              id="demo-whatsapp"
              name="whatsapp"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="310 123 4567"
              defaultValue={values?.whatsapp ?? ""}
              required
              aria-invalid={Boolean(fieldErrors.whatsapp)}
              aria-describedby={fieldErrors.whatsapp ? "demo-whatsapp-error" : undefined}
              className={FIELD_BASE}
            />
            <FieldError id="demo-whatsapp-error" message={fieldErrors.whatsapp} />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="demo-parking" className="text-ink">
            Nombre del parqueadero
          </Label>
          <Input
            id="demo-parking"
            name="parkingName"
            autoComplete="organization"
            placeholder="Parqueadero El Centro"
            defaultValue={values?.parkingName ?? ""}
            required
            aria-invalid={Boolean(fieldErrors.parkingName)}
            aria-describedby={fieldErrors.parkingName ? "demo-parking-error" : undefined}
            className={FIELD_BASE}
          />
          <FieldError id="demo-parking-error" message={fieldErrors.parkingName} />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="demo-city" className="text-ink">
              Ciudad
            </Label>
            <select
              key={asCity(values?.city)}
              id="demo-city"
              name="city"
              defaultValue={asCity(values?.city)}
              required
              aria-invalid={Boolean(fieldErrors.city)}
              aria-describedby={fieldErrors.city ? "demo-city-error" : undefined}
              className="border-ink/15 bg-paper text-ink focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive h-11 w-full rounded-xl border px-3 text-base transition-colors outline-none focus-visible:ring-3 md:text-base"
            >
              {COLOMBIAN_CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
            <FieldError id="demo-city-error" message={fieldErrors.city} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="demo-sedes" className="text-ink">
              ¿Cuántas sedes tienes?
            </Label>
            <Input
              id="demo-sedes"
              name="sedeCount"
              type="number"
              inputMode="numeric"
              min={1}
              max={500}
              defaultValue={values?.sedeCount ?? "1"}
              required
              aria-invalid={Boolean(fieldErrors.sedeCount)}
              aria-describedby={fieldErrors.sedeCount ? "demo-sedes-error" : undefined}
              className={FIELD_BASE}
            />
            <FieldError id="demo-sedes-error" message={fieldErrors.sedeCount} />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="demo-message" className="text-ink">
            ¿Algo que debamos saber?{" "}
            <span className="text-muted-foreground font-normal">(opcional)</span>
          </Label>
          <Textarea
            id="demo-message"
            name="message"
            rows={3}
            maxLength={600}
            placeholder="Horarios, si manejas mensualidades, tipo de vehículos…"
            defaultValue={values?.message ?? ""}
            aria-invalid={Boolean(fieldErrors.message)}
            aria-describedby={fieldErrors.message ? "demo-message-error" : undefined}
            className="border-ink/15 bg-paper text-ink placeholder:text-muted-foreground/80 min-h-24 rounded-xl px-3.5 py-3 text-base md:text-base"
          />
          <FieldError id="demo-message-error" message={fieldErrors.message} />
        </div>

        <Button
          type="submit"
          disabled={isPending}
          className="bg-signal text-ink hover:bg-signal-strong h-12 w-full rounded-xl text-base font-bold"
        >
          {isPending ? (
            <>
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              Enviando…
            </>
          ) : (
            <>
              Solicitar demo gratis
              <ArrowRight className="size-4" aria-hidden="true" />
            </>
          )}
        </Button>

        <p className="text-muted-foreground text-center text-xs leading-relaxed">
          Al enviar aceptas que te contactemos por WhatsApp sobre ZonaParkCol. Tus datos solo se
          usan para responderte.
        </p>
      </form>
    </div>
  );
}
