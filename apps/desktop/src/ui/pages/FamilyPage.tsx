import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../api";
import { Card } from "../components/Card";

type Contact = {
  id: string;
  status: string;
  user: { id: string; code?: string; displayName: string; avatarUrl?: string; avatarBlurUrl?: string };
};

type Incoming = {
  id: string;
  fromUser: { id: string; code?: string; displayName: string; avatarUrl?: string; avatarBlurUrl?: string };
};

type Notification = { id: string; type: string; text: string; createdAt: string; readAt?: string | null };

export function FamilyPage() {
  const { t } = useTranslation();
  const [code, setCode] = useState("");
  const [lookup, setLookup] = useState<{ displayName: string; avatarUrl?: string; avatarBlurUrl?: string } | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [incoming, setIncoming] = useState<Incoming[]>([]);
  const [notifs, setNotifs] = useState<Notification[]>([]);

  async function loadAll() {
    const [c, n] = await Promise.all([api.get("/contacts"), api.get("/notifications")]);
    setContacts(c.data.contacts);
    setIncoming(c.data.incomingInvites);
    setNotifs(n.data);
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function doLookup() {
    setLookup(null);
    if (!code) return;
    try {
      const res = await api.get("/users/lookup", { params: { code } });
      setLookup(res.data);
    } catch {
      setLookup(null);
    }
  }

  async function invite() {
    await api.post("/contacts/invite", { code });
    setCode("");
    setLookup(null);
    await loadAll();
  }

  async function accept(id: string) {
    await api.post(`/contacts/${id}/accept`);
    await loadAll();
  }

  async function reject(id: string) {
    await api.post(`/contacts/${id}/reject`);
    await loadAll();
  }

  return (
    <div className="min-h-screen px-4 pt-6 pb-24">
      <div className="mx-auto max-w-md space-y-3">
        <Card>
          <div className="text-lg font-semibold">{t("invite_by_id")}</div>
          <div className="mt-3 flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="A0001"
              className="flex-1 rounded-xl border border-black/10 bg-white px-3 py-2 outline-none"
              onBlur={() => void doLookup()}
            />
            <button className="rounded-xl border border-black/10 px-3 py-2 text-sm" onClick={() => void doLookup()}>
              OK
            </button>
          </div>

          {lookup && (
            <div className="mt-3 flex items-center gap-3 rounded-xl bg-white/70 p-3">
              {lookup.avatarUrl || lookup.avatarBlurUrl ? (
                <img src={lookup.avatarUrl ?? lookup.avatarBlurUrl} className="h-10 w-10 rounded-full object-cover blur-[2px]" />
              ) : (
                <div className="h-10 w-10 rounded-full bg-black/10" />
              )}
              <div className="flex-1">
                <div className="text-sm font-semibold">{lookup.displayName}</div>
                <div className="text-xs text-black/50">{code}</div>
              </div>
              <button className="rounded-xl bg-black px-3 py-2 text-sm font-semibold text-white" onClick={() => void invite()}>
                {t("invite")}
              </button>
            </div>
          )}
        </Card>

        {incoming.length > 0 && (
          <Card>
            <div className="text-base font-semibold">Incoming</div>
            <div className="mt-3 space-y-2">
              {incoming.map((i) => (
                <div key={i.id} className="flex items-center gap-2 rounded-xl bg-white/70 p-3">
                  <div className="h-9 w-9 rounded-full bg-black/10" />
                  <div className="flex-1">
                    <div className="text-sm font-semibold">{i.fromUser.displayName}</div>
                    <div className="text-xs text-black/50">{i.fromUser.code}</div>
                  </div>
                  <button className="rounded-xl border border-black/10 px-3 py-1 text-sm" onClick={() => void reject(i.id)}>
                    {t("reject")}
                  </button>
                  <button className="rounded-xl bg-black px-3 py-1 text-sm text-white" onClick={() => void accept(i.id)}>
                    {t("accept")}
                  </button>
                </div>
              ))}
            </div>
          </Card>
        )}

        <Card>
          <div className="text-lg font-semibold">{t("notifications")}</div>
          <div className="mt-3 space-y-2">
            {notifs.slice(0, 20).map((n) => (
              <div key={n.id} className="rounded-xl bg-white/70 p-3">
                <div className="text-xs text-black/50">{new Date(n.createdAt).toLocaleString()}</div>
                <div className="mt-1 text-sm">
                  <span className="mr-2 rounded-lg bg-black/5 px-2 py-0.5 text-xs">{n.type}</span>
                  {n.text}
                </div>
              </div>
            ))}
            {!notifs.length && <div className="text-sm text-black/50">Chưa có thông báo.</div>}
          </div>
        </Card>

        <Card>
          <div className="text-lg font-semibold">{t("family_title")}</div>
          <div className="mt-3 space-y-2">
            {contacts.map((c) => (
              <div key={c.id} className="flex items-center gap-3 rounded-xl bg-white/70 p-3">
                {c.user.avatarUrl ? (
                  <img src={c.user.avatarUrl} className="h-10 w-10 rounded-full object-cover" />
                ) : (
                  <div className="h-10 w-10 rounded-full bg-black/10" />
                )}
                <div className="flex-1">
                  <div className="text-sm font-semibold">{c.user.displayName}</div>
                  <div className="text-xs text-black/50">{c.user.code}</div>
                </div>
                <div className="text-xs text-black/50">{c.status}</div>
              </div>
            ))}
            {!contacts.length && <div className="text-sm text-black/50">Chưa có liên hệ.</div>}
          </div>
        </Card>
      </div>
    </div>
  );
}
