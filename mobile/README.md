# DUO for iPhone and Android

The DUO planner as a phone app. It talks to the same DUO server as the browser, with the same
password and the same data: a task ticked on the phone is ticked on the web, and the other way round.

## What's in it

- **Today**: greeting, both of you side by side, today's intention, a focus timer with a progress
  ring, your list (tap a task to focus on it, move it to tomorrow or delete it), your partner's list,
  the evening check-in.
- **Cheers**: the conversation with your partner, with quick replies and a burst of hearts.
- **Week**: the seven days with classes, blocks (tick your own), deadlines and contests.
- **Practice**: solves against the daily target for both of you, due reviews, and contests you can join.
- **Account**: chime and reminder switches, a test notification, sign out.

Goals, notes, classes, deadlines, problem logging and the track manager stay on the web for now.

## Sounds and notifications

| What | When the app is open | When the app is closed or the phone is locked |
|---|---|---|
| Focus timer ends | chime + haptic + "Nice work" card | notification with the DUO chime (scheduled on the phone, works offline) |
| Partner sends a cheer | chime + toast within 30 s | push notification with the chime (needs a real build, see below) |
| 09:00 intention, 21:00 check-in | notification | notification |

Focus time that cannot reach the server (no signal, Tailscale off) is kept on the phone and saved the
next time the app opens. Each save has a request id, so it is never counted twice.

## Before you start

- The phone must reach the DUO server. For the self-hosted setup that means **Tailscale on the
  phone**, signed in to the same tailnet.
- The address you type on the sign-in screen must be listed in the server's `DUO_ORIGIN`
  (it already is if the browser works at that address).
- A wrong password pauses sign-in for everyone for 15 minutes, exactly as on the web.

## Try it now (Expo Go, both platforms)

```bash
cd mobile
npm install
npm run phone
```

`npm run phone` serves the app over Tailscale, so the phone needs Tailscale on. The laptop
firewall must let the phone in once: `sudo ufw allow in on tailscale0 to any port 8081 proto tcp`.

Install **Expo Go** from the App Store or Play Store and scan the QR code. Expo Go is enough to use the
whole app, timer notifications included. It cannot play the custom chime in notifications (it
uses the system sound), and on Android it cannot receive cheer pushes while the app is closed.

## Install the real app (custom chime, cheer pushes)

The builds run in Expo's cloud, so no Mac or Android Studio is needed.

```bash
cd mobile
npx eas-cli@latest login
npx eas-cli@latest init                       # links the project and adds its id to app.json
npx eas-cli@latest build -p android --profile preview   # gives an .apk link to install
npx eas-cli@latest build -p ios --profile preview       # needs an Apple Developer account
```

- **Android**: open the link on the phone and install the APK. Cheer pushes need Firebase, set up once
  before the build: create a Firebase project with an Android app for `com.duo.planner`, save its
  `google-services.json` in `mobile/`, add `"googleServicesFile": "./google-services.json"` under
  `android` in `app.json`, and upload an FCM V1 service-account key with `npx eas-cli@latest credentials`.
- **iPhone**: Apple requires a paid Developer account to install anything that isn't from the App
  Store. EAS registers the device and handles push certificates. TestFlight
  (`eas submit -p ios`) is the easiest way to share it with your partner.

Builds already point at https://duo.tail313098.ts.net (set in `eas.json`), so sign-in only asks for the password.
A phone is registered only while its session is signed in, so signing out, a password change or
session expiry stops pushes to that phone.

## Development

```bash
npm run typecheck   # TypeScript
npm test            # pure helpers (dates, server address, ids)
```

Code layout: `src/app` holds the screens (Expo Router), `src/lib` the API client, session, timer and
notifications, `src/ui` the shared pieces (cards, sheets, the ring, hearts), `src/today` the Today
cards. Types come straight from the server's `lib/types.ts`, so the app and the server cannot drift
apart unnoticed.
