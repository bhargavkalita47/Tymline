# Tymline Mobile releases

This sideload channel starts with 0.4.0 (400). Use app.tymline.mobile, the pinned certificate in mobile.sha256, and the existing activity and offline WebView origin on every release. The old test APK and CI packages have separate storage and cannot update this channel.

Keep the original Tymline-mobile.p12 and its password outside the repository. Point TYMLINE_STORE and TYMLINE_PASS_FILE at the respective private files. Do not generate another key. Use Android SDK 36, build tools 36.0.0 and a JDK. Set ANDROID_HOME. Run npm ci, npm test and bash scripts/mobile.sh. Only distribute the verified Tymline-Mobile APK from out. Increment android/version-code and change VERSION_NAME in scripts/mobile.sh for every update. The script checks package, signature, alignment and bundled assets before copying the release.

The app writes planner data to app-private preferences and WebView storage. Keep the planner/current preference, tymline.v1 local storage key and https://tymline.invalid/ origin stable. Migrate saved state and backup formats explicitly before changing the schema. Export backups in Settings before testing upgrades. JSON files include private journal text. Store them privately. Restore requires confirmation and replaces the current state.

For device QA install a release, create a task and a journal entry, log sleep, change settings and export. Update with adb install -r using a higher signed build, then verify data, haptics, offline startup and restore on the device. Never uninstall or clear storage as an update step.

## Private journal entries (0.5.34)

Tap the open padlock after writing, confirm and authenticate. On Android 11+
the system prompt accepts strong biometrics or device credentials. Earlier
versions use device credentials. Each open needs verification. Leaving the
editor drops the session key. The closed padlock offers permanent removal.

Backups retain the encrypted envelope and visible dates, times and IDs.
The Android Keystore key does not transfer. Remove locks before migrating
and keep the resulting readable backup private. Earlier backups and external
copies are unaffected. Removing the screen lock or clearing app data risks
permanent loss. Existing locked entries block destructive backup restores.

Device QA should cover cancellation, screen off, recent apps, PIN fallback,
editing beyond 30 seconds, restart, multiple private entries, and same-install
backup. tests/ui_private.py simulates the bridge only.
