import React, { useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import { useAuth } from "./store";
import { BottomNav } from "./components/BottomNav";
import { AuthPage } from "./pages/AuthPage";
import { HomePage } from "./pages/HomePage";
import { SendPage } from "./pages/SendPage";
import { FamilyPage } from "./pages/FamilyPage";
import { MePage } from "./pages/MePage";
import { connectRealtime, disconnectRealtime } from "./realtime";

const API_BASE = import.meta.env.VITE_API_BASE_URL as string;

export function App() {
  const auth = useAuth();

  useEffect(() => {
    if (!auth.token) {
      disconnectRealtime();
      return;
    }

    connectRealtime(API_BASE, auth.token, async (type, payload) => {
      if (type === "checkin") {
        await window.aliveok.notify("Alive OK", payload.text ?? "Check-in");
      } else if (type === "over") {
        await window.aliveok.notify("ALERT", payload.text ?? "Overdue");
      } else if (type === "invite") {
        await window.aliveok.notify("Invite", "Bạn có lời mời mới");
      }
    });

    return () => disconnectRealtime();
  }, [auth.token]);

  if (!auth.token) {
    return (
      <>
        <div className="aurora" />
      <div className="noise" />
        <div className="noise" />
        <div className="safe-area">
          <AuthPage />
        </div>
      </>
    );
  }

  return (
    <>
      <div className="aurora" />
      <div className="safe-area">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/send" element={<SendPage />} />
          <Route path="/family" element={<FamilyPage />} />
          <Route path="/me" element={<MePage />} />
        </Routes>
        <BottomNav />
      </div>
    </>
  );
}
