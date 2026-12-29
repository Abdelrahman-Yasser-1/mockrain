import { randomUUID } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';

import { LEGACY } from './brand.ts';
import { sameServer } from './runner/local-token.ts';
import type { RunnerHeader } from './shared/admin-api.ts';

/** Marks a request the app sends to this backend itself. The value is a one-off token, so nobody else can use it. */
export const OWN_SEND_HEADER = `${LEGACY.headerPrefix}own-send`;

/** One send of the app, from before it leaves until its response is back. */
export interface OwnSend {
  /** The mark for a request to `url`: only for this backend, and a redirect asks again for the next address. */
  mark(url: URL): RunnerHeader | undefined;
  /** Ends the send. The name of the response (a scenario) this backend chose for the last request, when it chose one. */
  end(): string | undefined;
}

/**
 * Tells the app which response its own request got (T17.N5). Only the engine knows the name of the scenario, and a header
 * on the response would reach every client. So a send carries a token, the listener takes it off again before anything
 * else reads the request, and the engine notes the name under it.
 */
export class OwnSends {
  private readonly names = new Map<string, string | undefined>();

  private readonly schemaReads = new Set<string>();

  isSchemaRead(token: string): boolean {
    return this.schemaReads.has(token);
  }

  start(baseUrl: string, purpose?: 'schema'): OwnSend {
    const token = randomUUID();
    if (purpose === 'schema') this.schemaReads.add(token);
    this.names.set(token, undefined);
    return {
      mark: (url) => {
        this.names.set(token, undefined);
        return sameServer(url, new URL(baseUrl)) ? { name: OWN_SEND_HEADER, value: token } : undefined;
      },
      end: () => {
        const name = this.names.get(token);
        this.names.delete(token);
        this.schemaReads.delete(token);
        return name;
      },
    };
  }

  /** Takes the mark off a request and answers its token, or undefined for a request of anyone else. */
  claim(headers: IncomingHttpHeaders): string | undefined {
    const token = headers[OWN_SEND_HEADER];
    if (typeof token !== 'string' || !this.names.has(token)) return undefined;
    delete headers[OWN_SEND_HEADER];
    return token;
  }

  answered(token: string, name: string | undefined): void {
    if (this.names.has(token)) this.names.set(token, name);
  }
}
