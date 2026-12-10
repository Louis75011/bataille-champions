#!/usr/bin/env sh
# Recompile css/tailwind.css après l'ajout de nouvelles classes Tailwind (Node requis).
set -e
cd "$(dirname "$0")/.."
printf '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n' > /tmp/champions-in.css
npx --yes tailwindcss@3 -c outils/tailwind.config.js -i /tmp/champions-in.css -o css/tailwind.css --minify
