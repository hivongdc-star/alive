import React from "react";
import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";

const Item = ({ to, label }: { to: string; label: string }) => (
  <NavLink
    to={to}
    className={({ isActive }) =>
      ["flex-1 py-2 text-center text-xs font-medium", isActive ? "text-black" : "text-black/50"].join(" ")
    }
  >
    {label}
  </NavLink>
);

export function BottomNav() {
  const { t } = useTranslation();
  return (
    <div className="fixed bottom-0 left-0 right-0 z-10 border-t border-black/5 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-md">
        <Item to="/" label={t("home_title")} />
        <Item to="/send" label={t("send_title")} />
        <Item to="/family" label={t("family_title")} />
        <Item to="/me" label={t("me_title")} />
      </div>
    </div>
  );
}
