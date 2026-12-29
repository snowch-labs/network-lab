#!/bin/sh
# Host b (02:..:02) moves from leaf2 to leaf3: its cable's end in leaf2 goes into leaf3's bridge.
t() { cut -d' ' -f1 /proc/uptime; }
fdb() { ip netns exec leaf1 bridge fdb show dev vxlan10 | grep '^02:00:00:00:00:02'; }
echo "before:"; fdb
ip -n leaf2 link set host netns leaf3 name host2; ip -n leaf3 link set host2 master br10; ip -n leaf3 link set host2 up
echo "moved: $(t)"; ip netns exec b ping -c 1 -W 5 192.168.10.1 | grep -E 'bytes from|loss'
n=0; until fdb | grep -q 'dst 10.255.0.3'; do sleep 0.1; n=$((n+1)); [ $n -gt 300 ] && break; done
echo "leaf1 updated: $(t)"; fdb
ip netns exec a ping -c 2 -i 0.3 192.168.10.2 | tail -3
vtysh -N leaf1 -c "show bgp l2vpn evpn route type macip" | grep -A3 '02:00:00:00:00:02'
vtysh -N leaf3 -c "show evpn mac vni 10 mac 02:00:00:00:00:02"
vtysh -N leaf2 -c "show evpn mac vni 10 mac 02:00:00:00:00:02"
