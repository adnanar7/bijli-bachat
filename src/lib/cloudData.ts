/**
 * Pure helpers for the optional cloud backup (Firestore). No Firebase import here,
 * so this file is unit-tested without the SDK.
 *
 * What is synced: the confirmed bill (numbers only, no PII fields exist in it),
 * the meter tracker, appliances and history. Never photos, drafts, AI text,
 * names, addresses, CNIC or reference numbers.
 */
import { z } from "zod";
import { ConfirmedBillSchema } from "./schemas";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const MeterReadingSchema = z.object({
  id: z.string().max(64),
  date: isoDate,
  reading: z.number().finite().min(0).max(100_000_000),
  source: z.enum(["manual", "photo"]),
});

const TrackerSchema = z.object({
  billId: z.string().max(64).nullable(),
  prevReading: z.number().finite().min(0).max(100_000_000),
  prevDate: isoDate,
  nextDate: isoDate,
  readings: z.array(MeterReadingSchema).max(200),
});

const ApplianceSchema = z.object({
  id: z.string().max(64),
  kind: z.enum(["motor", "ac", "fridge", "fans", "iron", "geyser", "custom"]),
  name: z.string().max(60).optional(),
  watts: z.number().finite().min(0).max(100_000),
  hoursPerDay: z.number().finite().min(0).max(24),
  count: z.number().finite().min(0).max(100),
  duty: z.number().finite().min(0).max(1),
  essential: z.boolean(),
});

const HistoryEntrySchema = z.object({
  id: z.string().max(64),
  billId: z.string().max(64),
  billingMonth: z.string().max(40).nullable(),
  readingDate: isoDate.nullable(),
  units: z.number().finite().min(0).max(100_000),
  isProtected: z.boolean(),
  total: z.number().finite().min(0).max(10_000_000).nullable(),
  sample: z.boolean(),
  savedAt: z.string().max(40),
});

export const CloudSnapshotSchema = z.object({
  v: z.literal(1),
  updatedAt: z.string().max(40),
  bill: ConfirmedBillSchema.nullable(),
  tracker: TrackerSchema.nullable(),
  appliances: z.array(ApplianceSchema).max(100),
  history: z.array(HistoryEntrySchema).max(36),
});
export type CloudSnapshot = z.infer<typeof CloudSnapshotSchema>;

/** The slice of app state that is synced. */
export type SyncedState = Omit<CloudSnapshot, "v" | "updatedAt">;

/**
 * Build the document to upload. JSON round-trip drops `undefined`
 * (Firestore rejects it) and any non-plain values.
 */
export function toSnapshot(s: SyncedState, updatedAt: string): CloudSnapshot {
  const plain = JSON.parse(
    JSON.stringify({ bill: s.bill, tracker: s.tracker, appliances: s.appliances, history: s.history }),
  ) as SyncedState;
  return { v: 1, updatedAt, ...plain };
}

/** Validate a downloaded document. Returns null if it is missing or malformed. */
export function parseSnapshot(data: unknown): CloudSnapshot | null {
  const r = CloudSnapshotSchema.safeParse(data);
  return r.success ? r.data : null;
}

/** True when the local device has nothing worth keeping yet. */
export function isEmptyLocal(s: Pick<SyncedState, "bill" | "history" | "tracker">): boolean {
  return !s.bill && !s.tracker && s.history.length === 0;
}

/**
 * Merge on sign-in.
 * - bill, tracker, appliances: taken from whichever side changed last.
 * - history: union by billId (newest savedAt wins), newest first, max 36.
 * An empty local device always takes the cloud copy.
 */
export function mergeSnapshots(
  local: SyncedState,
  localUpdatedAt: string | null,
  cloud: CloudSnapshot | null,
): SyncedState {
  if (!cloud) return local;
  if (isEmptyLocal(local)) {
    return { bill: cloud.bill, tracker: cloud.tracker, appliances: cloud.appliances, history: cloud.history };
  }
  const cloudNewer = !localUpdatedAt || cloud.updatedAt > localUpdatedAt;
  const base = cloudNewer ? cloud : local;

  const byBill = new Map<string, SyncedState["history"][number]>();
  for (const h of [...local.history, ...cloud.history]) {
    const prev = byBill.get(h.billId);
    if (!prev || h.savedAt > prev.savedAt) byBill.set(h.billId, h);
  }
  const history = [...byBill.values()].sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1)).slice(0, 36);

  return { bill: base.bill, tracker: base.tracker, appliances: base.appliances, history };
}

/** Pages a first-time visitor may open without passing /welcome. */
const OPEN_PATHS = ["/welcome", "/login", "/signup", "/sample", "/about"];

/** First visit (never chose, never signed in, no data on this device) to an app page: show /welcome first. */
export function needsWelcome(path: string, s: { welcomed: boolean; signedIn: boolean; hasData: boolean }): boolean {
  return !s.welcomed && !s.signedIn && !s.hasData && !OPEN_PATHS.includes(path);
}

/** Firebase Auth error code to an i18n key suffix under "auth.err.". */
export function authErrorKey(code: string): string {
  switch (code) {
    case "auth/invalid-email":
      return "invalidEmail";
    case "auth/missing-password":
    case "auth/weak-password":
      return "weakPassword";
    case "auth/email-already-in-use":
      return "emailInUse";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "wrongLogin";
    case "auth/too-many-requests":
      return "tooMany";
    case "auth/network-request-failed":
      return "network";
    case "auth/operation-not-allowed":
      return "notEnabled";
    case "auth/unauthorized-domain":
      return "badDomain";
    default:
      return "generic";
  }
}
