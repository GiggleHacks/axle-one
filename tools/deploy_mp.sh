#!/bin/sh
# deploy_mp.sh v1.2 - bundles the multiplayer server into one file, installs it as service galaxy-mp on the VPS and restarts it. sh tools/deploy_mp.sh
set -e
H=root@72.62.241.93
npx esbuild server/mp.mjs --bundle --platform=node --format=cjs --outfile=dist-server/mp.cjs --log-level=warning
cat > dist-server/galaxy-mp.service <<'S'
[Unit]
Description=Mega Man Galaxy multiplayer (galaxy.larrywew.fun)
After=network.target
[Service]
ExecStart=/usr/bin/env node /opt/galaxy-mp/mp.cjs
Environment=PORT=8946 HOST=127.0.0.1 ORIGINS=https://galaxy.larrywew.fun
DynamicUser=yes
StateDirectory=galaxy-mp
Restart=always
RestartSec=3
MemoryMax=256M
CPUQuota=60%
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
[Install]
WantedBy=multi-user.target
S
tar -C dist-server -czf - mp.cjs galaxy-mp.service | ssh -o BatchMode=yes $H 'mkdir -p /opt/galaxy-mp && tar -xzf - -C /opt/galaxy-mp --no-same-owner && chmod 755 /opt/galaxy-mp && chmod 644 /opt/galaxy-mp/* && mv /opt/galaxy-mp/galaxy-mp.service /etc/systemd/system/ && systemctl daemon-reload && systemctl enable -q galaxy-mp && systemctl restart galaxy-mp && sleep 1 && systemctl is-active galaxy-mp && ss -ltn | grep 8946'
