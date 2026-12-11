#!/usr/bin/env bash
# PIXKICKER bot loop (workflow loop.yml, taken over from Fronta tools/loop.sh): every ~5 min
# comments -> players, matchday clock (locks, evening edition), IG queue, commit of the state, deploy of the web.
# Every round starts from a clean origin/main; an error never ends the loop; a push collision repeats the round.
set -u
MINUTES=${LOOP_MINUTES:-330}
END=$(( $(date +%s) + MINUTES * 60 ))
DEPLOYED=""
export REPLIED_LOG="${RUNNER_TEMP:-/tmp}/replied.txt" PUBLISHED_LOG="${RUNNER_TEMP:-/tmp}/published.txt"
export NEED_DEPLOY="${RUNNER_TEMP:-/tmp}/need-deploy" # publish.mjs: a queued file is not on the site yet -> deploy again (it may have just reached the release)
touch "$REPLIED_LOG" "$PUBLISHED_LOG"
FAILS=0

alert() { # label, title, text: one open GitHub issue per label (e-mail to the owner), closed again when it works
  [ -n "$(gh api "repos/$GITHUB_REPOSITORY/issues?labels=$1&state=open" -q '.[0].number' 2>/dev/null)" ] && return
  gh api "repos/$GITHUB_REPOSITORY/issues" -f title="$2" -f body="$3" -f "labels[]=$1" > /dev/null || true
}
resolve() {
  for n in $(gh api "repos/$GITHUB_REPOSITORY/issues?labels=$1&state=open" -q '.[].number' 2>/dev/null); do
    gh api -X PATCH "repos/$GITHUB_REPOSITORY/issues/$n" -f state=closed > /dev/null || true
  done
}

round() {
  git fetch -q origin main && git reset -q --hard origin/main || { echo "sync failed"; return 1; }
  [ "$(node -p "require('./data/loop.json').enabled")" = "true" ] || { echo "loop switched off (data/loop.json)"; return 3; }
  export IG_REPLY=$([ "$(node -p "require('./data/loop.json').reply")" = "true" ] && echo 1 || echo 0)
  node bot/poll.mjs || echo "poll failed"
  node bot/publish.mjs --due || echo "publish failed"
  git add data/state.json data/world.json data/archive marketing/queue.json
  if ! git diff --cached --quiet; then
    git commit -qm "loop: $(date -u +%FT%TZ)" || return 1
    git push -q origin HEAD:main || { echo "push collision, round repeats"; return 2; }
  fi
  [ -f "$NEED_DEPLOY" ] && { rm -f "$NEED_DEPLOY"; DEPLOYED=""; }
  if [ "$(git rev-parse HEAD)" != "$DEPLOYED" ]; then
    bash tools/build-site.sh > /dev/null || { echo "build failed"; return 1; }
    if firebase deploy --only hosting --non-interactive --project pixkicker > "${RUNNER_TEMP:-/tmp}/deploy.log" 2>&1; then
      echo "deployed $(git rev-parse --short HEAD)"; DEPLOYED=$(git rev-parse HEAD); resolve deploy-failed
    else
      grep -iE "error|quota|denied" "${RUNNER_TEMP:-/tmp}/deploy.log" | head -5
      alert deploy-failed "PIXKICKER web is not deploying" "The loop cannot deploy pixkicker.app, players see old data. See the loop run log."
      return 1
    fi
  fi
  return 0
}

while [ "$(date +%s)" -lt "$END" ]; do
  for attempt in 1 2 3; do round; rc=$?; [ $rc -ne 2 ] && break; sleep $(( attempt * 5 )); done
  [ $rc -eq 3 ] && exit 0
  if [ $rc -eq 0 ]; then FAILS=0; resolve loop-trouble; else
    FAILS=$((FAILS + 1)); echo "round failed ($FAILS in a row)"
    [ $FAILS -ge 3 ] && alert loop-trouble "PIXKICKER loop has trouble" "The last $FAILS rounds failed (comments, commit or deploy). See the loop run log."
  fi
  sleep "${LOOP_SLEEP:-300}"
done
