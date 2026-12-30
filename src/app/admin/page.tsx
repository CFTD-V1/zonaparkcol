import type { Metadata } from "next";
import { Activity, BadgeDollarSign, ClipboardList, Gauge, KeyRound, UserPlus } from "lucide-react";

import { requirePlatformAdmin } from "@/modules/identity/queries";

export const metadata: Metadata = {
  title: "Panel de plataforma",
};

const PLATFORM_MODULES = [
  {
    icon: BadgeDollarSign,
    name: "Negocio",
    detail: "MRR, pruebas activas, conversión y churn por sede.",
  },
  {
    icon: ClipboardList,
    name: "Parqueaderos y suscripciones",
    detail: "Estado de cada tenant, sedes contratadas y fechas de cobro.",
  },
  {
    icon: UserPlus,
    name: "Onboarding",
    detail: "Solicitudes de demo, activación de sedes y acompañamiento.",
  },
  {
    icon: Gauge,
    name: "Uso y salud técnica",
    detail: "Actividad por sede, errores y salud de la base de datos.",
  },
  {
    icon: KeyRound,
    name: "Accesos auditados",
    detail: "Impersonación con motivo, expiración y registro inmutable.",
  },
  {
    icon: Activity,
    name: "Alertas",
    detail: "Pruebas por vencer, pagos pendientes y sedes sin actividad.",
  },
] as const;

export default async function AdminHomePage() {
  const admin = await requirePlatformAdmin();

  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <p className="signage text-signal">Administración de plataforma</p>
        <h1 className="font-display text-paper text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
          Centro de control ZonaParkCol
        </h1>
        <p className="text-paper/70 max-w-2xl text-[0.98rem] leading-relaxed">
          Acceso verificado para <span className="text-paper font-medium">{admin.email}</span>.
          Desde aquí se operará el negocio de la plataforma: clientes, suscripciones, cobros
          manuales y salud del servicio.
        </p>
      </section>

      <section
        aria-labelledby="modulos-plataforma"
        className="border-paper/10 bg-paper/10 grid gap-px overflow-hidden rounded-2xl border sm:grid-cols-2 lg:grid-cols-3"
      >
        <h2 id="modulos-plataforma" className="sr-only">
          Módulos del panel de plataforma
        </h2>
        {PLATFORM_MODULES.map((module) => (
          <div key={module.name} className="bg-ink flex flex-col gap-3 p-6">
            <span className="bg-signal text-ink grid size-10 place-items-center rounded-xl">
              <module.icon className="size-5" aria-hidden="true" />
            </span>
            <h3 className="font-display text-paper text-lg font-bold">{module.name}</h3>
            <p className="text-paper/65 text-sm leading-relaxed">{module.detail}</p>
          </div>
        ))}
      </section>

      <section className="border-signal/30 bg-signal/10 text-paper/85 rounded-2xl border px-5 py-4 text-sm leading-relaxed sm:px-6">
        <span className="text-signal font-semibold">Siguiente hito (Sprint 3):</span> métricas de
        negocio, gestión de tenants y solicitudes de demo. Este panel solo se renderiza tras
        verificar el rol de administrador de plataforma; los datos de clientes se consultarán con el
        rol <code className="text-signal font-mono text-[0.9em]">service_role</code> únicamente en
        el servidor y con registro de auditoría.
      </section>
    </div>
  );
}
