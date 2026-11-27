"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useT, type DictKey } from "@/i18n";
import { cloudConfigured, emailAuth, resetPassword, signIn, useCloudStore } from "@/lib/cloud";
import { authErrorKey } from "@/lib/cloudData";
import { useHydrated } from "./Hydrator";
import { Button, Card, LinkButton } from "./ui";
import { IconCloud, IconShield } from "./icons";

const input = "h-12 w-full rounded-xl border-2 border-line bg-card px-3 text-start focus:border-brand-700";

/** Sign-in and sign-up page body. Signing in is optional: it only turns on cloud backup. */
export function AuthForm({ mode }: { mode: "signin" | "signup" }) {
  const { t } = useT();
  const router = useRouter();
  const hydrated = useHydrated();
  const { status, email: signedInEmail } = useCloudStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const signup = mode === "signup";
  const errText = (code: string) => {
    console.warn("Sign-in failed:", code); // the Firebase code, for debugging; no personal data
    return t(`auth.err.${authErrorKey(code)}` as DictKey);
  };

  const done = (code: string | null) => {
    setBusy(false);
    if (code === "cancelled") return;
    if (code) setError(errText(code));
    else router.push("/");
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (signup && password !== confirm) return setError(t("auth.err.mismatch"));
    setBusy(true);
    done(await emailAuth(mode, email, password));
  };

  const onForgot = async () => {
    setError(null);
    setInfo(null);
    if (!email.trim()) return setError(t("auth.err.needEmail"));
    setBusy(true);
    const code = await resetPassword(email);
    setBusy(false);
    // Same message whether or not the account exists, so emails cannot be probed.
    if (code && authErrorKey(code) !== "wrongLogin") setError(errText(code));
    else setInfo(t("auth.resetSent"));
  };

  if (!hydrated) return null;

  if (!cloudConfigured()) {
    return (
      <Card>
        <p>{t("auth.unavailable")}</p>
      </Card>
    );
  }

  if (signedInEmail && (status === "syncing" || status === "synced" || status === "error")) {
    return (
      <Card className="flex flex-col gap-3">
        <p>
          {t("cloud.signedInAs")} <bdi className="font-semibold">{signedInEmail}</bdi>
        </p>
        <LinkButton href="/about" variant="secondary">
          {t("auth.manage")}
        </LinkButton>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <Button
          variant="secondary"
          disabled={busy}
          onClick={async () => {
            setError(null);
            setBusy(true);
            done(await signIn());
          }}
        >
          <IconCloud /> {t("auth.google")}
        </Button>

        <p className="text-center text-sm text-muted">{t("auth.or")}</p>

        <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
          <label className="flex flex-col gap-1 font-semibold">
            {t("auth.email")}
            <input
              type="email"
              dir="ltr"
              autoComplete="email"
              required
              className={input}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            {t("auth.password")}
            <input
              type="password"
              dir="ltr"
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={6}
              required
              className={input}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {signup && <span className="text-sm font-normal text-muted">{t("auth.passwordHint")}</span>}
          </label>
          {signup && (
            <label className="flex flex-col gap-1 font-semibold">
              {t("auth.confirm")}
              <input
                type="password"
                dir="ltr"
                autoComplete="new-password"
                required
                className={input}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
          )}

          {error && (
            <p role="alert" className="rounded-xl bg-danger-bg p-3 text-sm text-danger">
              {error}
            </p>
          )}
          {info && (
            <p role="status" className="rounded-xl bg-brand-50 p-3 text-sm text-brand-800">
              {info}
            </p>
          )}

          <Button type="submit" disabled={busy}>
            {busy ? t("cloud.connecting") : signup ? t("auth.signupBtn") : t("auth.signinBtn")}
          </Button>
          {!signup && (
            <button type="button" onClick={onForgot} disabled={busy} className="min-h-12 text-sm font-semibold text-brand-700 underline">
              {t("auth.forgot")}
            </button>
          )}
        </form>
      </Card>

      <p className="text-center">
        {signup ? t("auth.haveAccount") : t("auth.noAccount")}{" "}
        <Link href={signup ? "/login" : "/signup"} className="font-semibold text-brand-700 underline">
          {signup ? t("auth.signinLink") : t("auth.signupLink")}
        </Link>
      </p>

      <p className="flex items-start gap-2 text-sm text-muted">
        <IconShield size={18} className="mt-0.5 shrink-0" /> {t("auth.optional")}
      </p>
    </div>
  );
}
