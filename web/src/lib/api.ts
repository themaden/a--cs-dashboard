import axios from "axios";

const baseURL = process.env.NEXT_PUBLIC_API_BASE!;
export const api = axios.create({ baseURL });

export function setAuth(token: string, wsId: number) {
  api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  api.defaults.headers.common["X-Workspace-Id"] = String(wsId);
}

export function clearAuth() {
  delete api.defaults.headers.common["Authorization"];
  delete api.defaults.headers.common["X-Workspace-Id"];
}
