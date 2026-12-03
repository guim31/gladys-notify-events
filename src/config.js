// -----------------------------------------------------------------------------
// Integration configuration (the `config_schema` of the manifest), normalized
// so the rest of the code never deals with `undefined` or a token pasted with
// spaces around it.
//
// Notify.Events gives one token per source of a channel. The configuration
// has a fixed number of slots, each a name and a token: the slot number is the
// identity of the channel in Gladys (its device external_id), the name only
// what Gladys shows.
// -----------------------------------------------------------------------------

export const LANGUAGES = ['en', 'fr', 'de', 'es'];
export const CHANNEL_SLOTS = [1, 2, 3, 4, 5];

export const nameKey = (slot) => `channel_${slot}_name`;
export const tokenKey = (slot) => `channel_${slot}_token`;

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest (test/manifest.test.js checks it).
export const DEFAULT_CONFIG = {
  language: 'fr',
};

const text = (value) => (typeof value === 'string' ? value.trim() : '');

/**
 * Merges the user config with the defaults.
 * @param {Record<string, unknown>} [raw] config returned by the SDK
 * @returns {{ language: string, channels: { slot: number, name: string, token: string }[] }}
 *   the slots with a token only, in slot order
 */
export function normalizeConfig(raw = {}) {
  const language = LANGUAGES.includes(raw?.language) ? raw.language : DEFAULT_CONFIG.language;
  const channels = [];
  for (const slot of CHANNEL_SLOTS) {
    const token = text(raw?.[tokenKey(slot)]);
    if (token === '') {
      continue;
    }
    const name = text(raw?.[nameKey(slot)]).slice(0, 100);
    channels.push({ slot, name: name || `Notify.Events ${slot}`, token });
  }
  return { language, channels };
}
