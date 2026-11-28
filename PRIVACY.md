# Better Hours V3 — privacy and tracking notes

## Focus-page monitor

- It starts **off**. The user must explicitly enable it.
- It runs only during an active focus session while the Better Hours page is open.
- Browser `blur`, `focus`, and `visibilitychange` events are used to measure when the page is left and when it is returned to.
- Events shorter than two seconds are ignored.
- The app stores only daily aggregate counts and total seconds away. It does not store timestamps, destinations or event-by-event histories.
- It does not inspect browser tabs, page titles, URLs, other app names, window names, screen contents, messages, clipboard contents, keystrokes or files.
- The summary is personal and is not included in squad standings or shared with other members.
- The user can turn the monitor off and clear their saved aggregate totals.

A web page cannot reliably know which application, window or browser tab receives focus after the user leaves it. This is a page-presence signal, not device-wide monitoring. It is not an app blocker and does not replace operating-system Screen Time / Digital Wellbeing features.

## Other tracking

Daily recreational screen-time totals are entered manually by the user. The current app does not automatically read app usage on Windows, Android, iOS or macOS.

## Storage

Signed-in profile, manual activity, squad and focus-room data are stored in the app's SQLite database. Guest mode stores demo changes in that browser's local storage. A free Render service has an ephemeral filesystem; do not use its local SQLite file as durable account storage. See the deployment section in `README.md` before inviting real users.
