"use client";

import { useT } from "@/i18n";
import { cloudConfigured, deleteCloudData, signIn, signOutCloud, useCloudStore } from "@/lib/cloud";
import { Button, Card } from "./ui";
import { IconCloud } from "./icons";
import { toast } from "./Toaster";

/** Optional Google sign-in for cloud backup. Hidden when Firebase is not configured. */
export function AccountCard() {
  const { t } = useT();
  const { status, email } = useCloudStore();
  if (!cloudConfigured()) return null;

  const signedIn = status === "syncing" || status === "synced" || (status === "error" && email);
  const busy = status === "connecting" || status === "off";

  return (
    <Card className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-lg font-bold text-brand-800">
        <IconCloud /> {t("cloud.title")}
      </h2>
      <p>{t("cloud.desc")}</p>

      {signedIn ? (
        <>
          <p className="text-sm">
            {t("cloud.signedInAs")} <bdi className="font-semibold">{email}</bdi>
          </p>
          <p role="status" className={`text-sm ${status === "error" ? "text-danger" : "text-muted"}`}>
            {status === "syncing" ? t("cloud.syncing") : status === "synced" ? t("cloud.synced") : t("cloud.error")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void signOutCloud()}>
              {t("cloud.signOut")}
            </Button>
            <Button
              variant="ghost"
              onClick={async () => {
                if (!window.confirm(t("cloud.confirmDelete"))) return;
                const ok = await deleteCloudData();
                toast(ok ? t("cloud.deleted") : t("cloud.error"), ok ? "success" : "error");
              }}
            >
              {t("cloud.delete")}
            </Button>
          </div>
        </>
      ) : (
        <>
          {status === "error" && (
            <p role="status" className="text-sm text-danger">
              {t("cloud.error")}
            </p>
          )}
          <Button
            variant="primary"
            disabled={busy}
            onClick={async () => {
              const ok = await signIn();
              if (!ok) toast(t("cloud.error"), "error");
            }}
          >
            <IconCloud /> {busy ? t("cloud.connecting") : t("cloud.signIn")}
          </Button>
        </>
      )}
    </Card>
  );
}
