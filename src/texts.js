// -----------------------------------------------------------------------------
// Texts the integration sends to Gladys outside the widget (src/widgets.js):
// connection status, feature names and states, the reports of the actions and
// their errors. Four languages, the four of the Gladys interface; German says
// "du", Spanish "usted". test/i18n.test.js checks them.
// -----------------------------------------------------------------------------

import { ERROR_KINDS } from './notify/client.js';

export const LANGUAGE_FALLBACK = 'en';

export const pick = (text, language) => text?.[language] ?? text?.[LANGUAGE_FALLBACK];

/** Applies `render` to each language of a table. */
export const each = (table, render) =>
  Object.fromEntries(Object.entries(table).map(([lang, value]) => [lang, render(value, lang)]));

/**
 * A failed user action: Gladys shows in red what a handler throws, in green
 * what it returns. The message is the multi-language object.
 */
export class ActionFailure extends Error {
  constructor(text) {
    super(text.en);
    this.message = text;
  }
}

// One explanation per error kind (src/notify/client.js), plus the
// configuration problems.
export const ERROR_TEXT = {
  [ERROR_KINDS.TOKEN]: {
    en: 'Notify.Events does not know this token: copy it again from the source of the channel',
    fr: 'Notify.Events ne connaît pas ce jeton : recopiez-le depuis la source du canal',
    de: 'Notify.Events kennt dieses Token nicht: Kopiere es erneut aus der Quelle des Kanals',
    es: 'Notify.Events no conoce este token: cópielo de nuevo desde la fuente del canal',
  },
  [ERROR_KINDS.UNREACHABLE]: {
    en: 'Notify.Events cannot be reached: check the Internet access of Gladys',
    fr: "Notify.Events est injoignable : vérifiez l'accès à Internet de Gladys",
    de: 'Notify.Events ist nicht erreichbar: Prüfe den Internetzugang von Gladys',
    es: 'Notify.Events no está accesible: compruebe el acceso a Internet de Gladys',
  },
  [ERROR_KINDS.LIMIT]: {
    en: 'too many messages: Notify.Events asks to wait',
    fr: "trop de messages : Notify.Events demande d'attendre",
    de: 'zu viele Nachrichten: Notify.Events bittet zu warten',
    es: 'demasiados mensajes: Notify.Events pide esperar',
  },
  [ERROR_KINDS.REJECTED]: {
    en: 'Notify.Events refused the message (limit of the plan reached?)',
    fr: 'Notify.Events a refusé le message (limite de la formule atteinte ?)',
    de: 'Notify.Events hat die Nachricht abgelehnt (Limit des Tarifs erreicht?)',
    es: 'Notify.Events ha rechazado el mensaje (¿límite del plan alcanzado?)',
  },
  [ERROR_KINDS.SERVICE]: {
    en: 'Notify.Events has a problem, try again later',
    fr: 'Notify.Events rencontre un problème, réessayez plus tard',
    de: 'Notify.Events hat ein Problem, versuche es später erneut',
    es: 'Notify.Events tiene un problema, inténtelo más tarde',
  },
  [ERROR_KINDS.IMAGE]: {
    en: 'the image could not be loaded',
    fr: "l'image n'a pas pu être chargée",
    de: 'das Bild konnte nicht geladen werden',
    es: 'no se ha podido cargar la imagen',
  },
  no_channel: {
    en: 'No Notify.Events channel: enter a source token in the configuration',
    fr: 'Aucun canal Notify.Events : saisissez un jeton de source dans la configuration',
    de: 'Kein Notify.Events-Kanal: Gib in der Konfiguration ein Quell-Token ein',
    es: 'Ningún canal Notify.Events: introduzca un token de fuente en la configuración',
  },
  bad_token: {
    en: 'A token of the configuration is refused: see the device of its channel',
    fr: 'Un jeton de la configuration est refusé : voyez l’appareil de son canal',
    de: 'Ein Token der Konfiguration wird abgelehnt: Sieh dir das Gerät seines Kanals an',
    es: 'Se rechaza un token de la configuración: vea el dispositivo de su canal',
  },
  unknown_channel: {
    en: 'This channel is no longer in the configuration of the integration',
    fr: "Ce canal n'est plus dans la configuration de l'intégration",
    de: 'Dieser Kanal ist nicht mehr in der Konfiguration der Integration',
    es: 'Este canal ya no está en la configuración de la integración',
  },
};

// The invalid fields of an action.
export const FIELD_TEXT = {
  message: {
    en: 'Write a message to send',
    fr: 'Écrivez un message à envoyer',
    de: 'Schreibe eine Nachricht zum Senden',
    es: 'Escriba un mensaje para enviar',
  },
  image_url: {
    en: 'The image URL must start with http:// or https://',
    fr: "L'URL de l'image doit commencer par http:// ou https://",
    de: 'Die Bild-URL muss mit http:// oder https:// beginnen',
    es: 'La URL de la imagen debe empezar por http:// o https://',
  },
  channel: {
    en: 'Choose a Notify.Events channel',
    fr: 'Choisissez un canal Notify.Events',
    de: 'Wähle einen Notify.Events-Kanal',
    es: 'Elija un canal Notify.Events',
  },
};

// Short outcome of a send, shown on the device and in the widget (≤ 24).
export const SHORT_TEXT = {
  sent: { en: 'Sent', fr: 'Envoyé', de: 'Gesendet', es: 'Enviado' },
  sentNoImage: {
    en: 'Sent without image',
    fr: 'Envoyé sans image',
    de: 'Ohne Bild gesendet',
    es: 'Enviado sin imagen',
  },
  never: { en: 'Never', fr: 'Jamais', de: 'Nie', es: 'Nunca' },
  none: { en: 'None', fr: 'Aucun', de: 'Keine', es: 'Ninguno' },
  [ERROR_KINDS.TOKEN]: {
    en: 'Token refused',
    fr: 'Jeton refusé',
    de: 'Token abgelehnt',
    es: 'Token rechazado',
  },
  [ERROR_KINDS.UNREACHABLE]: {
    en: 'Unreachable',
    fr: 'Injoignable',
    de: 'Nicht erreichbar',
    es: 'Inaccesible',
  },
  [ERROR_KINDS.LIMIT]: {
    en: 'Too many messages',
    fr: 'Trop de messages',
    de: 'Zu viele Nachrichten',
    es: 'Demasiados mensajes',
  },
  [ERROR_KINDS.REJECTED]: {
    en: 'Message refused',
    fr: 'Message refusé',
    de: 'Nachricht abgelehnt',
    es: 'Mensaje rechazado',
  },
  [ERROR_KINDS.SERVICE]: {
    en: 'Service error',
    fr: 'Erreur du service',
    de: 'Dienstfehler',
    es: 'Error del servicio',
  },
  failed: { en: 'Not sent', fr: 'Non envoyé', de: 'Nicht gesendet', es: 'No enviado' },
};

// Names of the features of a channel device (≤ 40), chosen by `language`.
export const FEATURE_NAME = {
  last_result: {
    en: 'Last result',
    fr: 'Dernier résultat',
    de: 'Letztes Ergebnis',
    es: 'Último resultado',
  },
  last_message: {
    en: 'Last message',
    fr: 'Dernier message',
    de: 'Letzte Nachricht',
    es: 'Último mensaje',
  },
  last_sent: {
    en: 'Last successful sending',
    fr: 'Dernier envoi réussi',
    de: 'Letzter erfolgreicher Versand',
    es: 'Último envío correcto',
  },
  send_test: {
    en: 'Send a test',
    fr: 'Envoyer un test',
    de: 'Test senden',
    es: 'Enviar una prueba',
  },
};

// Reports of the actions (≤ 200 with the names filled in by short values).
export const REPORT_TEXT = {
  en: {
    sent: (name) => `Message sent to "${name}".`,
    sentNoImage: (name, reason) => `Message sent to "${name}" without the image: ${reason}.`,
    sendFailed: (name, reason) => `Not sent to "${name}": ${reason}.`,
    testTitle: () => 'Gladys',
    testContent: () => 'Test message from Gladys: this Notify.Events channel works.',
    imageNote: (reason) => `(image unavailable: ${reason})`,
    tested: (names) => `Test sent to ${names}.`,
  },
  fr: {
    sent: (name) => `Message envoyé à « ${name} ».`,
    sentNoImage: (name, reason) => `Message envoyé à « ${name} » sans l'image : ${reason}.`,
    sendFailed: (name, reason) => `Non envoyé à « ${name} » : ${reason}.`,
    testTitle: () => 'Gladys',
    testContent: () => 'Message de test de Gladys : ce canal Notify.Events fonctionne.',
    imageNote: (reason) => `(image indisponible : ${reason})`,
    tested: (names) => `Test envoyé à ${names}.`,
  },
  de: {
    sent: (name) => `Nachricht an „${name}“ gesendet.`,
    sentNoImage: (name, reason) => `Nachricht an „${name}“ ohne das Bild gesendet: ${reason}.`,
    sendFailed: (name, reason) => `Nicht an „${name}“ gesendet: ${reason}.`,
    testTitle: () => 'Gladys',
    testContent: () => 'Testnachricht von Gladys: Dieser Notify.Events-Kanal funktioniert.',
    imageNote: (reason) => `(Bild nicht verfügbar: ${reason})`,
    tested: (names) => `Test an ${names} gesendet.`,
  },
  es: {
    sent: (name) => `Mensaje enviado a «${name}».`,
    sentNoImage: (name, reason) => `Mensaje enviado a «${name}» sin la imagen: ${reason}.`,
    sendFailed: (name, reason) => `No enviado a «${name}»: ${reason}.`,
    testTitle: () => 'Gladys',
    testContent: () => 'Mensaje de prueba de Gladys: este canal Notify.Events funciona.',
    imageNote: (reason) => `(imagen no disponible: ${reason})`,
    tested: (names) => `Prueba enviada a ${names}.`,
  },
};

const LOCALES = { en: 'en-GB', fr: 'fr-FR', de: 'de-DE', es: 'es-ES' };

/** The explanation of an error, in one language (the detail of the service appended). */
export function errorText(err, language) {
  if (err?.kind === ERROR_KINDS.FIELD && FIELD_TEXT[err.field]) {
    return pick(FIELD_TEXT[err.field], language);
  }
  const base = pick(ERROR_TEXT[err?.kind] ?? ERROR_TEXT[ERROR_KINDS.SERVICE], language);
  const withDetail =
    err?.detail && [ERROR_KINDS.REJECTED, ERROR_KINDS.IMAGE].includes(err.kind)
      ? `${base} (${err.detail})`
      : base;
  return withDetail;
}

/** The explanation of an error, in the four languages. */
export const errorTexts = (err) => each(ERROR_TEXT.no_channel, (_, lang) => errorText(err, lang));

/** "10/12/2026 14:05" in the language of the integration and the time zone of Gladys. */
export function formatDate(date, language, timeZone = process.env.TZ || undefined) {
  try {
    return new Intl.DateTimeFormat(LOCALES[language] ?? LOCALES.en, {
      dateStyle: 'short',
      timeStyle: 'short',
      ...(timeZone ? { timeZone } : {}),
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

/** "14:05" in the language of the integration and the time zone of Gladys. */
export function formatTime(date, language, timeZone = process.env.TZ || undefined) {
  try {
    return new Intl.DateTimeFormat(LOCALES[language] ?? LOCALES.en, {
      timeStyle: 'short',
      ...(timeZone ? { timeZone } : {}),
    }).format(date);
  } catch {
    return date.toISOString().slice(11, 16);
  }
}

/** A list of names joined in one language: "A, B and C". */
export function nameList(names, language) {
  try {
    return new Intl.ListFormat(LOCALES[language] ?? LOCALES.en, { type: 'conjunction' }).format(
      names,
    );
  } catch {
    return names.join(', ');
  }
}
