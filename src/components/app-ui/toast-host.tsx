"use client";

import { useEffect, useState } from "react";
import { Toast } from "@/components/pixel";
import { subscribe, type QueuedToast } from "@/lib/toast";

/**
 * The one toast host, mounted at the app root. The Pixel Toast is
 * presentational; this owns the queue (src/lib/toast.ts) and places the pills
 * in Pixel's top-centre viewport.
 */
export function ToastHost() {
  const [toasts, setToasts] = useState<QueuedToast[]>([]);
  useEffect(() => subscribe(setToasts), []);
  if (toasts.length === 0) return null;
  return (
    <div className="pxl-toast-viewport">
      {toasts.map((t) => (
        <Toast key={t.id} variant={t.variant}>
          {t.message}
        </Toast>
      ))}
    </div>
  );
}
