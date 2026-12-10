<#
  MotionForge installer for Windows (After Effects 2022 and later, CEP panel).

  Double-click "Install MotionForge.cmd" next to this file, or run:
    powershell -NoProfile -ExecutionPolicy Bypass -File install-windows.ps1 [-Uninstall]

  What it does, for your Windows user only (no administrator rights needed):
    1. Lets After Effects load unsigned extensions (PlayerDebugMode = 1 under
       HKEY_CURRENT_USER\Software\Adobe\CSXS.9 to CSXS.13). Adobe requires this
       for any panel that is not a signed .zxp.
    2. Copies the panel to %APPDATA%\Adobe\CEP\extensions\<bundle id>,
       replacing an older MotionForge there. Your saved presets are kept:
       they live in a different folder.
  -Uninstall removes that folder and leaves the setting alone, because other
  unsigned extensions may need it.

  Works from the release zip (this file next to the MotionForge-<version>
  folder) or from a clone of the repository (this file in install\).
  Written for Windows PowerShell 5.1, which every Windows 10 and 11 has.
#>
[CmdletBinding()]
param(
  [switch]$Uninstall,
  # Folder that holds CSXS\manifest.xml. Found automatically when left out.
  [string]$Source
)

$ErrorActionPreference = "Stop"
$Ship = @("CSXS", "manifest.json", "panel", "core", "host", "icons", "README.md")
$Needed = @("CSXS\manifest.xml", "panel\index.html", "host\hostscript.jsx", "core")
$CsxsVersions = 9..13

function Say([string]$Text, [string]$Color = "Gray") { Write-Host $Text -ForegroundColor $Color }

function Test-ExtensionFolder([string]$Dir) {
  return [bool]($Dir -and (Test-Path -LiteralPath (Join-Path $Dir "CSXS\manifest.xml")))
}

function Find-Source {
  if ($Source) {
    if (Test-ExtensionFolder $Source) { return (Resolve-Path -LiteralPath $Source).Path }
    throw "No CSXS\manifest.xml in ""$Source""."
  }
  $here = $PSScriptRoot
  # Release zip: MotionForge-<version>\ sits next to this script. Newest version first.
  $release = Get-ChildItem -LiteralPath $here -Directory -Filter "MotionForge-*" -ErrorAction SilentlyContinue |
    Where-Object { Test-ExtensionFolder $_.FullName } |
    Sort-Object { try { [version]($_.Name -replace "^MotionForge-", "") } catch { [version]"0.0" } } -Descending |
    Select-Object -First 1
  if ($release) { return $release.FullName }
  # Repository clone: this script is in install\, the extension is the repository root.
  $parent = Split-Path -Parent $here
  if (Test-ExtensionFolder $parent) { return $parent }
  throw "Could not find the MotionForge files. Extract the whole zip first, then run the installer from the extracted folder."
}

function Read-Manifest([string]$Dir) {
  [xml]$xml = Get-Content -LiteralPath (Join-Path $Dir "CSXS\manifest.xml") -Raw
  $root = $xml.ExtensionManifest
  if (-not $root -or -not $root.ExtensionBundleId) { throw "CSXS\manifest.xml has no ExtensionBundleId." }
  return [pscustomobject]@{ Id = $root.ExtensionBundleId; Version = $root.ExtensionBundleVersion; Name = $root.ExtensionBundleName }
}

function Get-UserExtensionsDir {
  if (-not $env:APPDATA) { throw "APPDATA is not set, so the per-user extensions folder is unknown." }
  return (Join-Path $env:APPDATA "Adobe\CEP\extensions")
}

function Test-AfterEffectsRunning {
  return [bool](Get-Process -Name "AfterFX" -ErrorAction SilentlyContinue)
}

function Enable-UnsignedExtensions {
  foreach ($n in $CsxsVersions) {
    $key = "HKCU:\Software\Adobe\CSXS.$n"
    if (-not (Test-Path -LiteralPath $key)) { New-Item -Path $key -Force | Out-Null }
    New-ItemProperty -Path $key -Name "PlayerDebugMode" -Value "1" -PropertyType String -Force | Out-Null
  }
}

# Other folders holding an extension with the same id (an older manual install,
# or one for all users) clash with ours. They are reported, never deleted:
# one of them could be your working copy of the code.
function Find-OtherCopies([string]$Id, [string]$Except) {
  $dirs = @(Get-UserExtensionsDir)
  if (${env:ProgramFiles(x86)}) { $dirs += (Join-Path ${env:ProgramFiles(x86)} "Common Files\Adobe\CEP\extensions") }
  $found = @()
  foreach ($dir in $dirs) {
    if (-not (Test-Path -LiteralPath $dir)) { continue }
    foreach ($d in Get-ChildItem -LiteralPath $dir -Directory -ErrorAction SilentlyContinue) {
      if ($d.FullName -eq $Except -or -not (Test-ExtensionFolder $d.FullName)) { continue }
      try { if ((Read-Manifest $d.FullName).Id -eq $Id) { $found += $d.FullName } } catch { }
    }
  }
  return $found
}

function Remove-Folder([string]$Dir) {
  if (-not (Test-Path -LiteralPath $Dir)) { return }
  try { Remove-Item -LiteralPath $Dir -Recurse -Force }
  catch { throw "Could not remove ""$Dir"" ($($_.Exception.Message)). Close After Effects and run the installer again." }
}

function Install-MotionForge {
  $src = Find-Source
  $info = Read-Manifest $src
  foreach ($rel in $Needed) {
    if (-not (Test-Path -LiteralPath (Join-Path $src $rel))) { throw "The download is incomplete: $rel is missing from ""$src""." }
  }
  Say ("Installing {0} {1}" -f $info.Name, $info.Version) "Cyan"
  Say "  from $src"

  if (Test-AfterEffectsRunning) { Say "  After Effects is open. It will see the new panel after you restart it." "Yellow" }

  Enable-UnsignedExtensions
  Say "  Allowed unsigned extensions for your user (CSXS.$($CsxsVersions[0]) to CSXS.$($CsxsVersions[-1]))."

  $extDir = Get-UserExtensionsDir
  $dest = Join-Path $extDir $info.Id
  if ((Test-Path -LiteralPath $dest) -and (Resolve-Path -LiteralPath $src).Path -eq (Resolve-Path -LiteralPath $dest).Path) {
    throw "This copy is already the installed one ($dest). Run the installer from the downloaded zip or your clone instead."
  }
  $stage = "$dest.installing"
  New-Item -ItemType Directory -Path $extDir -Force | Out-Null
  Remove-Folder $stage
  New-Item -ItemType Directory -Path $stage -Force | Out-Null
  foreach ($item in $Ship) {
    $from = Join-Path $src $item
    if (Test-Path -LiteralPath $from) { Copy-Item -LiteralPath $from -Destination $stage -Recurse -Force }
  }
  # Files from a downloaded zip carry a "from the internet" mark; clear it so nothing prompts.
  Get-ChildItem -LiteralPath $stage -Recurse -File | ForEach-Object { try { Unblock-File -LiteralPath $_.FullName } catch { } }

  # Swap only once the new copy is complete, so a failed copy leaves the old install working.
  Remove-Folder $dest
  Rename-Item -LiteralPath $stage -NewName (Split-Path -Leaf $dest)
  $count = @(Get-ChildItem -LiteralPath $dest -Recurse -File).Count
  Say "  Copied $count files to $dest"

  $dupes = @(Find-OtherCopies $info.Id $dest)
  if ($dupes.Count) {
    Say "  Another copy of MotionForge is installed and may load instead of this one:" "Yellow"
    $dupes | ForEach-Object { Say "    $_" "Yellow" }
    Say "  Delete it unless it is your working copy of the code (under Program Files, deleting needs administrator rights)." "Yellow"
  }

  Say ""
  Say "Done. Restart After Effects, then open Window > Extensions > MotionForge." "Green"
}

function Uninstall-MotionForge {
  $id = "com.asifkhan.motionforge"
  try { $id = (Read-Manifest (Find-Source)).Id } catch { }
  $dest = Join-Path (Get-UserExtensionsDir) $id
  if (-not (Test-Path -LiteralPath $dest)) {
    Say "MotionForge is not installed for your user (no $dest)." "Yellow"
    return
  }
  if (Test-AfterEffectsRunning) { Say "After Effects is open; close it if removal fails." "Yellow" }
  Remove-Folder $dest
  Remove-Folder "$dest.installing"
  Say "Removed $dest" "Green"
  Say "Your saved presets and the unsigned-extensions setting were left as they are."
}

try {
  if ($Uninstall) { Uninstall-MotionForge } else { Install-MotionForge }
  exit 0
} catch {
  Say ""
  Say ("MotionForge setup stopped: " + $_.Exception.Message) "Red"
  exit 1
}
