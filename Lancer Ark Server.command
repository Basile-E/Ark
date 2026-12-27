#!/bin/zsh
cd "$(dirname "$0")" || exit 1
runtime=hub/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron
if [[ ! -x "$runtime" ]]; then
  echo "Electron manque dans cette copie des sources."
  echo "Télécharge l’application prête à ouvrir sur https://github.com/Basile-E/Ark/releases/latest"
  echo "Pour développer depuis les sources, installe Node.js puis exécute npm ci --prefix hub"
  exit 1
fi
exec "$runtime" server "$@"
