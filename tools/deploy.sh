#!/bin/sh
# deploy.sh v1.1 - copies dist/ to the VPS. Never touches the live data files the VPS refreshes by itself. Run from the project folder: sh tools/deploy.sh
set -e
H=root@72.62.241.93
tar -C dist --exclude=data/ephem.json --exclude=data/sats.tle --exclude='*.map' -czf - "${@:-.}" | ssh -o BatchMode=yes $H 'tar -xzf - -C /var/www/galaxy --no-same-owner && chmod -R a+rX /var/www/galaxy && ls -la /var/www/galaxy/data/ephem.json /var/www/galaxy/data/sats.tle'
