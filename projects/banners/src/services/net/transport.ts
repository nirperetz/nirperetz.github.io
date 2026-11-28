/**
 * A two-party message pipe. PeerJS (WebRTC with a free public broker for the handshake) works
 * on any static host; `?net=local` swaps in a BroadcastChannel so two tabs of one browser can
 * play each other offline, which is how online play is tested.
 */
export interface Connection {
  send(message: unknown): void;
  close(): void;
}

export interface TransportEvents {
  open(): void;
  data(message: unknown): void;
  close(): void;
  /** Error type, as PeerJS names it ("peer-unavailable", "network", …). */
  error(type: string): void;
  /** The host is registered with the broker and can be joined. */
  ready(): void;
}

export interface Transport {
  host(code: string, events: TransportEvents): void;
  join(code: string, events: TransportEvents): void;
  /** Reconnects a guest to the same host. */
  rejoin(): void;
  destroy(): void;
  connection(): Connection;
}

const PREFIX = "banners-vale-";

export const isLocalNet = (): boolean =>
  new URLSearchParams(location.search).get("net") === "local";

/** Two tabs of the same browser. */
export class BroadcastTransport implements Transport {
  #channel: BroadcastChannel | null = null;
  #role: "host" | "guest" = "host";
  #code = "";
  #events: TransportEvents | null = null;
  #open = false;

  host(code: string, events: TransportEvents): void {
    this.#start("host", code, events);
    setTimeout(() => events.ready(), 0);
  }

  join(code: string, events: TransportEvents): void {
    this.#start("guest", code, events);
  }

  rejoin(): void {
    if (this.#events) this.#start(this.#role, this.#code, this.#events);
  }

  destroy(): void {
    this.#channel?.close();
    this.#channel = null;
  }

  #start(role: "host" | "guest", code: string, events: TransportEvents): void {
    this.destroy();
    this.#role = role;
    this.#code = code;
    this.#events = events;
    this.#open = false;
    const channel = new BroadcastChannel(PREFIX + code);
    this.#channel = channel;
    const peer = role === "host" ? "guest" : "host";
    channel.onmessage = ({ data }: MessageEvent<{ from: string; m: unknown }>) => {
      if (data.from !== peer) return;
      if (data.m === "__ping" || data.m === "__pong") {
        if (data.m === "__ping") channel.postMessage({ from: role, m: "__pong" });
        if (!this.#open) {
          this.#open = true;
          events.open();
        }
        return;
      }
      events.data(data.m);
    };
    setTimeout(() => channel.postMessage({ from: role, m: "__ping" }), 50);
  }

  connection(): Connection {
    return {
      send: (m) =>
        this.#channel?.postMessage({ from: this.#role, m: JSON.parse(JSON.stringify(m)) }),
      close: () => this.destroy(),
    };
  }
}

// Minimal shapes of the PeerJS objects we use, so the library can load lazily.
interface PeerConnection {
  on(event: "open" | "close", fn: () => void): void;
  on(event: "data", fn: (data: unknown) => void): void;
  on(event: "error", fn: (error: { type?: string }) => void): void;
  send(data: unknown): void;
  close(): void;
}
interface PeerInstance {
  destroyed: boolean;
  on(event: "open", fn: (id: string) => void): void;
  on(event: "connection", fn: (conn: PeerConnection) => void): void;
  on(event: "error", fn: (error: { type?: string }) => void): void;
  on(event: "disconnected", fn: () => void): void;
  connect(id: string, options: object): PeerConnection;
  reconnect(): void;
  destroy(): void;
}
type PeerConstructor = new (id?: string | object, options?: object) => PeerInstance;

const ICE = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:global.stun.twilio.com:3478" },
  ],
};

/** WebRTC through PeerJS, imported on first use so offline games never download it. */
export class PeerTransport implements Transport {
  #peer: PeerInstance | null = null;
  #conn: PeerConnection | null = null;
  #code = "";
  #events: TransportEvents | null = null;

  host(code: string, events: TransportEvents): void {
    this.#code = code;
    this.#events = events;
    void this.#create(PREFIX + code).then((peer) => {
      peer.on("open", () => events.ready());
      peer.on("connection", (conn) => {
        if (this.#conn && this.#conn !== conn) this.#conn.close();
        this.#attach(conn);
      });
      peer.on("error", (e) => events.error(e.type ?? "unknown"));
      peer.on("disconnected", () => {
        if (!peer.destroyed) peer.reconnect();
      });
    });
  }

  join(code: string, events: TransportEvents): void {
    this.#code = code;
    this.#events = events;
    void this.#create().then((peer) => {
      peer.on("open", () => this.rejoin());
      peer.on("error", (e) => events.error(e.type ?? "unknown"));
    });
  }

  rejoin(): void {
    if (this.#peer && !this.#peer.destroyed)
      this.#attach(
        this.#peer.connect(PREFIX + this.#code, { reliable: true, serialization: "json" }),
      );
  }

  destroy(): void {
    this.#peer?.destroy();
    this.#peer = null;
  }

  connection(): Connection {
    return { send: (m) => this.#conn?.send(m), close: () => this.#conn?.close() };
  }

  async #create(id?: string): Promise<PeerInstance> {
    const { Peer } = (await import("peerjs")) as unknown as { Peer: PeerConstructor };
    const options = { debug: 1, config: ICE };
    this.#peer = id ? new Peer(id, options) : new Peer(options);
    return this.#peer;
  }

  #attach(conn: PeerConnection): void {
    const events = this.#events;
    if (!events) return;
    this.#conn = conn;
    conn.on("open", () => events.open());
    conn.on("data", (m) => events.data(m));
    conn.on("close", () => {
      if (this.#conn === conn) events.close();
    });
    conn.on("error", (e) => events.error(e.type ?? "unknown"));
  }
}
