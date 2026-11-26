"use client";

/**
 * App state, persisted to localStorage only (no server, no accounts).
 * Never stores photos, names, addresses, CNIC or reference numbers.
 */
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { ConfirmedBill, ExtractedBill } from "./schemas";
import { addDays } from "@/engine/dates";
import { uid } from "./format";
import type { Appliance } from "@/engine/appliances";
import { defaultAppliances } from "@/data/appliances";

export interface Draft {
  source: "scan" | "manual";
  /** Model output for the Confirm screen; null for manual entry. */
  extracted: ExtractedBill | null;
  /** When editing an already-confirmed bill, keep its id (and tracker). */
  editing?: ConfirmedBill;
}

export interface MeterReading {
  id: string;
  date: string; // ISO
  reading: number;
  source: "manual" | "photo";
}

export interface TrackerState {
  billId: string | null;
  prevReading: number;
  prevDate: string; // ISO
  nextDate: string; // ISO, editable (DISCOs read on their own dates)
  readings: MeterReading[];
}

export interface HistoryEntry {
  id: string;
  billId: string;
  billingMonth: string | null;
  readingDate: string | null;
  units: number;
  isProtected: boolean;
  total: number | null;
  sample: boolean;
  savedAt: string;
}

interface AppState {
  draft: Draft | null;
  bill: ConfirmedBill | null;
  tracker: TrackerState | null;
  appliances: Appliance[];
  history: HistoryEntry[];
  explainCache: Record<string, string>;
  flowDone: boolean;

  setDraft: (d: Draft | null) => void;
  confirmBill: (b: ConfirmedBill) => void;
  clearBill: () => void;

  setupTracker: (t: Omit<TrackerState, "readings"> & { readings?: MeterReading[] }) => void;
  updateTracker: (patch: Partial<Omit<TrackerState, "readings">>) => void;
  addReading: (r: Omit<MeterReading, "id">) => void;
  removeReading: (id: string) => void;

  setAppliances: (a: Appliance[]) => void;
  updateAppliance: (id: string, patch: Partial<Appliance>) => void;
  addAppliance: (a: Appliance) => void;
  removeAppliance: (id: string) => void;

  saveToHistory: () => boolean;
  removeHistory: (id: string) => void;

  cacheExplanation: (key: string, text: string) => void;
  setFlowDone: (v: boolean) => void;
  /** Wipe everything this app stored on the device. */
  resetAll: () => void;
}

/** Tracker prefill from a confirmed bill: its current reading starts the new cycle. */
export function trackerFromBill(b: ConfirmedBill): TrackerState | null {
  if (b.currentReading == null || !b.readingDate) return null;
  return {
    billId: b.id,
    prevReading: b.currentReading,
    prevDate: b.readingDate,
    nextDate: addDays(b.readingDate, 30),
    readings: [],
  };
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      draft: null,
      bill: null,
      tracker: null,
      appliances: defaultAppliances(),
      history: [],
      explainCache: {},
      flowDone: false,

      setDraft: (draft) => set({ draft }),
      confirmBill: (bill) => {
        const prev = get().tracker;
        // Keep an existing tracker only if it belongs to this same bill.
        const tracker = prev && prev.billId === bill.id ? prev : trackerFromBill(bill);
        set({ bill, draft: null, tracker });
      },
      clearBill: () => set({ bill: null, tracker: null, draft: null }),

      setupTracker: (t) => set({ tracker: { readings: [], ...t } }),
      updateTracker: (patch) => {
        const t = get().tracker;
        if (t) set({ tracker: { ...t, ...patch } });
      },
      addReading: (r) => {
        const t = get().tracker;
        if (!t) return;
        const readings = [...t.readings, { ...r, id: uid() }].sort((a, b) =>
          a.date === b.date ? a.reading - b.reading : a.date < b.date ? -1 : 1,
        );
        set({ tracker: { ...t, readings } });
      },
      removeReading: (id) => {
        const t = get().tracker;
        if (t) set({ tracker: { ...t, readings: t.readings.filter((r) => r.id !== id) } });
      },

      setAppliances: (appliances) => set({ appliances }),
      updateAppliance: (id, patch) =>
        set({ appliances: get().appliances.map((a) => (a.id === id ? { ...a, ...patch } : a)) }),
      addAppliance: (a) => set({ appliances: [...get().appliances, a] }),
      removeAppliance: (id) => set({ appliances: get().appliances.filter((a) => a.id !== id) }),

      saveToHistory: () => {
        const b = get().bill;
        if (!b) return false;
        const entry: HistoryEntry = {
          id: uid(),
          billId: b.id,
          billingMonth: b.billingMonth,
          readingDate: b.readingDate,
          units: b.unitsConsumed,
          isProtected: b.isProtected,
          total: b.totalAmount,
          sample: b.source === "sample",
          savedAt: new Date().toISOString(),
        };
        const history = [entry, ...get().history.filter((h) => h.billId !== b.id)].slice(0, 36);
        set({ history });
        return true;
      },
      removeHistory: (id) => set({ history: get().history.filter((h) => h.id !== id) }),

      cacheExplanation: (key, text) => {
        const entries = Object.entries({ ...get().explainCache, [key]: text });
        set({ explainCache: Object.fromEntries(entries.slice(-40)) });
      },
      setFlowDone: (flowDone) => set({ flowDone }),
      resetAll: () =>
        set({
          draft: null,
          bill: null,
          tracker: null,
          appliances: defaultAppliances(),
          history: [],
          explainCache: {},
          flowDone: false,
        }),
    }),
    {
      name: "bb-app",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (s) => ({
        draft: s.draft,
        bill: s.bill,
        tracker: s.tracker,
        appliances: s.appliances,
        history: s.history,
        explainCache: s.explainCache,
        flowDone: s.flowDone,
      }),
    },
  ),
);
