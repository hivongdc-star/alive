import axios from "axios";
const baseURL = import.meta.env.VITE_API_BASE_URL as string;
export const api = axios.create({ baseURL, timeout: 15_000 });
export function setAuthToken(token: string | null) {
  if (token) api.defaults.headers.common.Authorization = `Bearer ${token}`;
  else delete api.defaults.headers.common.Authorization;
}
