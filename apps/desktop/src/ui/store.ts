import { create } from "zustand";
import { setAuthToken } from "./api";

type User = { id: string; code: string; displayName: string };

type AuthState = {
  token: string | null;
  user: User | null;
  setAuth: (token: string, user: User) => void;
  clearAuth: () => void;
};

function load(): { token: string | null; user: User | null } {
  try {
    const raw = localStorage.getItem("aliveok_auth");
    if (!raw) return { token: null, user: null };
    return JSON.parse(raw);
  } catch {
    return { token: null, user: null };
  }
}
function persist(token: string | null, user: User | null) {
  localStorage.setItem("aliveok_auth", JSON.stringify({ token, user }));
}

export const useAuth = create<AuthState>((set) => {
  const init = load();
  setAuthToken(init.token);

  return {
    token: init.token,
    user: init.user,
    setAuth: (token, user) => {
      setAuthToken(token);
      persist(token, user);
      set({ token, user });
    },
    clearAuth: () => {
      setAuthToken(null);
      persist(null, null);
      set({ token: null, user: null });
    }
  };
});
