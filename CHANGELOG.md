# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.0.0] - 2026-12-03

### Added

- Notifications from Gladys to Notify.Events channels (Telegram, Slack, Discord,
  e-mail, SMS…): up to five channels, each a name and a source token.
- One device per channel: last result, last message, date of the last
  successful sending, and a button sending a test.
- Scene action "Send a Notify.Events message": title, message, priority, level
  and an optional image downloaded from a URL and attached.
- Scene trigger "Notify.Events message not sent", filtered by channel and
  reason.
- Dashboard widget: the last result of each channel and a "Send a message"
  form.
- "Send a test message" action in the configuration.
- Texts in English, French, German and Spanish.

[Unreleased]: https://github.com/guim31/gladys-notify-events/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/guim31/gladys-notify-events/releases/tag/v1.0.0
