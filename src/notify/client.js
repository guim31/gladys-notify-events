// -----------------------------------------------------------------------------
// Notify.Events client: one call, the "execute" of a channel source.
//
//   POST https://notify.events/api/v1/channel/source/<token>/execute
//   multipart/form-data: title, content, priority, level, images[] (files)
//
// Fields and values as the official clients send them (notify-events/nodejs,
// notify-events/python, MIT). The token is in the path: it never appears in a
// log line nor in an error message. An unknown token answers 404 "Requested
// object was not found!" (checked against the real service).
//
// The optional image is downloaded by the container from a URL (a camera
// snapshot, a chart…) and attached: an external integration cannot read the
// images of the cameras of other integrations.
// -----------------------------------------------------------------------------

export const API_BASE = 'https://notify.events/api/v1/channel/source';

export const PRIORITIES = ['lowest', 'low', 'normal', 'high', 'highest'];
export const LEVELS = ['verbose', 'info', 'notice', 'warning', 'error', 'success'];
export const DEFAULT_PRIORITY = 'normal';
export const DEFAULT_LEVEL = 'info';

// The bash client of Notify.Events checks 32 characters; a little slack.
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const SEND_TIMEOUT_MS = 15_000;
export const IMAGE_TIMEOUT_MS = 10_000;

export const ERROR_KINDS = {
  TOKEN: 'token', // missing, malformed or unknown to Notify.Events
  UNREACHABLE: 'unreachable', // network, DNS, timeout
  LIMIT: 'limit', // 429
  REJECTED: 'rejected', // another 4xx: the message itself, or the plan
  SERVICE: 'service', // 5xx
  IMAGE: 'image', // the image to attach could not be loaded
  FIELD: 'field', // a field of the action is invalid
};

export class NotifyEventsError extends Error {
  /**
   * @param {string} kind one of ERROR_KINDS
   * @param {string} message English, without any secret
   * @param {object} [extra]
   * @param {string} [extra.detail] short explanation from the service or the image server
   * @param {string} [extra.field] the invalid field (kind FIELD)
   * @param {boolean} [extra.timeout]
   */
  constructor(kind, message, { detail, field, timeout = false } = {}) {
    super(message);
    this.name = 'NotifyEventsError';
    this.kind = kind;
    this.detail = detail;
    this.field = field;
    this.timeout = timeout;
  }
}

/** A short, printable text from a body (the `message` of a JSON error). */
export function serviceDetail(body) {
  let text;
  try {
    const data = JSON.parse(body);
    text = typeof data?.message === 'string' ? data.message : '';
  } catch {
    text = '';
  }
  // eslint-disable-next-line no-control-regex
  text = text.replace(/[\u0000-\u001f\u007f<>]/g, ' ').trim();
  return text.length > 100 ? `${text.slice(0, 99)}…` : text;
}

/** decodeURIComponent, or the raw text when it holds a malformed escape. */
const safeDecode = (value) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

const networkError = (err, what) => {
  const timeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
  return new NotifyEventsError(
    ERROR_KINDS.UNREACHABLE,
    `${what} cannot be reached${timeout ? ' (timeout)' : ''}`,
    { timeout },
  );
};

/**
 * Downloads an image to attach. Credentials in the URL (`http://user:pass@…`)
 * become a Basic authorization header: fetch refuses them in the URL.
 * @returns {Promise<{ bytes: Buffer, contentType: string, fileName: string }>}
 */
export async function fetchImage(url, { request, timeoutMs = IMAGE_TIMEOUT_MS } = {}) {
  let target;
  try {
    target = new URL(url);
  } catch {
    target = null;
  }
  if (!target || !['http:', 'https:'].includes(target.protocol)) {
    throw new NotifyEventsError(ERROR_KINDS.FIELD, 'The image URL is not an http(s) URL', {
      field: 'image_url',
    });
  }
  const headers = { accept: 'image/*' };
  if (target.username || target.password) {
    const user = safeDecode(target.username);
    const password = safeDecode(target.password);
    headers.authorization = `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`;
    target.username = '';
    target.password = '';
  }
  let response;
  try {
    response = await request(target.href, {
      headers,
      timeoutMs,
      maxBytes: MAX_IMAGE_BYTES,
      binary: true,
      redirect: 'follow',
    });
  } catch (err) {
    const failure = networkError(err, 'The image server');
    throw new NotifyEventsError(ERROR_KINDS.IMAGE, failure.message, {
      detail: failure.timeout ? 'timeout' : 'unreachable',
      timeout: failure.timeout,
    });
  }
  if (response.status < 200 || response.status >= 300) {
    throw new NotifyEventsError(ERROR_KINDS.IMAGE, `The image server answered ${response.status}`, {
      detail: `HTTP ${response.status}`,
    });
  }
  if (response.tooLarge) {
    throw new NotifyEventsError(ERROR_KINDS.IMAGE, 'The image is larger than 5 MB', {
      detail: '> 5 MB',
    });
  }
  const contentType = response.contentType.split(';')[0].trim().toLowerCase();
  if (!contentType.startsWith('image/') || response.body.length === 0) {
    throw new NotifyEventsError(ERROR_KINDS.IMAGE, 'The URL does not return an image', {
      detail: contentType || 'empty',
    });
  }
  const extension = contentType.slice('image/'.length).replace(/[^a-z0-9]/g, '') || 'jpg';
  const last = safeDecode(target.pathname.split('/').pop() ?? '');
  // Only an image name: a snapshot.cgi or .php would confuse the recipients.
  const fileName = /^[\w.-]{1,80}\.(jpe?g|png|gif|webp|bmp)$/i.test(last)
    ? last
    : `image.${extension === 'jpeg' ? 'jpg' : extension}`;
  return { bytes: response.body, contentType, fileName };
}

/**
 * Sends one message to the channel of a source token.
 * @param {object} message
 * @param {string} message.token
 * @param {string} [message.title]
 * @param {string} message.content
 * @param {string} [message.priority] one of PRIORITIES
 * @param {string} [message.level] one of LEVELS
 * @param {{ bytes: Buffer, contentType: string, fileName: string }} [message.image]
 * @param {object} options
 * @param {Function} options.request src/notify/http.js or a fake
 */
export async function sendMessage(
  { token, title = '', content, priority = DEFAULT_PRIORITY, level = DEFAULT_LEVEL, image },
  { request, timeoutMs = SEND_TIMEOUT_MS },
) {
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) {
    throw new NotifyEventsError(ERROR_KINDS.TOKEN, 'The token is not a Notify.Events token');
  }
  const form = new FormData();
  if (title) {
    form.append('title', title);
  }
  form.append('content', content);
  form.append('priority', PRIORITIES.includes(priority) ? priority : DEFAULT_PRIORITY);
  form.append('level', LEVELS.includes(level) ? level : DEFAULT_LEVEL);
  if (image) {
    form.append('images[]', new Blob([image.bytes], { type: image.contentType }), image.fileName);
  }
  let response;
  try {
    response = await request(`${API_BASE}/${encodeURIComponent(token)}/execute`, {
      method: 'POST',
      headers: { accept: 'application/json' },
      form,
      timeoutMs,
    });
  } catch (err) {
    throw networkError(err, 'Notify.Events');
  }
  const { status } = response;
  if (status >= 200 && status < 300) {
    return { status };
  }
  const detail = serviceDetail(response.body);
  if (status === 404 || status === 401) {
    throw new NotifyEventsError(ERROR_KINDS.TOKEN, `Notify.Events does not know the token`, {
      detail,
    });
  }
  if (status === 429) {
    throw new NotifyEventsError(ERROR_KINDS.LIMIT, 'Notify.Events asks to slow down (429)', {
      detail,
    });
  }
  if (status >= 500) {
    throw new NotifyEventsError(ERROR_KINDS.SERVICE, `Notify.Events answered ${status}`, {
      detail,
    });
  }
  throw new NotifyEventsError(
    ERROR_KINDS.REJECTED,
    `Notify.Events refused the message (${status})`,
    {
      detail: detail || `HTTP ${status}`,
    },
  );
}
