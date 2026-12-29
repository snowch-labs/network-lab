// The practice page of Part 5 (docs/practice/find-the-fault-inside-linux.md): every fault in the guest, for first-network.mjs --steps. The
// firm is built once (before), and every section starts from there. What a section proves: practice.mjs.
import data from "../../../site/practice/find-the-fault-inside-linux/practice-faults.mjs";
import { sectionsOf } from "./practice.mjs";
const OK = "1 received, 0% packet loss", LOST = /1 packets transmitted, 0 received,/, HOST = "Destination Host Unreachable";
const ping = (host, to, want = OK) => [host, `ping -c 1 ${to}`, want];
const page = (host, to, want) => [host, `timeout 20 wget -qO - ${to}`, want];
const inside = (name, command, want) => ["box", `ip netns exec ${name} ${command}`, want];
const ORDERS = ["desk-opens-orders", "workshop-opens-orders", "orders-answers-soon"], WEB = ["desk-opens-web", "guest-opens-web", "workshop-opens-web", "workshop-gets-the-prices"];
const AWAY = ["workshop-opens-orders", "workshop-opens-web", "workshop-gets-the-prices"];
const LIST = "Orders of today: two pianos.", FRONT = "We repair pianos.";
const HOST_PORT = number => new RegExp(`^(port +vlan-id *\\n)?[^]*v-orders +${number} PVID Egress Untagged`);
// The public keys of r1, and of r2 as it was last year.
const R1 = data.chips.join(" ").match(/peer (\S+) allowed/)[1], OLD = "v4PwKuT/6vWZQOmP5XOjI+gIFDU4VI/E49iVfcruCDU=";

const {look, sections: faults} = sectionsOf(data, {"web-listens": true, "web-gives-its-page": true, "eth0-20-lacks-its-prefix": false, "r2-has-its-key": true, "r2-file-has-its-key": true, "trunk-has-20": true, "eth0-20-has-its-address": true, "r1-has-a-limit": true}, {
  "end-in-web": {
    shows: [ping("desk", "10.30.10.50", HOST), inside("orders", "ip addr", /^1: lo: [^]*127\.0\.0\.1\/8(?![^]*\n\d+: )/), inside("web", "ip addr", /orders-in@[^]*web-in@|web-in@[^]*orders-in@/)],
    // The end alone, without what it loses on the way; and the address of orders in the wrong namespace.
    wrong: [{run: [["box", "ip netns exec web ip link set orders-in netns orders"]], fails: [...ORDERS, "box-address", "box-port"], slip: 0},
      {run: [["box", "ip netns exec web ip link set orders-in netns orders"], ["box", "ip netns exec orders ip addr add 10.30.10.50/24 dev orders-in"], ["box", "ip netns exec orders ip link set orders-in up"]], fails: ["workshop-opens-orders", "box-address"], slip: 0},
      // The whole mend, and the other end of the cable off.
      {run: [["box", "ip netns exec web ip link set orders-in netns orders"], ["box", "ip netns exec orders ip addr add 10.30.10.50/24 dev orders-in"], ["box", "ip netns exec orders ip link set orders-in up"],
        ["box", "ip netns exec orders ip route add default via 10.30.10.1"], ["box", "ip link set v-orders down"]], fails: [...ORDERS, "box-port"], slip: 1},
      {run: [["box", "ip netns exec web ip addr add 10.30.10.50/24 dev orders-in"]], fails: ["desk-opens-orders", "workshop-opens-orders", "box-namespace", "box-address"]}],
    // A new cable, with other names.
    other: [["box", "ip netns exec web ip link del orders-in"], ["box", "ip link add o-port type veth peer name o-end"], ["box", "ip link set o-end netns orders"], ["box", "ip link set o-port master sw up"],
      ["box", "bridge vlan add dev o-port vid 10 pvid untagged"], ["box", "ip -n orders addr add 10.30.10.50/24 dev o-end"], ["box", "ip -n orders link set o-end up"], ["box", "ip -n orders route add default via 10.30.10.1"]],
  },
  "page-on-box": {
    came: {"web-listens": false, "web-gives-its-page": false},
    shows: [ping("guest", "10.30.20.80"), page("guest", "10.30.20.80", "Connection refused"), inside("web", "ss -ltn", /^(?![^]*:80 )/), ["box", "ss -ltn", ":80 "]],
    // The page of the other container; and the address of web on box.
    wrong: [{run: [["box", "ip netns exec web httpd -h /srv/orders"]], hints: {"web-gives-its-page": false}, fails: [...WEB, "box-namespace"], slip: 0},
      // The right mend, and something else is broken: no word about the web server.
      {run: [["box", "ip netns exec web httpd -h /srv/web"], ["box", "ip link set v-web down"]], fails: [...WEB, "box-port"]},
      {run: [["box", "ip addr add 10.30.20.80/24 dev sw"]], hints: {"web-listens": false, "web-gives-its-page": false}, fails: [...WEB, "box-namespace", "box-address"]}],
    other: [["box", "pkill httpd"], ["box", "ip netns exec orders httpd -h /srv/orders"], ["box", "ip netns exec web httpd -h /srv/web"]],
  },
  "web-unplugged": {
    shows: [ping("guest", "10.30.20.80", HOST), inside("web", "ip addr", /web-in@[^\n]*,UP[^]*inet 10\.30\.20\.80\/24/), ["box", "bridge link", /^(?![^]*v-web)[^]*v-orders/]],
    wrong: [{run: [["box", "ip link set v-web master sw"]], fails: [...WEB, "box-vlan"], slip: 0},
      {run: [["box", "ip link set v-web master sw"], ["box", "bridge vlan add dev v-web vid 20"]], fails: [...WEB, "box-vlan"], slip: 0}],
    other: [["box", "ip link set v-web master sw up"], ["box", "bridge vlan add vid 20 dev v-web pvid untagged"]],
  },
  "router-port-off": {
    shows: [ping("workshop", "10.30.10.1"), ping("desk", "10.30.10.1", HOST), page("desk", "10.30.10.50", LIST), ["switch", "bridge link", /eth3@[^\n]*state disabled/]],
    // The other end of the same cable.
    wrong: [{run: [["r1", "ip link set eth0 down"], ["r1", "ip link set eth0 up"]], fails: ["desk-opens-web", ...AWAY, "switch-port"]}],
    other: [["switch", "ip link set dev eth3 master br0 up"]],
  },
  "orders-in-20": {
    shows: [ping("desk", "10.30.10.50", HOST), inside("orders", "ip addr", /orders-in@[^\n]*,UP[^]*inet 10\.30\.10\.50\/24/), ["box", "bridge link", "v-orders"], ["box", "bridge vlan", HOST_PORT(20)]],
    // Both VLANs at once; and the desk in the VLAN of the mistake.
    wrong: [{run: [["box", "bridge vlan add dev v-orders vid 10 pvid untagged"]], fails: ["box-vlan"], slip: 0},
      {run: [["switch", "bridge vlan add dev eth1 vid 20 pvid untagged"], ["switch", "bridge vlan del dev eth1 vid 10"]], fails: ["desk-opens-web", "workshop-opens-orders", "box-vlan", "switch-vlan"]}],
    other: [["box", "bridge vlan del dev v-orders vid 20"], ["box", "bridge vlan add dev v-orders vid 10 pvid untagged"]],
  },
  "trunk-short": {
    came: {"trunk-has-20": false},
    shows: [ping("guest", "10.30.20.80", HOST), ping("guest", "10.30.20.1"), ["box", "bridge vlan", /eth0 +10\n +20\n/], ["switch", "bridge vlan", /eth0 +10\neth1/]],
    wrong: [{run: [["switch", "bridge vlan add dev eth0 vid 20 pvid untagged"]], fails: [...WEB, "switch-vlan"], slip: 0},
      // The port of the guest in the VLAN that gets through.
      {run: [["switch", "bridge vlan add dev eth2 vid 10 pvid untagged"]], hints: {"trunk-has-20": false}, fails: [...WEB, "switch-vlan"]}],
    other: [["switch", "bridge vlan add vid 20 dev eth0"]],
  },
  "address-on-card": {
    came: {"eth0-20-has-its-address": false},
    shows: [page("guest", "10.30.20.80", FRONT), ping("guest", "10.30.20.1", LOST), ["r1", "ip addr", /: eth0@[^]*inet 10\.30\.20\.1\/24 scope global eth0\n/]],
    // The address twice.
    wrong: [{run: [["r1", "ip addr add 10.30.20.1/24 dev eth0.20"]], hints: {"eth0-20-has-its-address": true}, fails: ["r1-address"], either: ["desk-opens-web", "workshop-opens-web", "workshop-gets-the-prices"], slip: 0},
      {run: [["r1", "ip addr del 10.30.20.1/24 dev eth0"], ["r1", "ip addr add 10.30.20.1 dev eth0.20"]], hints: {"eth0-20-has-its-address": false, "eth0-20-lacks-its-prefix": true}, fails: ["desk-opens-web", "workshop-opens-web", "workshop-gets-the-prices", "r1-address"], slip: 1},
      // VLAN 20 without a tag on the way to r1, so that the wrong address does.
      {run: [["switch", "bridge vlan add dev eth3 vid 20 pvid untagged"]], hints: {"eth0-20-has-its-address": false}, fails: ["r1-address", "switch-vlan"]}],
    other: [["r1", "ip addr flush dev eth0"], ["r1", "ip link del eth0.20"], ["r1", "ip link add link eth0 name eth0.20 type vlan id 20"], ["r1", "ip addr add 10.30.20.1/24 dev eth0.20"], ["r1", "ip link set eth0.20 up"]],
  },
  "no-way-out": {
    shows: [page("desk", "10.30.10.50", LIST), inside("orders", "ip route", /^(?!default)/), inside("web", "ip route", "default via 10.30.20.1")],
    wrong: [{run: [["box", "ip netns exec orders ip route add 10.30.40.0/24 via 10.30.10.1"]], fails: ["box-address"], slip: 0},
      {run: [["box", "ip netns exec orders ip route add default via 10.30.10.10"]], fails: ["workshop-opens-orders", "box-address"]}],
    other: [["box", "ip -n orders route replace default via 10.30.10.1 dev orders-in"]],
  },
  "short-list": {
    shows: [page("desk", "10.30.20.80", FRONT), ["workshop", "ping -c 1 10.30.20.80", new RegExp(`From 10\\.30\\.40\\.1 icmp_seq=1 ${HOST}`)], ["r2", "ip route", "10.30.20.0/24 dev wg0"], ["r2", "wg show", /allowed ips: 10\.30\.10\.0\/24$/m]],
    wrong: [{run: [["r2", `wg set wg0 peer ${R1} allowed-ips 10.30.20.0/24`]], fails: ["workshop-opens-orders", "r2-tunnel"], slip: 0},
      {run: [["r2", `wg set wg0 peer ${R1} allowed-ips 0.0.0.0/0`]], fails: ["r2-tunnel"], slip: 1},
      {run: [["r2", `wg set wg0 peer ${R1} allowed-ips 10.30.10.0/24,10.30.20.80`]], fails: ["r2-tunnel"], slip: 1},
      // The right list, and something else is broken.
      {run: [["r2", `wg set wg0 peer ${R1} allowed-ips 10.30.10.0/24,10.30.20.0/24`], ["box", "ip link set v-orders down"]], fails: [...ORDERS, "box-port"]}],
    other: [["r2", `wg set wg0 peer ${R1} endpoint 203.0.113.1:51820 allowed-ips 10.30.20.0/24,10.30.10.0/24`]],
  },
  "last-years-key": {
    came: {"r2-has-its-key": false},
    shows: [ping("workshop", "10.30.40.1"), ping("workshop", "10.30.10.1", LOST), ping("r2", "203.0.113.1"), ["r1", "wg show", /^(?![^]*latest handshake)[^]*allowed ips/], ["r2", "wg show", /^(?![^]*(latest handshake|isGWEk))[^]*public key/]],
    // r1 takes the old key of r2, and everything opens; and the tunnel off and on, which loses its routes.
    wrong: [{run: [["r1", `wg set wg0 peer ${OLD} endpoint 203.0.113.2:51820 allowed-ips 10.30.40.0/24`]], hints: {"r2-has-its-key": false}, fails: ["r1-tunnel", "r2-tunnel"], slip: 2},
      // The right key with half of the list; and a new key in the file.
      {run: [["r2", "wg set wg0 private-key /etc/wireguard/private.key"], ["r2", `wg set wg0 peer ${R1} allowed-ips 10.30.20.0/24`]], fails: ["workshop-opens-orders", "r2-tunnel"], slip: 1},
      {run: [["r2", "wg genkey > /etc/wireguard/private.key"], ["r2", "wg set wg0 private-key /etc/wireguard/private.key"]], hints: {"r2-has-its-key": false, "r2-file-has-its-key": false}, fails: [...AWAY, "r2-tunnel"], slip: 0},
      {run: [["r2", "ip link set wg0 down"], ["r2", "ip link set wg0 up"]], hints: {"r2-has-its-key": false}, fails: [...AWAY, "r2-tunnel", "r2-address"]}],
    other: [["r2", "wg set wg0 listen-port 51820 private-key /etc/wireguard/private.key"]],
  },
  "small-bucket": {
    shows: [page("workshop", "10.30.20.80", FRONT), ping("workshop", "10.30.20.80"), ping("workshop", "-s 1200 10.30.20.80", LOST), ping("desk", "-s 1200 10.30.20.80"), ["r2", "tc qdisc show", "burst 10Kb"], ["r1", "tc qdisc show", "burst 1Kb"]],
    // No limit at all; and packets that are small enough.
    wrong: [{run: [["r1", "tc qdisc del dev eth1 root"]], hints: {"r1-has-a-limit": false}, fails: ["r1-queue"], slip: 0},
      {run: [["r1", "ip link set wg0 mtu 900"]], fails: ["r1-queue"], slip: 1},
      {run: [["r1", "tc qdisc replace dev eth1 root tbf rate 8mbit burst 10kb latency 100ms"]], fails: ["r1-queue"], slip: 1},
      // The size of the bucket in bytes: right.
      {run: [["r1", "tc qdisc replace dev eth1 root tbf rate 2mbit burst 10000 latency 100ms"]], fails: []}],
    other: [["r1", "tc qdisc del dev eth1 root"], ["r1", "tc qdisc add dev eth1 root netem rate 2mbit"]],
  },
  "orders-late": {
    shows: [["desk", "ping -c 3 10.30.10.50", /time=(6|7|8|9)\d\d ms/], page("desk", "10.30.10.50", LIST), ["box", "tc qdisc show", /^(?![^]*netem)/], inside("orders", "tc qdisc show", "netem")],
    wrong: [{run: [["box", "ip netns exec orders tc qdisc replace dev orders-in root netem delay 10ms"]], fails: ["box-queue"], slip: 0},
      // The end on box is another interface.
      {run: [["box", "tc qdisc replace dev v-orders root netem delay 0ms"]], fails: ["orders-answers-soon", "box-queue"]}],
    other: [["box", "ip netns exec orders tc qdisc replace dev orders-in root noqueue"]],
  },
});
export const before = [["lab-up practice-inside-linux", "LAB-UP practice-inside-linux"], ...look()];
export const sections = {
  ...faults,
  // Another fault after the learner has changed much: every host goes back to the plan.
  "back to the plan": [
    [["box", "ip netns add mine; ip link add a1 type veth peer name a2 netns mine; ip addr add 10.30.10.99/24 dev sw; pkill httpd; ip netns del web; ip link set eth0 mtu 1000"], ["switch", "ip link del br0; ip link add br0 type bridge"],
      ["r1", "ip link del wg0; ip link del eth0.10; sysctl -w net.ipv4.ip_forward=0; rm /etc/wireguard/private.key"], ["r2", "wg genkey > /etc/wireguard/private.key; wg set wg0 private-key /etc/wireguard/private.key; ip link set eth0 down"],
      ["workshop", "ip addr flush dev eth0; tc qdisc add dev eth0 root netem loss 100%"], ["desk", "ip link add link eth0 name eth0.20 type vlan id 20; ip addr add 10.30.20.1/24 dev eth0"], ["guest", "nft add table ip mine; nft add chain ip mine all '{ type filter hook output priority 0; policy drop; }'"]],
    ].flat().map(([host, command]) => [`on ${host} "${command.replace(/[$"`]/g, "\\$&")}"`]).concat([["sh /root/scn/practice-inside-linux/faults/as-planned.apply.sh", "applied"]], look(),
      [["on box ip netns; on box ip -o link; on desk ip -o link", /^(?![^]*(mine|a1|eth0\.20|mtu 1000))/]]),
  "rebuild": [["lab-up practice-inside-linux last-years-key", "LAB-UP practice-inside-linux last-years-key"], ...look(data.faults.find(({key}) => key === "last-years-key").bad, {"r2-has-its-key": false})],
};
