declare global {
  interface Window {
    aliveok: {
      notify: (title: string, body: string) => Promise<{ ok: boolean; error?: string }>;
      openExternal: (url: string) => Promise<{ ok: boolean; error?: string }>;
      onDeepLink: (cb: (url: string) => void) => void;
      copy: (text: string) => Promise<{ ok: boolean }>;
      setRunAtLogin: (enabled: boolean) => Promise<{ ok: boolean }>;
      getRunAtLogin: () => Promise<boolean>;
      minimizeToTray: (enabled: boolean) => Promise<{ ok: boolean }>;
      getMinimizeToTray: () => Promise<boolean>;
    };
  }
}
export {};
