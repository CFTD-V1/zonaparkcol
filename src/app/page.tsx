import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bike,
  Building2,
  CalendarDays,
  Car,
  Check,
  Clock3,
  MapPin,
  Plus,
  Receipt,
  ShieldCheck,
  Users,
  Wallet,
  WifiOff,
  X,
} from "lucide-react";

import { Brand } from "@/components/brand";
import { DemoRequestForm } from "@/components/marketing/demo-request-form";
import { PriceCalculator } from "@/components/marketing/price-calculator";
import { SiteHeader } from "@/components/marketing/site-header";
import { TicketCard } from "@/components/marketing/ticket-card";
import { Button } from "@/components/ui/button";
import { LAUNCH_PRICE_COP, formatCop } from "@/lib/money";

const TICKER_ITEMS = [
  "Entradas",
  "Salidas",
  "Cupos",
  "Mensualidades",
  "Turnos y arqueo",
  "Reportes",
  "Modo offline",
] as const;

const PROBLEMS = [
  "La hora que queda escrita es la de caja, no la de entrada. La diferencia la termina pagando el dueño.",
  "Tocas salir a mirar si hay cupo para carros o motos, sobre todo en horas pico.",
  "Las mensualidades viven en un cuaderno y a fin de mes toca adivinar quién está al día.",
  "Cierras el turno sumando recibos a mano. A veces cuadra; a veces no.",
] as const;

const SOLUTIONS = [
  "La hora de entrada queda registrada cuando el vehículo entra, no cuando llega a caja.",
  "Ves la ocupación de cada sede en pantalla: carros, motos y cupos libres.",
  "Cada mensualidad tiene fecha de vencimiento y estado de pago a la vista.",
  "El cierre del turno suma los cobros por método de pago y queda bloqueado: no se edita.",
] as const;

const INCLUDED_FEATURES = [
  "Entradas, salidas y tiquete digital",
  "Cupos en tiempo real por sede",
  "Tarifas por tipo de vehículo congeladas al entrar",
  "Turnos de caja con cierre inmutable",
  "Mensualidades con vencimiento y estado de pago",
  "Reportes del día por método de pago",
  "Modo offline con sincronización automática",
  "Usuarios con roles: dueño, administrador y cajero",
  "Onboarding asistido y soporte por WhatsApp",
] as const;

const PLAN_ITEMS = [
  "Operación completa de una sede",
  "Cupos, caja, mensualidades y reportes",
  "Modo offline incluido",
  "Onboarding asistido con tus tarifas reales",
  "Soporte por WhatsApp",
] as const;

const FAQS = [
  {
    question: "¿Necesito internet todo el tiempo?",
    answer:
      "No. Si se cae la conexión, la caja sigue registrando entradas y salidas en el dispositivo. Cuando vuelve el internet, ZonaParkCol sincroniza lo pendiente sin duplicar cobros.",
  },
  {
    question: "¿Sirve para motos, carros y camionetas?",
    answer:
      "Sí. Configuras las tarifas por tipo de vehículo de cada sede y la tarifa queda congelada en el momento de la entrada, así que un cambio posterior no altera los cobros en curso.",
  },
  {
    question: "¿Puedo manejar varios parqueaderos?",
    answer:
      "Sí. Un mismo dueño puede tener varias sedes; cada una se cobra a $79.999 COP/mes y se administra con sus propios cupos, tarifas, cajeros y cierre de caja.",
  },
  {
    question: "¿Cómo pago la suscripción?",
    answer:
      "Durante el piloto el pago es manual: transferencia, Nequi o Daviplata. Registramos tu pago en la plataforma y activamos tu suscripción el mismo día.",
  },
  {
    question: "¿Qué pasa si me atraso en un pago?",
    answer:
      "Te avisamos y te damos un plazo. Si la suscripción se suspende por mora, se limitan las funciones de administración, pero la salida de vehículos sigue funcionando y tu información se conserva completa.",
  },
  {
    question: "¿Quién puede ver la información de mi parqueadero?",
    answer:
      "Solo las personas de tu parqueadero, cada una según su rol. Cada cliente está aislado de los demás a nivel de base de datos, y el equipo de plataforma solo accede con autorización y registro de auditoría.",
  },
  {
    question: "¿Cómo empiezo?",
    answer:
      "Déjanos tus datos en el formulario de demo. Conversamos unos minutos, configuramos tu sede con tus tarifas y empiezas tus 30 días gratis sin tarjeta.",
  },
] as const;

const DEMO_STEPS = [
  {
    title: "Nos dejas tus datos",
    detail: "Cuéntanos el nombre de tu parqueadero, la ciudad y cuántas sedes tienes.",
  },
  {
    title: "Conversamos por WhatsApp",
    detail: "Te escribimos para conocer cómo cobras hoy y agendar una demo corta.",
  },
  {
    title: "Arrancas tus 30 días gratis",
    detail: "Cargamos tus tarifas y te acompañamos en la primera semana de operación.",
  },
] as const;

const FOOTER_LINKS = [
  { href: "#como-funciona", label: "Cómo funciona" },
  { href: "#funciones", label: "Funciones" },
  { href: "#precio", label: "Precio" },
  { href: "#preguntas", label: "Preguntas" },
] as const;

function TickerStrip() {
  return (
    <div className="border-ink bg-signal text-ink border-y-2">
      <ul className="font-display mx-auto flex w-full max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-5 py-3 text-[0.82rem] font-extrabold tracking-[0.05em] uppercase sm:justify-between sm:px-8 sm:text-sm">
        {TICKER_ITEMS.map((item, index) => (
          <li key={item} className="inline-flex items-center gap-3">
            <span>{item}</span>
            {index < TICKER_ITEMS.length - 1 ? (
              <span aria-hidden="true" className="text-ink/35">
                /
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function HeroSection() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="bay-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_88%)] opacity-60"
      />

      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-14 px-5 pt-12 pb-16 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:pt-20 lg:pb-24">
        <div>
          <p className="signage border-ink/15 bg-card text-ink-soft inline-flex items-center gap-2 rounded-full border px-3 py-1.5">
            <span aria-hidden="true" className="bg-paid size-2 rounded-full" />
            Piloto abierto en Neiva y el Huila
          </p>

          <h1 className="font-display text-ink mt-6 text-[2.7rem] leading-[0.95] font-black tracking-[-0.045em] sm:text-6xl lg:text-[4.35rem]">
            Tu parqueadero,
            <br />
            <span className="relative inline-block">
              <span
                aria-hidden="true"
                className="bg-signal absolute inset-x-[-0.08em] bottom-[0.03em] -z-10 h-[0.4em] -rotate-1"
              />
              sin papelitos.
            </span>
          </h1>

          <p className="text-ink-soft mt-6 max-w-xl text-lg leading-relaxed">
            ZonaParkCol registra la hora real de entrada, calcula el cobro al salir y cuadra la caja
            del día. Funciona en tu computador o celular, incluso cuando se cae el internet.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              asChild
              className="bg-ink text-paper hover:bg-ink-soft h-13 rounded-xl px-6 text-base font-semibold"
            >
              <a href="#demo">
                Solicitar demo gratis
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
            </Button>
            <Button
              asChild
              variant="outline"
              className="border-ink/20 bg-card text-ink hover:bg-signal/50 h-13 rounded-xl px-6 text-base font-semibold"
            >
              <a href="#como-funciona">Ver cómo funciona</a>
            </Button>
          </div>

          <dl className="border-ink/10 bg-ink/10 mt-9 grid max-w-xl grid-cols-3 gap-px overflow-hidden rounded-2xl border">
            <div className="bg-card px-4 py-3.5">
              <dt className="signage text-muted-foreground">Prueba</dt>
              <dd className="font-display text-ink mt-1 text-base leading-tight font-extrabold sm:text-lg">
                30 días gratis
              </dd>
            </div>
            <div className="bg-card px-4 py-3.5">
              <dt className="signage text-muted-foreground">Precio</dt>
              <dd className="font-display text-ink mt-1 text-base leading-tight font-extrabold sm:text-lg">
                $79.999/mes
              </dd>
            </div>
            <div className="bg-card px-4 py-3.5">
              <dt className="signage text-muted-foreground">Cobro</dt>
              <dd className="font-display text-ink mt-1 text-base leading-tight font-extrabold sm:text-lg">
                Por sede
              </dd>
            </div>
          </dl>
        </div>

        <div className="relative mx-auto w-full max-w-[30rem] lg:mr-0">
          <div className="bg-ink relative overflow-hidden rounded-[2.25rem] px-4 pt-12 pb-12 shadow-[0_40px_80px_-40px_rgba(22,26,38,0.85)] sm:px-10 sm:pt-14 sm:pb-14">
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[linear-gradient(to_right,rgba(245,240,230,0.09)_1px,transparent_1px),linear-gradient(to_bottom,rgba(245,240,230,0.09)_1px,transparent_1px)] bg-[size:44px_44px]"
            />
            <div
              aria-hidden="true"
              className="bg-signal/25 absolute -top-20 -right-20 size-64 rounded-full blur-3xl"
            />

            <TicketCard className="relative z-10 mx-auto -rotate-2" />

            <div
              aria-hidden="true"
              className="bg-signal font-display text-ink absolute top-6 left-5 z-20 hidden -rotate-3 items-center gap-2 rounded-xl px-3 py-2 text-[0.7rem] font-extrabold tracking-[0.08em] uppercase shadow-lg sm:flex"
            >
              <span className="relative flex size-2">
                <span className="bg-paid absolute inline-flex size-full animate-ping rounded-full opacity-60" />
                <span className="bg-paid relative inline-flex size-2 rounded-full" />
              </span>
              Entrada registrada
            </div>

            <div
              aria-hidden="true"
              className="border-paper/15 bg-ink-soft/95 text-paper absolute right-4 bottom-5 z-20 hidden rotate-2 rounded-xl border px-3.5 py-2.5 shadow-xl sm:block"
            >
              <p className="text-paper/60 font-mono text-[0.62rem] tracking-[0.12em] uppercase">
                Cupos · Sede Centro
              </p>
              <p className="font-display mt-0.5 text-sm font-bold">12 carros · 7 motos libres</p>
            </div>
          </div>

          <p className="text-muted-foreground mt-3 text-center text-xs">
            Ejemplo del tiquete digital que recibe tu cliente al pagar.
          </p>
        </div>
      </div>
    </section>
  );
}

function ProblemSection() {
  return (
    <section className="relative py-20 sm:py-24" aria-labelledby="problema-titulo">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="max-w-3xl">
          <p className="signage text-muted-foreground">El problema</p>
          <h2
            id="problema-titulo"
            className="font-display text-ink mt-3 text-3xl leading-[1.02] font-extrabold tracking-[-0.03em] sm:text-4xl lg:text-[2.9rem]"
          >
            Un papelito se pierde. Una hora mal anotada, también.
          </h2>
          <p className="text-ink-soft mt-4 max-w-2xl text-[1.02rem] leading-relaxed">
            La operación de siempre funciona, pero cobra caro: discusiones en la salida, cupos que
            solo existen en la cabeza del encargado y cierres de caja que no cuadran.
          </p>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          <div className="border-ink/10 bg-card/70 rounded-3xl border p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-ink text-lg font-extrabold">
                Con papelito y cuaderno
              </h3>
              <span className="border-destructive/25 bg-destructive/5 text-destructive rounded-full border px-2.5 py-1 text-xs font-bold">
                Hoy
              </span>
            </div>
            <ul className="mt-6 space-y-4">
              {PROBLEMS.map((problem) => (
                <li
                  key={problem}
                  className="text-ink-soft flex gap-3 text-[0.98rem] leading-relaxed"
                >
                  <span className="bg-destructive/10 text-destructive mt-0.5 grid size-6 shrink-0 place-items-center rounded-full">
                    <X className="size-3.5" strokeWidth={3} aria-hidden="true" />
                  </span>
                  <span>{problem}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-ink text-paper relative overflow-hidden rounded-3xl p-6 shadow-[0_30px_60px_-40px_rgba(22,26,38,0.9)] sm:p-8">
            <div
              aria-hidden="true"
              className="bg-signal/20 absolute -top-16 -right-12 size-48 rounded-full blur-3xl"
            />
            <div className="relative flex items-center justify-between gap-4">
              <h3 className="font-display text-lg font-extrabold">Con ZonaParkCol</h3>
              <span className="bg-signal text-ink rounded-full px-2.5 py-1 text-xs font-extrabold">
                En orden
              </span>
            </div>
            <ul className="relative mt-6 space-y-4">
              {SOLUTIONS.map((solution) => (
                <li
                  key={solution}
                  className="text-paper/85 flex gap-3 text-[0.98rem] leading-relaxed"
                >
                  <span className="bg-signal text-ink mt-0.5 grid size-6 shrink-0 place-items-center rounded-full">
                    <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                  </span>
                  <span>{solution}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

type StepCardProps = {
  number: string;
  label: string;
  title: string;
  description: string;
  children: ReactNode;
};

function StepCard({ number, label, title, description, children }: StepCardProps) {
  return (
    <li className="border-paper/10 bg-paper/[0.04] flex flex-col rounded-3xl border p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <span className="font-display text-signal/90 text-4xl leading-none font-black">
          {number}
        </span>
        <span className="signage border-paper/15 text-paper/70 rounded-full border px-2.5 py-1">
          {label}
        </span>
      </div>
      <h3 className="font-display text-paper mt-4 text-xl font-bold tracking-[-0.01em]">{title}</h3>
      <p className="text-paper/70 mt-2 text-[0.95rem] leading-relaxed">{description}</p>
      {children}
    </li>
  );
}

function HowItWorksSection() {
  return (
    <section
      id="como-funciona"
      className="bg-ink text-paper relative scroll-mt-20 overflow-hidden py-20 sm:py-24"
      aria-labelledby="como-funciona-titulo"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(245,240,230,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(245,240,230,0.06)_1px,transparent_1px)] bg-[size:56px_56px]"
      />

      <div className="relative mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="max-w-3xl">
          <p className="signage text-signal">Cómo funciona</p>
          <h2
            id="como-funciona-titulo"
            className="font-display text-paper mt-3 text-3xl leading-[1] font-black tracking-[-0.035em] sm:text-4xl lg:text-[3rem]"
          >
            Tres momentos. Cero cuentas a mano.
          </h2>
          <p className="text-paper/70 mt-4 max-w-2xl text-[1.02rem] leading-relaxed">
            La operación cabe en tres pantallas simples, pensadas para usarse en horas pico, con una
            mano y sin manuales eternos.
          </p>
        </div>

        <ol className="mt-12 grid gap-5 lg:grid-cols-3">
          <StepCard
            number="01"
            label="Entrada"
            title="Entra el vehículo"
            description="Escribes la placa y el tipo de vehículo. El sistema guarda la hora exacta y congela la tarifa de esa entrada."
          >
            <div aria-hidden="true" className="bg-paper text-ink mt-6 rounded-2xl p-4">
              <div className="text-muted-foreground flex items-center justify-between text-[0.65rem] font-bold tracking-[0.14em] uppercase">
                <span>Entrada · Sede Centro</span>
                <span className="font-mono">8:14 a. m.</span>
              </div>
              <div className="border-ink mt-3 flex items-center justify-between gap-3 rounded-xl border-2 bg-white px-3 py-2.5">
                <span className="font-mono text-xl font-bold tracking-[0.08em]">ABC 123</span>
                <Car className="text-ink/60 size-5" />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-center text-sm font-semibold">
                <span className="bg-ink text-paper rounded-lg px-3 py-2">Carro</span>
                <span className="bg-muted text-ink-soft inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2">
                  <Bike className="size-4" />
                  Moto
                </span>
              </div>
              <div className="bg-signal/50 text-ink mt-3 flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold">
                <span>Tarifa congelada</span>
                <span className="font-mono">$3.500 / hora</span>
              </div>
              <div className="bg-ink text-paper mt-3 rounded-lg py-2.5 text-center text-sm font-bold">
                Registrar entrada
              </div>
            </div>
          </StepCard>

          <StepCard
            number="02"
            label="Salida"
            title="Sale el vehículo"
            description="Buscas la placa, revisas el tiempo real y el cobro calculado. Cobras en efectivo o por transferencia y entregas el tiquete."
          >
            <div aria-hidden="true" className="bg-paper text-ink mt-6 rounded-2xl p-4">
              <div className="text-muted-foreground flex items-center justify-between text-[0.65rem] font-bold tracking-[0.14em] uppercase">
                <span>Salida · Placa</span>
                <span className="font-mono">10:42 a. m.</span>
              </div>
              <div className="border-ink mt-3 rounded-xl border-2 bg-white px-3 py-2.5 font-mono text-xl font-bold tracking-[0.08em]">
                ABC 123
              </div>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Tiempo</dt>
                  <dd className="font-semibold">2 h 28 min</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Tarifa congelada</dt>
                  <dd className="font-mono font-semibold">$3.500 / hora</dd>
                </div>
              </dl>
              <div className="border-ink/20 mt-3 flex items-end justify-between border-t border-dashed pt-3">
                <span className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                  Total
                </span>
                <span className="font-display text-2xl font-black tracking-[-0.02em]">$10.500</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs font-semibold">
                <span className="bg-ink text-paper rounded-lg px-2 py-2">Efectivo</span>
                <span className="bg-muted text-ink-soft rounded-lg px-2 py-2">Transferencia</span>
              </div>
              <div className="bg-paid mt-2 rounded-lg py-2.5 text-center text-sm font-bold text-white">
                Cobrar y entregar
              </div>
            </div>
          </StepCard>

          <StepCard
            number="03"
            label="Caja"
            title="Cierras el turno"
            description="El arqueo suma lo recibido por cada método de pago. Al cerrar, el turno queda inmutable para que nadie lo edite después."
          >
            <div aria-hidden="true" className="bg-paper text-ink mt-6 rounded-2xl p-4">
              <div className="text-muted-foreground flex items-center justify-between text-[0.65rem] font-bold tracking-[0.14em] uppercase">
                <span>Cierre de turno #14</span>
                <span className="font-mono">7:02 p. m.</span>
              </div>
              <dl className="mt-3 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-ink-soft inline-flex items-center gap-2">
                    <Wallet className="text-ink/50 size-4" />
                    Efectivo
                  </dt>
                  <dd className="font-mono font-semibold">$420.000</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-soft inline-flex items-center gap-2">
                    <Receipt className="text-ink/50 size-4" />
                    Transferencias
                  </dt>
                  <dd className="font-mono font-semibold">$85.000</dd>
                </div>
              </dl>
              <div className="border-ink/20 mt-3 flex items-end justify-between border-t border-dashed pt-3">
                <span className="text-muted-foreground text-xs font-bold tracking-wide uppercase">
                  Total recibido
                </span>
                <span className="font-display text-2xl font-black tracking-[-0.02em]">
                  $505.000
                </span>
              </div>
              <div className="bg-paid-soft mt-3 flex items-center justify-between gap-2 rounded-lg px-3 py-2.5">
                <span className="text-paid inline-flex items-center gap-1.5 text-xs font-bold">
                  <Check className="size-4" strokeWidth={3} />
                  Arqueo cuadrado
                </span>
                <span className="text-paid font-mono text-[0.62rem]">Turno cerrado</span>
              </div>
              <div className="bg-muted text-ink-soft mt-3 rounded-lg px-3 py-2 text-center text-xs font-medium">
                Lo cerrado no se edita
              </div>
            </div>
          </StepCard>
        </ol>
      </div>
    </section>
  );
}

function FeaturesSection() {
  return (
    <section
      id="funciones"
      className="scroll-mt-20 py-20 sm:py-24"
      aria-labelledby="funciones-titulo"
    >
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="max-w-3xl">
          <p className="signage text-muted-foreground">Funciones</p>
          <h2
            id="funciones-titulo"
            className="font-display text-ink mt-3 text-3xl leading-[1.02] font-extrabold tracking-[-0.03em] sm:text-4xl lg:text-[2.9rem]"
          >
            Hecho para la caseta, no para un manual.
          </h2>
          <p className="text-ink-soft mt-4 max-w-2xl text-[1.02rem] leading-relaxed">
            Cada pantalla está pensada para operar rápido en horas pico y para dueños que no son
            ingenieros.
          </p>
        </div>

        <div className="mt-10 grid gap-4 lg:grid-cols-12">
          {/* Cupos en tiempo real */}
          <article className="border-ink/10 bg-card rounded-3xl border p-6 sm:p-8 lg:col-span-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-ink text-xl font-extrabold tracking-[-0.01em]">
                  Cupos en tiempo real
                </h3>
                <p className="text-ink-soft mt-2 max-w-lg text-[0.98rem] leading-relaxed">
                  Olvídate de salir a mirar. La ocupación de carros y motos se actualiza con cada
                  entrada y cada salida, por sede.
                </p>
              </div>
              <span className="bg-ink text-signal hidden size-11 shrink-0 place-items-center rounded-2xl sm:grid">
                <Car className="size-5" aria-hidden="true" />
              </span>
            </div>

            <div
              aria-hidden="true"
              className="bg-paper ring-ink/10 mt-7 space-y-4 rounded-2xl p-4 ring-1 sm:p-5"
            >
              <div>
                <div className="text-ink flex items-center justify-between text-sm font-semibold">
                  <span className="inline-flex items-center gap-2">
                    <Car className="text-ink/50 size-4" />
                    Carros
                  </span>
                  <span className="text-ink-soft font-mono text-xs">12 / 20 ocupados</span>
                </div>
                <div className="bg-ink/10 mt-2 h-2.5 overflow-hidden rounded-full">
                  <div className="bg-ink h-full w-[60%] rounded-full" />
                </div>
              </div>
              <div>
                <div className="text-ink flex items-center justify-between text-sm font-semibold">
                  <span className="inline-flex items-center gap-2">
                    <Bike className="text-ink/50 size-4" />
                    Motos
                  </span>
                  <span className="text-ink-soft font-mono text-xs">8 / 15 ocupados</span>
                </div>
                <div className="bg-ink/10 mt-2 h-2.5 overflow-hidden rounded-full">
                  <div className="bg-signal-strong h-full w-[53%] rounded-full" />
                </div>
              </div>
            </div>
          </article>

          {/* Modo offline */}
          <article className="border-ink bg-signal text-ink flex flex-col rounded-3xl border-2 p-6 sm:p-8 lg:col-span-5">
            <span className="bg-ink text-signal grid size-11 place-items-center rounded-2xl">
              <WifiOff className="size-5" aria-hidden="true" />
            </span>
            <h3 className="font-display mt-5 text-xl font-extrabold tracking-[-0.01em]">
              Si se cae el internet, la caja sigue.
            </h3>
            <p className="text-ink/85 mt-2 text-[0.98rem] leading-relaxed">
              Las entradas y salidas se guardan en el dispositivo y se sincronizan solas cuando
              vuelve la conexión, sin duplicar cobros.
            </p>
            <div className="mt-auto pt-6">
              <p className="bg-ink text-paper inline-flex items-center gap-2 rounded-full px-3.5 py-2 font-mono text-xs font-semibold">
                <span aria-hidden="true" className="bg-signal size-2 animate-pulse rounded-full" />3
                movimientos por sincronizar
              </p>
            </div>
          </article>

          {/* Tarifas */}
          <article className="border-ink/10 bg-card rounded-3xl border p-6 lg:col-span-4">
            <span className="bg-muted text-ink grid size-10 place-items-center rounded-xl">
              <Clock3 className="size-5" aria-hidden="true" />
            </span>
            <h3 className="font-display text-ink mt-4 text-lg font-extrabold">
              Tarifa congelada al entrar
            </h3>
            <p className="text-ink-soft mt-2 text-[0.95rem] leading-relaxed">
              Configura precios por tipo de vehículo. Aunque los cambies después, cada cobro en
              curso respeta la tarifa con la que entró el vehículo.
            </p>
            <div className="mt-5 flex flex-wrap gap-2" aria-hidden="true">
              {["Carro", "Moto", "Camioneta"].map((tipo) => (
                <span
                  key={tipo}
                  className="border-ink/10 bg-paper text-ink-soft rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold"
                >
                  {tipo}
                </span>
              ))}
            </div>
          </article>

          {/* Turnos */}
          <article className="border-ink/10 bg-card rounded-3xl border p-6 lg:col-span-4">
            <span className="bg-muted text-ink grid size-10 place-items-center rounded-xl">
              <Wallet className="size-5" aria-hidden="true" />
            </span>
            <h3 className="font-display text-ink mt-4 text-lg font-extrabold">
              Turnos y arqueo de caja
            </h3>
            <p className="text-ink-soft mt-2 text-[0.95rem] leading-relaxed">
              Cada cajero abre su turno con base en efectivo y lo cierra con el conteo. El turno
              cerrado queda inmutable para la auditoría.
            </p>
            <p className="bg-ink text-paper mt-5 inline-flex rounded-lg px-2.5 py-1.5 font-mono text-xs font-semibold">
              Turno #14 · cerrado
            </p>
          </article>

          {/* Mensualidades */}
          <article className="border-ink/10 bg-card rounded-3xl border p-6 lg:col-span-4">
            <span className="bg-muted text-ink grid size-10 place-items-center rounded-xl">
              <CalendarDays className="size-5" aria-hidden="true" />
            </span>
            <h3 className="font-display text-ink mt-4 text-lg font-extrabold">
              Mensualidades al día
            </h3>
            <p className="text-ink-soft mt-2 text-[0.95rem] leading-relaxed">
              Registra clientes mensuales por vehículo y sede, con fecha de vencimiento y estado de
              pago a la vista.
            </p>
            <p className="bg-paid-soft text-paid mt-5 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold">
              <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
              Al día hasta el 30
            </p>
          </article>

          {/* Multisede */}
          <article className="bg-ink text-paper relative overflow-hidden rounded-3xl p-6 sm:p-8 lg:col-span-7">
            <div
              aria-hidden="true"
              className="bg-signal/20 absolute -right-16 -bottom-16 size-48 rounded-full blur-3xl"
            />
            <div className="relative flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-lg">
                <h3 className="font-display text-xl font-extrabold tracking-[-0.01em]">
                  Varias sedes, una sola cuenta
                </h3>
                <p className="text-paper/70 mt-2 text-[0.98rem] leading-relaxed">
                  Cada sede es un parqueadero con sus propias tarifas, cupos, cajeros y cierre de
                  caja. Tú ves todo desde el mismo lugar y pagas por sede.
                </p>
              </div>
              <span className="bg-signal text-ink grid size-11 shrink-0 place-items-center rounded-2xl">
                <Building2 className="size-5" aria-hidden="true" />
              </span>
            </div>
            <div className="relative mt-6 flex flex-wrap gap-2" aria-hidden="true">
              {["Sede Centro", "Sede La Terminal", "Sede Principal"].map((sede) => (
                <span
                  key={sede}
                  className="border-paper/15 bg-paper/5 text-paper/80 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
                >
                  {sede}
                </span>
              ))}
              <span className="bg-signal text-ink inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold">
                <Users className="size-3.5" aria-hidden="true" />
                Dueño · Administrador · Cajero
              </span>
            </div>
          </article>

          {/* Reportes */}
          <article className="border-ink/10 bg-card rounded-3xl border p-6 sm:p-8 lg:col-span-5">
            <h3 className="font-display text-ink text-xl font-extrabold tracking-[-0.01em]">
              Reportes que se entienden
            </h3>
            <p className="text-ink-soft mt-2 text-[0.98rem] leading-relaxed">
              Al final del día sabes cuánto entró, por qué método de pago y cuántos vehículos
              pasaron por cada sede.
            </p>
            <div
              aria-hidden="true"
              className="bg-paper ring-ink/10 mt-6 space-y-2.5 rounded-2xl p-4 font-mono text-xs ring-1"
            >
              <div className="flex justify-between">
                <span className="text-muted-foreground">Efectivo</span>
                <span className="text-ink font-semibold">$420.000</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Transferencias</span>
                <span className="text-ink font-semibold">$85.000</span>
              </div>
              <div className="border-ink/20 flex justify-between border-t border-dashed pt-2.5 text-sm">
                <span className="text-ink font-sans font-bold">Total del día</span>
                <span className="text-ink font-bold">$505.000</span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

function TrustBand() {
  return (
    <section
      className="border-ink bg-signal text-ink border-y-2 py-14 sm:py-16"
      aria-labelledby="mora-titulo"
    >
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 sm:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        <div>
          <p className="signage text-ink/70">Regla de oro</p>
          <h2
            id="mora-titulo"
            className="font-display mt-3 text-3xl leading-[0.98] font-black tracking-[-0.035em] sm:text-4xl lg:text-[3.1rem]"
          >
            Si te atrasas en un pago, no encerramos a tus clientes.
          </h2>
        </div>
        <div className="space-y-4">
          <p className="text-ink/85 text-[1.02rem] leading-relaxed">
            La suspensión por mora limita las funciones de administración de tu cuenta, pero nunca
            bloquea la salida de vehículos ni borra tu información. Un parqueadero no puede
            secuestrar a nadie, y tu operación tampoco debería quedar secuestrada.
          </p>
          <ul className="flex flex-wrap gap-2">
            <li className="bg-ink text-paper inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold">
              <ShieldCheck className="text-signal size-3.5" aria-hidden="true" />
              Salida de vehículos: siempre disponible
            </li>
            <li className="bg-ink text-paper inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold">
              <ShieldCheck className="text-signal size-3.5" aria-hidden="true" />
              Tus datos: siempre tuyos
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

function PricingSection() {
  return (
    <section id="precio" className="scroll-mt-20 py-20 sm:py-24" aria-labelledby="precio-titulo">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="max-w-3xl">
          <p className="signage text-muted-foreground">Precio</p>
          <h2
            id="precio-titulo"
            className="font-display text-ink mt-3 text-3xl leading-[1.02] font-extrabold tracking-[-0.03em] sm:text-4xl lg:text-[2.9rem]"
          >
            Un precio claro por sede. Sin sorpresas.
          </h2>
          <p className="text-ink-soft mt-4 max-w-2xl text-[1.02rem] leading-relaxed">
            Empieza con 30 días gratis, sin tarjeta. Durante el piloto el pago es manual
            —transferencia, Nequi o Daviplata— y activamos tu sede apenas confirmamos.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
          <div className="space-y-6">
            <div className="border-ink/10 bg-card rounded-3xl border p-6 sm:p-8">
              <h3 className="font-display text-ink text-lg font-extrabold">
                Todo esto incluido en cada sede
              </h3>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {INCLUDED_FEATURES.map((feature) => (
                  <li key={feature} className="text-ink-soft flex gap-2.5 text-sm leading-relaxed">
                    <Check
                      className="text-paid mt-0.5 size-4 shrink-0"
                      strokeWidth={3}
                      aria-hidden="true"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <PriceCalculator />
          </div>

          <div className="lg:sticky lg:top-24">
            <div className="border-ink bg-card overflow-hidden rounded-3xl border-2 shadow-[8px_8px_0_0_var(--ink)]">
              <div className="bg-ink text-paper flex items-center justify-between px-6 py-3.5">
                <span className="font-display text-sm font-extrabold">Plan por sede</span>
                <span className="bg-signal text-ink rounded-full px-2.5 py-0.5 text-[0.68rem] font-extrabold tracking-wide uppercase">
                  Piloto
                </span>
              </div>

              <div className="px-6 py-6 sm:px-7">
                <p className="signage text-muted-foreground">Precio de lanzamiento</p>
                <p className="mt-2 flex flex-wrap items-end gap-2">
                  <span className="font-display text-ink text-5xl leading-none font-black tracking-[-0.04em] sm:text-[3.4rem]">
                    {formatCop(LAUNCH_PRICE_COP)}
                  </span>
                  <span className="text-ink-soft pb-1.5 text-sm font-semibold">COP / mes</span>
                </p>
                <p className="text-paid mt-2 text-sm font-semibold">
                  Primeros 30 días: $0 · sin tarjeta
                </p>

                <div className="my-6 flex items-center gap-3" aria-hidden="true">
                  <span className="border-ink/25 h-px flex-1 border-t border-dashed" />
                  <span className="bg-ink/25 size-1.5 rounded-full" />
                  <span className="border-ink/25 h-px flex-1 border-t border-dashed" />
                </div>

                <ul className="space-y-3">
                  {PLAN_ITEMS.map((item) => (
                    <li key={item} className="text-ink flex gap-2.5 text-sm leading-relaxed">
                      <Check
                        className="text-paid mt-0.5 size-4 shrink-0"
                        strokeWidth={3}
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  asChild
                  className="bg-signal text-ink hover:bg-signal-strong mt-7 h-12 w-full rounded-xl text-base font-bold"
                >
                  <a href="#demo">
                    Empezar con 30 días gratis
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </a>
                </Button>

                <p className="text-muted-foreground mt-3 text-center text-xs leading-relaxed">
                  Pago mensual por sede. Si tienes varias sedes, cada una cuesta{" "}
                  {formatCop(LAUNCH_PRICE_COP)} COP/mes y se factura junto.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function FaqSection() {
  return (
    <section
      id="preguntas"
      className="border-ink/10 scroll-mt-20 border-t py-20 sm:py-24"
      aria-labelledby="preguntas-titulo"
    >
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="signage text-muted-foreground">Preguntas frecuentes</p>
          <h2
            id="preguntas-titulo"
            className="font-display text-ink mt-3 text-3xl leading-[1.02] font-extrabold tracking-[-0.03em] sm:text-4xl"
          >
            Lo que suelen preguntarnos los dueños.
          </h2>
          <p className="text-ink-soft mt-4 text-[0.98rem] leading-relaxed">
            ¿Falta alguna? Déjanosla en el formulario de demo y la respondemos sin compromiso.
          </p>
        </div>

        <div className="divide-ink/10 border-ink/10 divide-y border-y">
          {FAQS.map((faq) => (
            <details key={faq.question} className="group py-5">
              <summary className="font-display text-ink focus-visible:outline-ring flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg text-base font-bold outline-none focus-visible:outline-2 focus-visible:outline-offset-4 sm:text-lg [&::-webkit-details-marker]:hidden">
                {faq.question}
                <span className="border-ink/15 bg-card text-ink grid size-8 shrink-0 place-items-center rounded-full border transition-transform duration-200 group-open:rotate-45">
                  <Plus className="size-4" aria-hidden="true" />
                </span>
              </summary>
              <p className="text-ink-soft mt-3 max-w-2xl pr-10 text-[0.95rem] leading-relaxed">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function DemoSection() {
  return (
    <section
      id="demo"
      className="bg-ink text-paper relative scroll-mt-20 overflow-hidden py-20 sm:py-24"
      aria-labelledby="demo-titulo"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(245,240,230,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(245,240,230,0.06)_1px,transparent_1px)] bg-[size:56px_56px]"
      />
      <div
        aria-hidden="true"
        className="bg-signal/15 pointer-events-none absolute -top-24 -right-24 size-72 rounded-full blur-3xl"
      />

      <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
        <div>
          <p className="signage text-signal">Demo asistida</p>
          <h2
            id="demo-titulo"
            className="font-display text-paper mt-3 text-3xl leading-[1] font-black tracking-[-0.035em] sm:text-4xl lg:text-[3rem]"
          >
            Cuéntanos de tu parqueadero.
          </h2>
          <p className="text-paper/70 mt-4 text-[1.02rem] leading-relaxed">
            Te mostramos ZonaParkCol con tus propias tarifas, te ayudamos a configurar tu sede y
            arrancas tus 30 días gratis. Sin compromiso y sin tarjeta.
          </p>

          <ol className="mt-8 space-y-5">
            {DEMO_STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span className="text-signal mt-0.5 font-mono text-sm font-bold">0{index + 1}</span>
                <div>
                  <h3 className="font-display text-paper text-base font-bold">{step.title}</h3>
                  <p className="text-paper/65 mt-1 text-sm leading-relaxed">{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>

          <p className="border-paper/10 text-paper/60 mt-8 border-t pt-5 text-sm">
            ¿Ya tienes cuenta?{" "}
            <Link
              href="/login"
              className="text-signal hover:text-paper font-semibold underline underline-offset-4"
            >
              Inicia sesión aquí
            </Link>
            .
          </p>
        </div>

        <DemoRequestForm />
      </div>
    </section>
  );
}

function SiteFooter() {
  return (
    <footer className="border-paper/10 bg-ink text-paper border-t">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-10 sm:px-8 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm space-y-3">
          <Brand inverted />
          <p className="text-paper/60 text-sm leading-relaxed">
            Gestión de parqueaderos hecha en Neiva, Huila, para dueños que quieren cobrar bien y
            dormir tranquilos.
          </p>
        </div>

        <nav
          aria-label="Enlaces del pie de página"
          className="grid grid-cols-2 gap-x-10 gap-y-2.5 text-sm"
        >
          {FOOTER_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-paper/70 hover:text-paper focus-visible:outline-paper rounded-md underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              {link.label}
            </a>
          ))}
          <Link
            href="/login"
            className="text-paper/70 hover:text-paper focus-visible:outline-paper rounded-md underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            Iniciar sesión
          </Link>
          <a
            href="#demo"
            className="text-paper/70 hover:text-paper focus-visible:outline-paper rounded-md underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            Solicitar demo
          </a>
        </nav>
      </div>

      <div className="border-paper/10 border-t">
        <div className="text-paper/45 mx-auto flex w-full max-w-6xl flex-col gap-1 px-5 py-5 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>© 2026 ZonaParkCol. Todos los derechos reservados.</span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-3.5" aria-hidden="true" />
            Hecho en Neiva, Huila, Colombia.
          </span>
        </div>
      </div>
    </footer>
  );
}

const softwareJsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "ZonaParkCol",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  inLanguage: "es-CO",
  description:
    "Software de gestión de parqueaderos para Neiva y el Huila: entradas, salidas, cupos, mensualidades, turnos de caja y modo offline.",
  offers: {
    "@type": "Offer",
    price: String(LAUNCH_PRICE_COP),
    priceCurrency: "COP",
    description: "Precio mensual de lanzamiento por sede, con 30 días de prueba gratis.",
  },
};

export default function LandingPage() {
  return (
    <div className="bg-paper flex min-h-dvh flex-col">
      <a
        href="#contenido"
        className="focus:bg-ink focus:text-paper sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
      >
        Saltar al contenido
      </a>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareJsonLd) }}
      />

      <div aria-hidden="true" className="parking-line h-1.5 w-full" />
      <SiteHeader />

      <main id="contenido" className="flex-1">
        <HeroSection />
        <TickerStrip />
        <ProblemSection />
        <HowItWorksSection />
        <FeaturesSection />
        <TrustBand />
        <PricingSection />
        <FaqSection />
        <DemoSection />
      </main>

      <SiteFooter />
    </div>
  );
}
