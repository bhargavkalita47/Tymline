# Tymline Mobile 0.5.40 performance checks

These historical measurements and tests/profile-results.json predate the 0.5.41 splash update.

This test compares the released 0.5.38 bundle with 0.5.40 in headless Chromium 138. Both runs use the same scripted fixture and screen size. See README.md for how to repeat the tests. These results describe the test environment. A phone can behave differently, especially while drawing glass or crossing the native storage bridge.

## CPU throttled 4x, WebGL disabled

The table gives median milliseconds from a programmatic click to the second animation frame callback. Each tab and checkbox has three samples. Date changes have six. The browser used the library's fallback visuals. This is a timing proxy, and short differences can reflect normal run-to-run variation.

| Action | 0.5.38 | 0.5.40 |
| --- | ---: | ---: |
| Open Calendar | 320.2 | 179.4 |
| Open Journal | 760.8 | 109.7 |
| Open Insights | 118.0 | 110.6 |
| Return to Planner | 313.3 | 106.9 |
| Select adjacent date | 99.2 | 78.5 |
| Toggle a task | 58.1 | 55.7 |

## WebGL2 scroll work

One down-and-back scroll in each bundle with CPU throttling disabled and SwiftShader active. The counts include the post-scroll settling period. The same simulation exercises the floating navigation, the timeline and checkboxes. These are function call counts. They do not measure frames per second.

| Count | 0.5.38 | 0.5.40 |
| --- | ---: | ---: |
| Element bounds reads | 12916 | 5607 |
| Computed style calls | 12587 | 5573 |
| WebGL drawArrays calls | 186 | 54 |
| Canvas drawImage calls | 1146 | 1219 |

## Reading the results

The largest gains in this sample were opening Journal, returning to Planner and switching to Calendar. The small change in checkbox timing is inconclusive. Caching reduces repeated shader work but requires copying previously drawn pixels. The WebGL test recorded more 2D image copies. It also recorded fewer bounds reads, style queries and WebGL draws. Device measurements are needed before drawing conclusions about battery use or smoothness on older phones.

## Verification scope

All 56 Node checks and 25 Chromium UI scripts passed. The separate graphics-budget check verified that a 3x viewport with a simulated low-memory Android hint retained its display scale and a 1.25x glass buffer. The screen reuse check verified that changing a checkbox left the dial SVG untouched and that the same dial and date nodes were still present after multiple tab switches.

The Android package was checked for signature continuity with the previous APK, application ID, version, ZIP alignment and embedded HTML equality. The automated interaction checks use Chromium and simulated Android methods. A physical device is still needed to measure cold start, frame times and actual gesture latency, to test an Android upgrade with data, and to exercise native biometrics, notifications and haptics.

The profile fixture contains generated entries only. Performance instrumentation is confined to the test harness.
