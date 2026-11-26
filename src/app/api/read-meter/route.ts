import { generateJson } from "@/lib/gemini";
import { handleImageRoute } from "@/lib/imageRoute";
import { MeterReadSchema } from "@/lib/schemas";
import { METER_JSON_SCHEMA, METER_SYSTEM } from "@/lib/aiSchemas";

export const runtime = "nodejs";
export const maxDuration = 20;

/** POST multipart {image} → typed ApiResult<MeterRead>. Image is never stored or logged. */
export async function POST(req: Request) {
  return handleImageRoute(req, {
    routeKey: "read-meter",
    perMinute: 10,
    run: (data, mimeType) =>
      generateJson({
        system: METER_SYSTEM,
        parts: [{ inlineData: { data, mimeType } }, { text: "Read the main kWh register." }],
        jsonSchema: METER_JSON_SCHEMA,
        schema: MeterReadSchema,
        timeoutMs: 15_000,
        temperature: 0,
      }),
  });
}
