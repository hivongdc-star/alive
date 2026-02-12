import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("aliveok", {
  openExternal: (url: string) => ipcRenderer.invoke("external:open", { url }),
  onDeepLink: (cb: (url: string) => void) => ipcRenderer.on("deeplink", (_e, u) => cb(String(u))),
  notify: (title: string, body: string) => ipcRenderer.invoke("notify", { title, body }),
  copy: (text: string) => ipcRenderer.invoke("copy", { text }),
  setRunAtLogin: (enabled: boolean) => ipcRenderer.invoke("runAtLogin:set", { enabled }),
  getRunAtLogin: () => ipcRenderer.invoke("runAtLogin:get"),
  minimizeToTray: (enabled: boolean) => ipcRenderer.invoke("tray:minimizeToTray", { enabled }),
  getMinimizeToTray: () => ipcRenderer.invoke("tray:getMinimizeToTray")
});
