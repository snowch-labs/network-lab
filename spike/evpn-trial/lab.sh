#!/bin/sh
# lab.sh up|down  : 2 spines + 3 leaves, each a namespace with its own zebra+bgpd; hosts a (leaf1), b (leaf2), c (leaf3).
# Underlay and EVPN in one eBGP session per cable. VNI 10. Uses FRR's -N NAME: /etc/frr/NAME, /var/run/frr/NAME.
SP=${SP:-1 2}; LV=${LV:-1 2 3}; R="$(for s in $SP; do echo spine$s; done) $(for l in $LV; do echo leaf$l; done)"; H="a b c"
if [ "$1" = down ]; then
  for r in $R; do for d in bgpd zebra; do kill $(cat /var/run/frr/$r/$d.pid) 2>/dev/null; done; done; sleep 1
  for n in $R $H; do ip netns del $n 2>/dev/null; done; exit; fi
for n in $R $H; do ip netns add $n; ip -n $n link set lo up
  ip netns exec $n sysctl -qw net.ipv6.conf.all.disable_ipv6=1 net.ipv6.conf.default.disable_ipv6=1; done
for r in $R; do ip netns exec $r sysctl -qw net.ipv4.ip_forward=1; done
for s in $SP; do ip -n spine$s addr add 10.255.1.$s/32 dev lo
for l in $LV; do
  ip link add s$s netns leaf$l type veth peer name l$l netns spine$s
  ip -n leaf$l addr add 10.0.$s$l.1/31 dev s$s; ip -n spine$s addr add 10.0.$s$l.0/31 dev l$l
  ip -n leaf$l link set s$s up; ip -n spine$s link set l$l up
done; done
for l in $LV; do h=$(echo $H | cut -d' ' -f$l); L="ip -n leaf$l"
  $L addr add 10.255.0.$l/32 dev lo
  $L link add br10 type bridge
  $L link add vxlan10 type vxlan id 10 local 10.255.0.$l dstport 4789 nolearning
  $L link set vxlan10 master br10
  ip netns exec leaf$l bridge link set dev vxlan10 learning off neigh_suppress on
  ip link add eth0 netns $h type veth peer name host netns leaf$l
  $L link set host master br10
  for i in br10 vxlan10 host; do $L link set $i up; done
  ip -n $h link set eth0 address 02:00:00:00:00:0$l; ip -n $h addr add 192.168.10.$l/24 dev eth0; ip -n $h link set eth0 up
done
conf() { # NAME ASN ROUTER-ID
  mkdir -p /etc/frr/$1 /var/run/frr/$1; chown frr:frr /var/run/frr/$1; : > /etc/frr/$1/vtysh.conf
  { echo "hostname $1"; echo "router bgp $2"; echo " bgp router-id $3"; echo " no bgp ebgp-requires-policy"; echo " no bgp default ipv4-unicast"
    echo " timers bgp 3 9"
    echo " neighbor FABRIC peer-group"; echo " neighbor FABRIC advertisement-interval 0"; echo " neighbor FABRIC timers connect 5"
  } > /etc/frr/$1/bgpd.conf; echo "hostname $1" > /etc/frr/$1/zebra.conf; }
tail_() { cat >> /etc/frr/$1/bgpd.conf <<X
 address-family ipv4 unicast
  network $2/32
  neighbor FABRIC activate
  maximum-paths 2
 exit-address-family
 address-family l2vpn evpn
  neighbor FABRIC activate
$3
 exit-address-family
X
}
for s in $SP; do conf spine$s 65100 10.255.1.$s
  for l in $LV; do echo " neighbor 10.0.$s$l.1 remote-as 6500$l"; echo " neighbor 10.0.$s$l.1 peer-group FABRIC"; done >> /etc/frr/spine$s/bgpd.conf
  tail_ spine$s 10.255.1.$s ""; done
for l in $LV; do conf leaf$l 6500$l 10.255.0.$l
  for s in $SP; do echo " neighbor 10.0.$s$l.0 remote-as 65100"; echo " neighbor 10.0.$s$l.0 peer-group FABRIC"; done >> /etc/frr/leaf$l/bgpd.conf
  tail_ leaf$l 10.255.0.$l "  advertise-all-vni"; done
echo "links up: $(cut -d' ' -f1 /proc/uptime)"; free -k | sed -n 2p
for r in $R; do
  ip netns exec $r zebra -d -N $r -f /etc/frr/$r/zebra.conf --log file:/tmp/$r.log -s 1048576 -A 127.0.0.1
  ip netns exec $r bgpd -d -N $r -f /etc/frr/$r/bgpd.conf --log file:/tmp/$r.log -A 127.0.0.1
done
echo "daemons started: $(cut -d' ' -f1 /proc/uptime)"
