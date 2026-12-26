#!/bin/sh
set -eu
name=local.t3-brain.providers
dir="$HOME/Library/Application Support/T3 Brain"
plist="$HOME/Library/LaunchAgents/$name.plist"
mkdir -p "$dir" "$HOME/Library/LaunchAgents"
cp "$(dirname "$0")/providers.mjs" "$(dirname "$0")/turns.mjs" "$(dirname "$0")/thread-history.mjs" "$(dirname "$0")/history-removals.mjs" "$dir/"
node "$dir/providers.mjs"
cat > "$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>Label</key><string>$name</string>
<key>ProgramArguments</key><array><string>$(command -v node)</string><string>$dir/providers.mjs</string></array>
<key>WatchPaths</key><array><string>$HOME/.t3/userdata/settings.json</string></array>
<key>StartInterval</key><integer>10</integer>
<key>RunAtLoad</key><true/>
</dict></plist>
PLIST
launchctl bootout "gui/$(id -u)/$name" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$plist"
