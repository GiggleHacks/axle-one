#!/bin/sh
# deploy.sh v1.2 - copies dist/ to the VPS. Never touches the live data files the VPS refreshes by itself. Run from the project folder: sh tools/deploy.sh
set -e
H=root@72.62.241.93
# a full deploy takes a new version number and builds with it; naming files copies just those, as they are in dist/
if [ $# -eq 0 ]; then
  # What's new is written by hand, so a release stops until the page says something new. NONEWS=1 for one players cannot notice
  last=$(git log -1 --format=%H -E --grep='^v[0-9]+\.[0-9]+\.[0-9]+$')
  if [ -z "$NONEWS" ] && [ -n "$last" ] && git diff --quiet "$last" -- public/whats-new/index.html; then
    echo "public/whats-new/index.html has not changed since the last release. Write what is new (NONEWS=1 to skip)." >&2; exit 1
  fi
  node tools/version.mjs; node tools/build.mjs
fi
tar -C dist --exclude=data/ephem.json --exclude=data/sats.tle --exclude='*.map' -czf - "${@:-.}" | ssh -o BatchMode=yes $H 'tar -xzf - -C /var/www/galaxy --no-same-owner && chmod -R a+rX /var/www/galaxy && ls -la /var/www/galaxy/data/ephem.json /var/www/galaxy/data/sats.tle'
