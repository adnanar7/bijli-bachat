import { z } from "zod";
import { isISODate } from "@/engine/dates";

const money = z.number().finite().min(-1_000_000).max(10_000_000);
const reading = z.number().finite().min(0).max(100_000_000);
const isoDate = z.string().refine(isISODate, "Invalid date");
const confidence = z.number().min(0).max(1);

/** Every extracted field: printed value (or null) + confidence 0..1. */
const field = <T extends z.ZodType>(inner: T) => z.object({ value: inner.nullable(), confidence });

export const TaxLineSchema = z.object({
  label: z.string().trim().min(1).max(80),
  amount: money,
});
export type TaxLine = z.infer<typeof TaxLineSchema>;

/** One row of the past-months usage table printed on bills (units only). */
export const UsageMonthSchema = z.object({
  month: z.string().trim().min(1).max(20),
  units: z.number().finite().min(0).max(100_000),
});

/**
 * Bill extraction output from the vision model. Validated with zod before use.
 * NOTE: no name / address / CNIC / reference number fields by design.
 */
export const ExtractedBillSchema = z.object({
  disco: field(z.string().max(60)),
  billingMonth: field(z.string().max(40)),
  previousReading: field(reading),
  currentReading: field(reading),
  readingDate: field(z.string().max(40)),
  previousReadingDate: field(z.string().max(40)),
  unitsConsumed: field(z.number().finite().min(0).max(100_000)),
  sanctionedLoadKw: field(z.number().finite().min(0).max(1000)),
  tariffCategory: field(z.string().max(80)),
  isProtected: field(z.boolean()),
  energyCharge: field(money),
  fixedCharge: field(money),
  taxesAndSurcharges: z.object({
    value: z.array(TaxLineSchema).max(40).nullable(),
    confidence,
  }),
  totalAmount: field(money),
  dueDate: field(z.string().max(40)),
  // Optional so older clients/tests without it still validate.
  usageHistory: z
    .object({ value: z.array(UsageMonthSchema).max(13).nullable(), confidence })
    .optional(),
});
export type ExtractedBill = z.infer<typeof ExtractedBillSchema>;
export type ExtractedFieldKey = keyof ExtractedBill;

export const MeterReadSchema = z.object({
  reading: reading.nullable(),
  confidence,
  meterType: z.enum(["digital", "analog", "unknown"]),
});
export type MeterRead = z.infer<typeof MeterReadSchema>;

/** A bill the user has confirmed. Every number here is user-confirmed. */
export const ConfirmedBillSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  source: z.enum(["sample", "scan", "manual"]),
  sampleId: z.string().optional(),
  disco: z.string().max(60).nullable(),
  billingMonth: z.string().max(40).nullable(),
  previousReading: reading.nullable(),
  currentReading: reading.nullable(),
  readingDate: isoDate.nullable(),
  previousReadingDate: isoDate.nullable(),
  dueDate: isoDate.nullable(),
  unitsConsumed: z.number().finite().min(0).max(100_000),
  sanctionedLoadKw: z.number().finite().positive().max(1000),
  isProtected: z.boolean(),
  tariffCategory: z.string().max(80).nullable(),
  energyCharge: money.nullable(),
  fixedCharge: money.nullable(),
  taxes: z.array(TaxLineSchema).max(40),
  totalAmount: money.nullable(),
  /** Past months as printed on the bill, oldest first. Defaults to [] for bills saved before this field. */
  usageHistory: z.array(UsageMonthSchema).max(13).default([]),
});
export type ConfirmedBill = z.infer<typeof ConfirmedBillSchema>;

/** Typed API errors — the client maps these to friendly messages + manual entry. */
export const ApiErrorCode = z.enum([
  "bad_request",
  "too_large",
  "unsupported_type",
  "rate_limited",
  "timeout",
  "ai_unavailable",
  "unreadable",
  "invalid_ai_output",
  "not_configured",
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCode>;
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiErrorCode };

export const VerdictSchema = z.enum(["Safe", "Warning", "Crossed", "LockedOut"]);

/** /api/explain input — ONLY engine output, never raw bill data. */
export const ExplainInputSchema = z.object({
  units: z.number().finite().min(0).max(100_000),
  verdict: VerdictSchema,
  category: z.enum(["protected", "non_protected"]),
  billTotal: z.number().finite().min(0).max(10_000_000),
  cliffOneMonth: z.number().finite().min(0).max(10_000_000),
  cliffSixMonths: z.number().finite().min(0).max(100_000_000),
  unitsLeft: z.number().finite().min(0).max(100_000),
  lockMonths: z.number().int().min(0).max(24),
  language: z.enum(["ur", "en"]),
});
export type ExplainInput = z.infer<typeof ExplainInputSchema>;
