#!/bin/sh
# Waits until leaf1 has both remote VTEPs in its flood list, then shows the state and does the pings and the move.
t() { cut -d' ' -f1 /proc/uptime; }
vt() { r=$1; shift; vtysh -N $r -c "$*"; }
n=0; until [ $(ip netns exec leaf1 bridge fdb show dev vxlan10 | grep -c '^00:00:00:00:00:00') = ${PEERS:-2} ]; do sleep 0.2; n=$((n+1)); [ $n -gt 600 ] && { echo NO-CONVERGENCE; break; }; done
echo "flood list complete: $(t)"
set -x
ip netns exec a ping -c 3 -i 0.3 192.168.10.2
ip netns exec a ping -c 2 -i 0.3 192.168.10.3
t
vt leaf1 show bgp l2vpn evpn summary
vt leaf1 show bgp l2vpn evpn route
vt leaf1 show evpn mac vni 10
ip netns exec leaf1 bridge fdb show dev vxlan10
free -k
