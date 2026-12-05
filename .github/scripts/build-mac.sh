#!/usr/bin/env bash
# Builds the macOS DMG and ZIP for arm64 and x64.
# With a Developer ID certificate the app is signed and notarized; without one
# it is ad-hoc signed so it still runs after the user approves it in Gatekeeper.
set -euo pipefail

# electron-builder skips signing on pull requests by default; fork PRs never receive secrets.
export CSC_FOR_PULL_REQUEST=true

if [ -n "${MAC_CSC_LINK:-}" ]; then
  export CSC_LINK="$MAC_CSC_LINK"
  export CSC_KEY_PASSWORD="${MAC_CSC_KEY_PASSWORD:-}"
  npm run electron:build --workspace apps/desktop -- --mac --config.mac.notarize=true
else
  echo "::warning::MAC_CSC_LINK is not set; building an ad-hoc signed macOS app without notarization."
  export CSC_IDENTITY_AUTO_DISCOVERY=false
  npm run electron:build --workspace apps/desktop -- --mac --config.mac.sign=./scripts/mac-adhoc-sign.cjs --config.mac.notarize=false
fi

for app in apps/desktop/release/mac*/*.app; do
  codesign --verify --deep --strict --verbose=2 "$app"
  codesign -dv "$app" 2>&1 | grep -E 'Identifier|Signature|TeamIdentifier'
done
