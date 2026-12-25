#!/usr/bin/env bash
# Updates the live site, and puts the old version back when the new one doesn't work.
# GitHub Actions runs it after every push to main (.github/workflows/deploy.yml). By hand, on the server:
#
#   bash ~/tweenly/infra/deploy.sh
#
# 1. builds the new version while the old one keeps running; a failed build changes nothing
# 2. waits up to 10 minutes for videos in progress
# 3. switches, then opens the real site; if that fails, the previous images and code come back
#
# Neon is not rolled back: columns and tables a new version added stay.

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STATE="$HOME/tweenly-deploy"
SERVICES="media-service job-service backend frontend"

say() { echo "[deploy] $*"; }
die() { say "FAILED: $*"; exit 1; }
compose() { docker compose -f infra/docker-compose.yml -f infra/docker-compose.prod.yml "$@"; }
image() { echo "infiniteflow-$1"; } # "name:" in docker-compose.yml + the service

# Remember what is running now, not what was built last: an earlier build may have failed halfway
save_running() {
  local service id
  for service in $SERVICES; do
    id="$(compose ps -q "$service" | head -n 1)"
    [ -n "$id" ] || return 1
    docker tag "$(docker inspect -f '{{.Image}}' "$id")" "$(image "$service"):rollback" || return 1
  done
}

restore() {
  local service
  git reset -q --keep "$OLD" || say "could not restore the old code, only the old images"
  [ "$HAVE_OLD" = yes ] || return 0
  for service in $SERVICES; do docker tag "$(image "$service"):rollback" "$(image "$service"):latest"; done
}

videos_running() { compose top job-service 2>/dev/null | grep -q 'app\.run_chunk'; }

wait_for_videos() {
  local i
  for i in $(seq 60); do
    videos_running || return 0
    [ "$i" = 1 ] && say "waiting for a video to finish (10 minutes at most)"
    sleep 10
  done
  say "still busy, updating anyway: that video will fail"
}

# Through Caddy, nginx, the BFF and both Java services, like a visitor
site_works() {
  local domain i page ok
  domain="$(sed -n 's/^DOMAIN=//p' infra/.env | tr -d "\"' \r")"
  for i in $(seq 30); do
    ok=yes
    for page in api/health docs interpolate; do
      curl -fs -m 10 -o /dev/null --resolve "$domain:443:127.0.0.1" "https://$domain/$page" || { ok=no; break; }
    done
    [ "$ok" = yes ] && return 0
    sleep 4
  done
  say "https://$domain/$page does not work"
  return 1
}

start() {
  compose up -d --no-build --wait --wait-timeout 300 || return 1
  # Caddy only reads its file when it starts
  git diff --quiet "$OLD" "$NEW" -- infra/Caddyfile || compose restart caddy || return 1
  site_works
}

run() {
  local service
  cd "$REPO" || exit 1
  exec 9>"$STATE/lock"
  flock -w 3600 9 || die "another update is still running"

  OLD="$(git rev-parse HEAD)"
  git fetch -q origin main || die "could not reach GitHub"
  NEW="${1:-$(git rev-parse origin/main)}"
  git merge-base --is-ancestor "$NEW" origin/main || die "$NEW is not on main"
  if [ "$NEW" != "$OLD" ] && git merge-base --is-ancestor "$NEW" "$OLD"; then
    say "the site already has a newer version"
    exit 0
  fi

  HAVE_OLD=no
  save_running && HAVE_OLD=yes
  git merge -q --ff-only "$NEW" || die "files were changed on the server itself; nothing was updated"

  # One at a time: building everything at once can use up the memory the live site needs
  for service in $SERVICES; do
    say "building $service"
    compose build "$service" || { restore; die "$service did not build. The old version is still running"; }
  done

  wait_for_videos
  say "switching to $(git log -1 --format='%h %s')"
  if start; then
    docker image prune -f >/dev/null
    docker builder prune -f --filter until=168h >/dev/null
    say "LIVE: $(git log -1 --format=%h)"
    exit 0
  fi

  # Kept on the server: GitHub's logs are public for a public repo, and these can contain visitors' emails
  compose logs --tail=200 >"$STATE/failed.log" 2>&1
  say "the new version does not work. Its logs are on the server: $STATE/failed.log"
  [ "$HAVE_OLD" = yes ] || die "there is no older version to go back to"
  restore
  start && die "the new version did not work. The old version is back"
  die "the old version did not start either. Look at the server"
}

main() {
  mkdir -p "$STATE" && chmod 700 "$STATE" || exit 1
  if [ "$1" = --run ]; then
    run "$2"
  fi

  # The commit to deploy: sent by GitHub Actions, or nothing for the newest one
  local commit="${SSH_ORIGINAL_COMMAND:-$1}"
  if [ -n "$commit" ] && ! [[ "$commit" =~ ^[0-9a-f]{40}$ ]]; then die "not a commit id"; fi

  # On its own, so a lost connection can't stop it between the old and the new version
  local log pid
  log="$STATE/deploy-$(date +%Y%m%d-%H%M%S)-$$.log"
  : >"$log"
  setsid bash "$REPO/infra/deploy.sh" --run "$commit" >"$log" 2>&1 </dev/null &
  pid=$!
  tail -n +1 -f --pid="$pid" "$log"
  wait "$pid"
}

# Last line on purpose: bash has read the whole file before the update replaces it
main "$@"; exit $?
