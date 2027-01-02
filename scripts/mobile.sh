#!/usr/bin/env bash
# Production sideloads only. Never fall back to an ephemeral or CI key.
set -euo pipefail
: "${TYMLINE_STORE:?Path to Tymline-mobile.p12}" "${TYMLINE_PASS_FILE:?Path to the private signing password file}"
VERSION_CODE=$(cat android/version-code)
VERSION_NAME=0.5.41
export VERSION_CODE VERSION_NAME
[[ "$VERSION_CODE" =~ ^[1-9][0-9]*$ ]]
export TYMLINE_MOBILE=1
npm run build
bash scripts/android.sh
