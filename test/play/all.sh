# everything, on the built game. The server tests run beside the first browser test, browsers one at a time. sh test/play/all.sh
cd "$(dirname "$0")/../.."; npm test 2>&1 | grep "^ℹ \(pass\|fail\)"; sh test/play/server.sh > /tmp/srv.txt & for k in console guns move touch; do echo "== $k"; node test/play/$k.mjs | grep -v "^ok\|^\[\["; done; wait; echo "== server"; cat /tmp/srv.txt
PORT=8971 ORIGINS='*' FAST=1 node server/mp.mjs > /dev/null 2>&1 & s=$!; sleep .6; echo "== duel"; node test/play/duel.mjs ws://127.0.0.1:8971 | grep -v "^ok"; kill $s
