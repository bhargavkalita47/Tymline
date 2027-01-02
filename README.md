# Tymline Mobile 0.5.41

Release 541 adds three concentric spinning rings to the startup screen. Android uses an animated vector in a centered 108dp view. It stops on hide or detach and respects disabled system animations. Standalone browsers animate matching SVG paths with CSS and respect reduced motion. The Android WebView hides its copy. Edit scripts/splash.mjs to change both versions and run npm run build to regenerate the resources.

The Android package, signing identity, offline origin, planner schema, glass materials and existing interaction timings are unchanged from 0.5.40. Use the release instructions in android/MOBILE.md for Android builds. This archive excludes private signing material.

## Startup and rendering

The Android launch window and the in-app splash use the same icon. A worker thread reads the bundled page. After the planner mounts, the app checks the bundled font and allows the first frame to render. The WebView's visual-state callback releases the native cover. There is no minimum splash duration. The 30-second recovery path offers a retry only if startup fails to complete.

Calendar, Journal and Insights prepare one at a time at idle priority. A tap can open any of them immediately. The app keeps one main element per tab and only attaches the active one. Only the selected day's schedule geometry is memoized. Completions reuse unaffected rows, clock ticks leave the SVG face intact and each angle mark shares one of two static SVG paths. The journal editor is never preloaded. Lock and restore operations discard cached screen content.

Long lists load in batches before the next rows reach the viewport. The journal search index covers all unlocked entries, including rows that have not mounted. Collapsed unfinished items have no card canvases. Distant list cards release their glass layers. The shader engine reuses up to four small background-only card images, with a separate live path for gestures. The dock reads a moving strip of content. On low-memory or four-core Android devices the glass buffer scale is capped at 1.25 instead of 2. This may soften a glass edge. The dial, text, icons, touch targets and motion timings retain their original settings.

## Reproduce the checks

Run `npm ci`, `npm test` and `npm run build`. With Python Playwright installed, set CHROME to the Chromium executable. Run `python3 tests/ui_splash.py` to check ring direction, reduced motion, the simulated native overlay and release after font readiness. Run `python3 tests/ui_reuse.py` for the startup, tab reuse, checkbox, journal and date checks. Run `python3 tests/graphics_budget.py` to check the reduced glass buffer on a simulated low-memory bridge with a 3x display. Other interaction tests are under tests/ui_*.py. The packaged dist/index.html is the same page embedded in the APK.

PERFORMANCE.md and tests/profile-results.json contain the previous 0.5.38 versus 0.5.40 measurements. For a new comparison, run the two versions sequentially in the same environment. Substitute the location of the extracted 0.5.38 build in the following commands.

```bash
CPU=4 ROUNDS=3 python3 tests/profile_mobile.py ../baseline/dist/index.html dist/index.html
GL=1 CPU=1 SCROLL_ONLY=1 ROUNDS=1 python3 tests/profile_mobile.py ../baseline/dist/index.html dist/index.html
```

The harness uses synthetic data and a simulated Android bridge in a 360 by 740 mobile Chromium viewport at 2x pixel density. The planner contains 24 repeating tasks, 365 completed one-off tasks and 365 journal entries. The first command uses CPU throttling with the library's WebGL-free fallback. The second exercises the real WebGL2 code through SwiftShader, a software renderer. The scroll covers 576 CSS pixels and back in 24 increments. Each interaction is followed by two animation frame callbacks. Those intervals include scheduling and are a proxy for responsiveness, not physical input-to-display latency. The WebGL run is useful for counting work. Its wall time cannot predict frame rate on a phone. See PERFORMANCE.md for results.

## Mobile 0.5.13

Events can be timed or anytime. Timed plans allow an optional end. Start now sets the current minute, clears the start alert and leaves the end open. Tap Add or Save to commit. Finish is available on the original date when the clock is 1–1440 minutes after the start. For older plans edit the end manually. Use the existing dial recorder for elapsed activity tracking. Finishing a plan sets its scheduled duration and does not duplicate it as a recording.

Open plans use openEnd=true and len=0. They reserve no time in allocation or free-slot suggestions. Completing one occurrence of a repeat detaches only that date. The local state key and backup version are unchanged. Older versions may reject backups containing open plans or durations shorter than five minutes.

Run npm test and npm run build. Set CHROME to the browser executable and run python tests/ui_flexible.py with Playwright installed to exercise flexible scheduling.

## Mobile 0.5.14

Tap a journal block grip for formatting and insertion. Hold it for 280 ms to drag. Drag toward either viewport edge for auto-scroll. Alt + Up or Down moves the focused block. Undo restores the most recently removed block in the current editor session.

The dial now uses 32, 22 and 16 unit tracks in one, two and three ring layouts. Hour ticks, the current time line and the legend follow the visible tracks. Settings uses the Liquid Glass switch's CSS track continuously. Now fills the current start minute and clears the end and start alert. No end preserves a chosen start. Tap the empty end field to choose a finish directly.

Run tests/ui_edit.py and tests/ui_rings.py with CHROME set to a Chromium executable after building. Set SHOTS to an existing directory for optional layout captures.

## Mobile 0.5.15

Block options use the same centered dialog and glass choice cards as the Add menu. Hold the grip to reorder as before. Time block appears first in Add. No end time and Start now are back below the time fields. Add end restores the last duration. Press glow, halo and pointer brightness are reduced across glass surfaces.

## Mobile 0.5.17

The Android package and storage origin are unchanged. The three-ring dial now has a 13 CSS pixel touch threshold before edits begin. Plan and reminder drafts are stored locally per date and item for up to seven days, separate from exported planner data. A successful save, discard or restore clears the relevant drafts.

Tap + for the usual menu or hold it for an Anytime task. Hold an unfinished task to reschedule, copy a single plan to tomorrow or skip an occurrence. Earlier shows unfinished one-off tasks. Today moves one to Anytime with its old notification turned off. Undo is available immediately after the move.

Start now stores an exact timestamp when saved. Finish creates a linked recording. Scheduled plans without an explicit start remain separate from recordings. Scheduled blocks have a minimum one-minute display duration. Recorded durations keep the underlying timestamps. Yesterday's started items can be finished from Today within 24 hours. Saving a future plan no longer clears ring visibility.

The motion layer samples the bundled glass library's spring for short spatial responses and uses separate fades. Reduce motion disables these additions. Reports exclude dates after today from completion rates and subtract the union of logged sleep and scheduled intervals from unscheduled time. The sleep log uses the wake date.

Use npm run build and npm test. With Playwright installed, run the ui_quality and ui_everyday Python tests in tests with CHROME pointing to a Chromium binary. Android hardware verification is still required for haptics, notifications and in-place upgrade behavior.

## Mobile 0.5.18

A single tap on a dial item previews it. Double-tap the same item within 380 ms to unlock a single drag or resize. Editing automatically locks after the gesture, eight seconds of inactivity, a date change or a tap outside the selection. Open-ended plans, recorded activities and overnight segments use their editor after a double tap. The timeline remains a single-tap alternative. Keyboard activation still opens the editor.

## Mobile 0.5.19

Slide to start now immediately saves an open-ended plan. Add and Save use the selected schedule. The form footer stays visible while the fields scroll on portrait phones. Direct completion toggles stay quiet. Returning from the journal editor keeps the entry visible.

Run tests/ui_polish.py with CHROME pointing to Chromium after building the app for touch, validation, layout and journal checks.

## Mobile 0.5.20

Finish saves quietly. A completed plan and its linked recording share a timeline entry in Planner and Calendar. The Recorded ring and Insights retain measured durations. Filtering to Recorded still shows the recording. Standalone recordings remain separate even when their titles match a plan.

## Mobile 0.5.21

Disabled automatic slider hints on Start now, Delete and Restore. A touch drag must be released at or beyond 90% of the track to confirm. Pulling back before release cancels. Keyboard interaction is unchanged. Run tests/ui_idle.py after building to check the idle state and swipe thresholds.

## Mobile 0.5.22

Anytime task is in the + menu. On Today, slide to start a Quick task when no activity is running. Stop it from the dial centre. The recording can be renamed after stopping. Starting it makes the Recorded ring visible. The shared colour palette now includes 14 swatches, preserving previous colour IDs. Run tests/ui_quick.py to check these flows.

## Mobile 0.5.23

Form fields and menu lists scroll vertically only. Glass rendering can extend beyond the field bounds without moving the contents horizontally. The date strip and horizontal slide controls retain their gestures. Run tests/ui_overflow.py with CHROME pointing to Chromium to test compact, regular and landscape viewports.

## Mobile 0.5.24

Slide to start now appears only when creating an eligible plan. Existing task, event and time block editors retain Save and Delete. The + menu Quick task slider is unchanged.

## Mobile 0.5.25

Notes are available under Colour and notes on scheduled and Anytime plans, reminders and payments. Finished recordings and Quick tasks have a Notes field below their colour choices. Run tests/ui_notes.py for persistence and editing checks.

## Mobile 0.5.26

Notes sit directly under the name. A single swipeable row offers fourteen colours. Older colours retain their IDs and an older saved shade appears in the last slot when necessary. Timeline, Notify me and journal checkboxes use a persistent outline and SVG checkmark. Run tests/ui_controls.py to check the states and palette gesture.

## Mobile 0.5.27

Restores the Liquid Glass checkbox renderer with a subtle edge for unchecked controls. Timeline cards, the Notes field and bottom navigation use the liquid surface. The inline Notes field and scrollable palette are unchanged.

## Mobile 0.5.28

The dial, timeline and calendar now resolve linked recordings before filtering. Started tasks and events stay on the middle ring, time blocks on the outer ring, and independent recordings on the inner ring. Linked durations remain available to Insights. This also applies to existing linked records without rewriting stored data.

## Mobile 0.5.29

Uses the bundled components from https://github.com/bilalgursen/liquid-glass (see src/components/liquid-glass/LICENSE). Timeline and journal cards use GlassCard's clear preset. Calendar and Insights panels use its frosted preset. The shared Input, Switch, Dialog, Popup and button controls use the kit's rendering path and its own fallback when WebGL is unavailable. Dialog tint and blur use the kit's public props. The app no longer supplies its own blur fallback for the filter. Run tests/ui_glass.py with CHROME pointing at a WebGL2-capable Chromium to check the rendered task cards, checkboxes and settings switches.

## Mobile 0.5.30

Exclude covered screens from Liquid Glass backdrop sampling during dialogs. Choice cards and note fields inside dialogs use the library's frosted preset. Timeline cards retain their existing glass. Run tests/ui_overlay.py with WebGL2 enabled for the Planner and Calendar Add menus.

## Mobile 0.5.31

The Liquid Glass tab bar draws the moving lens behind live SVGs and labels. The icons no longer rely on a separate texture while sliding. Run tests/ui_nav_drag.py with WebGL2 to check dragging across all tabs, release selection and the next tap.

## Mobile 0.5.32

Restores the v0.5.24 glass components, surface presets, field and dialog options, navigation finish, settings track and card styling. Retains the unchecked control edge, visible icons during navigation, covered-page sampling fix, one-ring placement, direct notes fields and scrolling colour row. Version 532 uses the same Android application ID and signing certificate as 531.

## Mobile 0.5.33

Calendar shows the selected date and progress above the day's plans. The clock opens the dial and the notebook opens the journal. A mint dot indicates an existing entry. Use the main plus button to add to the selected date. Upcoming monthly payments expand below the agenda. Payments due on the selected day remain visible with that day's plans.
