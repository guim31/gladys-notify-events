# Notify.Events for Gladys Assistant

An external integration for [Gladys Assistant](https://gladysassistant.com) that sends notifications from your scenes to every messaging service [Notify.Events](https://notify.events/) reaches: Telegram, Slack, Discord, Microsoft Teams, e-mail, SMS, voice calls, its mobile app…

> **Developed without the hardware: feedback welcome.** It was written from the official Notify.Events clients ([Node.js](https://github.com/notify-events/nodejs), [Python](https://github.com/notify-events/python)) without a Notify.Events account. Only the refusal of an unknown token was checked against the real service; the successful sending was tested against a local stand-in. Please report how it works for you in the [issues](https://github.com/guim31/gladys-notify-events/issues).

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Features

- Up to **five channels**, each a name and a Notify.Events source token.
- **One device per channel**: last result, last message, date of the last successful sending, and a button sending a test.
- Scene action **Send a Notify.Events message**: title, message, priority (lowest → highest), level (verbose → success) and an optional image downloaded from a URL (a camera snapshot, for example) and attached.
- Scene trigger **Notify.Events message not sent** (filter by channel and reason), throttled to once per channel and reason every 15 minutes.
- Dashboard widget: the last result of each channel and a **Send a message** form.
- **Send a test message** action in the configuration.
- Texts in English, French, German and Spanish.

## Requirements

- Gladys Assistant 5.2.0 or later, with Internet access.
- A Notify.Events account, a channel and a source (cURL, for example) giving a token. The free plan allows 50 messages a month and 2 channels, without attachments.

## Installation

In Gladys: **Integrations → Install from GitHub**, then enter `https://github.com/guim31/gladys-notify-events`. Paste the token of each channel in the configuration, save, add the channels from **Discovery**, and use **Send a test message**.

## Limits

- Cloud only: without Internet access, nothing is sent.
- Notify.Events has no way to check a token without sending a message.
- An external integration cannot read the images of Gladys cameras: the image comes from a URL (Basic authentication supported, Digest not; 5 MB at most).
- Action buttons in messages (Notify.Events callbacks) are not supported.

## Development

```bash
npm ci
npm run format:check && npm run lint && npm test
npx -y github:GladysAssistant/integration-store --skip-image-check .
```

The tests run against the fake Gladys of the SDK and an in-memory Notify.Events (`test/helpers/fakeNotifyEvents.js`); `test/client.test.js` drives the real `fetch` of Node against a local HTTP server. See `CLAUDE.md` for the architecture and the pitfalls.

## Credits

- [Notify.Events](https://notify.events/) and its official clients (MIT), for the fields and values of the API.
- The [Home Assistant Notify.Events integration](https://www.home-assistant.io/integrations/notify_events/) (Apache 2.0), for the scope.
- Cover: the official Notify.Events logo, from [notify.events](https://notify.events/).
- Built from the [Gladys integration template](https://github.com/GladysAssistant/integration-template-js) and SDK.

Not affiliated with Notify.Events. Notify.Events is a trademark of its owner.

## License

[Apache-2.0](LICENSE)
