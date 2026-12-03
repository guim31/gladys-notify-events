// -----------------------------------------------------------------------------
// The one function that talks to the network, on the fetch of Node. The
// client takes it as a parameter: the tests replace it with an in-memory
// Notify.Events (test/helpers/fakeNotifyEvents.js).
// -----------------------------------------------------------------------------

/**
 * @param {string} url absolute URL
 * @param {object} [options]
 * @param {string} [options.method]
 * @param {Record<string, string>} [options.headers]
 * @param {FormData} [options.form] multipart body
 * @param {number} [options.timeoutMs] bounds the whole request, body included
 * @param {number} [options.maxBytes] the body is read up to this size, `tooLarge` beyond
 * @param {boolean} [options.binary] body as a Buffer instead of a string
 * @param {'error'|'follow'} [options.redirect]
 * @returns {Promise<{ status: number, contentType: string, body: string|Buffer, tooLarge: boolean }>}
 */
export async function httpRequest(
  url,
  {
    method = 'GET',
    headers = {},
    form,
    timeoutMs = 10_000,
    maxBytes = 1024 * 1024,
    binary = false,
    redirect = 'error',
  } = {},
) {
  const signal = AbortSignal.timeout(timeoutMs);
  const response = await fetch(url, { method, headers, body: form, redirect, signal });
  const chunks = [];
  let size = 0;
  let tooLarge = false;
  if (response.body) {
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > maxBytes) {
        tooLarge = true;
        break; // leaving the loop cancels the stream
      }
      chunks.push(chunk);
    }
  }
  const buffer = Buffer.concat(chunks);
  return {
    status: response.status,
    contentType: response.headers.get('content-type') ?? '',
    body: binary ? buffer : buffer.toString('utf8'),
    tooLarge,
  };
}
