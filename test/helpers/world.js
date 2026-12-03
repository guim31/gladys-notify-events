// -----------------------------------------------------------------------------
// The integration wired to the fake Gladys of the SDK and to the fake
// Notify.Events.
// -----------------------------------------------------------------------------

import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../../src/app.js';
import {
  TOKEN_A,
  TOKEN_B,
  createFakeNotifyEvents,
  createManualTimers,
  createMemoryStore,
} from './fakeNotifyEvents.js';

export const BASE_CONFIG = {
  channel_1_name: 'Family Telegram',
  channel_1_token: TOKEN_A,
  channel_3_name: 'Work Slack',
  channel_3_token: ` ${TOKEN_B} `,
  language: 'en',
};

export async function createWorld({
  config = BASE_CONFIG,
  stored = {},
  notify = createFakeNotifyEvents(),
  connect = true,
  devices,
} = {}) {
  const gladys = createFakeGladys({ config, ...(devices ? { devices } : {}) });
  const store = createMemoryStore(stored);
  const timers = createManualTimers();
  const clock = { time: new Date('2026-12-02T10:00:00Z') };
  const app = registerHandlers(gladys, {
    request: notify.request,
    store,
    now: () => new Date(clock.time),
    setTimer: timers.set,
    clearTimer: timers.clear,
  });
  if (connect) {
    await gladys.connect();
  }
  return { gladys, fake: gladys.fake, notify, store, timers, clock, app };
}

/** The user adds every discovered device in Gladys (the SDK keeps gladys.devices). */
export async function addDiscovered(world) {
  const devices = world.fake.discoveredDevices.map((device, index) => ({
    ...device,
    id: `device-${index}`,
    selector: `notify-events-${index}`,
  }));
  world.fake.devices = devices;
  for (const device of devices) {
    await world.fake.deviceCreated(device);
  }
  return devices;
}
