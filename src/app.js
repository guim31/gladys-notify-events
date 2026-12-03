// -----------------------------------------------------------------------------
// The integration: wires the Gladys SDK to Notify.Events.
//
// - Configuration: up to five channels, each a name and a source token.
// - Discovery: one device per channel (src/devices.js): outcome of the last
//   message, that message, last successful sending, a test button.
// - Scene action `send_notification`: title, message, priority, level and an
//   optional image downloaded from a URL, to one channel.
// - Scene trigger `delivery_failed`: a message could not be sent.
// - Action `test_connection`: a test message to every channel.
// - Widget `notify_events`: the channels and a "Send a message" form.
//
// Notify.Events has no call that checks a token without sending a message:
// nothing runs in the background but the 12-hour heartbeat of the states.
// -----------------------------------------------------------------------------

import { createHash } from 'node:crypto';
import { createLogger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './config.js';
import { buildDevice, channelStates, deviceIdOf, slotOf } from './devices.js';
import { createFailureLog } from './log.js';
import {
  DEFAULT_LEVEL,
  DEFAULT_PRIORITY,
  ERROR_KINDS,
  LEVELS,
  NotifyEventsError,
  PRIORITIES,
  TOKEN_PATTERN,
  fetchImage,
  sendMessage,
} from './notify/client.js';
import { httpRequest } from './notify/http.js';
import { Store } from './store.js';
import { ActionFailure, ERROR_TEXT, REPORT_TEXT, each, errorText, nameList } from './texts.js';
import { SEND_ACTION, WIDGET_KEY, buildWidgetContent, channelName } from './widgets.js';

export { ActionFailure };

const logger = createLogger({ name: 'notify-events' });

export const ACTION_KEY = 'test_connection';
export const SCENE_ACTIONS = { SEND: 'send_notification' };
export const SCENE_TRIGGERS = { FAILED: 'delivery_failed' };
export const HEARTBEAT_MS = 12 * 60 * 60 * 1000;
// A trigger fires at most once per channel and reason in this window.
export const TRIGGER_WINDOW_MS = 15 * 60 * 1000;
// Notify.Events caps nothing documented; the core shows ≤ 200 in a toast.
const MAX_STORED_MESSAGE = 200;

const text = (value) => (typeof value === 'string' ? value.trim() : '');

// A short fingerprint of a token: tells a changed token apart without storing it.
const fingerprint = (token) => createHash('sha256').update(token).digest('hex').slice(0, 12);

/**
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {object} [options] replaced by the tests
 * @param {typeof httpRequest} [options.request]
 * @param {{ load: Function, save: Function }} [options.store]
 * @param {() => Date} [options.now]
 */
export function registerHandlers(gladys, options = {}) {
  const {
    request = httpRequest,
    store = new Store(),
    now = () => new Date(),
    setTimer = setTimeout,
    clearTimer = clearTimeout,
  } = options;

  let config = normalizeConfig({});
  let records = {}; // slot → { result: { ok, kind?, detail?, imageFailed?, at }, message, sentAt }
  let loaded = null;
  let heartbeat = null;
  let lastStatus = null;
  let pending = Promise.resolve(); // the last send started by a device button
  const lastTrigger = new Map(); // `${slot}:${reason}` → time
  const failureLogs = new Map(); // slot → failure log
  const imageLogs = new Map(); // slot → failure log of the image downloads

  const findChannel = (slot) => config.channels.find((channel) => channel.slot === slot) ?? null;

  function imageLog(slot) {
    if (!imageLogs.has(slot)) {
      imageLogs.set(
        slot,
        createFailureLog(logger, { recovered: `Channel ${slot}: images are attached again` }),
      );
    }
    return imageLogs.get(slot);
  }

  function failureLog(slot) {
    if (!failureLogs.has(slot)) {
      failureLogs.set(
        slot,
        createFailureLog(logger, { recovered: `Channel ${slot}: messages go through again` }),
      );
    }
    return failureLogs.get(slot);
  }

  // --- Gladys side effects, never fatal --------------------------------------

  function refreshWidget() {
    try {
      gladys.requestWidgetRefresh(WIDGET_KEY);
    } catch (err) {
      logger.debug(`Widget refresh not requested: ${err.message}`);
    }
  }

  /**
   * Red when there is nothing to send with or a token is known to be wrong;
   * a network failure only shows on the channel (no background check).
   */
  async function publishStatus() {
    let message = null;
    const refused = config.channels.filter(
      (channel) =>
        !TOKEN_PATTERN.test(channel.token) ||
        records[String(channel.slot)]?.result?.kind === ERROR_KINDS.TOKEN,
    );
    if (config.channels.length === 0) {
      message = ERROR_TEXT.no_channel;
    } else if (refused.length > 0) {
      // Named as in the configuration: the device may not be added yet.
      const names = refused.map((channel) => channel.name).join(', ');
      message = each(ERROR_TEXT.bad_token, (line) => `${line} ${names}`);
    }
    const key = JSON.stringify(message);
    if (key === lastStatus || !gladys.connected) {
      return;
    }
    try {
      await gladys.setConnectionStatus(message === null, message ?? undefined);
      lastStatus = key;
    } catch (err) {
      logger.warn(`Cannot publish the connection status: ${err.message}`);
    }
  }

  const isAdded = (slot) =>
    (gladys.devices ?? []).some((device) => device.external_id === deviceIdOf(gladys, slot));

  /** The states of the channels added in Gladys; `force` re-sends unchanged ones. */
  async function publishStates({ force = false, slots } = {}) {
    const states = config.channels
      .filter((channel) => (slots ? slots.includes(channel.slot) : true))
      .filter((channel) => isAdded(channel.slot))
      .flatMap((channel) =>
        channelStates(gladys, channel.slot, records[String(channel.slot)], config.language),
      );
    if (states.length === 0) {
      return;
    }
    try {
      if (force) {
        for (const state of states) {
          gladys.forgetPublishedStates(state.device_feature_external_id);
        }
      }
      await gladys.publishChangedStates(states);
    } catch (err) {
      logger.warn(`Cannot publish the channel states: ${err.message}`);
    }
  }

  function scheduleHeartbeat() {
    if (heartbeat) {
      clearTimer(heartbeat);
    }
    heartbeat = setTimer(() => {
      heartbeat = null;
      // Gladys says "no recent value" after 48 h without a state.
      publishStates({ force: true })
        .catch((err) => logger.debug(`Heartbeat failed: ${err.message}`))
        .finally(scheduleHeartbeat);
    }, HEARTBEAT_MS);
    heartbeat?.unref?.();
  }

  async function publishDevices() {
    const devices = config.channels.map((channel) => buildDevice(gladys, channel, config.language));
    await gladys.publishDiscoveredDevices(devices);
    logger.debug(`${devices.length} Notify.Events channel(s) published in Discovery`);
  }

  async function applyConfig(raw) {
    config = normalizeConfig(raw);
    if (!loaded) {
      loaded = store.load().then((data) => {
        records = data?.channels && typeof data.channels === 'object' ? data.channels : {};
      });
    }
    await loaded;
    // A token changed or pasted again: the outcome of the previous one no
    // longer says anything about this channel.
    for (const channel of config.channels) {
      const key = String(channel.slot);
      const hash = fingerprint(channel.token);
      if (records[key]?.result && records[key].token !== hash) {
        const { result: _result, ...rest } = records[key];
        records = { ...records, [key]: rest };
        lastTrigger.forEach((_, entry) => {
          if (entry.startsWith(`${key}:`)) {
            lastTrigger.delete(entry);
          }
        });
        failureLogs.delete(channel.slot);
        imageLogs.delete(channel.slot);
        store.save({ channels: records });
      }
    }
    const malformed = config.channels.filter((channel) => !TOKEN_PATTERN.test(channel.token));
    logger.info(`${config.channels.length} Notify.Events channel(s) configured`);
    for (const channel of malformed) {
      logger.warn(`Channel ${channel.slot}: the token does not look like a Notify.Events token`);
    }
    await publishStatus();
    try {
      await publishDevices();
    } catch (err) {
      logger.warn(`Cannot publish the channels in Discovery: ${err.message}`);
    }
    await publishStates({ force: true });
    scheduleHeartbeat();
    refreshWidget();
  }

  // --- Sending -------------------------------------------------------------------

  async function fireFailure(channel, err) {
    const reason = err.kind;
    const key = `${channel.slot}:${reason}`;
    const time = now().getTime();
    if (time - (lastTrigger.get(key) ?? -Infinity) < TRIGGER_WINDOW_MS) {
      return;
    }
    lastTrigger.set(key, time);
    try {
      await gladys.publishSceneEvent(SCENE_TRIGGERS.FAILED, {
        channel: deviceIdOf(gladys, channel.slot),
        channel_name: channelName(gladys, channel),
        reason,
        error: errorText(err, config.language),
      });
    } catch (err2) {
      logger.warn(`Cannot fire the delivery_failed trigger: ${err2.message}`);
    }
  }

  async function record(channel, entry) {
    records = { ...records, [String(channel.slot)]: entry };
    store.save({ channels: records });
    await publishStates({ slots: [channel.slot] });
    await publishStatus();
    refreshWidget();
  }

  /**
   * Sends one message to one channel, records the outcome and reports it.
   * Throws an ActionFailure (red in Gladys) when the message is not sent.
   */
  async function deliver(channel, message, origin) {
    const content = text(message.content);
    const title = text(message.title);
    const imageUrl = text(message.imageUrl);
    const summary = (title ? `${title} — ${content}` : content).slice(0, MAX_STORED_MESSAGE);
    let image;
    let imageError = null;
    if (imageUrl) {
      try {
        image = await fetchImage(imageUrl, { request });
      } catch (err) {
        if (err.kind === ERROR_KINDS.FIELD) {
          throw new ActionFailure(each(REPORT_TEXT, (_, lang) => errorText(err, lang)));
        }
        // The alert matters more than its picture: sent without it.
        imageError = err;
        imageLog(channel.slot).fail(`Channel ${channel.slot}: image not attached (${err.message})`);
      }
      if (!imageError) {
        imageLog(channel.slot).ok();
      }
    }
    const note = imageError
      ? `\n${REPORT_TEXT[config.language].imageNote(errorText(imageError, config.language))}`
      : '';
    const name = channelName(gladys, channel);
    try {
      await sendMessage(
        {
          token: channel.token,
          title,
          content: `${content}${note}`,
          priority: PRIORITIES.includes(message.priority) ? message.priority : DEFAULT_PRIORITY,
          level: LEVELS.includes(message.level) ? message.level : DEFAULT_LEVEL,
          image,
        },
        { request },
      );
    } catch (err) {
      failureLog(channel.slot).fail(
        `Channel ${channel.slot}: not sent (${origin}): ${err.message}`,
      );
      await record(channel, {
        ...records[String(channel.slot)],
        result: { ok: false, kind: err.kind, detail: err.detail, at: now().toISOString() },
        token: fingerprint(channel.token),
        message: summary,
      });
      await fireFailure(channel, err);
      throw new ActionFailure(
        each(REPORT_TEXT, (report, lang) => report.sendFailed(name, errorText(err, lang))),
      );
    }
    failureLog(channel.slot).ok();
    const at = now().toISOString();
    await record(channel, {
      result: { ok: true, imageFailed: Boolean(imageError), at },
      token: fingerprint(channel.token),
      message: summary,
      sentAt: at,
    });
    logger.debug(`Channel ${channel.slot}: message sent (${origin})`);
    return each(REPORT_TEXT, (report, lang) =>
      imageError ? report.sentNoImage(name, errorText(imageError, lang)) : report.sent(name),
    );
  }

  const testMessage = () => ({
    title: REPORT_TEXT[config.language].testTitle(),
    content: REPORT_TEXT[config.language].testContent(),
    level: 'success',
  });

  function requireChannel(slot) {
    const channel = slot === null ? null : findChannel(slot);
    if (!channel) {
      throw new ActionFailure(
        config.channels.length === 0 ? ERROR_TEXT.no_channel : ERROR_TEXT.unknown_channel,
      );
    }
    return channel;
  }

  const fieldFailure = (field) =>
    new ActionFailure(
      each(REPORT_TEXT, (_, lang) =>
        errorText(new NotifyEventsError(ERROR_KINDS.FIELD, field, { field }), lang),
      ),
    );

  // --- Handlers ----------------------------------------------------------------

  gladys.onSceneAction(SCENE_ACTIONS.SEND, async (fields = {}) => {
    const channel = requireChannel(slotOf(gladys, fields?.channel));
    if (!text(fields.message)) {
      throw fieldFailure('message');
    }
    await deliver(
      channel,
      {
        title: fields.title,
        content: fields.message,
        priority: fields.priority,
        level: fields.level,
        imageUrl: fields.image_url,
      },
      'scene',
    );
  });

  gladys.onAction(ACTION_KEY, async () => {
    if (config.channels.length === 0) {
      throw new ActionFailure(ERROR_TEXT.no_channel);
    }
    const sent = [];
    const failures = [];
    for (const channel of config.channels) {
      try {
        await deliver(channel, testMessage(), 'test');
        sent.push(channelName(gladys, channel));
      } catch (err) {
        failures.push(err);
      }
    }
    logger.info(`Test message: ${sent.length}/${config.channels.length} channel(s) reached`);
    if (failures.length > 0) {
      // Every failed channel, then what went through.
      throw new ActionFailure(
        each(REPORT_TEXT, (report, lang) =>
          [
            ...failures.map((err) =>
              err instanceof ActionFailure ? err.message[lang] : String(err.message),
            ),
            ...(sent.length > 0 ? [report.tested(nameList(sent, lang))] : []),
          ].join(' '),
        ),
      );
    }
    return each(REPORT_TEXT, (report, lang) => report.tested(nameList(sent, lang)));
  });

  // The core awaits a set-value ack 5 s only, a send may take 15: the button
  // is acknowledged at once, the outcome shows on the device and the trigger.
  gladys.onSetValue(async (device) => {
    const channel = findChannel(slotOf(gladys, device.external_id));
    let target;
    try {
      target = requireChannel(channel?.slot ?? null);
    } catch (err) {
      // The core logs a plain text: the English one.
      throw new Error(err.message.en, { cause: err });
    }
    pending = deliver(target, testMessage(), 'button')
      .then(() => logger.info(`Channel ${target.slot}: test message sent from its button`))
      .catch((err) =>
        logger.debug(
          `Channel ${target.slot}: button test failed: ${err.message?.en ?? err.message}`,
        ),
      );
  });

  gladys.onWidgetGet(WIDGET_KEY, async ({ language, settings }) => {
    await loaded;
    return buildWidgetContent(gladys, config.channels, records, language, settings);
  });

  gladys.onWidgetAction(WIDGET_KEY, async (actionKey, params, { values } = {}) => {
    if (actionKey !== SEND_ACTION) {
      throw new Error(`Unknown widget action "${actionKey}"`);
    }
    // A toast holds 200 characters.
    const fit = (report) =>
      each(report, (line) => (line.length > 200 ? `${line.slice(0, 199)}…` : line));
    const slot = Number(values?.channel);
    try {
      const channel = requireChannel(Number.isInteger(slot) ? slot : null);
      if (!text(values?.message)) {
        throw fieldFailure('message');
      }
      const report = await deliver(
        channel,
        { title: values.title, content: values.message },
        'widget',
      );
      logger.info(`Channel ${channel.slot}: message sent from the widget`);
      return fit(report);
    } catch (err) {
      if (err instanceof ActionFailure) {
        throw new ActionFailure(fit(err.message));
      }
      throw err;
    }
  });

  // A channel added in Gladys: its states now have a feature to land on.
  gladys.onDeviceCreated(async (device) => {
    const slot = slotOf(gladys, device?.external_id);
    if (slot !== null) {
      await publishStates({ force: true, slots: [slot] });
    }
    refreshWidget();
  });
  gladys.onDeviceUpdated(() => refreshWidget());
  gladys.onDeviceDeleted(() => refreshWidget());

  gladys.onConfigUpdated((raw) => applyConfig(raw));

  gladys.on('connected', () => {
    lastStatus = null; // a new connection: publish the status again
    return applyConfig(gladys.config).catch((err) =>
      logger.error('Cannot apply the configuration', err),
    );
  });

  return {
    get config() {
      return config;
    },
    get records() {
      return records;
    },
    /** Resolves once the send started by a device button is over (tests). */
    settled() {
      return pending;
    },
    stop() {
      if (heartbeat) {
        clearTimer(heartbeat);
        heartbeat = null;
      }
    },
  };
}
