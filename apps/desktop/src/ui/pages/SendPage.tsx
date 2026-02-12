import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../api";
import { Card } from "../components/Card";
import { Modal } from "../components/Modal";

type Contact = {
  id: string;
  status: string;
  user: { id: string; displayName: string; avatarUrl?: string; avatarBlurUrl?: string; code?: string };
};

type Scenario = {
  id: string;
  title: string;
  checkinText: string;
  overdueText: string;
  overdueAfterSeconds: number;
  overdueRepeatSeconds: number | null;
  checkinCooldownSeconds: number;
  enabled: boolean;
  recipientIds: string[];
  lastCheckinAt: string | null;
};

const MaxMsg = 120;

export function SendPage() {
  const { t } = useTranslation();
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Scenario | null>(null);
  const [sendTarget, setSendTarget] = useState<Scenario | null>(null);
  const [sendMessage, setSendMessage] = useState("");

  async function loadAll() {
    const [s, c] = await Promise.all([api.get("/scenarios"), api.get("/contacts")]);
    setScenarios(s.data);
    setContacts((c.data.contacts as Contact[]).filter((x) => x.status === "accepted"));
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function saveScenario() {
    if (!editing) return;
    setBusy(true);
    try {
      const payload = {
        title: editing.title,
        checkinText: editing.checkinText,
        overdueText: editing.overdueText,
        overdueAfterSeconds: editing.overdueAfterSeconds,
        overdueRepeatSeconds: editing.overdueRepeatSeconds,
        checkinCooldownSeconds: editing.checkinCooldownSeconds,
        enabled: editing.enabled,
        recipientIds: editing.recipientIds
      };

      if (editing.id.startsWith("new:")) await api.post("/scenarios", payload);
      else await api.patch(`/scenarios/${editing.id}`, payload);

      setEditing(null);
      await loadAll();
    } catch (e: any) {
      alert(e?.response?.data?.error ?? "ERROR");
    } finally {
      setBusy(false);
    }
  }

  async function sendNow(id: string, overrideText?: string) {
    setBusy(true);
    try {
      await api.post(`/scenarios/${id}/send`, overrideText ? { overrideText } : {});
      await loadAll();
    } catch (e: any) {
      alert(e?.response?.data?.error ?? "ERROR");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen px-4 pt-6 pb-24">
      <div className="mx-auto max-w-md space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-lg font-semibold">{t("scenarios")}</div>
          <button
            className="rounded-xl bg-black px-3 py-1.5 text-sm font-semibold text-white"
            onClick={() =>
              setEditing({
                id: "new:" + Date.now(),
                title: "",
                checkinText: "",
                overdueText: "",
                overdueAfterSeconds: 86400,
                overdueRepeatSeconds: 3600,
                checkinCooldownSeconds: 300,
                enabled: true,
                recipientIds: [],
                lastCheckinAt: null
              })
            }
          >
            {t("create_scenario")}
          </button>
        </div>

        {scenarios.map((s) => (
          <Card key={s.id}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-base font-semibold">{s.title}</div>
                <div className="mt-1 text-xs text-black/55">
                  {t("cooldown")}: {s.checkinCooldownSeconds}s • {t("overdue_after")}: {s.overdueAfterSeconds}s
                </div>
              </div>
              <div className="flex gap-2">
                <button className="rounded-xl border border-black/10 px-3 py-1 text-sm" onClick={() => setEditing(s)}>
                  {t("save")}
                </button>
                <button
                  className="rounded-xl bg-black px-3 py-1 text-sm text-white disabled:opacity-60"
                  onClick={() => { setSendTarget(s); setSendMessage(""); }}
                  disabled={busy}
                >
                  {t("send_now")}
                </button>
              </div>
            </div>

            <div className="mt-3 text-sm text-black/70">
              <div className="font-medium">{t("checkin_text")}</div>
              <div className="mt-1 whitespace-pre-wrap">{s.checkinText}</div>
              <div className="mt-3 font-medium">{t("overdue_text")}</div>
              <div className="mt-1 whitespace-pre-wrap">{s.overdueText}</div>
            </div>
          </Card>
        ))}

        <Modal open={Boolean(sendTarget)} title={t("send_now")} onClose={() => setSendTarget(null)}>
  <div className="space-y-3">
    <div className="text-sm text-black/70">{sendTarget ? <span className="font-semibold">{sendTarget.title}</span> : null}</div>
    <label className="block">
      <div className="text-xs text-black/60">{t("free_message")} (≤ {MaxMsg})</div>
      <textarea
        value={sendMessage}
        onChange={(e) => setSendMessage(e.target.value.slice(0, MaxMsg))}
        className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 outline-none"
        rows={3}
        placeholder="(tuỳ chọn)"
      />
      <div className="mt-1 text-xs text-black/45">{sendMessage.length}/{MaxMsg}</div>
    </label>

    <div className="grid grid-cols-2 gap-2">
      <button
        disabled={busy || !sendTarget}
        onClick={() => sendTarget && void sendNow(sendTarget.id)}
        className="w-full rounded-2xl border border-black/10 bg-white/70 py-2 text-sm font-semibold text-black disabled:opacity-60"
      >
        {t("send_default")}
      </button>
      <button
        disabled={busy || !sendTarget || !sendMessage.trim()}
        onClick={() => sendTarget && void sendNow(sendTarget.id, sendMessage.trim())}
        className="w-full rounded-2xl bg-black py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {t("send_with_message")}
      </button>
    </div>
  </div>
</Modal>

        {editing && (
          <div className="fixed inset-0 z-20 bg-black/20 p-4">
            <div className="mx-auto mt-8 max-w-md">
              <Card className="p-4">
                <div className="flex items-center justify-between">
                  <div className="text-lg font-semibold">{t("save")}</div>
                  <button className="text-sm underline" onClick={() => setEditing(null)}>
                    Close
                  </button>
                </div>

                <div className="mt-4 space-y-3">
                  <label className="block">
                    <div className="text-xs text-black/60">{t("title")}</div>
                    <input
                      value={editing.title}
                      onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 outline-none"
                    />
                  </label>

                  <label className="block">
                    <div className="text-xs text-black/60">{t("checkin_text")} (≤ {MaxMsg})</div>
                    <textarea
                      value={editing.checkinText}
                      onChange={(e) => setEditing({ ...editing, checkinText: e.target.value.slice(0, MaxMsg) })}
                      className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 outline-none"
                      rows={3}
                    />
                  </label>

                  <label className="block">
                    <div className="text-xs text-black/60">{t("overdue_text")} (≤ {MaxMsg})</div>
                    <textarea
                      value={editing.overdueText}
                      onChange={(e) => setEditing({ ...editing, overdueText: e.target.value.slice(0, MaxMsg) })}
                      className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 outline-none"
                      rows={3}
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <div className="text-xs text-black/60">{t("overdue_after")}</div>
                      <input
                        type="number"
                        value={editing.overdueAfterSeconds}
                        onChange={(e) => setEditing({ ...editing, overdueAfterSeconds: Number(e.target.value) })}
                        className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 outline-none"
                      />
                    </label>
                    <label className="block">
                      <div className="text-xs text-black/60">{t("overdue_repeat")}</div>
                      <input
                        type="number"
                        value={editing.overdueRepeatSeconds ?? ""}
                        onChange={(e) =>
                          setEditing({ ...editing, overdueRepeatSeconds: e.target.value === "" ? null : Number(e.target.value) })
                        }
                        className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 outline-none"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <div className="text-xs text-black/60">{t("cooldown")}</div>
                      <input
                        type="number"
                        value={editing.checkinCooldownSeconds}
                        onChange={(e) => setEditing({ ...editing, checkinCooldownSeconds: Number(e.target.value) })}
                        className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 outline-none"
                      />
                    </label>
                    <label className="block">
                      <div className="text-xs text-black/60">{t("enabled")}</div>
                      <select
                        value={editing.enabled ? "1" : "0"}
                        onChange={(e) => setEditing({ ...editing, enabled: e.target.value === "1" })}
                        className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 outline-none"
                      >
                        <option value="1">On</option>
                        <option value="0">Off</option>
                      </select>
                    </label>
                  </div>

                  <div>
                    <div className="text-xs text-black/60">{t("recipients")}</div>
                    <div className="mt-2 max-h-40 space-y-2 overflow-auto rounded-xl border border-black/10 bg-white p-2">
                      {contacts.map((c) => {
                        const checked = editing.recipientIds.includes(c.user.id);
                        return (
                          <label
                            key={c.id}
                            className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 hover:bg-black/5"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...editing.recipientIds, c.user.id]
                                  : editing.recipientIds.filter((x) => x !== c.user.id);
                                setEditing({ ...editing, recipientIds: next });
                              }}
                            />
                            <span className="text-sm">{c.user.displayName}</span>
                            <span className="ml-auto text-xs text-black/40">{c.user.code}</span>
                          </label>
                        );
                      })}
                      {!contacts.length && <div className="text-sm text-black/50">Chưa có liên hệ được chấp nhận.</div>}
                    </div>
                  </div>

                  <button
                    disabled={busy || !editing.title || !editing.checkinText || !editing.overdueText}
                    onClick={() => void saveScenario()}
                    className="mt-2 w-full rounded-2xl bg-black py-2 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {t("save")}
                  </button>
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
