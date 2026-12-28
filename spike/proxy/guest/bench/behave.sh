# What a learner sees when a server fails, comes back, or is taken out.
. /root/pbench/lib.sh
# watch PORT SECONDS: one request after another; prints runs of the same answer with their times.
watch() { local a last= n=0 key from; us; a=$REPLY; while us; [ $((REPLY - a)) -lt $(($2 * 1000000)) ]; do
    from=$(((REPLY - a) / 1000)); req $1 2>/dev/null; us; local d=$(((REPLY - a) / 1000 - from)); [ $CODE = 200 ] && key=${BODY##* } || key=$CODE
    [ $d -gt 900 ] && key+="(${d}ms)"; seen+=" $from:$key"; sleep 0.1; done; }
count() { echo $seen | tr ' ' '\n' | cut -d: -f2 | sort | uniq -c | awk '{printf "%s x%s  ", $2, $1}'; }
state() { ha 'show stat' | awk -F, '$1=="web" && $2=="web2" {print $18}'; }
until_state() { while ! state | grep -q "$1"; do :; done; }
seen=; watch 81 3; say "haproxy all-up: $(count)"
# web2 stops
seen=; us; a=$REPLY; on web2 "nginx -c /etc/web.conf -s stop"; (until_state DOWN; us; echo $(((REPLY - a) / 1000)) > /tmp/down) & watch 81 8; wait
say "haproxy web2-stopped: DOWN shown after $(cat /tmp/down) ms; visitor got: $(count)"; say "detail $seen"
seen=; us; a=$REPLY; on web2 "nginx -c /etc/web.conf"; until_state UP; us; b=$REPLY; watch 81 3; say "haproxy web2-back: UP shown after $(((b - a) / 1000)) ms; then $(count)"
seen=; us; a=$REPLY; ha "set server web/web2 state drain" >/dev/null; us; b=$REPLY; watch 81 3; say "haproxy web2-drain: command $(((b - a) / 1000)) ms, state $(state); then $(count)"
ha "set server web/web2 state ready" >/dev/null
say "log $(on proxy 'grep -c . /var/log/haproxy.log; grep -E "is (DOWN|UP)" /var/log/haproxy.log | tail -2')"
# nginx: no health check of its own, but it tries the next server
seen=; watch 80 3; say "nginx all-up: $(count)"
seen=; on web2 "nginx -c /etc/web.conf -s stop"; watch 80 5; say "nginx web2-stopped: $(count)"
req 80 /one/; say "nginx one-server-stopped: $CODE"
say "nginx-errors $(on proxy 'grep -c "Connection refused" /var/log/nginx/error.log; tail -1 /var/log/nginx/error.log')"
on web2 "nginx -c /etc/web.conf"; sleep 4
# a server that accepts and never answers
on web2 'kill -STOP $(pgrep nginx)'; us; a=$REPLY; req 80 /one/; us; say "nginx one-server-silent: $CODE after $(((REPLY - a) / 1000)) ms"
(until_state DOWN; us; echo $(((REPLY - a) / 1000)) > /tmp/down) & seen=; watch 81 8; wait; say "haproxy web2-silent: DOWN shown after $(cat /tmp/down) ms; visitor got: $(count)"
on web2 'kill -CONT $(pgrep nginx)'; until_state UP
