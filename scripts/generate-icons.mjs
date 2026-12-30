// Genera los íconos de la PWA a partir de la marca (señal amarilla con la Z).
// Uso: node scripts/generate-icons.mjs
// La Z es un trazo SVG (no texto) para no depender de fuentes al rasterizar.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { chromium } from "@playwright/test";

const SIGNAL = "#fcca21"; // --signal
const SIGNAL_STRONG = "#f2b100"; // --signal-strong
const INK = "#121926"; // --ink

// Z sobre una cuadrícula de 512: barra superior, diagonal y barra inferior.
const Z_PATH = "M136 128H376V188L226 324H376V384H136V324L286 188H136Z";

/**
 * @param {{ rounded: boolean; scale: number }} opciones
 *   rounded: esquinas redondeadas (ícono "any"); false = fondo completo (maskable/apple).
 *   scale: tamaño de la Z respecto al lienzo (maskable deja zona segura del 80 %).
 */
function svg({ rounded, scale }) {
  const radius = rounded ? 112 : 0;
  const offset = (512 - 512 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs><clipPath id="forma"><rect width="512" height="512" rx="${radius}"/></clipPath></defs>
  <g clip-path="url(#forma)">
    <rect width="512" height="512" fill="${SIGNAL}"/>
    <rect y="472" width="512" height="40" fill="${SIGNAL_STRONG}"/>
  </g>
  <path transform="translate(${offset} ${offset}) scale(${scale})" d="${Z_PATH}" fill="${INK}"/>
</svg>
`;
}

const ICONO = svg({ rounded: true, scale: 1 });
const MASKABLE = svg({ rounded: false, scale: 0.8 });
const APPLE = svg({ rounded: false, scale: 0.9 });

const SALIDAS = [
  { archivo: "public/icons/icon-192.png", svg: ICONO, size: 192 },
  { archivo: "public/icons/icon-512.png", svg: ICONO, size: 512 },
  { archivo: "public/icons/icon-maskable-512.png", svg: MASKABLE, size: 512 },
  { archivo: "src/app/apple-icon.png", svg: APPLE, size: 180 },
];

const raiz = path.resolve(import.meta.dirname, "..");
await mkdir(path.join(raiz, "public/icons"), { recursive: true });
await writeFile(path.join(raiz, "src/app/icon.svg"), ICONO);

const browser = await chromium.launch();
try {
  for (const salida of SALIDAS) {
    const page = await browser.newPage({
      viewport: { width: salida.size, height: salida.size },
    });
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${salida.svg.replace(
        "<svg ",
        `<svg width="${salida.size}" height="${salida.size}" `,
      )}</body></html>`,
    );
    await page.screenshot({
      path: path.join(raiz, salida.archivo),
      omitBackground: true,
      clip: { x: 0, y: 0, width: salida.size, height: salida.size },
    });
    await page.close();
    console.log(`✓ ${salida.archivo} (${salida.size}×${salida.size})`);
  }
} finally {
  await browser.close();
}
