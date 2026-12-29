# Tymline

Android-first planner and journal. [Open the Cloudflare preview](https://tymline.pages.dev).

## Prototype 0.3.1

- Select a weekday or any date in Calendar. Use the month heading to jump across years, the star to mark a date, and the date beside the star to open its daily plan.
- Drag a block around the 24-hour dial to adjust that date only. Select it and drag either white handle to resize. Tapping the center edits the details. The dial uses local time. Magenta shows shared time between overlapping blocks. A white dot shows the current time.
- Swipe right to finish, left to reopen, or use the circular checkbox. Timed tasks appear first. Anytime tasks have no start time or deadline. The timeline filters all, remaining and completed tasks.
- Repeating habits support daily, weekdays or custom weekdays. Edit one occurrence or change the series from the selected day forward. Manage archived habits under Settings. Remove the optional starter routine there.
- Set a count or focus target. One timer runs at a time and checks wall time when the app resumes. No background notification or alarm.
- Journal entries autosave to this device. Type / in an empty block for headings, checkboxes, lists, dividers and quotes. Use block options to move, duplicate or delete blocks. Entries are searchable.
- Insights shows the trailing week, manually logged sleep by wake date, awards and a sample ad placement. The ad-free preview in Settings simulates a subscription for layout testing. No billing, production ads, account, telemetry or cloud sync is configured.

## Development

Use Node 22 or newer and npm on Linux or macOS.

```sh
npm ci
npm test
npm run dev
```

Open http://127.0.0.1:4173. Run `npm run build` after changes and refresh. Cloudflare Pages builds main with `npm run build` and publishes `dist`. The build embeds React, CSS, Inter, licenses and icons into a single HTML file. No external assets are needed.

### Android

Use JDK 17, Android SDK platform 36 and build tools 36.0.0, plus zip and unzip. Set `ANDROID_HOME` and run `npm run android` to generate `out/Tymline-v0.3.1.apk`. The build verifies alignment, signature, and byte equality with the web bundle. The Java Activity embeds Android System WebView and handles window insets, haptic feedback and Back. Minimum Android 8, current WebView recommended.

Use the same test keystore and a nondecreasing version code for in-place updates. The local script creates a test-only key at `~/.android/tymline-test.jks` unless `TYMLINE_TEST_STORE` points to a different test store. Never commit keystores. A different test signing certificate can require uninstalling first, which deletes local data. Do not use this key for Play Store release.

The test package ID is `app.tymline.planner`. Dayarc can remain installed separately. A new install starts with editable examples and no recorded progress. Browser and APK storage are independent. The app has no import or data migration yet. Use sample data during testing.

## Release work

Plan for account sync and explicit offline behavior, recoverable data, genuine ad consent and serving, monthly purchase verification and restoration, store signing, physical Android testing and a later iOS host. Android networking is disabled in this test package. Ads should stay out of the journal editor.

## Design and attribution

The daily routine and WebView wrapper build on the Dayarc prototype. The design uses a dark instrument dial, task-colored markers, restrained list controls and a block editor. The floating navigation uses the MIT-licensed [Liquid Glass](https://github.com/bilalgursen/liquid-glass) tab bar and its supporting modules under `src/components/liquid-glass`. The build includes attribution and package licenses.

Without a configured test store, GitHub Actions builds a separate Tymline CI package with a temporary key. Use direct APK builds signed by the same key for in-place updates.
