"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n";
import { AuthShell } from "@/components/AuthShell";
import { cloudConfigured, markWelcomed, useCloudStore } from "@/lib/cloud";
import { Button, LinkButton } from "@/components/ui";
import { IconShield } from "@/components/icons";

/** First-run screen: sign in, create an account, or use the app without one. */
export default function WelcomePage() {
  const { t } = useT();
  const router = useRouter();
  const signedInEmail = useCloudStore((s) => s.email);
  // Already signed in: nothing to choose here.
  useEffect(() => {
    if (signedInEmail) router.replace("/");
  }, [signedInEmail, router]);

  const go = (href: string) => {
    markWelcomed();
    router.push(href);
  };

  return (
    <AuthShell>
      <h1 className="text-3xl text-ink">{t("welcome.title")}</h1>
      <div className="flex flex-col gap-3">
        {cloudConfigured() && (
          <>
            <LinkButton href="/signup">{t("auth.signupBtn")}</LinkButton>
            <LinkButton href="/login" variant="secondary">
              {t("auth.signinBtn")}
            </LinkButton>
          </>
        )}
        <Button variant="lime" onClick={() => go("/sample")}>
          {t("landing.sample")}
        </Button>
        <Button variant="ghost" onClick={() => go("/")}>
          {t("welcome.guest")}
        </Button>
      </div>
      <p className="flex items-start gap-2 text-sm text-muted">
        <IconShield size={18} className="mt-0.5 shrink-0" />
        {t("auth.optional")}
      </p>
    </AuthShell>
  );
}
