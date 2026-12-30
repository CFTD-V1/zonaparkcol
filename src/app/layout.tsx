import type { Metadata, Viewport } from "next";
import { Archivo, Geist, Geist_Mono } from "next/font/google";

import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";
import { cn } from "@/lib/utils";

import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: {
    default: "ZonaParkCol · Gestión de parqueaderos en Neiva y el Huila",
    template: "%s · ZonaParkCol",
  },
  description:
    "Controla entradas, salidas, cupos, mensualidades y turnos de caja de tu parqueadero, incluso cuando se cae el internet. 30 días gratis y luego $79.999 COP al mes por sede.",
  applicationName: "ZonaParkCol",
  appleWebApp: {
    capable: true,
    title: "ZonaParkCol",
    statusBarStyle: "default",
  },
  keywords: [
    "parqueaderos",
    "Neiva",
    "Huila",
    "software para parqueaderos",
    "gestión de parqueaderos",
    "ZonaParkCol",
  ],
  openGraph: {
    type: "website",
    locale: "es_CO",
    siteName: "ZonaParkCol",
    title: "ZonaParkCol · Gestión de parqueaderos en Neiva y el Huila",
    description:
      "Entradas, salidas, cupos, mensualidades y caja en un solo lugar. Funciona sin internet. $79.999 COP/mes por sede.",
  },
};

export const viewport: Viewport = {
  themeColor: "#f7f3e9",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-CO"
      className={cn("font-sans", geist.variable, archivo.variable, geistMono.variable)}
    >
      <body className="min-h-dvh">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
