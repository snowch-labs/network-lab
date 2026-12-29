pkill -x bird; pkill -x bgpd; pkill -x zebra; sleep 1; for n in spine1 spine2 leaf1 leaf2 leaf3 a b c; do ip netns del $n 2>/dev/null; done; ip link del sw 2>/dev/null; sleep 1; true
