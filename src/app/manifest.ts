import type { MetadataRoute } from "next";

// Colores de la marca en hex (los tokens oklch de globals.css no son válidos en el manifest).
const PAPER = "#f7f3e9";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/app",
    name: "ZonaParkCol · Caja de parqueadero",
    short_name: "ZonaParkCol",
    description:
      "Entradas, salidas, cobros y turnos de caja de tu parqueadero en Neiva y el Huila.",
    lang: "es-CO",
    dir: "ltr",
    // Se abre directo en la caja: /app lleva a la sede del usuario o al login.
    start_url: "/app",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: PAPER,
    theme_color: PAPER,
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
