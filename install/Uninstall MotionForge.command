#!/bin/bash
# Uninstalls MotionForge for After Effects (your macOS user only). Double-click to run.
# First time: if macOS says it cannot be opened, right-click this file and choose Open.
cd "$(dirname "$0")" || exit 1
if [ ! -f install-macos.sh ]; then
  echo "install-macos.sh is not next to this file. Extract the whole zip first, then run this again from the extracted folder."
  read -r -p "Press Return to close. " _; exit 1
fi
bash install-macos.sh --uninstall "$@"
code=$?
echo
read -r -p "Press Return to close. " _
exit $code
