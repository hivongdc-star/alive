import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../api";
import { useAuth } from "../store";
import { Modal } from "../components/Modal";
import { Card } from "../components/Card";

const MaxMsg = 120;

export function HomePage() {
  const { t } = useTranslation();
  const token = useAuth((s) => s.token);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");

  async function doSend(overrideText?: string) {
    setBusy(true);
    setToast(null);
    try {
      const res = await api.post("/checkins", overrideText ? { overrideText } : {});
      const sent = (res.data.results ?? []).filter((r: any) => r.sent).length;
      const blocked = (res.data.results ?? []).filter((r: any) => !r.sent).length;
      setToast(`Sent: ${sent} | Blocked: ${blocked}`);
      setOpen(false);
      setMessage("");
    } catch (e: any) {
      setToast(e?.response?.data?.error ?? "ERROR");
    } finally {
      setBusy(false);
      setTimeout(() => setToast(null), 2500);
    }
  }

  return (
    <div className="min-h-screen px-4 pt-8 pb-24">
      <div className="mx-auto max-w-md">
        <div className="mt-10 flex flex-col items-center">
          <button
            disabled={!token || busy}
            onClick={() => setOpen(true)}
            className="ok-button relative mt-6 h-44 w-44 -translate-y-4 rounded-full bg-white/90 shadow-lg ring-1 ring-black/5 active:scale-[0.98] disabled:opacity-60"
          >
            <div className="absolute inset-0 rounded-full bg-gradient-to-b from-white to-white/70" />
            <div className="relative flex h-full w-full items-center justify-center">
              <div className="text-center text-xl font-extrabold tracking-wide">{t("i_am_ok")}</div>
            </div>
          </button>

          <div className="mt-2 text-center text-sm italic text-black/55">{t("home_hint")}</div>
          {toast && <div className="mt-4 rounded-xl bg-white/70 px-3 py-2 text-sm text-black/70">{toast}</div>}
        </div>

        <Modal open={open} title={t("i_am_ok")} onClose={() => setOpen(false)}>
          <div className="space-y-3">
            <Card className="p-3">
              <div className="text-sm font-semibold">{t("free_message")}</div>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value.slice(0, MaxMsg))}
                className="mt-2 w-full rounded-xl border border-black/10 bg-white px-3 py-2 outline-none"
                rows={3}
                placeholder="(tuỳ chọn)"
              />
              <div className="mt-1 text-xs text-black/45">
                {message.length}/{MaxMsg}
              </div>
            </Card>

            <div className="grid grid-cols-2 gap-2">
              <button
                disabled={busy}
                onClick={() => void doSend()}
                className="w-full rounded-2xl border border-black/10 bg-white/70 py-2 text-sm font-semibold text-black disabled:opacity-60"
              >
                {t("send_default")}
              </button>
              <button
                disabled={busy || !message.trim()}
                onClick={() => void doSend(message.trim())}
                className="w-full rounded-2xl bg-black py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {t("send_with_message")}
              </button>
            </div>
          </div>
        </Modal>
      </div>
    </div>
  );
}
