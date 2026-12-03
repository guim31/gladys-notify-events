// -----------------------------------------------------------------------------
// One Gladys device per configured channel (a slot of the configuration): the
// outcome of its last message, that message, the date of its last successful
// sending, and a button sending a test. The device is also what makes the
// channel choosable in the scene action and the trigger (`source: "devices"`,
// the only dynamic list Gladys offers).
//
// The platform id is the slot number: the token is a secret, and the name a
// label the user may change.
// -----------------------------------------------------------------------------

import { FEATURE_NAME, SHORT_TEXT, errorText, formatDate, pick } from './texts.js';

export const DEVICE_TYPE = 'channel';
export const FEATURES = {
  RESULT: 'last_result',
  MESSAGE: 'last_message',
  SENT: 'last_sent',
  TEST: 'send_test',
};
export const PARAM_SLOT = 'SLOT';
const MAX_TEXT = 200;

const textFeature = (gladys, slot, key, language) => ({
  name: pick(FEATURE_NAME[key], language),
  external_id: gladys.externalIds(DEVICE_TYPE, String(slot)).feature(key),
  category: 'text',
  type: 'text',
  read_only: true,
  has_feedback: false,
  min: 0,
  max: 0,
});

/**
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {{ slot: number, name: string }} channel
 * @param {string} language language of the feature names
 */
export function buildDevice(gladys, channel, language) {
  const ids = gladys.externalIds(DEVICE_TYPE, String(channel.slot));
  return {
    name: channel.name.slice(0, 255),
    external_id: ids.device,
    should_poll: false,
    params: [{ name: PARAM_SLOT, value: String(channel.slot) }],
    features: [
      textFeature(gladys, channel.slot, FEATURES.RESULT, language),
      textFeature(gladys, channel.slot, FEATURES.MESSAGE, language),
      textFeature(gladys, channel.slot, FEATURES.SENT, language),
      {
        name: pick(FEATURE_NAME.send_test, language),
        external_id: ids.feature(FEATURES.TEST),
        category: 'button',
        type: 'push',
        read_only: false,
        has_feedback: false,
        min: 0,
        max: 1,
      },
    ],
  };
}

/** The slot behind a device external_id, or null. */
export function slotOf(gladys, externalId) {
  if (typeof externalId !== 'string') {
    return null;
  }
  const prefix = gladys.externalIds(DEVICE_TYPE, '').device;
  if (!externalId.startsWith(prefix)) {
    return null;
  }
  const slot = Number(externalId.slice(prefix.length).split(':')[0]);
  return Number.isInteger(slot) && slot > 0 ? slot : null;
}

export const deviceIdOf = (gladys, slot) => gladys.externalIds(DEVICE_TYPE, String(slot)).device;

const shorten = (text, max = MAX_TEXT) => {
  const characters = Array.from(text);
  return characters.length > max ? `${characters.slice(0, max - 1).join('')}…` : text;
};

/** The short outcome of the last message: "Sent", "Token refused"… */
export function resultText(record, language) {
  if (!record?.result) {
    return pick(SHORT_TEXT.never, language);
  }
  if (record.result.ok) {
    return pick(record.result.imageFailed ? SHORT_TEXT.sentNoImage : SHORT_TEXT.sent, language);
  }
  return pick(SHORT_TEXT[record.result.kind] ?? SHORT_TEXT.failed, language);
}

/**
 * The text states of a channel device, from its stored record.
 * @param {{ result?: { ok: boolean, kind?: string, detail?: string, imageFailed?: boolean }, message?: string, sentAt?: string }} record
 */
export function channelStates(gladys, slot, record, language) {
  const ids = gladys.externalIds(DEVICE_TYPE, String(slot));
  let result = resultText(record, language);
  if (record?.result && !record.result.ok) {
    result = `${pick(SHORT_TEXT.failed, language)} : ${errorText(record.result, language)}`;
    if (language !== 'fr') {
      result = result.replace(' : ', ': ');
    }
  }
  const sentAt = record?.sentAt ? new Date(record.sentAt) : null;
  return [
    { device_feature_external_id: ids.feature(FEATURES.RESULT), text: shorten(result) },
    {
      device_feature_external_id: ids.feature(FEATURES.MESSAGE),
      text: shorten(record?.message || pick(SHORT_TEXT.none, language)),
    },
    {
      device_feature_external_id: ids.feature(FEATURES.SENT),
      text:
        sentAt && !Number.isNaN(sentAt.getTime())
          ? formatDate(sentAt, language)
          : pick(SHORT_TEXT.never, language),
    },
  ];
}
