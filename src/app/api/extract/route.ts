import { generateJson } from "@/lib/gemini";
import { handleImageRoute } from "@/lib/imageRoute";
import { ExtractedBillSchema } from "@/lib/schemas";
import { BILL_JSON_SCHEMA, BILL_SYSTEM } from "@/lib/aiSchemas";

export const runtime = "nodejs";
export const maxDuration = 30;

/** POST multipart {image} → typed ApiResult<ExtractedBill>. Image is never stored or logged. */
export async function POST(req: Request) {
  return handleImageRoute(req, {
    routeKey: "extract",
    perMinute: 6,
    run: (data, mimeType) =>
      generateJson({
        system: BILL_SYSTEM,
        parts: [{ inlineData: { data, mimeType } }, { text: "Extract the bill fields." }],
        jsonSchema: BILL_JSON_SCHEMA,
        schema: ExtractedBillSchema,
        timeoutMs: 20_000,
        temperature: 0,
      }),
  });
}
