import { io, Socket } from "socket.io-client";
let socket: Socket | null = null;

export function connectRealtime(baseURL: string, token: string, onEvent: (type: string, payload: any) => void) {
  disconnectRealtime();
  socket = io(baseURL, { transports: ["websocket"], auth: { token } });
  socket.on("connect_error", (err) => console.warn("rt connect_error", err.message));
  socket.on("checkin", (payload) => onEvent("checkin", payload));
  socket.on("over", (payload) => onEvent("over", payload));
  socket.on("invite", (payload) => onEvent("invite", payload));
}
export function disconnectRealtime() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
