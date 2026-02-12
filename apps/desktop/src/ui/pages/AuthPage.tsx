import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../api";
import { useAuth } from "../store";
import { Card } from "../components/Card";

export function AuthPage() {
  const { t } = useTranslation();
  const setAuth = useAuth((s) => s.setAuth);

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setErr(null);
    setBusy(true);
    try {
      if (mode === "login") {
        const res = await api.post("/auth/login-email", { email, password });
        setAuth(res.data.token, res.data.user);
      } else {
        const res = await api.post("/auth/signup-email", { email, password, displayName });
        setAuth(res.data.token, res.data.user);
      }
    } catch (e: any) {
      setErr(e?.response?.data?.error ?? "ERROR");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen px-4 pt-10">
      <div className="mx-auto max-w-md space-y-4">
        <Card>
          <div className="flex items-center justify-between">
            <div className="text-lg font-semibold">{mode === "login" ? t("login") : t("signup")}</div>
            <button className="text-sm text-black/60 underline" onClick={() => setMode(mode === "login" ? "signup" : "login")}>
              {mode === "login" ? t("signup") : t("login")}
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {mode === "signup" && (
              <label className="block">
                <div className="text-xs text-black/60">{t("display_name")}</div>
                <input value={displayName} onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 outline-none" />
              </label>
            )}

            <label className="block">
              <div className="text-xs text-black/60">{t("email")}</div>
              <input value={email} onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 outline-none" />
            </label>

            <label className="block">
              <div className="text-xs text-black/60">{t("password")}</div>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 outline-none" />
            </label>

            {err && <div className="text-sm text-red-600">{err}</div>}

            <button disabled={busy} onClick={submit}
              className="mt-2 w-full rounded-2xl bg-black py-2 text-sm font-semibold text-white disabled:opacity-60">
              {mode === "login" ? t("login") : t("signup")}
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}
