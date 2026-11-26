"use client";

import { useEffect } from "react";
import { create } from "zustand";

type Tone = "info" | "success" | "error";
interface Toast {
  id: number;
  text: string;
  tone: Tone;
}

const useToasts = create<{ toasts: Toast[] }>(() => ({ toasts: [] }));
let nextId = 1;

/** Show a short, friendly message. Text should already be translated. */
export function toast(text: string, tone: Tone = "info") {
  const id = nextId++;
  useToasts.setState((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, tone }] }));
  setTimeout(() => useToasts.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3500);
}

export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  useEffect(() => () => useToasts.setState({ toasts: [] }), []);
  const tones: Record<Tone, string> = {
    info: "bg-ink text-white",
    success: "bg-brand-700 text-white",
    error: "bg-danger text-white",
  };
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-20 z-50 mx-auto flex max-w-md flex-col items-center gap-2 px-4"
    >
      {toasts.map((t) => (
        <div key={t.id} role="status" className={`rounded-2xl px-4 py-3 text-sm font-medium shadow-lg ${tones[t.tone]}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
