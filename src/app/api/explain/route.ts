import { generateText } from "@/lib/gemini";
import { ExplainInputSchema, type ExplainInput } from "@/lib/schemas";
import { allowedNumbers, templateExplanation } from "@/lib/explainTemplate";
import { guardExplanation } from "@/engine/numberGuard";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { fmtInt } from "@/lib/format";

export const runtime = "nodejs";
export const maxDuration = 15;

const LANG_NAME = { ur: "Urdu", en: "English" } as const;

const systemFor = (lang: ExplainInput["language"]) =>
  `Respond ONLY in ${LANG_NAME[lang]}. Never add a translation or any other language. ` +
  "Write 3 to 4 very short, simple sentences (under 70 words in total) for a non-technical household. " +
  "Use ONLY the numbers provided. Do not add, change or compute any number. " +
  "Do not state legal rules as certain; say 'as per reports' and 'check with your DISCO'. " +
  "Urdu must be simple everyday Urdu, not formal. " +
  "Write every number with Western digits exactly as given (commas allowed). Never write numbers as words. " +
  "Plain text only: no markdown, no bullet points, no emojis.";

const STATUS: Record<ExplainInput["verdict"], string> = {
  Safe: "safe: comfortably under the protected limit",
  Warning: "warning: very close to the protected limit",
  Crossed: "crossed: went over the protected limit, so protected rates were lost this month",
  LockedOut: "locked out: the bill is already in the non-protected category",
};

function buildPrompt(i: ExplainInput): string {
  const lang = i.language === "ur" ? "Urdu (write money as 'N روپے')" : "English (write money as 'Rs N')";
  const lines = [
    `Language: ${lang}.`,
    "Facts (the only numbers you may use):",
    `- Units used on this bill: ${fmtInt(i.units)}`,
    `- Status: ${STATUS[i.verdict]}`,
    `- Protected limit: 200 units`,
    `- Units left before 200: ${fmtInt(i.unitsLeft)}`,
    `- Bill total: Rs ${fmtInt(i.billTotal)}`,
  ];
  if (i.verdict !== "LockedOut") {
    lines.push(
      i.verdict === "Crossed"
        ? `- Amount staying at 200 would have saved this month: Rs ${fmtInt(i.cliffOneMonth)}`
        : `- Extra cost this month if usage goes even 1 unit over 200: Rs ${fmtInt(i.cliffOneMonth)}`,
      `- Extra cost over ${i.lockMonths} months if the ${i.lockMonths}-month rule applies: Rs ${fmtInt(i.cliffSixMonths)}`,
    );
  }
  lines.push(
    `- Reported rule: crossing 200 can mean higher rates for ${i.lockMonths} months; staying at or under 200 for ${i.lockMonths} months can restore protected rates.`,
    "Explain what this means for the household and give a simple next step.",
    `Answer in ${LANG_NAME[i.language]} only, 3 to 4 short sentences.`,
  );
  return lines.join("\n");
}

/**
 * POST ExplainInput (engine output only) → { ok, data: { text, source } }.
 * Always succeeds with at least the deterministic template.
 */
export async function POST(req: Request) {
  let input: ExplainInput;
  try {
    const parsed = ExplainInputSchema.safeParse(await req.json());
    if (!parsed.success) return Response.json({ ok: false, error: "bad_request" }, { status: 400 });
    input = parsed.data;
  } catch {
    return Response.json({ ok: false, error: "bad_request" }, { status: 400 });
  }

  const template = templateExplanation(input);
  const headers = { "Cache-Control": "no-store" };
  if (!rateLimit(`explain:${clientIp(req)}`, 20, 60_000).ok) {
    return Response.json({ ok: true, data: { text: template, source: "template" } }, { headers });
  }

  const ai = await generateText({ system: systemFor(input.language), prompt: buildPrompt(input), timeoutMs: 8_000, temperature: 0.3 });
  const { reason, ...result } = guardExplanation(ai, allowedNumbers(input), template, input.language);
  // Log only the rejection reason (never the text) so fallbacks can be diagnosed.
  if (reason) console.info(`explain: template used (${reason}, ${input.language})`);
  return Response.json({ ok: true, data: result }, { headers });
}
