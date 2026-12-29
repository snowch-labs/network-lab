g() { curl -s --noproxy '*' -m ${T:-100} --data-binary "$1" localhost:8187/sh; }; p() { curl -s --noproxy '*' --data-binary @$1 "localhost:8187/put?$1"; }
save() { curl -s --noproxy '*' --data-binary x "localhost:8187/save?$1"; }
boot() { pkill -f 'node guestd.mjs'; while pgrep -f 'node guestd.mjs' >/dev/null; do sleep 0.5; done; sleep 1; cd "$(dirname "$0")"; nohup node guestd.mjs $1 > guestd.log 2>&1 & for i in $(seq 90); do sleep 1; grep -qE 'guest up|Error' guestd.log && break; done; cat guestd.log; }
ce() { docker exec -e BIRD=/out/bird-2.20.1/bird -e BIRDC=/out/bird-2.20.1/birdcl evpnlab sh -c "$1"; }
ps_() { curl -s --noproxy '*' --data-binary @$1 "localhost:8187/puts?$2"; }
