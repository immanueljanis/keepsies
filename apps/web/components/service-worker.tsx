"use client";

import { useEffect } from "react";

export function ServiceWorker() {
  useEffect(() => {
    // In dev a cached bundle would hide code changes.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
