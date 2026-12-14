#!/usr/bin/env bash
# Tests of deploy.sh, one case per argument: tests/deploy.test.sh TC7 ... TC12.
# deploy.sh runs from a temporary copy with fake gcloud and npm first on PATH. The fakes append
# one line per call to $CALLS: the tool name, then every argument, each followed by a tab.
# Exit 0: the case passed; 1: it failed (the reason on stderr).

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"
TAB=$'\t'

LANDING=gs://build-bruh-site-landing
DOCS=gs://build-bruh-site-docs

fail() { echo "FAIL: $*" >&2; if [ -f "${CALLS:-}" ]; then echo "calls recorded:" >&2; cat "$CALLS" >&2; fi; exit 1; }

setup() {
  WORK="$(mktemp -d)"
  trap 'rm -rf "$WORK"' EXIT
  CALLS="$WORK/calls.log"
  mkdir -p "$WORK/bin" "$WORK/site"

  cat >"$WORK/bin/gcloud" <<'FAKE'
#!/usr/bin/env bash
{ printf 'gcloud\t'; printf '%s\t' "$@"; printf '\n'; } >>"$CALLS"
case " $* " in *" rsync "*) [ -n "${FAKE_RSYNC_FAILS:-}" ] && exit 1 ;; esac
exit 0
FAKE
  cat >"$WORK/bin/npm" <<'FAKE'
#!/usr/bin/env bash
{ printf 'npm\t'; printf '%s\t' "$@"; printf '\n'; } >>"$CALLS"
mkdir -p landing/dist/_astro docs/dist/_astro
exit 0
FAKE
  chmod +x "$WORK/bin/gcloud" "$WORK/bin/npm"

  [ -f "$REPO/deploy.sh" ] || fail "deploy.sh does not exist"
  [ -x "$REPO/deploy.sh" ] || fail "deploy.sh is not executable"
  cp -p "$REPO/deploy.sh" "$WORK/site/deploy.sh"
  : >"$CALLS"
}

# run_deploy ARGS...: runs ./deploy.sh in the copy; sets STATUS, STDERR_TEXT.
run_deploy() {
  STATUS=0
  ( cd "$WORK/site" && PATH="$WORK/bin:$PATH" CALLS="$CALLS" FAKE_RSYNC_FAILS="${FAKE_RSYNC_FAILS:-}" \
      ./deploy.sh "$@" >"$WORK/stdout" 2>"$WORK/stderr" ) || STATUS=$?
  STDERR_TEXT="$(cat "$WORK/stderr")"
}

# calls PREFIX SUBSTRING...: the recorded calls (as "line:text") of PREFIX containing every substring.
calls() {
  local prefix=$1; shift
  local out s
  out="$(grep -n "^$prefix$TAB" "$CALLS" || true)"
  for s in "$@"; do out="$(printf '%s\n' "$out" | grep -F -- "$s" || true)"; done
  printf '%s\n' "$out" | sed '/^$/d'
}

first_line() { head -n 1 | cut -d: -f1; }

assert_status() { [ "$STATUS" -eq "$1" ] || fail "expected exit $1, got $STATUS (stderr: $STDERR_TEXT)"; }

# npm built the project: a call with "build" naming it, and none naming the other one.
assert_npm_builds() {
  local project=$1 other=$2
  [ -n "$(calls npm build "$project")" ] || fail "npm did not build $project"
  [ -z "$(calls npm build "$other")" ] || fail "npm built $other"
}

# gcloud synced the project's dist to its bucket, recursive and deleting stale objects.
assert_synced() {
  local project=$1 bucket=$2 line
  line="$(calls gcloud storage rsync "$bucket" --recursive --delete-unmatched-destination-objects | grep -E "$project/dist/?$TAB" || true)"
  [ -n "$line" ] || fail "no gcloud storage rsync of $project/dist to $bucket with --recursive --delete-unmatched-destination-objects"
}

assert_not_mentioned() {
  ! grep -qF -- "$1" "$CALLS" || fail "a call names $1"
}

tc7() {
  setup; run_deploy landing; assert_status 0
  assert_npm_builds landing docs
  assert_synced landing $LANDING
  assert_not_mentioned build-bruh-site-docs
}

tc8() {
  setup; run_deploy docs; assert_status 0
  assert_npm_builds docs landing
  assert_synced docs $DOCS
  assert_not_mentioned build-bruh-site-landing
}

tc9() {
  setup; run_deploy all; assert_status 0
  [ -n "$(calls npm build)" ] || fail "npm did not build"
  assert_synced landing $LANDING
  assert_synced docs $DOCS
}

tc10() {
  setup; run_deploy landing; assert_status 0
  local rsync html astro
  rsync="$(calls gcloud storage rsync "$LANDING" | first_line)"
  [ -n "$rsync" ] || fail "no rsync of the landing bucket"
  html="$(calls gcloud "$LANDING/**.html" "public, max-age=300" | first_line)"
  [ -n "$html" ] || fail "no gcloud call setting 'public, max-age=300' on $LANDING/**.html"
  astro="$(calls gcloud "$LANDING/_astro/**" "public, max-age=31536000, immutable" | first_line)"
  [ -n "$astro" ] || fail "no gcloud call setting 'public, max-age=31536000, immutable' on $LANDING/_astro/**"
  [ "$html" -gt "$rsync" ] || fail "the **.html Cache-Control is set before the rsync"
  [ "$astro" -gt "$rsync" ] || fail "the _astro/** Cache-Control is set before the rsync"
}

tc11() {
  local args
  for args in "" "prod"; do
    setup
    # shellcheck disable=SC2086
    run_deploy $args
    assert_status 2
    [ -n "$STDERR_TEXT" ] || fail "no usage on stderr for '$args'"
    printf '%s' "$STDERR_TEXT" | grep -qi usage || fail "stderr has no usage text for '$args': $STDERR_TEXT"
    [ ! -s "$CALLS" ] || fail "gcloud or npm was called for '$args'"
    rm -rf "$WORK"; trap - EXIT
  done
}

tc12() {
  setup; FAKE_RSYNC_FAILS=1 run_deploy landing
  [ "$STATUS" -ne 0 ] || fail "deploy.sh exited 0 although the rsync failed"
  [ -n "$(calls gcloud storage rsync "$LANDING")" ] || fail "the rsync was never attempted (exit $STATUS: $STDERR_TEXT)"
  ! grep -qiF -- "cache-control" "$CALLS" || fail "headers were set after a failed rsync"
  ! grep -qF -- "max-age" "$CALLS" || fail "headers were set after a failed rsync"
}

case "${1:-}" in
  TC7) tc7 ;; TC8) tc8 ;; TC9) tc9 ;; TC10) tc10 ;; TC11) tc11 ;; TC12) tc12 ;;
  *) echo "usage: $0 TC7|TC8|TC9|TC10|TC11|TC12" >&2; exit 64 ;;
esac
