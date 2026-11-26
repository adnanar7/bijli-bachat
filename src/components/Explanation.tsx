"use client";

import { useEffect, useState } from "react";
import { useT } from "@/i18n";
import type { ExplainInput } from "@/lib/schemas";
import { allowedNumbers, explainCacheKey, templateExplanation } from "@/lib/explainTemplate";
import { guardExplanation } from "@/engine/numberGuard";
import { useAppStore } from "@/lib/store";
import { Card } from "./ui";
import { IconSpeaker } from "./icons";

/**
 * Plain-language explanation.
 * (a) deterministic template — shown immediately, always available;
 * (b) optional AI polish via /api/explain, number-guarded on the server AND
 *     again here, cached in localStorage per input hash + language.
 * Sample bills never call the network.
 */
export function Explanation({ input, offline = false }: { input: ExplainInput; offline?: boolean }) {
  const { t } = useT();
  const template = templateExplanation(input);
  const key = explainCacheKey(input);
  const cached = useAppStore((s) => s.explainCache[key]);
  const cacheExplanation = useAppStore((s) => s.cacheExplanation);

  useEffect(() => {
    if (offline || cached) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10_000);
    fetch("/api/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: ctrl.signal,
    })
      .then((r) => r.json())
      .then((j: { ok: boolean; data?: { text: string; source: "ai" | "template" } }) => {
        if (!j.ok || !j.data || j.data.source !== "ai") return;
        // Defense in depth: re-check numbers on the client too.
        const g = guardExplanation(j.data.text, allowedNumbers(input), template, input.language);
        if (g.source === "ai") cacheExplanation(key, g.text);
      })
      .catch(() => {
        /* template stays */
      })
      .finally(() => {
        clearTimeout(timer);
      });
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
    // input is captured via key (hash of all its numbers + language)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, offline, cached]);

  const text = cached ?? template;
  const isAi = Boolean(cached);

  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-brand-800">{t("bill.explainTitle")}</h2>
        <ReadAloud text={text} lang={input.language} />
      </div>
      <p className="mt-2 text-base">
        {text}
      </p>
      <p className="mt-2 text-xs text-muted">{isAi ? t("explain.aiNote") : t("explain.templateNote")}</p>
    </Card>
  );
}

/** Read-aloud via speechSynthesis. Hidden when no voice exists for the language. */
function ReadAloud({ text, lang }: { text: string; lang: "ur" | "en" }) {
  const { t } = useT();
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    const pick = () => {
      const voices = synth.getVoices();
      const want = lang === "ur" ? ["ur-pk", "ur"] : ["en-pk", "en-in", "en-gb", "en-us", "en"];
      const v =
        want.map((w) => voices.find((x) => x.lang.toLowerCase().replace("_", "-") === w)).find(Boolean) ??
        voices.find((x) => x.lang.toLowerCase().startsWith(lang));
      setVoice(v ?? null);
    };
    pick();
    synth.addEventListener("voiceschanged", pick);
    return () => {
      synth.removeEventListener("voiceschanged", pick);
      synth.cancel();
    };
  }, [lang]);

  if (!voice) return null;

  const toggle = () => {
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.9;
    u.onend = u.onerror = () => setSpeaking(false);
    synth.cancel();
    synth.speak(u);
    setSpeaking(true);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={speaking}
      className="flex min-h-12 items-center gap-2 rounded-full border border-brand-200 px-4 text-sm font-semibold text-brand-700"
    >
      <IconSpeaker size={18} /> {speaking ? t("explain.stop") : t("explain.listen")}
    </button>
  );
}
