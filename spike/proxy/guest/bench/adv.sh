# Sourced by the scripts for the advanced topics, on the network balance-lab.
. /root/pbench/lib.sh
haconf() { # the settings on standard input, after the part that is always the same
  { cat <<'C'
global
  stats socket /run/haproxy.sock level admin
  maxconn 256
defaults
  mode http
  timeout connect 2s
  timeout client 30s
  timeout server 5s
  timeout queue 5s
C
    cat; } > /tmp/ha.cfg
  on lb1 "cat > /etc/haproxy/haproxy.cfg" < /tmp/ha.cfg
  on lb1 "haproxy -c -q -f /etc/haproxy/haproxy.cfg; haproxy -D -f /etc/haproxy/haproxy.cfg -p /run/haproxy.pid -sf \$(pgrep -x haproxy)" 2>&1 | grep "ALERT\|WARN"; sleep 1.5; }
webconf() { for w in 1 2 3; do on web$w "cat > /etc/web.conf; nginx -c /etc/web.conf -s reload" <<< "$1" 2>/dev/null; done; sleep 1; }
webhead='user www-data; worker_processes 1; pid /run/web.pid; error_log /var/log/nginx/error.log; events { worker_connections 128; } http { access_log /var/log/nginx/access.log;'
stat() { on lb1 "echo 'show stat' | socat stdio /run/haproxy.sock" | awk -F, -v b=$1 -v f=$2 '$1==b && $2 ~ /^web/ {printf "%s=%s ", $2, $f}'; }
S3=$'  server web1 10.0.2.11:80 check\n  server web2 10.0.2.12:80 check\n  server web3 10.0.2.13:80 check'
tally() { sort | uniq -c | awk '{printf "%s x%s  ", $2, $1}'; }
# offer PORT RATE SECONDS: visitors who come at a steady rate, whatever happens to the others. Prints their results.
offer() { local i n=$(($2 * $3)) gap=$((1000 / $2)); mkfifo /tmp/f$1 2>/dev/null; exec 8<>/tmp/f$1; us; local a=$REPLY
  for ((i = 0; i < n; i++)); do ( req $1 2>/dev/null; [ $CODE = 200 ] && echo ${BODY##* } || echo $CODE ) &
    us; local left=$((a + (i + 1) * gap * 1000 - REPLY)); [ $left -gt 0 ] && read -r -t $(printf '0.%06d' $left) -u 8; done; wait; }
