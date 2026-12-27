#!/bin/zsh
cd "$(dirname "$0")" || exit 1
exec hub/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron server
