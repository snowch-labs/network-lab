# Smarter choosing, HTTP/2, servers that come and go, and slow visitors on purpose.
. /root/pbench/adv.sh
haconf <<C
listen random1
  bind :80
  balance random(1)
$S3
listen random2
  bind :81
  balance random(2)
$S3
listen hash
  bind :82
  balance uri
  hash-type consistent
$S3
listen bounded
  bind :83
  balance uri
  hash-type consistent
  hash-balance-factor 125
$S3
C
load() { local v; for v in 1 2 3 4 5 6; do (us; a=$REPLY; while us; b=$REPLY; [ $((b - a)) -lt 7000000 ]; do req $1 2>/dev/null; us; echo "${BODY##* } $(((REPLY - b) / 1000))"; done) & done | awk '{n[$1]++; t+=$2} END {for (s in n) printf "%s x%s  ", s, n[s]; printf "in all %d, mean %d ms", NR, t/NR}'; }
on web3 "tc qdisc add dev eth0 root netem delay 400ms"
say "one slow server, one random: $(load 80)"; say "one slow server, better of two random: $(load 81)"
on web3 "tc qdisc del dev eth0 root"; for w in 1 2 3; do on web$w "tc qdisc add dev eth0 root netem delay 100ms"; done
say "everyone wants one page, hash: $(load 82)"; say "everyone wants one page, bounded hash: $(load 83)"
for w in 1 2 3; do on web$w "tc qdisc del dev eth0 root"; done
# Servers found by name: the name server's list changes, and HAProxy follows
on dns "echo '10.0.2.11 web.example' > /tmp/list; ip route add 10.0.2.0/24 via 10.0.1.1; dnsmasq --no-resolv --no-hosts --addn-hosts=/tmp/list --user=root --pid-file=/run/dnsmasq.pid"
haconf <<C
resolvers names
  nameserver dns 10.0.1.53:53
  hold valid 1s
  hold obsolete 1s
  hold nx 1s
  timeout resolve 1s
  timeout retry 1s
listen found
  bind :80
  server-template web 1-5 web.example:80 check inter 500ms resolvers names init-addr none
C
served() { for i in 1 2 3 4 5 6; do req 80 2>/dev/null; [ $CODE = 200 ] && echo ${BODY##* } || echo $CODE; done | tally; }
sleep 3; say "found by name, one in the list: $(served)"
us; a=$REPLY; on dns "printf '10.0.2.11 web.example\n10.0.2.12 web.example\n10.0.2.13 web.example\n' > /tmp/list; kill -HUP \$(cat /run/dnsmasq.pid)"
while us; [ $((REPLY - a)) -lt 20000000 ]; do case $(served) in *web1*web2*web3*) break;; esac; done; us; say "three in the list, all used after $(((REPLY - a) / 1000)) ms: $(served)"
us; a=$REPLY; on dns "echo '10.0.2.13 web.example' > /tmp/list; kill -HUP \$(cat /run/dnsmasq.pid)"
while us; [ $((REPLY - a)) -lt 30000000 ]; do [ "$(served)" = "web3 x6  " ] && break; done; us; say "one left in the list, only that used after $(((REPLY - a) / 1000)) ms: $(served)"
# Visitors who send their request very slowly take all the places
haconf <<C
listen open
  bind :80
  maxconn 8
$S3
listen guarded
  bind :81
  maxconn 8
  timeout http-request 2s
$S3
C
for x in no-limit:80 request-within-2s:81; do
  for i in 1 2 3 4 5 6 7 8; do ( exec 3<>/dev/tcp/$P/${x#*:}; printf 'GET / HTTP/1.1\r\n' >&3; sleep 8 ) & done; sleep 0.5; us; a=$REPLY; req ${x#*:}; us; say "eight slow visitors, ${x%:*}: the ninth got $CODE after $(((REPLY - a) / 1000)) ms"; wait; done
