"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n";
import { apiErrorKey, compressImage, postImage } from "@/lib/image";
import type { MeterRead } from "@/lib/schemas";
import { IconCamera } from "../icons";
import { toast } from "../Toaster";
import type { DetectedReading } from "./MeterReadingInput";

/**
 * "Photo of meter": compress → /api/read-meter → fill the editable field.
 * The photo is only kept in memory as a thumbnail for this screen and is
 * never stored. Any failure falls back to the focused manual field.
 */
export function MeterPhotoButton({ onResult }: { onResult: (d: DetectedReading) => void }) {
  const { t } = useT();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [thumb, setThumb] = useState<string | null>(null);

  useEffect(() => () => {
    if (thumb) URL.revokeObjectURL(thumb);
  }, [thumb]);

  const handle = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const img = await compressImage(file);
      setThumb(URL.createObjectURL(img));
      const res = await postImage<MeterRead>("/api/read-meter", img, 17_000);
      if (res.ok) {
        onResult({ value: res.data.reading, confidence: res.data.confidence });
        if (res.data.reading === null) toast(t("meter.pleaseCheck"), "error");
      } else {
        toast(t(apiErrorKey(res.error)), "error");
        onResult({ value: null, confidence: 0 });
      }
    } catch {
      toast(t("api.bad_image"), "error");
      onResult({ value: null, confidence: 0 });
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => handle(e.target.files?.[0])}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        aria-busy={busy}
        className="relative flex h-16 w-20 shrink-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-2xl border-2 border-brand-200 bg-card text-[11px] font-semibold leading-tight text-brand-800 hover:border-brand-500 disabled:opacity-70"
      >
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" className="absolute inset-0 size-full object-cover opacity-40" />
        ) : null}
        <span className="relative flex flex-col items-center">
          {busy ? <span className="size-5 animate-spin rounded-full border-2 border-brand-700 border-t-transparent" /> : <IconCamera size={22} />}
          {t("tracker.photo")}
        </span>
      </button>
    </>
  );
}
