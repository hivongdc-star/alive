import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../api";
import { useAuth } from "../store";
import { Card } from "../components/Card";
import { Modal } from "../components/Modal";

export function MePage() {
  const { t } = useTranslation();
  const auth = useAuth();
  const [me, setMe] = useState<any>(null);
  const [runAtLogin, setRunAtLogin] = useState(false);
  const [minToTray, setMinToTray] = useState(true);

  const [firstRun, setFirstRun] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);

  async function load() {
    const res = await api.get("/me");
    setMe(res.data);
    setNewName(res.data.displayName ?? "");
    const r = await window.aliveok.getRunAtLogin();
    const m = await window.aliveok.getMinimizeToTray();
    setRunAtLogin(r);
    setMinToTray(m);

    const fr = localStorage.getItem("aliveok_first_run_done") !== "1";
    setFirstRun(fr);
  }

  useEffect(() => {
    void load();
  }, []);

  async function copyId() {
    if (!me?.code) return;
    await window.aliveok.copy(me.code);
  }

  async function toggleRunAtLogin(v: boolean) {
    setRunAtLogin(v);
    await window.aliveok.setRunAtLogin(v);
  }

  async function toggleTray(v: boolean) {
    setMinToTray(v);
    await window.aliveok.minimizeToTray(v);
  }

  async function saveProfile() {
    try {
      if (newName.trim() && newName.trim() !== me?.displayName) {
        await api.patch("/me", { displayName: newName.trim() });
      }
      if (avatarFile) {
        const fd = new FormData();
        fd.append("file", avatarFile);
        await api.post("/me/avatar", fd, { headers: { "Content-Type": "multipart/form-data" } });
      }
      await load();
      setEditOpen(false);
      setAvatarFile(null);
    } catch (e: any) {
      alert(e?.response?.data?.error ?? "ERROR");
    }
  }

  async function testNotify() {
    await window.aliveok.notify("Alive OK", "Thông báo thử. Nếu thấy popup là OK.");
  }

  function finishFirstRun() {
    localStorage.setItem("aliveok_first_run_done", "1");
    setFirstRun(false);
  }

  return (
    <div className="min-h-screen px-4 pt-6 pb-24">
      <div className="mx-auto max-w-md space-y-3">
        <Card>
          <div className="flex items-center gap-3">
            {me?.avatarUrl ? (
              <img src={me.avatarUrl} className="h-14 w-14 rounded-full object-cover" />
            ) : (
              <div className="h-14 w-14 rounded-full bg-black/10" />
            )}
            <div className="flex-1">
              <div className="text-base font-semibold">{me?.displayName ?? auth.user?.displayName}</div>
              <div className="mt-1 text-xs text-black/50">
                {t("my_id")}: {me?.code ?? auth.user?.code}
              </div>
            </div>

            <div className="flex gap-2">
              <button className="rounded-xl border border-black/10 px-3 py-2 text-sm" onClick={() => setEditOpen(true)}>
                {t("edit")}
              </button>
              <button className="rounded-xl border border-black/10 px-3 py-2 text-sm" onClick={() => void copyId()}>
                {t("copy")}
              </button>
            </div>
          </div>
        </Card>

        <Card>
          <div className="text-lg font-semibold">Settings</div>
          <label className="mt-3 flex items-center justify-between rounded-xl bg-white/70 p-3">
            <div className="text-sm">{t("run_at_login")}</div>
            <input type="checkbox" checked={runAtLogin} onChange={(e) => void toggleRunAtLogin(e.target.checked)} />
          </label>
          <label className="mt-2 flex items-center justify-between rounded-xl bg-white/70 p-3">
            <div className="text-sm">{t("minimize_to_tray")}</div>
            <input type="checkbox" checked={minToTray} onChange={(e) => void toggleTray(e.target.checked)} />
          </label>
        </Card>

        <Card>
          <button className="w-full rounded-2xl bg-black py-2 text-sm font-semibold text-white" onClick={() => auth.clearAuth()}>
            {t("logout")}
          </button>
        </Card>
      </div>

      <Modal open={firstRun} title={t("first_run_title")} onClose={() => {}}>
        <div className="space-y-3">
          <div className="text-sm text-black/70">{t("first_run_desc")}</div>

          <label className="flex items-center justify-between rounded-xl bg-white/70 p-3">
            <div className="text-sm">{t("run_at_login")}</div>
            <input type="checkbox" checked={runAtLogin} onChange={(e) => void toggleRunAtLogin(e.target.checked)} />
          </label>

          <label className="flex items-center justify-between rounded-xl bg-white/70 p-3">
            <div className="text-sm">{t("minimize_to_tray")}</div>
            <input type="checkbox" checked={minToTray} onChange={(e) => void toggleTray(e.target.checked)} />
          </label>

          <button className="w-full rounded-2xl border border-black/10 bg-white/70 py-2 text-sm font-semibold" onClick={() => void testNotify()}>
            {t("test_notification")}
          </button>

          <button className="w-full rounded-2xl bg-black py-2 text-sm font-semibold text-white" onClick={finishFirstRun}>
            {t("continue")}
          </button>
        </div>
      </Modal>

      <Modal open={editOpen} title={t("update_profile")} onClose={() => setEditOpen(false)}>
        <div className="space-y-3">
          <label className="block">
            <div className="text-xs text-black/60">{t("display_name")}</div>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 outline-none"
            />
          </label>

          <label className="block">
            <div className="text-xs text-black/60">{t("change_avatar")}</div>
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setAvatarFile(e.target.files?.[0] ?? null)} />
            <div className="mt-1 text-xs text-black/45">PNG/JPG/WEBP ≤ 2MB</div>
          </label>

          <button className="w-full rounded-2xl bg-black py-2 text-sm font-semibold text-white" onClick={() => void saveProfile()}>
            {t("save")}
          </button>
        </div>
      </Modal>
    </div>
  );
}
