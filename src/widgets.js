// -----------------------------------------------------------------------------
// Dashboard widget "Notify.Events" (manifest `widgets`, key `notify_events`):
// one line per channel with the outcome of its last message, and a "Send a
// message" button opening a short form (Gladys 5.2+).
//
// Budget of the core: 8 components, 2 texts. Here: 1 status (or 1 caption)
// and 1 button.
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { deviceIdOf, resultText } from './devices.js';
import { formatTime, pick } from './texts.js';

export const WIDGET_KEY = 'notify_events';
export const SEND_ACTION = 'send_message';

// Short texts of the widget: buttons (≤ 24), form labels and status values
// (≤ 40), caption (≤ 80).
export const TEXT = {
  send: {
    en: 'Send a message',
    fr: 'Envoyer un message',
    de: 'Nachricht senden',
    es: 'Enviar un mensaje',
  },
  channel: { en: 'Channel', fr: 'Canal', de: 'Kanal', es: 'Canal' },
  title: {
    en: 'Title (optional)',
    fr: 'Titre (facultatif)',
    de: 'Titel (optional)',
    es: 'Título (opcional)',
  },
  message: { en: 'Message', fr: 'Message', de: 'Nachricht', es: 'Mensaje' },
  empty: {
    en: 'Enter a Notify.Events source token in the configuration.',
    fr: 'Saisissez un jeton de source Notify.Events dans la configuration.',
    de: 'Gib in der Konfiguration ein Quell-Token von Notify.Events ein.',
    es: 'Introduzca un token de fuente de Notify.Events en la configuración.',
  },
};

const shorten = (text, max) => {
  const characters = Array.from(text);
  return characters.length > max ? `${characters.slice(0, max - 1).join('')}…` : text;
};

/** The name of a channel: the one given in Gladys when its device is added. */
export function channelName(gladys, channel) {
  const id = deviceIdOf(gladys, channel.slot);
  const device = (gladys.devices ?? []).find((entry) => entry.external_id === id);
  return device?.name || channel.name;
}

function channelRow(gladys, channel, record, language) {
  const value = resultText(record, language);
  const at = record?.result?.at ? new Date(record.result.at) : null;
  const when = at && !Number.isNaN(at.getTime()) ? ` ${formatTime(at, language)}` : '';
  let color = WIDGET_COLORS.NEUTRAL;
  let icon;
  if (record?.result?.ok) {
    color = record.result.imageFailed ? WIDGET_COLORS.WARNING : WIDGET_COLORS.SUCCESS;
    icon = 'check-circle';
  } else if (record?.result) {
    color = WIDGET_COLORS.DANGER;
    icon = 'alert-triangle';
  }
  return {
    label: shorten(channelName(gladys, channel), 40),
    value: shorten(`${value}${when}`, 40),
    color,
    ...(icon ? { icon } : {}),
  };
}

/**
 * The content of the widget.
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {{ slot: number, name: string }[]} channels
 * @param {Record<string, object>} records the stored outcome per slot
 * @param {string} language
 * @param {{ show_send_button?: boolean }} [settings]
 */
export function buildWidgetContent(gladys, channels, records, language, settings = {}) {
  if (channels.length === 0) {
    return {
      ttl_seconds: 300,
      components: [{ type: 'text', variant: 'caption', text: pick(TEXT.empty, language) }],
    };
  }
  const components = [
    {
      type: 'status',
      items: channels.map((channel) =>
        channelRow(gladys, channel, records[String(channel.slot)], language),
      ),
    },
  ];
  if (settings?.show_send_button !== false) {
    const same = (name) => ({ en: name, fr: name, de: name, es: name });
    components.push({
      type: 'button',
      label: pick(TEXT.send, language),
      icon: 'send',
      style: 'secondary',
      action: {
        key: SEND_ACTION,
        fields: [
          {
            key: 'channel',
            type: 'select',
            label: TEXT.channel,
            required: true,
            default: String(channels[0].slot),
            options: channels.map((channel) => ({
              value: String(channel.slot),
              label: same(shorten(channelName(gladys, channel), 40)),
            })),
          },
          { key: 'title', type: 'string', label: TEXT.title, required: false },
          { key: 'message', type: 'string', label: TEXT.message, required: true },
        ],
      },
    });
  }
  return { ttl_seconds: 300, components };
}
