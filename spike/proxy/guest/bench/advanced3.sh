# Very large sites: answers that do not pass the balancer (IPVS, direct routing), and a connection that lives on when
# the balancer is replaced. The servers and the client share the network `back`; the shared address is 10.0.2.100.
. /root/pbench/adv.sh
V=10.0.2.100
ip netns add client; ip link add v-client type veth peer name eth0 netns client; ip link set v-client netns 1; nsenter --net=/proc/1/ns/net ip link set v-client master br-back up
ip -n client addr add 10.0.2.50/24 dev eth0; ip -n client link set eth0 up; ip -n client link set lo up; sleep 2
for w in 1 2 3; do on web$w "sysctl -qw net.ipv4.conf.all.arp_ignore=1 net.ipv4.conf.all.arp_announce=2; ip addr add $V/32 dev lo"; done
director() { on $1 "ipvsadm -C; ipvsadm -A -t $V:80 -s $2 && for i in 1 2 3; do ipvsadm -a -t $V:80 -r 10.0.2.1\$i -g; done"; }
director lb1 rr; ip -n lb1 addr add $V/32 dev eth1
get() { ip netns exec client curl -s -m 5 http://$V/; }
say "direct routing: $(for i in 1 2 3 4 5 6; do get; done | awk '{print $3}' | tally)"
say "through lb1: $(on lb1 "ipvsadm -Ln --stats" | awk '/^TCP/ {print "packets in "$4", packets out "$5}')"
# one connection, a request before and after the address moves to lb2
cat > /tmp/keep.sh <<'K'
exec 3<>/dev/tcp/10.0.2.100/80
ask() { printf 'GET / HTTP/1.1\r\nHost: x\r\n\r\n' >&3; local l b=no-answer; while read -r -t 6 l <&3; do case $l in Content-Length*) n=${l#*: }; n=${n%$'\r'};; $'\r') read -r -t 6 b <&3; break;; esac; done; echo -n "$b"; }
ask; echo -n " / "; touch /tmp/moved-go; while [ ! -e /tmp/moved ]; do sleep 0.1; done; ask; echo
K
move() { # move SCHEDULER SLOPPY
  rm -f /tmp/moved /tmp/moved-go; ip -n lb2 addr del $V/32 dev eth1 2>/dev/null; director lb1 $1; director lb2 $1; on lb2 "sysctl -qw net.ipv4.vs.sloppy_tcp=$2"
  ip -n lb1 addr add $V/32 dev eth1 2>/dev/null; ip -n client neigh flush all
  ip netns exec client bash /tmp/keep.sh > /tmp/kept 2>&1 & while [ ! -e /tmp/moved-go ]; do sleep 0.1; done
  ip -n lb1 addr del $V/32 dev eth1; on lb1 "ipvsadm -C"; ip -n lb2 addr add $V/32 dev eth1; ip -n client neigh flush all; touch /tmp/moved; wait $!; cat /tmp/kept; }
for i in 1 2 3; do say "balancer replaced, in turn: $(move rr 0)"; done
for i in 1 2 3; do say "balancer replaced, same hash on both: $(move sh 1)"; done
