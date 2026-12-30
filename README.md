# Tymline

Android-first planner and journal. [Open the Cloudflare preview](https://tymline.bhargavkalita1327.workers.dev).

## Planner preview

- The planner opens on the selected local day with a scrolling date strip, 24-hour dial and vertical timeline. The white line shows the current time. Overlapping minutes use a multiply blend of the active colors.
- Tasks have a time block or can be done anytime. Calendar events reserve time without a completion checkbox. Existing repeating plans retain their scheduled dates.
- Journal entries autosave locally. Titles are optional. The editor supports headings, checklists, lists, dividers and quotes. A day with at least one saved entry earns 10 points. The streak counts consecutive journal dates through today or yesterday. Future dates do not count until they arrive.
- Sleep is logged by wake date in Insights. Ads and subscriptions are previews only.

## Development

Use Node 22 or newer and npm on Linux or macOS.

```sh
npm ci
npm test
npm run dev
```

Open http://127.0.0.1:4173. Run `npm run build` after changes and refresh. Cloudflare Workers builds main with `npm run build` and publishes `dist` with `npx wrangler deploy --config wrangler.workers.jsonc`. The separate wrangler.jsonc supports the legacy Pages address. Browser storage is separate for each address. The build embeds React, CSS, Inter, licenses and icons into a single HTML file. No external assets are needed.

### Android

Use JDK 17, Android SDK platform 36 and build tools 36.0.0, plus zip and unzip. Set `ANDROID_HOME` and run `npm run android` to generate `out/Tymline-v0.3.1.apk`. The build verifies alignment, signature, and byte equality with the web bundle. The Java Activity embeds Android System WebView and handles window insets, haptic feedback and Back. Minimum Android 8, current WebView recommended.

Use the same test keystore and a nondecreasing version code for in-place updates. The local script creates a test-only key at `~/.android/tymline-test.jks` unless `TYMLINE_TEST_STORE` points to a different test store. Never commit keystores. A different test signing certificate can require uninstalling first, which deletes local data. Do not use this key for Play Store release.

The test package ID is `app.tymline.planner`. Dayarc can remain installed separately. A new install starts empty. Browser and APK storage are independent. The app has no import or data migration yet. Use sample data during testing.

## Release work

Plan for account sync and explicit offline behavior, recoverable data, genuine ad consent and serving, monthly purchase verification and restoration, store signing, physical Android testing and a later iOS host. Android networking is disabled in this test package. Ads should stay out of the journal editor.

## Design and attribution

The daily routine and WebView wrapper build on the Dayarc prototype. The design uses a dark instrument dial, task-colored markers, restrained list controls and a block editor. The floating navigation uses the MIT-licensed [Liquid Glass](https://github.com/bilalgursen/liquid-glass) tab bar and its supporting modules under `src/components/liquid-glass`. The build includes attribution and package licenses.

Without a configured test store, GitHub Actions builds a separate Tymline CI package with a temporary key. Use direct APK builds signed by the same key for in-place updates.
