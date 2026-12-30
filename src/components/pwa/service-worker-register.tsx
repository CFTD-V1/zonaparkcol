"use client";

import { useEffect } from "react";

/**
 * Registra el service worker de la PWA (public/sw.js). Solo en producción: en desarrollo una
 * caché de assets estorba la recarga en caliente.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) {
      return;
    }

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((error: unknown) => {
        // Sin service worker la app sigue funcionando en línea; solo se pierde el respaldo.
        console.warn(
          "[pwa] No se pudo registrar el service worker:",
          error instanceof Error ? error.message : error,
        );
      });
  }, []);

  return null;
}
