# Load balancing, part 1: sharing by HAProxy, on the network balance-lab.
. /root/pbench/lib.sh
who() { local i; for ((i = 0; i < $2; i++)); do req $1 "$3" 2>/dev/null; [ $CODE = 200 ] && echo ${BODY##* } || echo $CODE; done | sort | uniq -c | awk '{printf "%s x%s  ", $2, $1}'; }
par() { # par PORT NUMBER: that many visitors at once, and each one's answer and time in ms
  local i; rm -f /tmp/p.*; for ((i = 0; i < $2; i++)); do (us; a=$REPLY; req $1 2>/dev/null; us; echo "$CODE ${BODY##* } $(((REPLY - a) / 1000))" > /tmp/p.$i) & done; wait
  cat /tmp/p.*; }
sock() { on lb1 "echo '$1' | socat stdio /run/haproxy.sock"; }
memnow all-eight-hosts
say "in turn: $(who 80 12)"; say "weights 3 1 1: $(who 81 10)"; say "tcp mode: $(who 85 9)"
say "hash of the path: $(for p in /a /b /c /d /a /b /c /d; do req 83 $p; echo -n "$p=${BODY##* } "; done)"
on web2 "nginx -c /etc/web.conf -s stop" 2>/dev/null; sleep 4
say "the same paths without web2: $(for p in /a /b /c /d; do req 83 $p; echo -n "$p=${BODY##* } "; done)"
on web2 "nginx -c /etc/web.conf"; sleep 4
say "cookie: $(on visitor "for i in 1 2 3 4; do curl -s -b /tmp/jar -c /tmp/jar http://$P:84/; done" | tr '\n' ' ')  without one: $(who 84 6)"
say "visitor limit of 5 in 10 s: $(who 87 8)"
on web2 "nginx -c /etc/web.conf -s stop" 2>/dev/null; say "redispatch, web2 just stopped: $(who 88 9)"; on web2 "nginx -c /etc/web.conf"; sleep 4
# a slow server: 400 ms more for web3
on web3 "tc qdisc add dev eth0 root netem delay 400ms"
for x in turn:80 fewest-connections:82; do say "one slow server, ${x%:*}, 6 visitors for 8 s: $(for v in 1 2 3 4 5 6; do (us; a=$REPLY; while us; b=$REPLY; [ $((b - a)) -lt 8000000 ]; do req ${x#*:} 2>/dev/null; us; echo "${BODY##* } $(((REPLY - b) / 1000))"; done) & done | awk '{n[$1]++; t+=$2} END {for (s in n) printf "%s x%s  ", s, n[s]; printf "in all %d, mean %d ms", NR, t/NR}')"; done
# every server slow and one request at a time: a queue
for w in 1 2; do on web$w "tc qdisc add dev eth0 root netem delay 400ms"; done
for n in 3 9 18; do say "queue, $n at once, one place on each server: $(par 86 $n | awk '{c[$1]++; if ($3>m) m=$3; if (!l || $3<l) l=$3} END {for (s in c) printf "%s x%s  ", s, c[s]; printf "%d to %d ms", l, m}')"; done
for w in 1 2 3; do on web$w "tc qdisc del dev eth0 root"; done; sleep 3
# a gradual release
say "release: $(for w in 0 10 50 100; do sock "set server turn/web3 weight $w%" >/dev/null; echo -n "[$w%] $(who 80 20) "; done)"
say "stats page: $(on visitor "curl -s http://$P/stats | wc -c") bytes"
