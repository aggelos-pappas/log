$ErrorActionPreference = "Stop"

$Vt = $false
try { $Vt = $Host.UI.SupportsVirtualTerminal -and -not $env:NO_COLOR } catch {}
$E = [char]27
$Ok = [string][char]0x2713
$No = [string][char]0x2715
function Paint($text, $code, $fallback) {
  if ($Vt) { Write-Host -NoNewline "$E[$($code)m$text$E[0m" } elseif ($fallback) { Write-Host -NoNewline $text -ForegroundColor $fallback } else { Write-Host -NoNewline $text }
}
function Say($message) { Write-Host -NoNewline "  "; Paint ([string][char]0x2022) "38;2;42;140;255" "Cyan"; Write-Host " $message" }
function Fail($message) { Write-Host ""; Write-Host -NoNewline "  "; Paint "$No $message" "38;2;229;72;77" "Red"; Write-Host ""; Write-Host ""; exit 1 }

$Skills = if ($env:LOG_SKILLS) { $env:LOG_SKILLS } else { "" }
$SkillsOnly = $env:LOG_SKILLS_ONLY -eq "1"
$LogSite = if ($env:LOG_SITE) { $env:LOG_SITE } else { "https://log.listeningkit.com" }

function SkillDirs {
  $agents = @(".claude", ".codex", ".cursor", ".gemini", ".copilot", ".config\opencode", ".codeium\windsurf", ".roo", ".continue", ".qwen", ".config\goose")
  $dirs = foreach ($agent in $agents) { if (Test-Path (Join-Path $HOME $agent)) { Join-Path $HOME "$agent\skills" } }
  @($dirs) + (Join-Path $HOME ".agents\skills")
}

function InstallSkill($Site, $Name) {
  if ($Name -notmatch '^[a-z0-9-]+$') { Fail "not a skill name: $Name" }
  try { $Body = (Invoke-WebRequest -UseBasicParsing "$Site/.well-known/skills/$Name/SKILL.md").Content } catch { Fail "couldn't fetch the $Name skill from $Site" }
  if ($Body -is [byte[]]) { $Body = [Text.Encoding]::UTF8.GetString($Body) }
  if (-not $Body.StartsWith("---")) { Fail "$Site sent something that isn't a skill for $Name" }
  foreach ($dir in SkillDirs) {
    $target = Join-Path $dir $Name
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    [IO.File]::WriteAllText((Join-Path $target "SKILL.md"), $Body)
  }
  Say "installed the $Name skill (from $Site)"
  $line = ($Body -split "`n") | Where-Object { $_ -match '^\s*dependsOn:\s*(.+)$' } | Select-Object -First 1
  if ($line) {
    foreach ($dep in (($line -replace '^\s*dependsOn:\s*', '').Trim() -split '\s+')) {
      if ($dep) { InstallSkill ("https://" + $dep.Substring(0, $dep.LastIndexOf('/'))) $dep.Substring($dep.LastIndexOf('/') + 1) }
    }
  }
}

function InstallSkills {
  if (-not $Skills) { return }
  $names = $Skills
  if ($names -eq "all") { $names = ((Invoke-RestMethod "$LogSite/.well-known/skills/index.json").skills | ForEach-Object { $_.name }) -join "," }
  foreach ($name in ($names -split ',')) { if ($name.Trim()) { InstallSkill $LogSite $name.Trim() } }
  Say ("skills are in " + ((SkillDirs) -join ", "))
  Say "start a new agent session so it loads them"
}

if ($SkillsOnly) {
  if (-not $Skills) { Fail "LOG_SKILLS_ONLY needs LOG_SKILLS set to the skill names (or all)" }
  InstallSkills
  return
}

$LogHome = if ($env:LOG_HOME) { $env:LOG_HOME } else { Join-Path $HOME ".logCli" }
$Package = if ($env:LOG_PACKAGE) { $env:LOG_PACKAGE } else { "@listeningkit/log" }
$LogRepo = if ($env:LOG_REPO) { $env:LOG_REPO } else { "matthewdonsemail-lab/log" }
New-Item -ItemType Directory -Force -Path $LogHome | Out-Null
$LogFile = Join-Path $LogHome "install.log"
Set-Content -Path $LogFile -Value "" -Encoding UTF8
$Track = if ($env:LOG_TRACK) { $env:LOG_TRACK } else { "stable" }
if ($Track -ne "stable" -and $Track -ne "nightly") { Fail "LOG_TRACK is stable or nightly, not $Track" }

function Banner {
  Write-Host ""
  Write-Host -NoNewline "  "; Paint ([string][char]0x258D) "1;38;2;42;140;255" "Cyan"; Write-Host -NoNewline " "; Paint "log" "1" $null; Write-Host -NoNewline " "; Paint "by ListeningKit" "2" "DarkGray"; Write-Host ""
  Write-Host -NoNewline "  "; Paint "Setting up log on this computer. This takes a minute or two." "2" "DarkGray"; Write-Host ""
  Write-Host ""
}

function Step($Label, [scriptblock]$Work, [switch]$Soft) {
  $started = Get-Date
  Write-Host -NoNewline "  "; Paint ([string][char]0x25E6) "38;2;42;140;255" "Cyan"; Write-Host -NoNewline " $Label"
  Add-Content -Path $LogFile -Value "`n== $Label"
  $mark = @(Get-Content $LogFile).Count
  $previous = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  $global:LASTEXITCODE = 0
  $failed = $false
  try { & $Work *>> $LogFile; if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { $failed = $true } } catch { $_ | Out-File -Append -FilePath $LogFile; $failed = $true }
  $ErrorActionPreference = $previous
  $took = [int]((Get-Date) - $started).TotalSeconds
  Write-Host -NoNewline "`r  "
  if (-not $failed) {
    Paint $Ok "38;2;42;140;255" "Cyan"; Write-Host -NoNewline " $Label "; Paint "$($took)s" "2" "DarkGray"; Write-Host "      "
    return
  }
  Paint "$No $Label" "38;2;229;72;77" "Red"; Write-Host "      "
  @(Get-Content $LogFile) | Select-Object -Skip $mark | Select-Object -Last 15 | ForEach-Object { Write-Host -NoNewline "      "; Paint $_ "2" "DarkGray"; Write-Host "" }
  if ($Soft) { Write-Host -NoNewline "  "; Paint "The rest still works. Run log update to finish this step. Full log: $LogFile" "2" "DarkGray"; Write-Host ""; return }
  Fail "$Label didn't finish. The full log is in $LogFile"
}

function ReleaseVersion {
  if ($env:LOG_VERSION) { return $env:LOG_VERSION.TrimStart("v") }
  if ($Track -eq "nightly") { try { $next = (Invoke-RestMethod -UseBasicParsing "https://registry.npmjs.org/$Package/next").version; if ($next) { return $next } } catch {} }
  try { $tag = (Invoke-RestMethod -UseBasicParsing "https://api.github.com/repos/$LogRepo/releases/latest").tag_name; if ($tag) { return $tag.TrimStart("v") } } catch {}
  try { return (Invoke-RestMethod -UseBasicParsing "https://registry.npmjs.org/$Package/latest").version } catch { return "" }
}

Banner

if (-not (Get-Command bun -ErrorAction SilentlyContinue)) {
  Step "Installing Bun" { powershell -c "irm bun.sh/install.ps1 | iex" }
  $env:Path = "$HOME\.bun\bin;$env:Path"
}
if (-not (Get-Command bun -ErrorAction SilentlyContinue)) { Fail "Bun didn't install. Install it from https://bun.sh and run this again." }

$Version = ReleaseVersion
$Spec = if ($Version) { "$Package@$Version" } else { $Package }
$Source = if ($env:LOG_PACKAGE_SOURCE) { $env:LOG_PACKAGE_SOURCE } else { $Spec }
Step ("Installing log" + $(if ($Version) { " $Version" } else { "" })) { bun add -g $Source }
$GlobalDir = ((bun pm ls -g 2>$null | Select-Object -First 1) -replace ' node_modules .*$', '')
$Root = Join-Path $GlobalDir "node_modules\$Package"
if (-not (Test-Path (Join-Path $Root "package.json"))) {
  $BunHome = if ($env:BUN_INSTALL) { $env:BUN_INSTALL } else { Join-Path $HOME ".bun" }
  $Root = Join-Path $BunHome "install\global\node_modules\$Package"
}
if (-not (Test-Path (Join-Path $Root "package.json"))) { Fail "couldn't find $Package in Bun's global folder ($GlobalDir)" }
$Installed = (Get-Content -Raw (Join-Path $Root "package.json") | ConvertFrom-Json).version
if ($env:LOG_VERSION -and -not $env:LOG_PACKAGE_SOURCE -and $Installed -ne $env:LOG_VERSION.TrimStart("v")) { Fail "asked for $Package $($env:LOG_VERSION.TrimStart('v')) but Bun installed $Installed" }

if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
  Step "Installing uv, which manages Python" { powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex" }
  $env:Path = "$HOME\.local\bin;$env:Path"
}
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) { Fail "uv didn't install. Install it from https://docs.astral.sh/uv and run this again." }

$Venv = Join-Path $LogHome "python"
Step "Setting up Python 3.12" { uv python install 3.12; if (-not (Test-Path $Venv)) { uv venv --python 3.12 $Venv } }
$Python = Join-Path $Venv "Scripts\python.exe"

$EnvFile = Join-Path $LogHome ".env"
if (-not (Test-Path $EnvFile)) { New-Item -ItemType File -Path $EnvFile | Out-Null }
$Current = Get-Content $EnvFile -ErrorAction SilentlyContinue
if (-not ($Current -match '^LOG_PYTHON=')) { Add-Content $EnvFile "LOG_PYTHON=$Python" }

$PostInstall = Join-Path $Root "scripts\update\postInstall.ts"
$env:LOG_PYTHON = $Python
Step "Adding the engines, skills and local models" { & bun $PostInstall } -Soft
if ($env:LOG_TRACK) {
  $env:LOG_HOME = $LogHome
  Step "Following the $Track track" { & bun (Join-Path $Root "scripts\update\track.ts") $Track } -Soft
}
InstallSkills

Write-Host ""
Write-Host -NoNewline "  "; Paint "$Ok log $Installed is ready" "1;38;2;42;140;255" "Cyan"; Write-Host ""
Write-Host -NoNewline "  "; Paint "Settings  $EnvFile" "2" "DarkGray"; Write-Host ""
Write-Host -NoNewline "  "; Paint "Install log  $LogFile" "2" "DarkGray"; Write-Host ""
if (-not (Get-Command log -ErrorAction SilentlyContinue)) { Write-Host -NoNewline "  "; Paint "Open a new terminal so the log command is found." "2" "DarkGray"; Write-Host "" }

$BunHome = if ($env:BUN_INSTALL) { $env:BUN_INSTALL } else { Join-Path $HOME ".bun" }
$LogBin = if (Get-Command log -ErrorAction SilentlyContinue) { (Get-Command log).Source } else { Join-Path $BunHome "bin\log.exe" }
Write-Host ""
if ($env:LOG_SETUP -ne "0" -and (Test-Path $LogBin) -and [Environment]::UserInteractive -and -not [Console]::IsInputRedirected) {
  Write-Host -NoNewline "  "; Paint "Next, pick your platforms and sign them in." "1" $null; Write-Host ""; Write-Host ""
  & $LogBin launch --setup
  if ($LASTEXITCODE -ne 0) { Write-Host ""; Write-Host "  Setup stopped. Run log launch --setup any time to finish it." }
} else {
  Write-Host "  Next: run log launch --setup to pick your platforms and sign them in."
  Write-Host ""
}
Say "installed log $Installed"
