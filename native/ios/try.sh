#!/bin/bash
# Copyright (C) 2026 Domestone S.r.l.
#
# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU Affero General Public License as
# published by the Free Software Foundation, either version 3 of the
# License, or (at your option) any later version.
#
# This program is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
# GNU Affero General Public License for more details.
#
# You should have received a copy of the GNU Affero General Public License
# along with this program. If not, see <https://www.gnu.org/licenses/>.
#
# The iPhone and iPad app in a simulator, on a Mac with Xcode and Chrome: builds it, starts a device of its own, in Italian, runs the
# tests of e2e/ and takes the device away. The page must be there: python3 -I build.py, npm ci --ignore-scripts, and in native/
# npm ci --ignore-scripts and npm run ios.
#   native/ios/try.sh "iPhone 17 Pro Max @ 26.2" ios.e2e.test.js app-link.e2e.test.js ios-web.e2e.test.js
# The pictures and the PDF are in native/ios/App/output. VALESTA_IOS_APP=…/App.app tries an app that is already built.
# VALESTA_IOS_APP=none builds no app, and tries only the web version in Safari.
set -euo pipefail
cd "$(dirname "$0")/../.."
device="${1%% @ *}"
system="${1##* @ }"
shift
out="$PWD/native/ios/App/output"
export VALESTA_RESULTS="$out/$device $system"
mkdir -p "$VALESTA_RESULTS"

VALESTA_IOS=$(xcrun simctl create "$device" "$device" "com.apple.CoreSimulator.SimRuntime.iOS-${system//./-}")
export VALESTA_IOS
end() {
  if [ "$1" != 0 ]; then # what the app and iOS wrote, to find out why
    cp "$HOME"/Library/Logs/DiagnosticReports/App*.ips "$VALESTA_RESULTS/" 2> /dev/null || true
    xcrun simctl spawn "$VALESTA_IOS" log show --last 10m --style compact --predicate 'process == "App"' 2> /dev/null | tail -c 400000 > "$VALESTA_RESULTS/system.log" || true
  fi
  xcrun simctl shutdown "$VALESTA_IOS" 2> /dev/null || true
  xcrun simctl delete "$VALESTA_IOS"
}
trap 'end $?' EXIT
preferences="$HOME/Library/Developer/CoreSimulator/Devices/$VALESTA_IOS/data/Library/Preferences"
mkdir -p "$preferences"
prefer() { # a file of preferences, a name, its value as plutil wants it
  [ -f "$preferences/$1.plist" ] || plutil -create binary1 "$preferences/$1.plist"
  plutil -replace "$2" "$3" "$4" "$preferences/$1.plist"
}
prefer .GlobalPreferences AppleLanguages -json '["it-IT"]'
prefer .GlobalPreferences AppleLocale -string it_IT
# The keyboard on the screen also on an iPad, that has the one of the Mac too; and not the window that explains it the first time.
prefer com.apple.Preferences AutomaticMinimizationEnabled -bool NO
prefer com.apple.keyboard.preferences AutomaticMinimizationEnabled -bool NO
prefer com.apple.keyboard.preferences DidShowContinuousPathIntroduction -bool YES
prefer com.apple.keyboard.preferences DidShowGestureKeyboardIntroduction -bool YES
# An address valesta:// from simctl: iOS would ask "Open in Valesta?", and nobody is there to answer.
/usr/libexec/PlistBuddy -c "Add :com.apple.CoreSimulator.CoreSimulatorBridge-->valesta string com.domestone.valesta" "$preferences/com.apple.launchservices.schemeapproval.plist" > /dev/null
xcrun simctl boot "$VALESTA_IOS"

if [ "${VALESTA_IOS_APP:-}" = none ]; then # the trials that need only Safari
  ONLY="${ONLY:-^web:|^safari:|^touch: (Safari|on the page of the computer)}"
elif [ -z "${VALESTA_IOS_APP:-}" ]; then
  xcodebuild build -project native/ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator \
    -destination 'generic/platform=iOS Simulator' -derivedDataPath "$out/build" ARCHS=arm64 CODE_SIGNING_ALLOWED=NO -quiet
  VALESTA_IOS_APP="$out/build/Build/Products/Debug-iphonesimulator/App.app"
fi
export VALESTA_IOS_APP
echo "built after $SECONDS s"
case " $* " in *" ios-touch."*) # a finger for the tests that ask for it
  if xcodebuild build-for-testing -project native/ios/Touch/Touch.xcodeproj -scheme Touch -sdk iphonesimulator \
    -destination 'generic/platform=iOS Simulator' -derivedDataPath "$out/build/touch" ARCHS=arm64 CODE_SIGNING_ALLOWED=NO -quiet; then
    VALESTA_TOUCH=$(ls "$out"/build/touch/Build/Products/*.xctestrun)
    export VALESTA_TOUCH
  fi ;;
esac
xcrun simctl bootstatus "$VALESTA_IOS" > /dev/null
echo "device ready after $SECONDS s"
node --test --test-force-exit --test-concurrency=1 --test-reporter=spec ${ONLY:+--test-name-pattern="$ONLY"} "${@/#/e2e/}"
