import { ShieldAlert } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/**
 * Aviso persistente para tenants suspendidos por mora.
 * La regla de oro es que la salida de vehículos y el cierre de turno siguen disponibles.
 */
export function SuspensionBanner({ className }: { className?: string }) {
  return (
    <Alert
      className={
        className ?? "border-destructive/35 bg-destructive/5 text-ink [&>svg]:text-destructive"
      }
    >
      <ShieldAlert aria-hidden="true" />
      <AlertTitle className="text-destructive font-semibold">
        Suscripción suspendida por mora. La salida de vehículos sigue disponible.
      </AlertTitle>
      <AlertDescription className="text-ink-soft">
        Puedes cobrar salidas y cerrar turnos con normalidad. Los cambios de administración quedan
        bloqueados hasta ponerte al día.
      </AlertDescription>
    </Alert>
  );
}
