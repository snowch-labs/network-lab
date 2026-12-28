# Requests per second, TLS, and the memory under load.
. /root/pbench/lib.sh
N=${1:-200}
t req-local-nginx 30 "req 80 /local"; t req-local-haproxy 30 "req 81 /local"
t req-proxied-nginx 30 "req 80"; t req-proxied-haproxy 30 "req 81"
abr() { on visitor "ab -q $3 -n $N -c $2 http://$P:$1/" | awk '/^Requests per second/ {r=$4} /^Failed/ {f=$3} /Non-2xx/ {x=$3} / 50%/ {m=$2} / 99%/ {q=$2} END {print r"/s failed="f+0" non2xx="x+0" median="m"ms 99%="q"ms"}'; }
for port in 80 81; do for c in 1 4 10; do for rep in 1 2 3; do say "ab port=$port c=$c $(abr $port $c)"; done; done; done
for port in 80 81; do for rep in 1 2; do say "ab port=$port c=4 keepalive $(abr $port 4 -k)"; done; done
( while :; do awk '/^MemAvailable/ {print $2}' /proc/meminfo; sleep 0.3; done > /tmp/avail ) & s=$!
N=400 abr 80 10 > /tmp/a; N=400 abr 81 10 > /tmp/b; kill $s
say "mem under-load least-available=$(sort -n /tmp/avail | head -1)kB nginx: $(cat /tmp/a) haproxy: $(cat /tmp/b)"
memnow after-load
