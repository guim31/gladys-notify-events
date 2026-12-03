// -----------------------------------------------------------------------------
// What reaches `docker logs`: the lifecycle at info level, every message sent
// by a scene at debug level only, a failure repeated on a channel once, and
// never a token.
// -----------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENE_ACTIONS } from '../src/app.js';
import { TOKEN_A, TOKEN_B } from './helpers/fakeNotifyEvents.js';
import { addDiscovered, createWorld } from './helpers/world.js';

/** Captures the lines of the SDK logger (console.log for debug/info, console.error for warn/error). */
function captureLogs(t) {
  const previous = process.env.LOG_LEVEL;
  process.env.LOG_LEVEL = 'debug';
  const lines = [];
  const capture = (prefix, ...args) => {
    const [, level] = /\[(DEBUG|INFO|WARN|ERROR)\]/.exec(String(prefix)) ?? [];
    const text = [prefix, ...args]
      .map((arg) => (arg instanceof Error ? arg.message : String(arg)))
      .join(' ');
    lines.push({ level: level?.toLowerCase(), text });
  };
  t.mock.method(console, 'log', capture);
  t.mock.method(console, 'error', capture);
  t.after(() => {
    if (previous === undefined) {
      delete process.env.LOG_LEVEL;
    } else {
      process.env.LOG_LEVEL = previous;
    }
  });
  return {
    lines,
    at: (...levels) => lines.filter((line) => levels.includes(line.level)).map((l) => l.text),
    clear: () => lines.splice(0),
  };
}

test('a normal cycle writes nothing at info level', async (t) => {
  const logs = captureLogs(t);
  const world = await createWorld();
  t.after(() => world.app.stop());
  const devices = await addDiscovered(world);
  logs.clear();
  for (let i = 0; i < 3; i += 1) {
    const ack = await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
      channel: devices[0].external_id,
      message: `Message ${i}`,
    });
    assert.equal(ack.success, true);
  }
  await world.timers.runAll(); // the 12-hour heartbeat
  assert.deepEqual(logs.at('info', 'warn', 'error'), []);
  assert.ok(logs.at('debug').some((line) => line.includes('message sent (scene)')));
});

test('a failure repeated on a channel is written once, and its end once', async (t) => {
  const logs = captureLogs(t);
  const world = await createWorld();
  t.after(() => world.app.stop());
  const devices = await addDiscovered(world);
  logs.clear();
  world.notify.down = 'ECONNREFUSED';
  for (let i = 0; i < 3; i += 1) {
    await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
      channel: devices[0].external_id,
      message: 'x',
    });
  }
  assert.equal(logs.at('warn', 'error').length, 1);
  world.notify.down = null;
  await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
    channel: devices[0].external_id,
    message: 'x',
  });
  assert.deepEqual(
    logs.at('info').map((line) => line.replace(/^.*\] /, '')),
    ['Channel 1: messages go through again'],
  );
});

test('an image failing again and again is written once, and its return once', async (t) => {
  const logs = captureLogs(t);
  const world = await createWorld();
  t.after(() => world.app.stop());
  const devices = await addDiscovered(world);
  logs.clear();
  const send = (url) =>
    world.fake.sceneAction(SCENE_ACTIONS.SEND, {
      channel: devices[0].external_id,
      message: 'x',
      image_url: url,
    });
  for (let i = 0; i < 3; i += 1) {
    await send('http://camera.test/private.jpg');
  }
  assert.equal(logs.at('warn', 'error').length, 1);
  await send('http://camera.test/snapshot.jpg');
  assert.deepEqual(
    logs.at('info').map((line) => line.replace(/^.*\] /, '')),
    ['Channel 1: images are attached again'],
  );
});

test('no log line ever holds a token', async (t) => {
  const logs = captureLogs(t);
  const world = await createWorld();
  t.after(() => world.app.stop());
  const devices = await addDiscovered(world);
  world.notify.tokens.clear();
  await world.fake.sceneAction(SCENE_ACTIONS.SEND, {
    channel: devices[1].external_id,
    message: 'x',
  });
  await world.fake.configUpdated({ channel_1_token: 'bad token here' });
  const all = logs.lines.map((line) => line.text).join('\n');
  assert.ok(all.length > 0);
  for (const secret of [TOKEN_A, TOKEN_B, 'bad token here']) {
    assert.ok(!all.includes(secret), 'a token in the logs');
  }
});
