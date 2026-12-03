// -----------------------------------------------------------------------------
// An in-memory Notify.Events, answering like the real service: the request
// function of src/notify/http.js, replaced. Known tokens accept the message;
// any other token gets the 404 the real service returns (body checked against
// notify.events on 2026-12-03, test/fixtures/notify-events-404.json).
// Also serves the camera snapshots of the tests (http://camera.test/…).
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { API_BASE } from '../../src/notify/client.js';

export const TOKEN_A = 'aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bC1dE';
export const TOKEN_B = 'Zz8Yy7Xx6Ww5Vv4Uu3Tt2Ss1Rr0Qq9Pp';
export const UNKNOWN_TOKEN = 'abcdefghijklmnopqrstuvwxyz012345';

const NOT_FOUND = readFileSync(
  new URL('../fixtures/notify-events-404.json', import.meta.url),
  'utf8',
);

// The smallest valid JPEG header is enough: the integration only forwards it.
export const JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9,
]);

export function createFakeNotifyEvents({ tokens = [TOKEN_A, TOKEN_B] } = {}) {
  const fake = {
    tokens: new Set(tokens),
    /** Every message received: `{ token, fields, images: [{ name, type, bytes }] }`. */
    received: [],
    /** Every request, URL included (to check the token never leaks elsewhere). */
    calls: [],
    down: null, // an error code: every call to notify.events fails like the network
    status: null, // forces the HTTP status of the next executes
    body: null,
    images: {
      'http://camera.test/snapshot.jpg': { status: 200, type: 'image/jpeg', bytes: JPEG },
      'http://camera.test/private.jpg': { status: 401, type: 'text/plain', bytes: Buffer.from('') },
      'http://camera.test/page.html': { status: 200, type: 'text/html', bytes: Buffer.from('<p>') },
    },
    async request(url, options = {}) {
      fake.calls.push({ url, ...options });
      if (url.startsWith(API_BASE)) {
        if (fake.down) {
          throw Object.assign(new TypeError('fetch failed'), { cause: { code: fake.down } });
        }
        const match = url.slice(API_BASE.length).match(/^\/([^/]+)\/execute$/);
        if (!match || options.method !== 'POST' || !fake.tokens.has(match[1])) {
          return { status: 404, contentType: 'application/json', body: NOT_FOUND, tooLarge: false };
        }
        if (fake.status) {
          return { status: fake.status, contentType: 'application/json', body: fake.body ?? '' };
        }
        const fields = {};
        const images = [];
        for (const [key, value] of options.form.entries()) {
          if (typeof value === 'string') {
            fields[key] = value;
          } else {
            images.push({
              key,
              name: value.name,
              type: value.type,
              bytes: Buffer.from(await value.arrayBuffer()),
            });
          }
        }
        fake.received.push({ token: match[1], fields, images });
        return { status: 200, contentType: 'application/json', body: '{}', tooLarge: false };
      }
      const image = fake.images[url];
      if (!image) {
        throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } });
      }
      return {
        status: image.status,
        contentType: image.type,
        body: options.binary ? image.bytes : image.bytes.toString(),
        tooLarge: image.bytes.length > (options.maxBytes ?? Infinity),
      };
    },
  };
  return fake;
}

export function createMemoryStore(initial = {}) {
  const store = {
    data: structuredClone(initial),
    saves: 0,
    async load() {
      return structuredClone(store.data);
    },
    async save(data) {
      store.saves += 1;
      store.data = structuredClone(data);
    },
  };
  return store;
}

export function createManualTimers() {
  const timers = {
    pending: [],
    set(callback, delay) {
      const timer = { callback, delay };
      timers.pending.push(timer);
      return timer;
    },
    clear(timer) {
      timers.pending = timers.pending.filter((entry) => entry !== timer);
    },
    async runAll() {
      const due = timers.pending;
      timers.pending = [];
      due.forEach((timer) => timer.callback());
      await new Promise((resolve) => setImmediate(resolve));
    },
  };
  return timers;
}
