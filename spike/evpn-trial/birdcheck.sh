#!/bin/sh
C=${BIRDC:-birdc}; t() { cut -d' ' -f1 /proc/uptime; }; bc() { r=$1; shift; echo "--- $r: $*"; $C -s /run/bird/$r.ctl "$@"; }
n=0; until [ $(ip netns exec leaf1 bridge fdb show dev vxlan10 | grep -c '^00:00:00:00:00:00') = 2 ] && [ $(ip netns exec leaf2 bridge fdb show dev vxlan10 | grep -c '^00:00:00:00:00:00') = 2 ]; do sleep 0.2; n=$((n+1)); [ $n -gt 150 ] && { echo NO-CONVERGENCE; break; }; done
echo "flood list complete: $(t)"
ip netns exec a ping -c 3 -i 0.3 192.168.10.2 | grep -E 'from|loss'
ip netns exec a ping -c 2 -i 0.3 192.168.10.3 | grep -E 'from|loss'; sleep 1
bc leaf1 show protocols; bc leaf1 show route table evpntab; bc leaf1 show route table evpntab all where net.evpn_type = NET_EVPN_MAC; bc leaf1 show route table ethtab
echo "--- fdb leaf1"; ip netns exec leaf1 bridge fdb show dev vxlan10; ip netns exec leaf1 bridge fdb show dev host; ip -n leaf1 route
free -k
