"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/store";
import { useHydrated } from "@/components/Hydrator";
import { PageSkeleton } from "@/components/PageStates";

/** Manual entry = the Confirm screen with an empty draft. */
export default function ManualPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const setDraft = useAppStore((s) => s.setDraft);
  useEffect(() => {
    if (!hydrated) return;
    setDraft({ source: "manual", extracted: null });
    router.replace("/confirm");
  }, [hydrated, setDraft, router]);
  return <PageSkeleton />;
}
