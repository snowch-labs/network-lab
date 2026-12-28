# Load balancing, part 2: DNS, a second balancer that takes over, and balancing in the kernel.
. /root/pbench/lib.sh
who() { local i; for ((i = 0; i < $2; i++)); do req $1 2>/dev/null; [ $CODE = 200 ] && echo ${BODY##* } || echo $CODE; done | sort | uniq -c | awk '{printf "%s x%s  ", $2, $1}'; }
on dns "dnsmasq --no-resolv --no-hosts --addn-hosts=/etc/shop.hosts --local-ttl=5 --user=root --pid-file=/run/dnsmasq.pid"
# names: .1 and .2 are balancers, and nobody has .3
say "dns: $(on visitor "for i in 1 2 3 4 5 6; do curl -s -o /dev/null -w '%{remote_ip}/%{time_total} ' http://shop.example/; done")"
say "dns order, from the name server: $(on visitor "for i in 1 2 3; do busybox nslookup shop.example 10.0.1.53 | awk '/^Address/ && !/:53/ {printf \"%s \", \$NF}'; echo -n '| '; done")"
# VRRP
for n in 1 2; do on lb$n "keepalived -f /etc/vrrp.conf -p /run/ka.pid -r /run/vrrp.pid -c /run/ck.pid"; done
holder() { for n in 1 2; do ip -n lb$n -4 addr show dev eth0 | grep -q 10.0.1.100 && echo -n "lb$n "; done; }
until [ -n "$(holder)" ]; do sleep 0.2; done; sleep 5; say "vrrp holder: $(holder)"; memnow with-keepalived-and-dns
P=10.0.1.100
move() { # move NAME HOST-THAT-SHOULD-GET-IT COMMAND: how long until it holds the address and answers
  local a h; us; a=$REPLY; eval "$3"; until [ "$(holder)" = "$2 " ]; do sleep 0.05; us; [ $((REPLY - a)) -gt 20000000 ] && break; done; us; h=$(((REPLY - a) / 1000)); until req 80 2>/dev/null; [ $CODE = 200 ]; do sleep 0.05; us; [ $((REPLY - a)) -gt 25000000 ] && break; done
  us; say "vrrp $1: held by $(holder)after $h ms, answers after $(((REPLY - a) / 1000)) ms ($CODE)"; }
ka="keepalived -f /etc/vrrp.conf -p /run/ka.pid -r /run/vrrp.pid -c /run/ck.pid"
for i in 1 2; do
  move "HAProxy stops on lb1" lb2 "on lb1 'kill \$(cat /run/haproxy.pid)'"
  move "HAProxy is back" lb1 "on lb1 haproxy -f /etc/haproxy/haproxy.cfg"; sleep 2
  move "lb1's link is cut" lb2 "ip -n lb1 link set eth0 down; ip -n lb1 addr del 10.0.1.100/24 dev eth0 2>/dev/null"
  move "lb1's link is back" lb1 "ip -n lb1 link set eth0 up"; sleep 2
done
for n in 1 2; do on lb$n 'kill $(cat /run/ka.pid)'; done; sleep 1
# the kernel: IPVS, then nftables
P=10.0.1.1
say "ipvs: $(on lb1 "ipvsadm -A -t $P:90 -s rr && for i in 1 2 3; do ipvsadm -a -t $P:90 -r 10.0.2.1\$i:80 -m; done" 2>&1) $(who 90 9)"
say "ipvs source hash: $(on lb1 "ipvsadm -E -t $P:90 -s sh" 2>&1) $(who 90 6)"; on lb1 "ipvsadm -C"
say "nftables: $(on lb1 "nft add table ip svc && nft 'add chain ip svc pre { type nat hook prerouting priority -100; }' && nft 'add rule ip svc pre ip daddr $P tcp dport 91 dnat to numgen inc mod 3 map { 0 : 10.0.2.11, 1 : 10.0.2.12, 2 : 10.0.2.13 }:80'" 2>&1) $(who 91 9)"
on web2 "nginx -c /etc/web.conf -s stop" 2>/dev/null; sleep 1; say "nftables, web2 stopped (no health check): $(who 91 9)"
