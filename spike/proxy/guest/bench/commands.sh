# How long a learner waits for each command. "on" is what the lesson's terminal uses.
. /root/pbench/lib.sh
t on-true 10 "on proxy true"
t nginx-t 10 "on proxy nginx -t"
t haproxy-c 10 "on proxy haproxy -c -f /etc/haproxy/haproxy.cfg"
t curl-nginx 10 "on visitor curl -s http://shop.example/"
t curl-haproxy 10 "on visitor curl -s http://shop.example:81/"
t socat-show-stat 5 "ha 'show stat'"
# start: from nothing to the first answer
for i in 1 2 3 4 5; do on proxy "nginx -s stop"; sleep 0.5; us; a=$REPLY; on proxy nginx; us; b=$REPLY; until req 80 2>/dev/null; [ $CODE = 200 ]; do :; done; us; s+=" $(((b - a) / 1000))/$(((REPLY - a) / 1000))"; done
say "ms nginx-start(command/answers)$s"; s=
for i in 1 2 3 4 5; do on proxy 'kill $(cat /run/haproxy.pid)'; sleep 0.5; us; a=$REPLY; on proxy haproxy -f /etc/haproxy/haproxy.cfg; us; b=$REPLY; until req 81 2>/dev/null; [ $CODE = 200 ]; do :; done; us; s+=" $(((b - a) / 1000))/$(((REPLY - a) / 1000))"; done
say "ms haproxy-start(command/answers)$s"; s=
# reload: until the new configuration answers
old=one
for i in 1 2 3 4 5 6; do new=v$i; on proxy "sed -i 's/X-Config $old/X-Config $new/' /etc/nginx/nginx.conf /etc/haproxy/haproxy.cfg"; old=$new
  us; a=$REPLY; on proxy nginx -s reload; us; b=$REPLY; until_conf 80 $new || s+=" FAIL"; us; s+=" $(((b - a) / 1000))/$(((REPLY - a) / 1000))"
  us; a=$REPLY; on proxy 'haproxy -f /etc/haproxy/haproxy.cfg -x /run/haproxy.sock -sf $(cat /run/haproxy.pid)'; us; b=$REPLY; until_conf 81 $new || h+=" FAIL"; us; h+=" $(((b - a) / 1000))/$(((REPLY - a) / 1000))"
done
say "ms nginx-reload(command/new)$s"; say "ms haproxy-reload(command/new)$h"
on proxy "sed -i 's/X-Config $old/X-Config one/' /etc/nginx/nginx.conf /etc/haproxy/haproxy.cfg; nginx -s reload"
