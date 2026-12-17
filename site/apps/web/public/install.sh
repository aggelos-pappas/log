#!/bin/sh
set -eu

ESC=$(printf '\033')
if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  BLUE="$ESC[38;2;42;140;255m"; BOLD="$ESC[1m"; DIM="$ESC[2m"; RED="$ESC[38;2;229;72;77m"; RESET="$ESC[0m"; CLEAR="$ESC[K"; LIVE=1
else
  BLUE=""; BOLD=""; DIM=""; RED=""; RESET=""; CLEAR=""; LIVE=0
fi
case "${LC_ALL:-${LC_CTYPE:-${LANG:-}}}" in *UTF-8*|*utf8*|*UTF8*) OK="✓"; NO="✕"; DOT="•"; FRAMES="⠋ ⠙ ⠹ ⠸ ⠼ ⠴ ⠦ ⠧ ⠇ ⠏" ;; *) OK="+"; NO="x"; DOT="-"; FRAMES="- \\ | /" ;; esac

say() { printf '  %s%s%s %s\n' "$BLUE" "$DOT" "$RESET" "$1"; }
fail() { printf '\n  %s%s %s%s\n\n' "$RED" "$NO" "$1" "$RESET" >&2; exit 1; }
SKILLS="${LOG_SKILLS:-}"
SKILLS_ONLY=0
while [ $# -gt 0 ]; do
  case "$1" in
    --skills) SKILLS="${2:-}"; [ $# -gt 1 ] && shift; shift ;;
    --skills=*) SKILLS="${1#--skills=}"; shift ;;
    --skillsOnly) SKILLS_ONLY=1; shift ;;
    *) shift ;;
  esac
done
LOG_SITE="${LOG_SITE:-https://log.listeningkit.com}"

skill_dirs() {
  for pair in ".claude:.claude/skills" ".codex:.codex/skills" ".cursor:.cursor/skills" ".gemini:.gemini/skills"     ".copilot:.copilot/skills" ".config/opencode:.config/opencode/skills" ".codeium/windsurf:.codeium/windsurf/skills"     ".roo:.roo/skills" ".continue:.continue/skills" ".qwen:.qwen/skills" ".config/goose:.config/goose/skills"; do
    [ -d "$HOME/${pair%%:*}" ] && printf '%s
' "$HOME/${pair#*:}"
  done
  printf '%s
' "$HOME/.agents/skills"
}

install_one() {
  site="$1"; name="$2"
  case "$name" in *[!a-z0-9-]*|"") fail "not a skill name: $name" ;; esac
  body=$(curl -fsSL "$site/.well-known/skills/$name/SKILL.md") || fail "couldn't fetch the $name skill from $site"
  printf '%s
' "$body" | head -n 1 | grep -q '^---' || fail "$site sent something that isn't a skill for $name"
  skill_dirs | while IFS= read -r dir; do
    mkdir -p "$dir/$name"
    printf '%s
' "$body" > "$dir/$name/SKILL.md"
  done
  say "installed the $name skill (from $site)"
  printf '%s
' "$body" | sed -n 's/^ *dependsOn: *//p' | head -n 1 | tr ' ' '
' | while IFS= read -r dep; do
    [ -n "$dep" ] || continue
    dep_host="${dep%/*}"; dep_name="${dep##*/}"
    install_one "https://$dep_host" "$dep_name"
  done
}

install_skills() {
  [ -n "$SKILLS" ] || return 0
  if [ "$SKILLS" = "all" ]; then
    SKILLS=$(curl -fsSL "$LOG_SITE/.well-known/skills/index.json" | sed -n 's/^ *"name": *"\([a-z0-9-]*\)".*/\1/p' | tr '
' ',')
  fi
  for name in $(printf '%s' "$SKILLS" | tr ',' ' '); do install_one "$LOG_SITE" "$name"; done
  say "skills are in $(skill_dirs | tr '
' ' ')"
  say "start a new agent session so it loads them"
}

if [ "$SKILLS_ONLY" = 1 ]; then
  [ -n "$SKILLS" ] || fail "--skillsOnly needs --skills <names> (or --skills all)"
  install_skills
  exit 0
fi

LOG_HOME="${LOG_HOME:-$HOME/.logCli}"
PACKAGE="${LOG_PACKAGE:-@listeningkit/log}"
LOG_REPO="${LOG_REPO:-matthewdonsemail-lab/log}"
mkdir -p "$LOG_HOME"
LOG_FILE="$LOG_HOME/install.log"
: > "$LOG_FILE"

TRACK="${LOG_TRACK:-stable}"
case "$TRACK" in stable|nightly) ;; *) fail "LOG_TRACK is stable or nightly, not $TRACK" ;; esac

logo_row() {
  s=$1; out="  "
  while [ -n "$s" ]; do
    c=${s%"${s#?}"}; s=${s#?}
    case $c in
      ' ') out="$out$RESET " ;;
      a) out="$out$RESET$FG_B▄" ;;
      c) out="$out$RESET$FG_W▄" ;;
      d) out="$out$RESET$FG_B▀" ;;
      e) out="$out$RESET$FG_W▀" ;;
      B) out="$out$RESET$FG_B█" ;;
      W) out="$out$RESET$FG_W█" ;;
      f) out="$out$FG_B$BG_W▀" ;;
      g) out="$out$FG_W$BG_B▀" ;;
    esac
  done
  printf '%s%s%s\n' "$out" "$RESET" "$2"
  sleep 0.04 2>/dev/null || :
}

banner() {
  if [ "$LIVE" = 1 ] && [ "$OK" = "✓" ]; then
    FG_B="$ESC[38;2;42;140;255m"; FG_W="$ESC[38;2;255;255;255m"; BG_B="$ESC[48;2;42;140;255m"; BG_W="$ESC[48;2;255;255;255m"
    printf '\n'
  logo_row ' aBBBBBBBfBBBBBBa ' ""
  logo_row 'BBBBBBBBBWWffBBBBB' ""
  logo_row 'BBBBBBBBfWWWWfBBBB' ""
  logo_row 'BBBBBBBWWWWWWBBBBB' "   ${BOLD}log${RESET} ${DIM}by ListeningKit${RESET}"
  logo_row 'BBffWWWWWWWWWfBBBB' ""
  logo_row 'BBWWWWWWWWWWWWfBBB' "   ${DIM}Setting up log on this computer.${RESET}"
  logo_row 'BBgWWWfWggggWWWWBB' "   ${DIM}This takes a minute or two.${RESET}"
  logo_row 'BBBBggWWWWWWWWWgBB' ""
  logo_row ' dBBBBBBBggggBBBd ' ""
    printf '\n'
    return
  fi
  printf '\n  %s%s▍%s %slog%s %sby ListeningKit%s\n' "$BLUE" "$BOLD" "$RESET" "$BOLD" "$RESET" "$DIM" "$RESET"
  printf '  %sSetting up log on this computer. This takes a minute or two.%s\n\n' "$DIM" "$RESET"
}

seconds() { date +%s 2>/dev/null || echo 0; }

step() {
  label="$1"; soft="$2"; shift 2
  started=$(seconds)
  printf '\n== %s\n' "$label" >> "$LOG_FILE"
  mark=$(wc -l < "$LOG_FILE")
  "$@" >> "$LOG_FILE" 2>&1 &
  pid=$!
  if [ "$LIVE" = 1 ]; then
    while kill -0 "$pid" 2>/dev/null; do
      for frame in $FRAMES; do
        kill -0 "$pid" 2>/dev/null || break
        printf '\r  %s%s%s %s' "$BLUE" "$frame" "$RESET" "$label"
        sleep 0.1 2>/dev/null || sleep 1
      done
    done
  fi
  if wait "$pid"; then code=0; else code=$?; fi
  took=$(( $(seconds) - started ))
  if [ "$code" = 0 ]; then
    printf '\r  %s%s%s %s %s%ss%s%s\n' "$BLUE" "$OK" "$RESET" "$label" "$DIM" "$took" "$RESET" "$CLEAR"
    return 0
  fi
  printf '\r  %s%s %s%s%s\n' "$RED" "$NO" "$label" "$RESET" "$CLEAR"
  printf '%s' "$DIM"; tail -n +"$((mark + 1))" "$LOG_FILE" | tail -n 15 | sed 's/^/      /'; printf '%s' "$RESET"
  if [ "$soft" = soft ]; then
    printf '  %sThe rest still works. Run log update to finish this step. Full log: %s%s\n' "$DIM" "$LOG_FILE" "$RESET"
    return 0
  fi
  fail "$label didn't finish. The full log is in $LOG_FILE"
}

release_version() {
  if [ -n "${LOG_VERSION:-}" ]; then printf '%s' "${LOG_VERSION#v}"; return 0; fi
  if [ "$TRACK" = nightly ]; then
    next=$(curl -fsSL "https://registry.npmjs.org/$PACKAGE/next" 2>/dev/null | grep -o '"version": *"[^"]*"' | head -n 1 | cut -d '"' -f 4)
    if [ -n "$next" ]; then printf '%s' "$next"; return 0; fi
  fi
  tag=$(curl -fsSL "https://api.github.com/repos/$LOG_REPO/releases/latest" 2>/dev/null | grep -o '"tag_name": *"[^"]*"' | head -n 1 | cut -d '"' -f 4 | sed 's/^v//')
  if [ -n "$tag" ]; then printf '%s' "$tag"; return 0; fi
  curl -fsSL "https://registry.npmjs.org/$PACKAGE/latest" 2>/dev/null | grep -o '"version": *"[^"]*"' | head -n 1 | cut -d '"' -f 4
}

python_ready() {
  uv python install 3.12
  [ -d "$LOG_HOME/python" ] || uv venv --python 3.12 "$LOG_HOME/python"
}

banner

if ! command -v bun >/dev/null 2>&1; then
  step "Installing Bun" hard sh -c 'curl -fsSL https://bun.sh/install | bash'
  export BUN_INSTALL="${BUN_INSTALL:-$HOME/.bun}"
  export PATH="$BUN_INSTALL/bin:$PATH"
fi
command -v bun >/dev/null 2>&1 || fail "Bun didn't install. Install it from https://bun.sh and run this again."

VERSION=$(release_version || true)
SPEC="$PACKAGE"
[ -n "$VERSION" ] && SPEC="$PACKAGE@$VERSION"
step "Installing log${VERSION:+ $VERSION}" hard bun add -g "${LOG_PACKAGE_SOURCE:-$SPEC}"
GLOBAL_DIR=$(bun pm ls -g 2>/dev/null | head -n 1 | sed 's/ node_modules .*$//')
ROOT="$GLOBAL_DIR/node_modules/$PACKAGE"
[ -f "$ROOT/package.json" ] || ROOT="${BUN_INSTALL:-$HOME/.bun}/install/global/node_modules/$PACKAGE"
[ -f "$ROOT/package.json" ] || fail "couldn't find $PACKAGE in Bun's global folder ($GLOBAL_DIR)"
INSTALLED=$(grep -o '"version": *"[^"]*"' "$ROOT/package.json" | head -n 1 | cut -d '"' -f 4)
if [ -n "${LOG_VERSION:-}" ] && [ -z "${LOG_PACKAGE_SOURCE:-}" ] && [ "$INSTALLED" != "${LOG_VERSION#v}" ]; then fail "asked for $PACKAGE ${LOG_VERSION#v} but Bun installed $INSTALLED"; fi

if ! command -v uv >/dev/null 2>&1; then
  step "Installing uv, which manages Python" hard sh -c 'curl -LsSf https://astral.sh/uv/install.sh | sh'
  export PATH="$HOME/.local/bin:$HOME/.cargo/bin:$PATH"
fi
command -v uv >/dev/null 2>&1 || fail "uv didn't install. Install it from https://docs.astral.sh/uv and run this again."

step "Setting up Python 3.12" hard python_ready
PYTHON="$LOG_HOME/python/bin/python"
[ -x "$PYTHON" ] || PYTHON="$LOG_HOME/python/Scripts/python.exe"

ENV_FILE="$LOG_HOME/.env"
touch "$ENV_FILE"
grep -q '^LOG_PYTHON=' "$ENV_FILE" || printf 'LOG_PYTHON=%s\n' "$PYTHON" >> "$ENV_FILE"

step "Adding the engines, skills and local models" soft env LOG_PYTHON="$PYTHON" bun "$ROOT/scripts/update/postInstall.ts"
if [ -n "${LOG_TRACK:-}" ]; then step "Following the $TRACK track" soft env LOG_HOME="$LOG_HOME" bun "$ROOT/scripts/update/track.ts" "$TRACK"; fi
install_skills

printf '\n  %s%s log %s is ready%s\n' "$BLUE$BOLD" "$OK" "$INSTALLED" "$RESET"
printf '  %sSettings  %s%s\n' "$DIM" "$ENV_FILE" "$RESET"
printf '  %sInstall log  %s%s\n' "$DIM" "$LOG_FILE" "$RESET"
log --help >/dev/null 2>&1 || printf '  %sOpen a new terminal so the log command is found.%s\n' "$DIM" "$RESET"

LOG_BIN=$(command -v log 2>/dev/null || printf '%s' "${BUN_INSTALL:-$HOME/.bun}/bin/log")
if [ "${LOG_LINK:-0}" = 1 ] && [ -x "$LOG_BIN" ] && [ -r /dev/tty ] && [ -w /dev/tty ]; then
  printf '\n  %sNext, link this computer to your log account.%s\n' "$BOLD" "$RESET"
  "$LOG_BIN" runtime link </dev/tty >/dev/tty 2>&1 || printf '\n  %sLinking stopped. Run %slog runtime link%s%s any time to finish it.%s\n' "$DIM" "$RESET$BOLD" "$RESET" "$DIM" "$RESET"
elif [ "${LOG_SETUP:-1}" != 0 ] && [ -x "$LOG_BIN" ] && [ -r /dev/tty ] && [ -w /dev/tty ]; then
  printf '\n  %sNext, pick your platforms and sign them in.%s\n\n' "$BOLD" "$RESET"
  "$LOG_BIN" launch --setup </dev/tty >/dev/tty 2>&1 || printf '\n  %sSetup stopped. Run %slog launch --setup%s%s any time to finish it.%s\n' "$DIM" "$RESET$BOLD" "$RESET" "$DIM" "$RESET"
else
  printf '\n  Next: run %slog launch --setup%s to pick your platforms and sign them in.\n\n' "$BOLD" "$RESET"
fi
say "installed log $INSTALLED"
