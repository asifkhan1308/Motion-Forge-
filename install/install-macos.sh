#!/bin/bash
# MotionForge installer for macOS (After Effects 2022 and later, CEP panel).
#
# Double-click "Install MotionForge.command" next to this file, or run:
#   bash install-macos.sh [--uninstall] [--source DIR]
#
# What it does, for your macOS user only (no administrator password needed):
#   1. Lets After Effects load unsigned extensions (PlayerDebugMode = 1 in
#      com.adobe.CSXS.9 to com.adobe.CSXS.13). Adobe requires this for any
#      panel that is not a signed .zxp.
#   2. Copies the panel to ~/Library/Application Support/Adobe/CEP/extensions/<bundle id>,
#      replacing an older MotionForge there. Your saved presets are kept:
#      they live in a different folder.
# --uninstall removes that folder and leaves the setting alone, because other
# unsigned extensions may need it.
#
# Works from the release zip (this file next to the MotionForge-<version>
# folder) or from a clone of the repository (this file in install/).
# Written for the bash 3.2 that ships with macOS.

set -u
SHIP="CSXS manifest.json panel core host icons README.md"
NEEDED="CSXS/manifest.xml panel/index.html host/hostscript.jsx core"
CSXS_VERSIONS="9 10 11 12 13"
HERE="$(cd "$(dirname "$0")" && pwd)"
EXT_DIR="${MF_EXT_DIR:-$HOME/Library/Application Support/Adobe/CEP/extensions}"
SYSTEM_EXT_DIR="/Library/Application Support/Adobe/CEP/extensions"
UNINSTALL=0
SOURCE=""

say() { printf '%s\n' "$*"; }
warn() { printf '\033[33m%s\033[0m\n' "$*"; }
good() { printf '\033[32m%s\033[0m\n' "$*"; }
die() { printf '\n\033[31mMotionForge setup stopped: %s\033[0m\n' "$*"; exit 1; }

while [ $# -gt 0 ]; do
  case "$1" in
    --uninstall) UNINSTALL=1 ;;
    --source) shift; SOURCE="${1:-}" ;;
    *) die "unknown option $1 (use --uninstall or --source DIR)" ;;
  esac
  shift
done

# True when version $1 is newer than $2 (numeric parts, like 0.10.0 > 0.9.2).
version_gt() {
  local IFS=. i a b
  set -f; local x=($1) y=($2); set +f
  for i in 0 1 2 3; do
    a="${x[$i]:-0}"; b="${y[$i]:-0}"
    case "$a$b" in *[!0-9]*) a=0; b=0 ;; esac
    if [ "$a" -gt "$b" ]; then return 0; fi
    if [ "$a" -lt "$b" ]; then return 1; fi
  done
  return 1
}

is_ext() { [ -n "$1" ] && [ -f "$1/CSXS/manifest.xml" ]; }

# Reads an attribute of <ExtensionManifest> from a manifest.
manifest_attr() {
  # The tag's attributes span several lines, so join the file into one line first.
  tr '\r\n\t' '   ' < "$1/CSXS/manifest.xml" | sed -n "s/.*<ExtensionManifest[^>]*[[:space:]]$2=\"\\([^\"]*\\)\".*/\\1/p"
}

find_source() {
  if [ -n "$SOURCE" ]; then
    is_ext "$SOURCE" || die "No CSXS/manifest.xml in \"$SOURCE\"."
    (cd "$SOURCE" && pwd); return
  fi
  # Release zip: MotionForge-<version>/ sits next to this script. Newest version first.
  local best="" bestv="" d v
  for d in "$HERE"/MotionForge-*; do
    is_ext "$d" || continue
    v="${d##*/MotionForge-}"
    if [ -z "$best" ] || version_gt "$v" "$bestv"; then best="$d"; bestv="$v"; fi
  done
  if [ -n "$best" ]; then (cd "$best" && pwd); return; fi
  # Repository clone: this script is in install/, the extension is the repository root.
  if is_ext "$HERE/.."; then (cd "$HERE/.." && pwd); return; fi
  die "Could not find the MotionForge files. Double-click the zip to extract it, then run the installer from the extracted folder."
}

ae_running() { pgrep -qf "Adobe After Effects" 2>/dev/null; }

unsigned_on() { [ "$(defaults read "com.adobe.CSXS.$1" PlayerDebugMode 2>/dev/null)" = 1 ]; }

# "defaults" hands the value to cfprefsd, which saves it a moment later and shows it
# to other apps right away. Never restart cfprefsd here: that can drop the new value.
enable_unsigned() {
  local n try
  for n in $CSXS_VERSIONS; do
    for try in 1 2 3 4 5; do
      defaults write "com.adobe.CSXS.$n" PlayerDebugMode 1 || die "could not write com.adobe.CSXS.$n."
      unsigned_on "$n" && break
      sleep 1
    done
    unsigned_on "$n" || die "macOS did not keep the setting com.adobe.CSXS.$n. Run the installer again."
  done
}

other_copies() {
  local id="$1" except="$2" dir d
  for dir in "$EXT_DIR" "$SYSTEM_EXT_DIR"; do
    [ -d "$dir" ] || continue
    for d in "$dir"/*; do
      [ "$d" = "$except" ] && continue
      is_ext "$d" || continue
      [ "$(manifest_attr "$d" ExtensionBundleId)" = "$id" ] && say "$d"
    done
  done
}

install_mf() {
  local src id version name rel dest stage item count dupes
  src="$(find_source)" || exit 1
  id="$(manifest_attr "$src" ExtensionBundleId)"
  version="$(manifest_attr "$src" ExtensionBundleVersion)"
  name="$(manifest_attr "$src" ExtensionBundleName)"
  [ -n "$id" ] || die "CSXS/manifest.xml has no ExtensionBundleId."
  for rel in $NEEDED; do
    [ -e "$src/$rel" ] || die "The download is incomplete: $rel is missing from \"$src\"."
  done
  say "Installing ${name:-MotionForge} $version"
  say "  from $src"
  if ae_running; then warn "  After Effects is open. It will see the new panel after you restart it."; fi

  enable_unsigned
  say "  Allowed unsigned extensions for your user (CSXS.9 to CSXS.13)."

  dest="$EXT_DIR/$id"
  if [ -d "$dest" ] && [ "$(cd "$dest" && pwd -P)" = "$(cd "$src" && pwd -P)" ]; then
    die "This copy is already the installed one ($dest). Run the installer from the downloaded zip or your clone instead."
  fi
  stage="$dest.installing"
  mkdir -p "$EXT_DIR" || die "could not create $EXT_DIR."
  rm -rf "$stage"
  mkdir -p "$stage" || die "could not create $stage."
  for item in $SHIP; do
    if [ -e "$src/$item" ]; then cp -R "$src/$item" "$stage/" || die "could not copy $item."; fi
  done
  # Files from a downloaded zip carry a quarantine mark; clear it so nothing prompts.
  xattr -dr com.apple.quarantine "$stage" 2>/dev/null || true

  # Swap only once the new copy is complete, so a failed copy leaves the old install working.
  rm -rf "$dest" || die "could not remove the old copy at $dest. Close After Effects and run the installer again."
  mv "$stage" "$dest" || die "could not move the new copy into place."
  count="$(find "$dest" -type f | wc -l | tr -d ' ')"
  say "  Copied $count files to $dest"

  dupes="$(other_copies "$id" "$dest")"
  if [ -n "$dupes" ]; then
    warn "  Another copy of MotionForge is installed and may load instead of this one:"
    printf '%s\n' "$dupes" | sed 's/^/    /'
    warn "  Delete it unless it is your working copy of the code (under /Library, deleting needs an administrator)."
  fi
  say ""
  good "Done. Restart After Effects, then open Window > Extensions > MotionForge."
}

uninstall_mf() {
  local id="com.asifkhan.motionforge" src dest
  if src="$(find_source 2>/dev/null)"; then id="$(manifest_attr "$src" ExtensionBundleId)"; fi
  [ -n "$id" ] || id="com.asifkhan.motionforge"
  dest="$EXT_DIR/$id"
  if [ ! -d "$dest" ]; then warn "MotionForge is not installed for your user (no $dest)."; return; fi
  if ae_running; then warn "After Effects is open; close it if removal fails."; fi
  rm -rf "$dest" "$dest.installing" || die "could not remove $dest. Close After Effects and try again."
  good "Removed $dest"
  say "Your saved presets and the unsigned-extensions setting were left as they are."
}

if [ "$UNINSTALL" = 1 ]; then uninstall_mf; else install_mf; fi
