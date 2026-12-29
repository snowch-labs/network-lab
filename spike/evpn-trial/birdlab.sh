#!/bin/sh
# birdlab.sh: the same network as lab.sh (2 spines, 3 leaves, hosts a b c), with one BIRD 2.20.1 per router.
B=${BIRD:-bird}; C=${BIRDC:-birdc}; SP="1 2"; LV="1 2 3"; export SP LV; R="spine1 spine2 leaf1 leaf2 leaf3"
sed '/^conf()/,$d' $(dirname $0)/lab.sh > /tmp/net.sh; sh /tmp/net.sh up
mkdir -p /etc/bird /run/bird
common() { # ROUTER-ID LOOPBACK
cat <<X
router id $1;
ipv4 table master4;
evpn table evpntab;
protocol device {}
protocol direct { ipv4; interface "lo"; }
protocol kernel { ipv4 { import none; export where source = RTS_BGP; }; merge paths on; }
template bgp fabric {
  hold time 9; keepalive time 3; connect delay time 1; connect retry time 3;
  ipv4 { import all; export where net.len = 32; };
X
}
for s in 1 2; do { common 10.255.1.$s
  echo "  evpn { import all; export all; next hop keep; gateway recursive; igp table master4; };"; echo "}"
  for l in 1 2 3; do echo "protocol bgp leaf$l from fabric { local 10.0.$s$l.0 as 65100; neighbor 10.0.$s$l.1 as 6500$l; }"; done; } > /etc/bird/spine$s.conf; done
for l in 1 2 3; do { common 10.255.0.$l
  cat <<X
  evpn { import all; export where source != RTS_BGP; next hop keep; gateway recursive; igp table master4; };
}
protocol bgp spine1 from fabric { local 10.0.1$l.1 as 6500$l; neighbor 10.0.1$l.0 as 65100; }
protocol bgp spine2 from fabric { local 10.0.2$l.1 as 6500$l; neighbor 10.0.2$l.0 as 65100; }
eth table ethtab;
protocol bridge br10 { eth { table ethtab; import where kbr_source = KBR_SRC_DYNAMIC; export all; }; bridge device "br10"; scan time 10 s; }
protocol evpn vni10 {
  eth { table ethtab; }; evpn { table evpntab; };
  rd 10.255.0.$l:10; route target (rt, 65000, 10);
  encapsulation vxlan { tunnel device "vxlan10"; router address 10.255.0.$l; };
  vni 10;
}
X
} > /etc/bird/leaf$l.conf; done
echo "links up: $(cut -d' ' -f1 /proc/uptime)"; free -k | sed -n 2p
for r in $R; do ip netns exec $r $B -c /etc/bird/$r.conf -s /run/bird/$r.ctl -P /run/bird/$r.pid || echo FAILED $r; done
echo "daemons started: $(cut -d' ' -f1 /proc/uptime)"
