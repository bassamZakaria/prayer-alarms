# Prayer Alarms

Personal prayer-time app with as many alarms per prayer as you want. Each alarm has an offset from the adhan, a type, the days it runs, and an optional sound. An alarm can also be set for **Every prayer** (Fajr, Dhuhr, Asr, Maghrib, Isha; not Sunrise).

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
- Set `ios.appleTeamId` in `app.json` to your own team ID.
- A free (personal) team can't sign push or time-sensitive notifications, so both are off (`enableRemoteNotifications: false` for `expo-notifications`). Each notification alarm has a **Time sensitive** switch (on by default only for alarms at the adhan) so it breaks through Focus. It only takes effect with a paid account: add `"entitlements": { "com.apple.developer.usernotifications.time-sensitive": true }` under `ios` in `app.json` and rebuild.
- iOS holds at most 64 pending notifications. If your alarms need more than that for a week, the app has to open every day. The app adds a **Refresh Prayer Alarms** action to Shortcuts (and the Siri phrase "Refresh alarms in Prayer Alarms"). Settings → **Daily refresh** walks you through a daily automation: Refresh Prayer Alarms, then Go to Home Screen. Apps can't create automations themselves.

## Code map

- `src/domain`: prayer-time and occurrence calculation (pure, unit-tested)
- `src/services/scheduler.ts`: turns occurrences into notifications or native alarms
- `src/services/app-state.tsx`: stored alarms and settings, and when to reschedule
- `src/app`: screens (today, alarm editor, settings)
