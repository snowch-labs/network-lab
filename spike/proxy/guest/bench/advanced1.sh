# Measure it, and failures that spread.
. /root/pbench/adv.sh
haconf <<C
listen all
  bind :80
$S3
listen small
  bind :81
  server web1 10.0.2.11:80 maxconn 1
  server web2 10.0.2.12:80 maxconn 1
  server web3 10.0.2.13:80 maxconn 1
C
pct() { on visitor "ab -q -n $2 -c $3 http://$P:$1/" | awk '/^Requests per second/ {r=$4} /^Time per request/ && !t {t=$4} / 50%/ {a=$2} / 95%/ {b=$2} / 99%/ {c=$2} END {print r"/s mean="t"ms half="a"ms 95%="b"ms 99%="c"ms"}'; }
say "all fast: $(pct 80 200 2)"
on web3 "tc qdisc add dev eth0 root netem delay 300ms 0ms loss 0%"; say "one of three slow: $(pct 80 90 2)"; on web3 "tc qdisc del dev eth0 root"
for w in 1 2 3; do on web$w "tc qdisc add dev eth0 root netem delay 100ms"; done
for c in 1 3 6 12; do say "capacity, $c at once: $(pct 81 $((c * 8)) $c)"; done
for w in 1 2 3; do on web$w "tc qdisc del dev eth0 root"; done
# Each server can do 6 requests a second. 12 come, so 4 each: enough. Then one stops: 6 each, and the check needs some too.
cat > /tmp/cascade <<C
listen all
  bind :80
  retries 0
  option httpchk GET /
  default-server inter 500ms fall 2 rise 4
$S3
frontend limited
  bind :82
  rate-limit sessions 8
  default_backend guarded
backend guarded
  retries 0
  option httpchk GET /
  default-server inter 500ms fall 2 rise 4
$S3
C
webconf "$webhead limit_req_zone \$server_name zone=z:1m rate=6r/s; server { listen 80; server_name s; limit_req zone=z burst=2 nodelay; return 200; } }"
webconf "$webhead limit_req_zone \$server_name zone=z:1m rate=6r/s; server { listen 80; server_name s; location / { limit_req zone=z burst=2 nodelay; try_files /none @ok; } location @ok { return 200 \"hello from \$hostname\\n\"; } } }"
haconf < /tmp/cascade; sleep 3
say "cascade, three servers: $(offer 80 9 6 | tally)"
on web2 "nginx -c /etc/web.conf -s stop" 2>/dev/null
( for i in 1 2 3 4 5 6 7 8; do echo -n "[$(stat all 18)] "; sleep 1; done > /tmp/states ) & say "cascade, web2 stopped: $(offer 80 9 9 | tally)"; wait; say "states: $(cat /tmp/states)"
on web2 "nginx -c /etc/web.conf"; sleep 6
on web2 "nginx -c /etc/web.conf -s stop" 2>/dev/null; say "with a limit in front, web2 stopped: $(offer 82 9 9 | tally)"; on web2 "nginx -c /etc/web.conf"
# Retries: every server answers 503. How many requests reach the servers?
webconf "$webhead server { listen 80; return 503; } }"
haconf <<C
defaults
  mode http
  timeout connect 2s
  timeout client 30s
  timeout server 5s
listen plain
  bind :80
  server web1 10.0.2.11:80
  server web2 10.0.2.12:80
  server web3 10.0.2.13:80
listen again
  bind :81
  retry-on 503
  retries 3
  option redispatch 1
  server web1 10.0.2.11:80
  server web2 10.0.2.12:80
  server web3 10.0.2.13:80
C
lines() { local n=0 w; for w in 1 2 3; do n=$((n + $(on web$w "grep -c . /var/log/nginx/access.log"))); done; echo $n; }
for x in plain:80 retries:81; do a=$(lines); for i in 1 2 3 4 5 6 7 8 9 10; do req ${x#*:}; done; say "10 visitors, ${x%:*}: $(($(lines) - a)) requests reached the servers"; done
