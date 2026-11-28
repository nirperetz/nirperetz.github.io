import { Signal } from "../../core/signal";
import type { MessageOf, MessageType, NetMessage } from "./messages";
import { BroadcastTransport, isLocalNet, PeerTransport } from "./transport";

export type NetEvent = "open" | "closed" | "ready" | "unreachable" | "trouble";

/** Typed messaging between the two players of an online game. */
export class NetService {
  readonly status = new Signal<NetEvent>();
  open = false;

  readonly #transport = isLocalNet() ? new BroadcastTransport() : new PeerTransport();
  readonly #handlers = new Map<MessageType, (message: NetMessage) => void>();
  #role: "host" | "guest" | null = null;

  static newCode(): string {
    const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
    return Array.from(
      { length: 6 },
      () => alphabet[Math.floor(Math.random() * alphabet.length)],
    ).join("");
  }

  on<T extends MessageType>(type: T, handler: (message: MessageOf<T>) => void): void {
    this.#handlers.set(type, handler as (message: NetMessage) => void);
  }

  send(message: NetMessage): void {
    if (!this.open) return;
    try {
      this.#transport.connection().send(message);
    } catch (error) {
      console.warn("Could not send", message.t, error);
    }
  }

  host(code: string): void {
    this.#role = "host";
    this.#transport.host(code, this.#events());
  }

  join(code: string): void {
    this.#role = "guest";
    this.#transport.join(code, this.#events());
  }

  #events() {
    return {
      open: () => {
        this.open = true;
        this.status.dispatch("open");
      },
      close: () => {
        this.open = false;
        this.status.dispatch("closed");
        if (this.#role === "guest") setTimeout(() => this.#transport.rejoin(), 3000);
      },
      ready: () => this.status.dispatch("ready"),
      data: (message: unknown) => {
        const m = message as NetMessage | null;
        if (m && typeof m === "object" && "t" in m) this.#handlers.get(m.t)?.(m);
      },
      error: (type: string) => {
        if (type === "peer-unavailable" && this.#role === "guest") {
          this.status.dispatch("unreachable");
          setTimeout(() => this.#transport.rejoin(), 4000);
        } else if (type === "network" || type === "server-error" || type === "socket-error") {
          this.status.dispatch("trouble");
        }
      },
    };
  }
}
