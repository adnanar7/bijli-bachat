"use client";

import { useRouter } from "next/navigation";
import { useT } from "@/i18n";
import { markWelcomed } from "@/components/Hydrator";
import { cloudConfigured } from "@/lib/cloud";
import { Button, LinkButton } from "@/components/ui";
import { IconBolt, IconShield } from "@/components/icons";

/** First-run screen: sign in, create an account, or use the app without one. */
export default function WelcomePage() {
  const { t } = useT();
  const router = useRouter();
  const go = (href: string) => {
    markWelcomed();
    router.push(href);
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 py-10">
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-lime text-brand-700">
          <IconBolt size={32} />
        </span>
        <h1 className="text-3xl text-ink">{t("app.tagline")}</h1>
        <p className="text-muted">{t("app.sub")}</p>
      </div>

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
    </main>
  );
}
