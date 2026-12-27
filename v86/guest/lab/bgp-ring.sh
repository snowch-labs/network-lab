#!/bin/sh
# Build N routers (default 6) in network namespaces, joined in a ring by veth pairs.
# Router i is AS 6500i, announces 10.<i>.0.0/24 from a dummy interface, runs BIRD (eBGP).
N=${1:-6}
t0=$(date +%s%N)
for i in $(seq 1 $N); do
  ip netns add r$i
  ip -n r$i link set lo up
  ip netns exec r$i sysctl -qw net.ipv4.ip_forward=1
  ip -n r$i link add lan type dummy
  ip -n r$i addr add 10.$i.0.1/24 dev lan
  ip -n r$i link set lan up
done
for i in $(seq 1 $N); do
  j=$(( i % N + 1 ))
  ip link add r$i-r$j netns r$i type veth peer name r$j-r$i netns r$j
  ip -n r$i addr add 172.16.$i.1/30 dev r$i-r$j
  ip -n r$j addr add 172.16.$i.2/30 dev r$j-r$i
  ip -n r$i link set r$i-r$j up
  ip -n r$j link set r$j-r$i up
done
for i in $(seq 1 $N); do
  next=$(( i % N + 1 )); prev=$(( (i + N - 2) % N + 1 ))
  d=/run/bird-r$i; mkdir -p $d
  cat > $d/bird.conf <<CONF
router id 10.$i.0.1;
log "$d/log" all;
protocol device { scan time 5; }
protocol direct { ipv4; interface "lan"; }
protocol kernel { ipv4 { export where source = RTS_BGP; }; }
template bgp peer { local as 6500$i; hold time 9; keepalive time 3; connect retry time 2; ipv4 { import all; export all; }; }
protocol bgp to_next from peer { neighbor 172.16.$i.2 as 6500$next; }
protocol bgp to_prev from peer { neighbor 172.16.$prev.1 as 6500$prev; }
CONF
  ip netns exec r$i bird -c $d/bird.conf -s $d/ctl
done
t1=$(date +%s%N)
echo "SETUP_MS=$(( (t1 - t0) / 1000000 ))"
# wait until router 1 can see every other router's LAN prefix
while [ "$(ip -n r1 route | grep -c 'proto bird')" -lt $(( N - 1 )) ]; do sleep 0.1; done
t2=$(date +%s%N)
echo "CONVERGE_MS=$(( (t2 - t1) / 1000000 ))"
ok=0; for k in 1 2 3 4 5; do ip netns exec r1 ping -I 10.1.0.1 -c1 -W1 10.$(( N / 2 + 1 )).0.1 >/dev/null && { ok=1; break; }; done
[ $ok = 1 ] && echo PING_OK || echo PING_FAIL
