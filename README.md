# Prayer Alarms

Prayer-time app with as many alarms per prayer as you want. Each alarm has an offset from the adhan, a type, the days it runs, and an optional sound. An alarm can also be set for **Every prayer** (Fajr, Dhuhr, Asr, Maghrib, Isha; not Sunrise).

The layout follows the phone's language direction, so it mirrors correctly when the phone is set to Arabic.

| Type | Android | iPhone |
|---|---|---|
| Notification | Normal notification | Normal notification |
| Mini alarm | Rings up to 30 s as a banner, no full screen | Normal notification |
| Full alarm | Full-screen ring on the lock screen, through silent / DND, until stopped | AlarmKit alarm (iOS 26+) |

If alarm permission is missing (or the iPhone is older than iOS 26), mini and full alarms fall back to notifications, and the home screen tells you so.

Prayer times are calculated on the phone with [adhan](https://github.com/batoulapps/adhan-js). There's no server and no account. Alarms are scheduled 7 days ahead and topped up every time you open the app, plus by a background task. **Open the app at least once a week** to be safe; the background task runs only when the OS decides to.

## Run it

Expo Go won't work, because the alarms need native code. You need a development build.

```sh
npm install
npm test
```

### Android (phone connected with USB debugging)

```sh
npx expo run:android --variant release   # installs a standalone build
```

After installing, allow **Alarms & reminders** and **full-screen notifications** when asked (or from the banner on the home screen).

### iPhone (Xcode, phone connected)

```sh
npx expo run:ios --device --configuration Release
```

- Full alarms need iOS 26 or later.
- With a free Apple account the app expires after 7 days; a paid developer account ($99/year) removes that.
- Pick your signing team in Xcode, or pass `DEVELOPMENT_TEAM=<team id>` to `xcodebuild`. `app.json` has no team ID, so store builds sign through EAS.
- A free (personal) team can't sign push or time-sensitive notifications, so both are off (`enableRemoteNotifications: false` for `expo-notifications`). Each notification alarm has a **Time sensitive** switch (on by default only for alarms at the adhan) so it breaks through Focus. It only takes effect with a paid account: add `"entitlements": { "com.apple.developer.usernotifications.time-sensitive": true }` under `ios` in `app.json` and rebuild.
- iOS holds at most 64 pending notifications. If your alarms need more than that for a week, the app has to open every day. The app adds a **Refresh Prayer Alarms** action to Shortcuts (and the Siri phrase "Refresh alarms in Prayer Alarms"). Settings → **Daily refresh** walks you through a daily automation: Refresh Prayer Alarms, then Go to Home Screen. Apps can't create automations themselves.

## Release to the stores

Builds and submissions go through [EAS](https://docs.expo.dev/build/introduction/). `eas.json` has a `production` profile that builds an Android App Bundle and an iOS archive, and bumps the build number on every build (`appVersionSource: remote`).

```sh
npm install -g eas-cli
eas login
eas init                                   # links the project, writes extra.eas.projectId to app.json
eas build --platform all --profile production
eas submit --platform ios --latest         # to TestFlight
eas submit --platform android --latest     # to the Play internal track
```

Google Play rejects API uploads until one build has been uploaded by hand. Upload the first `.aab` in Play Console, then create a Play service-account key, set `submit.production.android.serviceAccountKeyPath` in `eas.json`, and name the key file `play-service-account.json` (gitignored).

Before the first release you need:

- An Apple Developer Program membership and a Google Play Console account. New personal Play accounts must run a closed test (12 testers, 14 days) before production.
- The app IDs are `com.bassamzakaria.prayeralarms` on both stores. They can't change after the first upload.
- A hosted privacy policy: no data is collected, and location stays on the phone. Answer the Play **Data safety** form and the App Store privacy labels with "no data collected".
- Play Console declarations for `USE_EXACT_ALARM` (alarm app), `USE_FULL_SCREEN_INTENT` (alarm) and the `FOREGROUND_SERVICE_SPECIAL_USE` service that rings the alarm (needs a short video).
- Time-sensitive notifications on iOS: add the entitlement described above once you have a paid team.

Alarms are scheduled 7 days ahead. A day before they run out, the app posts "Keep your prayer alarms on" so people know to open it.

## Code map

- `src/domain`: prayer-time and occurrence calculation (pure, unit-tested)
- `src/services/scheduler.ts`: turns occurrences into notifications or native alarms
- `src/services/app-state.tsx`: stored alarms and settings, and when to reschedule
- `src/app`: screens (today, alarm editor, settings)
