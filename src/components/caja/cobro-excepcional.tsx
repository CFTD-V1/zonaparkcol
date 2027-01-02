"use client";

import type { Ref } from "react";
import { PencilLine, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCop } from "@/lib/money";

export const MOTIVO_EXCEPCION_MAX = 300;

export type CobroExcepcionalProps = {
  /** Solo un administrador o el dueño puede cobrar un valor distinto (el servidor lo exige). */
  permitido: boolean;
  activo: boolean;
  totalCalculadoCop: number;
  monto: string;
  motivo: string;
  errorMonto: string | null;
  errorMotivo: string | null;
  disabled?: boolean;
  montoRef?: Ref<HTMLInputElement>;
  motivoRef?: Ref<HTMLTextAreaElement>;
  onActivar: () => void;
  onCancelar: () => void;
  onMontoChange: (valor: string) => void;
  onMotivoChange: (valor: string) => void;
};

/**
 * Permite cobrar un valor distinto al calculado (Flujo 3, paso 6).
 * El servidor exige el motivo y conserva el total calculado original para auditoría.
 */
export function CobroExcepcional({
  permitido,
  activo,
  totalCalculadoCop,
  monto,
  motivo,
  errorMonto,
  errorMotivo,
  disabled = false,
  montoRef,
  motivoRef,
  onActivar,
  onCancelar,
  onMontoChange,
  onMotivoChange,
}: CobroExcepcionalProps) {
  if (!permitido) {
    return (
      <p className="text-ink-soft text-xs leading-relaxed">
        ¿Necesitas cobrar un valor distinto al calculado? Pide a un administrador o al dueño que lo
        registre con su usuario.
      </p>
    );
  }

  if (!activo) {
    return (
      <button
        type="button"
        onClick={onActivar}
        disabled={disabled}
        className="text-ink focus-visible:outline-ring inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60"
      >
        <PencilLine className="size-3.5" aria-hidden="true" />
        Cobrar un valor distinto
      </button>
    );
  }

  return (
    <fieldset
      className="border-ink/20 bg-muted/30 space-y-3 rounded-xl border px-3.5 py-3"
      disabled={disabled}
    >
      <legend className="text-ink float-left text-sm font-semibold">
        Cobro con valor distinto
      </legend>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onCancelar}
          className="text-ink-soft hover:text-ink focus-visible:outline-ring inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <X className="size-3.5" aria-hidden="true" />
          Usar el valor calculado
        </button>
      </div>
      <p className="text-ink-soft clear-both text-xs leading-relaxed">
        El valor calculado es {formatCop(totalCalculadoCop)}. Ambos valores y el motivo quedan
        registrados en el tiquete y en el turno.
      </p>

      <div className="space-y-1.5">
        <Label htmlFor="total-excepcion" className="text-ink text-sm font-semibold">
          Valor a cobrar (COP)
        </Label>
        <Input
          ref={montoRef}
          id="total-excepcion"
          name="totalExcepcion"
          value={monto}
          onChange={(event) => onMontoChange(event.target.value)}
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          aria-invalid={Boolean(errorMonto)}
          aria-describedby={errorMonto ? "total-excepcion-error" : undefined}
          className="border-ink/20 focus-visible:border-ink h-12 rounded-xl bg-white font-mono text-xl font-bold tabular-nums"
        />
        {errorMonto ? (
          <p
            id="total-excepcion-error"
            role="alert"
            className="text-destructive text-sm font-medium"
          >
            {errorMonto}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="motivo-excepcion" className="text-ink text-sm font-semibold">
          Motivo
        </Label>
        <Textarea
          ref={motivoRef}
          id="motivo-excepcion"
          name="motivoExcepcion"
          value={motivo}
          onChange={(event) => onMotivoChange(event.target.value.slice(0, MOTIVO_EXCEPCION_MAX))}
          rows={2}
          maxLength={MOTIVO_EXCEPCION_MAX}
          placeholder="Ej.: cliente frecuente autorizado por el administrador"
          aria-invalid={Boolean(errorMotivo)}
          aria-describedby={errorMotivo ? "motivo-excepcion-error" : "motivo-excepcion-ayuda"}
          className="border-ink/20 focus-visible:border-ink min-h-16 rounded-xl bg-white"
        />
        {errorMotivo ? (
          <p
            id="motivo-excepcion-error"
            role="alert"
            className="text-destructive text-sm font-medium"
          >
            {errorMotivo}
          </p>
        ) : (
          <p id="motivo-excepcion-ayuda" className="text-ink-soft text-xs">
            Obligatorio. Mínimo 3 caracteres.
          </p>
        )}
      </div>
    </fieldset>
  );
}
