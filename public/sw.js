/*
 * Service worker de ZonaParkCol (Sprint 1: base instalable y respaldo sin conexión).
 *
 * Reglas de seguridad (ver docs/architecture.md, "PWA y caché"):
 * - Nunca intercepta peticiones que no sean GET: Server Actions, cobros y cierres van a la red.
 * - Nunca intercepta otros orígenes: Supabase (API, Auth) queda fuera del service worker.
 * - Nunca guarda HTML ni payloads RSC autenticados (/app, /admin, /login): podrían contener
 *   datos de la caja y quedarían en el equipo de la caseta después de cerrar sesión.
 * - Solo guarda archivos públicos: assets versionados de /_next/static, íconos y las páginas
 *   públicas estáticas "/" y "/offline".
 *
 * La cola offline idempotente (IndexedDB) llega en el Sprint 4.
 */

// Cambiar al modificar la lógica o la lista de precache: borra las cachés anteriores.
const VERSION = "v1";
const PREFIJO = "zonaparkcol-";
const CACHE_PAGINAS = `${PREFIJO}paginas-${VERSION}`;
const CACHE_ESTATICOS = `${PREFIJO}estaticos-${VERSION}`;

const OFFLINE_URL = "/offline";
const PAGINAS_PUBLICAS = ["/", OFFLINE_URL];
const ESTATICOS_INICIALES = [
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
];
const ASSET_EN_HTML = /\/_next\/static\/[^"'\s)<>]+/g;

function esEstatico(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/");
}

/** Guarda una página pública y los assets (CSS/JS/fuentes) que referencia su HTML. */
async function precachearPagina(ruta) {
  const respuesta = await fetch(ruta, { cache: "reload", credentials: "omit" });
  if (!respuesta.ok) {
    throw new Error(`No se pudo precachear ${ruta}: ${respuesta.status}`);
  }

  const html = await respuesta.clone().text();
  const paginas = await caches.open(CACHE_PAGINAS);
  await paginas.put(ruta, respuesta);

  const assets = [...new Set(html.match(ASSET_EN_HTML) ?? [])];
  const estaticos = await caches.open(CACHE_ESTATICOS);
  await estaticos.addAll(assets);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const estaticos = await caches.open(CACHE_ESTATICOS);
      await estaticos.addAll(ESTATICOS_INICIALES);
      await Promise.all(PAGINAS_PUBLICAS.map(precachearPagina));
    })(),
  );
  // Sin skipWaiting: una versión nueva espera a que se cierren las pestañas abiertas, para no
  // cambiar los assets de una caja en medio de un cobro.
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const vigentes = new Set([CACHE_PAGINAS, CACHE_ESTATICOS]);
      const nombres = await caches.keys();
      await Promise.all(
        nombres
          .filter((nombre) => nombre.startsWith(PREFIJO) && !vigentes.has(nombre))
          .map((nombre) => caches.delete(nombre)),
      );
      // En la primera instalación toma control de inmediato para que la página actual ya
      // tenga respaldo sin conexión.
      await self.clients.claim();
    })(),
  );
});

/** Assets públicos y versionados: caché primero, red como respaldo. */
async function estaticoCacheFirst(request) {
  const cache = await caches.open(CACHE_ESTATICOS);
  const guardado = await cache.match(request);
  if (guardado) {
    return guardado;
  }

  const respuesta = await fetch(request);
  if (respuesta.ok && respuesta.type === "basic") {
    await cache.put(request, respuesta.clone());
  }
  return respuesta;
}

/** Navegaciones: siempre red primero; sin conexión, la copia pública o la página offline. */
async function navegar(request, url) {
  const esPublica = PAGINAS_PUBLICAS.includes(url.pathname) && url.search === "";

  try {
    const respuesta = await fetch(request);
    if (esPublica && respuesta.ok && respuesta.type === "basic" && !respuesta.redirected) {
      const paginas = await caches.open(CACHE_PAGINAS);
      await paginas.put(url.pathname, respuesta.clone());
    }
    return respuesta;
  } catch {
    const paginas = await caches.open(CACHE_PAGINAS);
    if (esPublica) {
      const copia = await paginas.match(url.pathname);
      if (copia) {
        return copia;
      }
    }
    return (await paginas.match(OFFLINE_URL)) ?? Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Mutaciones y Server Actions (POST) siempre van directo a la red.
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  // Supabase y cualquier otro origen quedan fuera del service worker.
  if (url.origin !== self.location.origin) {
    return;
  }

  // Payloads RSC de navegaciones del cliente: pueden traer datos del usuario.
  if (request.headers.get("RSC") === "1" || url.searchParams.has("_rsc")) {
    return;
  }

  if (esEstatico(url)) {
    event.respondWith(estaticoCacheFirst(request));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(navegar(request, url));
  }
});
