// -----------------------------------------------------------------------------
// The whole integration against the fake Gladys of the SDK and an in-memory
// Notify.Events answering like the real service.
// -----------------------------------------------------------------------------

import test from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import {
  ACTION_KEY,
  HEARTBEAT_MS,
  SCENE_ACTIONS,
  SCENE_TRIGGERS,
  TRIGGER_WINDOW_MS,
} from '../src/app.js';
import { FEATURES } from '../src/devices.js';
import { ERROR_TEXT } from '../src/texts.js';
import { SEND_ACTION, WIDGET_KEY } from '../src/widgets.js';
import {
  JPEG,
  TOKEN_A,
  TOKEN_B,
  UNKNOWN_TOKEN,
  createFakeNotifyEvents,
} from './helpers/fakeNotifyEvents.js';
import { BASE_CONFIG, addDiscovered, createWorld } from './helpers/world.js';

const quiet = (t) => {
  t.mock.method(console, 'log', () => {});
  t.mock.method(console, 'error', () => {});
};

const fingerprint = (token) => createHash('sha256').update(token).digest('hex').slice(0, 12);
const badToken = (names) => ({
  en: `${ERROR_TEXT.bad_token.en} ${names}`,
  fr: `${ERROR_TEXT.bad_token.fr} ${names}`,
  de: `${ERROR_TEXT.bad_token.de} ${names}`,
  es: `${ERROR_TEXT.bad_token.es} ${names}`,
});

const featureId = (world, slot, key) =>
  world.gladys.externalIds('channel', String(slot)).feature(key);

test('connecting publishes one device per configured channel, named by the user', async (t) => {
  quiet(t);
  const world = await createWorld();
  t.after(() => world.app.stop());
  assert.deepEqual(world.fake.connectionStatus, { connected: true });
  assert.deepEqual(
    world.fake.discoveredDevices.map((device) => [device.name, device.params[0].value]),
    [
      ['Family Telegram', '1'],
      ['Work Slack', '3'],
    ],
  );
  assert.equal(world.notify.calls.length, 0, 'nothing is sent to check the tokens');
});

test('without any token, the status asks for one and the actions fail in red', async (t) => {
  quiet(t);
  const world = await createWorld({ config: { language: 'fr' } });
  t.after(() => world.app.stop());
  assert.deepEqual(world.fake.connectionStatus, {
    connected: false,
    message: ERROR_TEXT.no_channel,
  });
  assert.deepEqual(world.fake.discoveredDevices, []);
  const ack = await world.fake.action(ACTION_KEY, {});
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /Aucun canal Notify\.Events/);
  const widget = await world.fake.widgetGet(WIDGET_KEY, { language: 'fr' });
  assert.deepEqual(validateWidgetContent(widget.data.content), []);
  assert.match(JSON.stringify(widget.data.content), /jeton de source/);
});

test('a malformed token turns the status red at once', async (t) => {
  quiet(t);
  const world = await createWorld({ config: { ...BASE_CONFIG, channel_1_token: 'not a token' } });
  t.after(() => world.app.stop());
  assert.deepEqual(world.fake.connectionStatus, {
    connected: false,
    message: badToken('Family Telegram'),
  });
});

test('send_notification: every field reaches Notify.Events, with the image', async (t) => {
  quiet(t);
  const world = await createWorld();
  t.after(() => world.app.stop());
  const devices = await addDiscovered(world);
  const ack = await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
    channel: devices[1].external_id,
    title: ' Doorbell ',
    message: 'Someone is at the <b>door</b>',
    priority: 'high',
    level: 'warning',
    image_url: 'http://viewer:s3cret@camera.test/snapshot.jpg',
  });
  assert.equal(ack.success, true);
  assert.equal(world.notify.received.length, 1);
  const [message] = world.notify.received;
  assert.equal(message.token, TOKEN_B);
  assert.deepEqual(message.fields, {
    title: 'Doorbell',
    content: 'Someone is at the <b>door</b>',
    priority: 'high',
    level: 'warning',
  });
  assert.deepEqual(message.images, [
    { key: 'images[]', name: 'snapshot.jpg', type: 'image/jpeg', bytes: JPEG },
  ]);
  // The camera credentials travel as a header, never in the URL.
  const imageCall = world.notify.calls.find((call) => call.url.includes('camera.test'));
  assert.equal(imageCall.url, 'http://camera.test/snapshot.jpg');
  assert.equal(
    imageCall.headers.authorization,
    `Basic ${Buffer.from('viewer:s3cret').toString('base64')}`,
  );
  // The device of the channel shows the outcome.
  assert.equal(world.fake.lastState(featureId(world, 3, FEATURES.RESULT)), 'Sent');
  assert.equal(
    world.fake.lastState(featureId(world, 3, FEATURES.MESSAGE)),
    'Doorbell — Someone is at the <b>door</b>',
  );
  assert.match(world.fake.lastState(featureId(world, 3, FEATURES.SENT)), /02\/12\/2026/);
  assert.deepEqual(world.store.data.channels['3'].result, {
    ok: true,
    imageFailed: false,
    at: '2026-12-02T10:00:00.000Z',
  });
});

test('send_notification: the defaults are normal priority and info level', async (t) => {
  quiet(t);
  const world = await createWorld();
  t.after(() => world.app.stop());
  const devices = await addDiscovered(world);
  const ack = await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
    channel: devices[0].external_id,
    message: 'Hello',
    priority: 'bogus',
  });
  assert.equal(ack.success, true);
  assert.deepEqual(world.notify.received[0].fields, {
    content: 'Hello',
    priority: 'normal',
    level: 'info',
  });
  assert.equal(world.notify.received[0].token, TOKEN_A);
  assert.deepEqual(world.notify.received[0].images, []);
});

test('send_notification: an image that cannot be loaded does not stop the alert', async (t) => {
  quiet(t);
  const world = await createWorld();
  t.after(() => world.app.stop());
  const devices = await addDiscovered(world);
  const ack = await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
    channel: devices[0].external_id,
    message: 'Motion in the garden',
    image_url: 'http://camera.test/private.jpg',
  });
  assert.equal(ack.success, true);
  const [message] = world.notify.received;
  assert.deepEqual(message.images, []);
  assert.equal(
    message.fields.content,
    'Motion in the garden\n(image unavailable: the image could not be loaded (HTTP 401))',
  );
  assert.equal(world.fake.lastState(featureId(world, 1, FEATURES.RESULT)), 'Sent without image');

  await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
    channel: devices[0].external_id,
    message: 'Again',
    image_url: 'http://camera.test/page.html',
  });
  assert.match(world.notify.received[1].fields.content, /text\/html/);

  // A malformed escape in the URL is no reason to drop a good image.
  world.notify.images['http://camera.test/snap%ZZ.jpg'] =
    world.notify.images['http://camera.test/snapshot.jpg'];
  await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
    channel: devices[0].external_id,
    message: 'Escaped',
    image_url: 'http://us%ZZer:pw@camera.test/snap%ZZ.jpg',
  });
  assert.equal(world.notify.received[2].fields.content, 'Escaped');
  assert.equal(world.notify.received[2].images[0].name, 'image.jpg');
});

test('send_notification: failures are red, with the reason in four languages', async (t) => {
  quiet(t);
  const world = await createWorld();
  t.after(() => world.app.stop());
  const devices = await addDiscovered(world);

  let ack = await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
    channel: devices[0].external_id,
    message: '  ',
  });
  assert.equal(ack.success, false);
  assert.equal(ack.error.fr, 'Écrivez un message à envoyer');

  ack = await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
    channel: devices[0].external_id,
    message: 'Hi',
    image_url: 'ftp://camera.test/a.jpg',
  });
  assert.equal(ack.success, false);
  assert.match(ack.error.de, /http:\/\/ oder https:\/\//);

  ack = await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
    channel: world.gladys.externalIds('channel', '4').device,
    message: 'Hi',
  });
  assert.equal(ack.success, false);
  assert.match(ack.error.es, /ya no está en la configuración/);

  world.notify.down = 'ECONNREFUSED';
  ack = await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
    channel: devices[0].external_id,
    message: 'Hi',
  });
  assert.equal(ack.success, false);
  assert.equal(
    ack.error.fr,
    "Non envoyé à « Family Telegram » : Notify.Events est injoignable : vérifiez l'accès à Internet de Gladys.",
  );
  assert.equal(world.notify.received.length, 0);
  assert.match(world.fake.lastState(featureId(world, 1, FEATURES.RESULT)), /^Not sent: Notify/);
  // A network failure is said on the channel, not on the integration status.
  assert.deepEqual(world.fake.connectionStatus, { connected: true });
});

test('a token Notify.Events does not know: red status, trigger, then recovery', async (t) => {
  quiet(t);
  const world = await createWorld({
    config: { ...BASE_CONFIG, channel_1_token: UNKNOWN_TOKEN },
  });
  t.after(() => world.app.stop());
  const devices = await addDiscovered(world);
  let ack = await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
    channel: devices[0].external_id,
    message: 'Hi',
  });
  assert.equal(ack.success, false);
  assert.match(ack.error.en, /does not know this token/);
  assert.deepEqual(world.fake.connectionStatus, {
    connected: false,
    message: badToken('Family Telegram'),
  });
  assert.deepEqual(world.fake.sceneEvents, [
    {
      key: SCENE_TRIGGERS.FAILED,
      data: {
        channel: devices[0].external_id,
        channel_name: 'Family Telegram',
        reason: 'token',
        error: ERROR_TEXT.token.en,
      },
    },
  ]);
  // The same failure again within 15 minutes: no second event.
  await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
    channel: devices[0].external_id,
    message: 'x',
  });
  assert.equal(world.fake.sceneEvents.length, 1);
  world.clock.time = new Date(world.clock.time.getTime() + TRIGGER_WINDOW_MS);
  await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
    channel: devices[0].external_id,
    message: 'x',
  });
  assert.equal(world.fake.sceneEvents.length, 2);
  // The token corrected: green at once, the old refusal forgotten.
  await world.fake.configUpdated({ ...BASE_CONFIG });
  assert.deepEqual(world.fake.connectionStatus, { connected: true });
  assert.equal(world.fake.lastState(featureId(world, 1, FEATURES.RESULT)), 'Never');
  ack = await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
    channel: devices[0].external_id,
    message: 'Hi',
  });
  assert.equal(ack.success, true);
  assert.deepEqual(world.fake.connectionStatus, { connected: true });
});

test('the HTTP answers of Notify.Events map to their reasons', async (t) => {
  quiet(t);
  const world = await createWorld();
  t.after(() => world.app.stop());
  const devices = await addDiscovered(world);
  const cases = [
    [429, '', 'limit', /too many messages/],
    [403, '{"message":"Attachments are not available on your plan"}', 'rejected', /Attachments/],
    [503, '', 'service', /has a problem/],
  ];
  for (const [status, body, reason, text] of cases) {
    world.notify.status = status;
    world.notify.body = body;
    const ack = await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
      channel: devices[0].external_id,
      message: 'Hi',
    });
    assert.equal(ack.success, false, String(status));
    assert.match(ack.error.en, text);
    assert.equal(world.fake.sceneEvents.at(-1).data.reason, reason);
  }
});

test('the test action reaches every channel and lists the failures in red', async (t) => {
  quiet(t);
  const world = await createWorld();
  t.after(() => world.app.stop());
  let ack = await world.fake.action(ACTION_KEY, {});
  assert.equal(ack.success, true);
  assert.equal(ack.data.message.en, 'Test sent to Family Telegram and Work Slack.');
  assert.deepEqual(
    world.notify.received.map((message) => [message.token, message.fields.level]),
    [
      [TOKEN_A, 'success'],
      [TOKEN_B, 'success'],
    ],
  );
  world.notify.tokens.delete(TOKEN_B);
  ack = await world.fake.action(ACTION_KEY, {});
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /^Non envoyé à « Work Slack » : .*Test envoyé à Family Telegram\.$/);
});

test('the button of a channel device sends a test message', async (t) => {
  quiet(t);
  const world = await createWorld({ config: { ...BASE_CONFIG, language: 'de' } });
  t.after(() => world.app.stop());
  const devices = await addDiscovered(world);
  const button = devices[0].features.find((feature) => feature.type === 'push');
  const ack = await world.fake.setValue(devices[0], button, 1);
  assert.equal(ack.success, true);
  await world.app.settled();
  assert.match(world.notify.received[0].fields.content, /^Testnachricht von Gladys/);
});

test('states are republished when a device is added, and every 12 hours', async (t) => {
  quiet(t);
  const world = await createWorld({
    stored: {
      channels: {
        1: {
          result: { ok: true, imageFailed: false, at: '2026-12-01T08:00:00.000Z' },
          message: 'Washing machine done',
          sentAt: '2026-12-01T08:00:00.000Z',
        },
      },
    },
  });
  t.after(() => world.app.stop());
  assert.equal(world.fake.states.length, 0, 'nothing added yet');
  await addDiscovered(world);
  assert.equal(world.fake.lastState(featureId(world, 1, FEATURES.MESSAGE)), 'Washing machine done');
  assert.equal(world.fake.lastState(featureId(world, 3, FEATURES.RESULT)), 'Never');
  assert.equal(world.fake.lastState(featureId(world, 3, FEATURES.MESSAGE)), 'None');
  const before = world.fake.states.length;
  const heartbeat = world.timers.pending.find((timer) => timer.delay === HEARTBEAT_MS);
  assert.ok(heartbeat, 'a 12-hour heartbeat is scheduled');
  await world.timers.runAll();
  assert.equal(world.fake.states.length, before + 6, 'every text state again');
  assert.ok(
    world.timers.pending.some((timer) => timer.delay === HEARTBEAT_MS),
    'rescheduled',
  );
});

test('the widget lists the channels and its form sends a message', async (t) => {
  quiet(t);
  const world = await createWorld();
  t.after(() => world.app.stop());
  const devices = await addDiscovered(world);
  world.fake.devices = [{ ...devices[0], name: 'Telegram (renamed)' }, devices[1]];
  await world.fake.deviceUpdated(world.fake.devices[0]);

  let widget = await world.fake.widgetGet(WIDGET_KEY, { language: 'en' });
  assert.equal(widget.success, true);
  assert.deepEqual(validateWidgetContent(widget.data.content), []);
  const [status, button] = widget.data.content.components;
  assert.deepEqual(
    status.items.map((item) => [item.label, item.value]),
    [
      ['Telegram (renamed)', 'Never'],
      ['Work Slack', 'Never'],
    ],
  );
  assert.deepEqual(
    button.action.fields[0].options.map((option) => [option.value, option.label.en]),
    [
      ['1', 'Telegram (renamed)'],
      ['3', 'Work Slack'],
    ],
  );

  let ack = await world.fake.widgetAction(
    WIDGET_KEY,
    SEND_ACTION,
    {},
    {
      values: { channel: '3', title: 'Dinner', message: 'Ready!' },
    },
  );
  assert.equal(ack.success, true);
  assert.equal(ack.data.message.en, 'Message sent to "Work Slack".');
  assert.deepEqual(world.notify.received[0].fields, {
    title: 'Dinner',
    content: 'Ready!',
    priority: 'normal',
    level: 'info',
  });

  ack = await world.fake.widgetAction(
    WIDGET_KEY,
    SEND_ACTION,
    {},
    {
      values: { channel: '3', message: '' },
    },
  );
  assert.equal(ack.success, false);

  widget = await world.fake.widgetGet(WIDGET_KEY, {
    language: 'fr',
    settings: { show_send_button: false },
  });
  assert.equal(widget.data.content.components.length, 1);
  assert.match(widget.data.content.components[0].items[1].value, /^Envoyé \d\d:\d\d$/);
  assert.equal(widget.data.content.components[0].items[1].color, 'success');
});

test('the token only travels in the path of the Notify.Events URL', async (t) => {
  quiet(t);
  const world = await createWorld();
  t.after(() => world.app.stop());
  await world.fake.action(ACTION_KEY, {});
  const urls = world.notify.calls.map((call) => call.url);
  assert.deepEqual(urls, [
    `https://notify.events/api/v1/channel/source/${TOKEN_A}/execute`,
    `https://notify.events/api/v1/channel/source/${TOKEN_B}/execute`,
  ]);
  const published = JSON.stringify(world.fake.requests);
  assert.ok(
    !published.includes(TOKEN_A) && !published.includes(TOKEN_B),
    'no token sent to Gladys',
  );
  assert.ok(!JSON.stringify(world.store.data).includes(TOKEN_A), 'no token stored');
});

test('the integration starts from what the store remembers', async (t) => {
  quiet(t);
  const notify = createFakeNotifyEvents();
  const refused = (token) => ({
    result: { ok: false, kind: 'token', at: '2026-12-01T08:00:00Z' },
    token: fingerprint(token),
  });
  const world = await createWorld({
    notify,
    stored: { channels: { 1: refused(TOKEN_A), 3: refused('an older token of slot 3') } },
  });
  t.after(() => world.app.stop());
  // Slot 1 kept its token: still refused. Slot 3 has a new one: forgotten.
  assert.deepEqual(world.fake.connectionStatus, {
    connected: false,
    message: badToken('Family Telegram'),
  });
  assert.equal(world.store.data.channels['3'].result, undefined);
});
