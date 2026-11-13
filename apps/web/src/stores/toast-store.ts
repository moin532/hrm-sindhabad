"use client";

import { create } from "zustand";

export type ToastTone = "success" | "error" | "info";

export type ToastItem = {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
  createdAt: number;
};

type ToastState = {
  items: ToastItem[];
  push: (input: {
    title: string;
    description?: string;
    tone?: ToastTone;
    durationMs?: number;
  }) => string;
  dismiss: (id: string) => void;
  success: (title: string, description?: string) => string;
  error: (title: string, description?: string) => string;
};

let seq = 0;

export const useToastStore = create<ToastState>((set, get) => ({
  items: [],
  push: ({ title, description, tone = "success", durationMs = 3800 }) => {
    const id = `t-${Date.now()}-${++seq}`;
    set((s) => ({
      items: [
        ...s.items.slice(-4),
        { id, title, description, tone, createdAt: Date.now() },
      ],
    }));
    if (durationMs > 0) {
      window.setTimeout(() => get().dismiss(id), durationMs);
    }
    return id;
  },
  dismiss: (id) =>
    set((s) => ({ items: s.items.filter((t) => t.id !== id) })),
  success: (title, description) =>
    get().push({ title, description, tone: "success" }),
  error: (title, description) =>
    get().push({ title, description, tone: "error", durationMs: 5200 }),
}));
