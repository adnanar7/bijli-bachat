/**
 * JSON Schemas sent to Gemini (responseJsonSchema). They mirror the zod schemas
 * in schemas.ts, which remain the source of truth for validation.
 * Deliberately NO name / address / CNIC / reference-number fields.
 */
const nul = (t: object) => ({ anyOf: [t, { type: "null" }] });
const conf = { type: "number", minimum: 0, maximum: 1 };
const f = (t: object, description: string) => ({
  type: "object",
  description,
  properties: { value: nul(t), confidence: conf },
  required: ["value", "confidence"],
});

const num = { type: "number" };
const str = { type: "string" };

export const BILL_FIELDS_ORDER = [
  "disco",
  "billingMonth",
  "previousReading",
  "currentReading",
  "readingDate",
  "previousReadingDate",
  "unitsConsumed",
  "sanctionedLoadKw",
  "tariffCategory",
  "isProtected",
  "energyCharge",
  "fixedCharge",
  "taxesAndSurcharges",
  "totalAmount",
  "dueDate",
  "usageHistory",
] as const;

export const BILL_JSON_SCHEMA = {
  type: "object",
  properties: {
    disco: f(str, "Electricity distribution company short name as printed, e.g. LESCO"),
    billingMonth: f(str, "Bill month as printed, e.g. NOV 26"),
    previousReading: f(num, "Previous meter reading (kWh) as printed"),
    currentReading: f(num, "Present/current meter reading (kWh) as printed"),
    readingDate: f(str, "Reading date as printed"),
    previousReadingDate: f(str, "Previous reading date as printed, if printed"),
    unitsConsumed: f(num, "Units consumed (kWh) this bill"),
    sanctionedLoadKw: f(num, "Sanctioned load in kW"),
    tariffCategory: f(str, "Tariff / category text exactly as printed"),
    isProtected: f({ type: "boolean" }, "True only if the bill explicitly prints Protected; false only if it prints Non-Protected/Un-Protected; otherwise null"),
    energyCharge: f(num, "Cost of electricity / energy charges in Rs"),
    fixedCharge: f(num, "Fixed charges in Rs"),
    taxesAndSurcharges: {
      type: "object",
      description: "Every other printed charge line (GST, ED, FC surcharge, FPA, QTA, TV fee, etc.) with its Rs amount",
      properties: {
        value: nul({
          type: "array",
          items: {
            type: "object",
            properties: { label: str, amount: num },
            required: ["label", "amount"],
          },
        }),
        confidence: conf,
      },
      required: ["value", "confidence"],
    },
    totalAmount: f(num, "Total payable within due date in Rs"),
    dueDate: f(str, "Due date as printed"),
    usageHistory: {
      type: "object",
      description:
        "The past-months table printed on the bill (MONTH and UNITS columns), one row per month, in printed order. " +
        "Units only, never amounts. Exclude the current bill month. null if no such table.",
      properties: {
        value: nul({
          type: "array",
          items: {
            type: "object",
            properties: { month: { type: "string", description: "Month as printed, e.g. Sep 26" }, units: num },
            required: ["month", "units"],
          },
        }),
        confidence: conf,
      },
      required: ["value", "confidence"],
    },
  },
  required: [...BILL_FIELDS_ORDER],
  propertyOrdering: [...BILL_FIELDS_ORDER],
};

export const METER_JSON_SCHEMA = {
  type: "object",
  properties: {
    reading: nul({ type: "number", minimum: 0 }),
    confidence: conf,
    meterType: { type: "string", enum: ["digital", "analog", "unknown"] },
  },
  required: ["reading", "confidence", "meterType"],
  propertyOrdering: ["reading", "confidence", "meterType"],
};

export const BILL_SYSTEM =
  "You read Pakistani electricity bills. Extract only what is printed on the bill. " +
  "If a field is unreadable or absent, return null. Never guess or infer. " +
  "Do not extract the customer name, address, CNIC or reference number. " +
  "Return a confidence from 0 to 1 per field. Numbers must be plain numbers without commas or currency symbols. " +
  "Dates must be copied exactly as printed.";

export const METER_SYSTEM =
  "Read only the main kWh (units consumed) register on this electricity meter. " +
  "Ignore peak, off-peak, kVA, kW and serial numbers. If the digits are unreadable, return null. Never guess. " +
  "Return {reading: number or null, confidence: 0 to 1, meterType: 'digital' | 'analog' | 'unknown'}.";
