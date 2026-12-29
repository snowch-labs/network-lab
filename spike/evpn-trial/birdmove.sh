#!/bin/sh
# birdmove.sh [stale]: host b moves from leaf2 to leaf3. stale: leaf2 still has b in its table (the port stays up), as with a virtual machine that moves.
C=${BIRDC:-birdc}; t() { cut -d' ' -f1 /proc/uptime; }
fdb() { ip netns exec leaf1 bridge fdb show dev vxlan10 | grep '^02:00:00:00:00:02'; }
echo "before:"; fdb
if [ "$1" = stale ]; then ip link add sw type bridge; ip link set sw up
  ip netns exec leaf2 ip link add stay type veth peer name up2; ip -n leaf2 link set stay up; ip -n leaf2 link set up2 up; ip -n leaf2 link set stay master br10
  ip netns exec leaf2 bridge fdb replace 02:00:00:00:00:02 dev stay master dynamic; fi
ip -n leaf2 link set host netns leaf3 name host2; ip -n leaf3 link set host2 master br10; ip -n leaf3 link set host2 up
echo "moved: $(t)"; ip netns exec b ping -c 1 -W 5 192.168.10.1 | grep -E 'from|loss'
n=0; until fdb | grep -q 'dst 10.255.0.3'; do sleep 0.1; n=$((n+1)); [ $n -gt 200 ] && { echo "NOT UPDATED"; break; }; done
echo "leaf1 updated: $(t)"; fdb
ip netns exec a ping -c 2 -i 0.3 192.168.10.2 | tail -3
for r in leaf1 leaf2 leaf3; do echo "--- $r"; $C -s /run/bird/$r.ctl "show route table evpntab where net.evpn_type = NET_EVPN_MAC" | grep -A3 '00:02 '; done
ip netns exec leaf2 bridge fdb show | grep '^02:00:00:00:00:02'
