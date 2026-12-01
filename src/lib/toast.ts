/*
 * App-wide toasts, rendered by the Pixel Toast in <ToastHost> (mounted once in
 * the root layout, rule/toast-use-pixel-toast). Same call shape the app used
 * with sonner — toast.success("…"), toast.error("…") — so call sites only
 * changed their import.
 *
 * Variants map onto the three Pixel ships: success → success, error → error,
 * info / warning → greeting (the neutral, icon-less pill).
 */

import type { ToastVariant } from "@/components/pixel";

export type QueuedToast = { id: number; variant: ToastVariant; message: string };

type Listener = (toasts: QueuedToast[]) => void;

const DISMISS_MS: Record<ToastVariant, number> = { success: 4000, greeting: 4000, error: 6000 };

let queue: QueuedToast[] = [];
let nextId = 1;
const listeners = new Set<Listener>();

function emit() {
  for (const l of listeners) l(queue);
}

function show(variant: ToastVariant, message: string) {
  const id = nextId++;
  queue = [...queue, { id, variant, message }];
  emit();
  setTimeout(() => dismiss(id), DISMISS_MS[variant]);
  return id;
}

export function dismiss(id: number) {
  queue = queue.filter((t) => t.id !== id);
  emit();
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  listener(queue);
  return () => {
    listeners.delete(listener);
  };
}

export const toast = {
  success: (message: string) => show("success", message),
  error: (message: string) => show("error", message),
  info: (message: string) => show("greeting", message),
  warning: (message: string) => show("greeting", message),
};
