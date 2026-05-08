import { useEffect, useRef } from "react";
import { getToken } from "./storage";

type Listener = (event: string, data: any) => void;

class WSClient {
  ws: WebSocket | null = null;
  listeners: Set<Listener> = new Set();
  reconnectTimer: any = null;
  pingTimer: any = null;
  alive = false;

  async connect() {
    const token = await getToken();
    if (!token) return;
    const base = process.env.EXPO_PUBLIC_BACKEND_URL || "";
    const wsUrl = base.replace(/^http/, "ws") + `/api/ws?token=${encodeURIComponent(token)}`;
    try {
      this.ws = new WebSocket(wsUrl);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws.onopen = () => {
      this.alive = true;
      // periodic ping to keep alive
      this.pingTimer = setInterval(() => {
        try {
          this.ws?.send("ping");
        } catch {}
      }, 25000);
    };
    this.ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.event) this.listeners.forEach((fn) => fn(msg.event, msg.data));
      } catch {}
    };
    this.ws.onclose = () => {
      this.alive = false;
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.scheduleReconnect();
    };
    this.ws.onerror = () => {
      this.ws?.close();
    };
  }

  scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 5000);
  }

  disconnect() {
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
    this.alive = false;
  }

  on(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}

export const wsClient = new WSClient();

export function useWS(handler: Listener) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const off = wsClient.on((e, d) => ref.current(e, d));
    return () => {
      off();
    };
  }, []);
}
