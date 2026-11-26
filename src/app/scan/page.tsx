"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n";
import { useAppStore } from "@/lib/store";
import { apiErrorKey, compressImage, postImage } from "@/lib/image";
import type { ExtractedBill } from "@/lib/schemas";
import { StepIndicator } from "@/components/StepIndicator";
import { Button, Card, LinkButton } from "@/components/ui";
import { IconAlert, IconCamera, IconDoc, IconPencil, IconShield } from "@/components/icons";

type Phase = { kind: "idle" } | { kind: "working"; step: number } | { kind: "failed"; errorKey: ReturnType<typeof apiErrorKey> | "api.bad_image" };

const STATUS = ["scan.status1", "scan.status2", "scan.status3", "scan.status4"] as const;

export default function ScanPage() {
  const { t } = useT();
  const router = useRouter();
  const setDraft = useAppStore((s) => s.setDraft);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [preview, setPreview] = useState<string | null>(null);

  // Rotating status text while extracting (never a blank screen).
  useEffect(() => {
    if (phase.kind !== "working") return;
    const id = setInterval(
      () => setPhase((p) => (p.kind === "working" ? { kind: "working", step: Math.min(p.step + 1, STATUS.length - 1) } : p)),
      3500,
    );
    return () => clearInterval(id);
  }, [phase.kind]);

  // Preview lives only in memory and is released when leaving the screen.
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const handle = async (file: File | undefined) => {
    if (!file) return;
    setPhase({ kind: "working", step: 0 });
    let img: Blob;
    try {
      img = await compressImage(file);
    } catch {
      setPhase({ kind: "failed", errorKey: "api.bad_image" });
      return;
    }
    setPreview(URL.createObjectURL(img));
    setPhase({ kind: "working", step: 1 });
    const res = await postImage<ExtractedBill>("/api/extract", img, 24_000);
    if (res.ok) {
      setDraft({ source: "scan", extracted: res.data });
      router.push("/confirm");
    } else {
      setPhase({ kind: "failed", errorKey: apiErrorKey(res.error) });
    }
  };

  const reset = (el: HTMLInputElement | null) => {
    if (el) el.value = "";
  };

  return (
    <main className="flex flex-col gap-4 py-4 lg:max-w-3xl lg:py-8">
      <StepIndicator step={1} />
      <h1 className="text-3xl text-ink lg:text-4xl">{t("scan.title")}</h1>

      {phase.kind === "working" ? (
        <Card className="flex flex-col gap-4" >
          <div aria-live="polite" role="status" className="flex items-center gap-3 font-semibold text-brand-800">
            <span className="size-5 animate-spin rounded-full border-2 border-brand-700 border-t-transparent" aria-hidden />
            {t(STATUS[phase.step])}
          </div>
          <div className="relative overflow-hidden rounded-2xl">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt={t("scan.preview")} className="max-h-64 w-full object-cover opacity-60" />
            ) : (
              <div className="skeleton h-48 w-full" />
            )}
          </div>
          <div className="flex flex-col gap-2" aria-hidden>
            <div className="skeleton h-5 w-2/3" />
            <div className="skeleton h-5 w-1/2" />
            <div className="skeleton h-5 w-3/4" />
          </div>
        </Card>
      ) : (
        <>
          {phase.kind === "failed" && (
            <div role="alert" className="flex items-start gap-3 rounded-2xl border-2 border-warn-line bg-warn-bg p-4 text-warn">
              <IconAlert className="mt-1 shrink-0" />
              <div>
                <p className="font-bold">{t("scan.failedTitle")}</p>
                <p className="text-sm">{t(phase.errorKey)}</p>
              </div>
            </div>
          )}
          <p className="text-muted">{t("scan.desc")}</p>
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              void handle(e.target.files?.[0]);
              reset(e.target);
            }}
          />
          <input
            ref={galleryRef}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              void handle(e.target.files?.[0]);
              reset(e.target);
            }}
          />
          <Button onClick={() => cameraRef.current?.click()}>
            <IconCamera /> {phase.kind === "failed" ? t("scan.retry") : t("scan.camera")}
          </Button>
          <Button variant="secondary" onClick={() => galleryRef.current?.click()}>
            <IconDoc /> {t("scan.gallery")}
          </Button>
        </>
      )}

      <LinkButton href="/manual" variant={phase.kind === "failed" ? "primary" : "ghost"}>
        <IconPencil size={18} /> {t("common.manualInstead")}
      </LinkButton>

      <p className="flex items-start gap-2 rounded-2xl bg-brand-50 p-4 text-sm text-brand-800">
        <IconShield className="mt-1 shrink-0" size={20} />
        <span>
          {t("landing.privacy")} {t("scan.noPii")}
        </span>
      </p>
    </main>
  );
}
