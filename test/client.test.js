// -----------------------------------------------------------------------------
// The client over the real fetch of Node (src/notify/http.js), against a local
// HTTP server standing in for Notify.Events and for a camera: the multipart
// body as the server receives it, the image download and its limits.
// -----------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import {
  API_BASE,
  ERROR_KINDS,
  MAX_IMAGE_BYTES,
  fetchImage,
  sendMessage,
  serviceDetail,
} from '../src/notify/client.js';
import { httpRequest } from '../src/notify/http.js';
import { JPEG, TOKEN_A } from './helpers/fakeNotifyEvents.js';

async function startServer(t, handler) {
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}

const readBody = async (req) => {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};

test('sendMessage posts the multipart form the official clients post', async (t) => {
  const received = [];
  const base = await startServer(t, async (req, res) => {
    const body = await readBody(req);
    const form = await new Response(body, {
      headers: { 'content-type': req.headers['content-type'] },
    }).formData();
    received.push({ method: req.method, url: req.url, form });
    res.writeHead(200, { 'content-type': 'application/json' }).end('{}');
  });
  // The real request function, pointed at the local server.
  const request = (url, options) => httpRequest(url.replace(API_BASE, `${base}/source`), options);
  await sendMessage(
    {
      token: TOKEN_A,
      title: 'Doorbell',
      content: 'Someone is at the door',
      priority: 'highest',
      level: 'error',
      image: { bytes: JPEG, contentType: 'image/jpeg', fileName: 'door.jpg' },
    },
    { request },
  );
  const [{ method, url, form }] = received;
  assert.equal(method, 'POST');
  assert.equal(url, `/source/${TOKEN_A}/execute`);
  assert.equal(form.get('title'), 'Doorbell');
  assert.equal(form.get('content'), 'Someone is at the door');
  assert.equal(form.get('priority'), 'highest');
  assert.equal(form.get('level'), 'error');
  const image = form.get('images[]');
  assert.equal(image.name, 'door.jpg');
  assert.equal(image.type, 'image/jpeg');
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), JPEG);
});

test('sendMessage refuses a malformed token without calling anyone', async () => {
  let called = false;
  await assert.rejects(
    sendMessage({ token: 'short', content: 'x' }, { request: async () => (called = true) }),
    { kind: ERROR_KINDS.TOKEN },
  );
  assert.equal(called, false);
});

test('a network failure or a timeout is "unreachable", without the token', async () => {
  const timeout = Object.assign(new Error('The operation was aborted due to timeout'), {
    name: 'TimeoutError',
  });
  const err = await sendMessage(
    { token: TOKEN_A, content: 'x' },
    {
      request: async () => {
        throw timeout;
      },
    },
  ).catch((error) => error);
  assert.equal(err.kind, ERROR_KINDS.UNREACHABLE);
  assert.equal(err.timeout, true);
  assert.ok(!err.message.includes(TOKEN_A));
});

test('fetchImage: Basic credentials, content type, file name and size limit', async (t) => {
  const big = Buffer.alloc(MAX_IMAGE_BYTES + 10, 1);
  const base = await startServer(t, (req, res) => {
    if (req.url === '/private.jpg') {
      const expected = `Basic ${Buffer.from('viewer:p@ss').toString('base64')}`;
      if (req.headers.authorization !== expected) {
        res.writeHead(401).end();
        return;
      }
      res.writeHead(200, { 'content-type': 'image/jpeg' }).end(JPEG);
    } else if (req.url === '/cgi-bin/snapshot.cgi?channel=1') {
      res.writeHead(200, { 'content-type': 'image/png; charset=binary' }).end(JPEG);
    } else if (req.url === '/big.jpg') {
      res.writeHead(200, { 'content-type': 'image/jpeg' }).end(big);
    } else {
      res.writeHead(200, { 'content-type': 'text/html' }).end('<html>');
    }
  });
  const host = base.slice('http://'.length);

  const image = await fetchImage(`http://viewer:p%40ss@${host}/private.jpg`, {
    request: httpRequest,
  });
  assert.deepEqual(image, { bytes: JPEG, contentType: 'image/jpeg', fileName: 'private.jpg' });

  const cgi = await fetchImage(`${base}/cgi-bin/snapshot.cgi?channel=1`, { request: httpRequest });
  assert.equal(cgi.fileName, 'image.png', 'a .cgi name is not an image name');
  assert.equal(cgi.contentType, 'image/png');

  await assert.rejects(fetchImage(`${base}/private.jpg`, { request: httpRequest }), {
    kind: ERROR_KINDS.IMAGE,
    detail: 'HTTP 401',
  });
  await assert.rejects(fetchImage(`${base}/big.jpg`, { request: httpRequest }), {
    kind: ERROR_KINDS.IMAGE,
    detail: '> 5 MB',
  });
  await assert.rejects(fetchImage(`${base}/index.html`, { request: httpRequest }), {
    kind: ERROR_KINDS.IMAGE,
    detail: 'text/html',
  });
  await assert.rejects(fetchImage('file:///etc/passwd', { request: httpRequest }), {
    kind: ERROR_KINDS.FIELD,
  });
  await assert.rejects(fetchImage('http://127.0.0.1:1/x.jpg', { request: httpRequest }), {
    kind: ERROR_KINDS.IMAGE,
    detail: 'unreachable',
  });
});

test('serviceDetail keeps the message of a JSON error, short and printable', () => {
  assert.equal(
    serviceDetail('{"name":"Not Found","message":"Requested object was not found!","status":404}'),
    'Requested object was not found!',
  );
  assert.equal(serviceDetail('<html>'), '');
  assert.equal(serviceDetail(JSON.stringify({ message: 'a'.repeat(300) })).length, 100);
  assert.equal(serviceDetail('{"message":"<script>x\\n"}'), 'script x');
});
