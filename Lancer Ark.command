#!/bin/zsh
cd "$(dirname "$0")/hub" || exit 1
exec ./node_modules/electron/dist/Electron.app/Contents/MacOS/Electron .
