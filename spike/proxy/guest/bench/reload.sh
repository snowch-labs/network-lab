# Does a reload lose visitors, and do health checks give false alarms under load?
. /root/pbench/lib.sh
checks() { ha 'show stat' | awk -F, '$1=="web" && $2~/^web/ {printf "%s failed-checks=%s downs=%s  ", $2, $22, $23}'; }
say "checks before: $(checks)"
for port in 80 81; do
  on visitor "ab -q -n 800 -c 4 http://$P:$port/" > /tmp/ab & w=$!; sleep 1.5
  for i in 1 2; do [ $port = 80 ] && on proxy nginx -s reload || on proxy 'haproxy -f /etc/haproxy/haproxy.cfg -x /run/haproxy.sock -sf $(cat /run/haproxy.pid)'; sleep 0.7; done
  kill -0 $w 2>/dev/null && still=yes || still=no; wait $w
  say "reload-under-load port=$port load-still-ran=$still $(grep -E '^(Complete|Failed|Non-2xx|Requests per)' /tmp/ab | tr -s ' \n' ' ')"
done
on visitor "ab -q -t 15 -n 100000 -c 10 http://$P:81/" | grep -E '^(Complete|Failed|Non-2xx|Requests per)' | tr -s ' \n' ' ' > /tmp/ab; say "load 15 s c=10: $(cat /tmp/ab)"
say "checks after (since the last reload): $(checks)"
