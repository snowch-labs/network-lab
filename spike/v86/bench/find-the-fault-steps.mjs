// The practice page of Part 2 (docs/practice/find-the-fault.md): every fault in the guest, for first-network.mjs --steps. The
// firm is built once (before), and every section starts from there. What a section proves: practice.mjs.
import data from "../../../site/practice/find-the-fault/practice-faults.mjs";
import { sectionsOf } from "./practice.mjs";
const OK = "1 received, 0% packet loss", LOST = /1 packets transmitted, 0 received,/, HOST = "Destination Host Unreachable", NET = "Destination Net Unreachable";
const ping = (host, to, want = OK) => [host, `ping -c 1 ${to}`, want];
const page = (host, want = "Welcome to the bike shop.", at = "www.bikes.test") => [host, `timeout 20 wget -qO - ${at}`, want];
const RULES = "nft -a list ruleset", number = pattern => ["r2", RULES, `sed -n 's/.*${pattern}.* handle //p'`];
const OFFICE = ["pc-opens-www", "pc-gets-the-list"], SHOP = ["till-opens-www", "till-reaches-the-office"];
const LONG = ["pc-reaches-web", "till-reaches-the-pc"];
const trace = want => ["pc", "traceroute -n -q 1 -w 2 -m 6 10.7.3.80", want];

const {look, warm, sections: faults} = sectionsOf(data, {"r2-accepts-www-late": false, "r2-rules": true, "web-rules": true, "r2-accepts-www": true, "pc-file-has-ns": true, "file-has-www": true, "file-has-the-old-address": false, "ns-answers": true, "pc-has-a-default": true}, {
  "printer-off": {
    shows: [ping("pc", "10.7.1.30", HOST), ["printer", "ip link", /eth0@if\d+: <BROADCAST,MULTICAST> /]],
    // The learner turns the pc's interface off and on: its default route is gone.
    wrong: [{run: [["pc", "ip link set eth0 down"], ["pc", "ip link set eth0 up"]], hints: {"pc-has-a-default": false}, fails: ["pc-prints", "printer-link", "pc-route", ...OFFICE, ...LONG]}],
    other: [["pc", "ip neigh flush dev eth0"], ["printer", "ip link set dev eth0 up"], ["printer", "ip addr replace 10.7.1.30/24 dev eth0"]],
  },
  "shop-off": {
    shows: [ping("till", "10.7.3.1", HOST), ping("pc", "10.7.2.2"), ping("pc", "10.7.3.80", NET), ["r2", "ip link", /eth1@if\d+: <BROADCAST,MULTICAST> /]],
    // A route in the place of the interface.
    wrong: [{run: [["r2", "ip route add 10.7.3.0/24 via 10.7.2.1"]], fails: data.faults.find(({key}) => key === "shop-off").bad}],
    other: [["r2", "ip link set eth0 up"], ["r2", "ip link set dev eth1 up"], ["till", "ip neigh flush dev eth0"]],
  },
  "printer-moved": {
    shows: [ping("pc", "10.7.1.30", HOST), ["printer", "ip addr", /eth0[^]*inet 10\.7\.1\.130\/24/]],
    wrong: [{run: [["printer", "ip addr add 10.7.1.30/24 dev eth0"]], fails: ["printer-address"], slip: 0},
      {run: [["printer", "ip addr add 10.7.1.30/32 dev eth0"], ["printer", "ip addr del 10.7.1.130/24 dev eth0"]], fails: ["printer-address", "pc-prints"]}],
    other: [["printer", "ip addr flush dev eth0"], ["printer", "ip addr add 10.7.1.30/24 dev eth0"]],
  },
  "pc-prefix": {
    shows: [["pc", "ping -c 1 10.7.3.80", new RegExp(`From 10\\.7\\.1\\.10 icmp_seq=1 ${HOST}`)], ["pc", "ip addr", /inet 10\.7\.1\.10\/16/], page("till")],
    wrong: [{run: [["pc", "ip addr del 10.7.1.10/16 dev eth0"], ["pc", "ip addr add 10.7.1.10/24 dev eth0"]], hints: {"pc-has-a-default": false}, fails: ["pc-route", ...OFFICE, ...LONG], slip: 0},
      {run: [["pc", "ip route add 10.7.3.0/24 via 10.7.1.1"]], fails: ["pc-address"], slip: 1}],
    other: [["pc", "ip addr del 10.7.1.10/16 dev eth0"], ["pc", "ip addr add 10.7.1.10/24 dev eth0"], ["pc", "ip route add default via 10.7.1.1"]],
  },
  "pc-old-entry": {
    shows: [["pc", "ping -c 1 10.7.1.30", /^(?![^]*Unreachable)[^]*0 received/], ping("ns", "10.7.1.30"), ["pc", "ip neigh", /10\.7\.1\.30 dev eth0 lladdr 5a:10:c4:3e:07:b1 PERMANENT/], ["pc", "ip neigh flush dev eth0; ip neigh show 10.7.1.30", "PERMANENT"]],
    // The printer gets another address, and the entry stays.
    wrong: [{run: [["printer", "ip addr add 10.7.1.31/24 dev eth0"]], fails: ["pc-prints", "pc-neighbour", "printer-address"]}],
    other: [["pc", "ip link set eth0 down"], ["pc", "ip link set eth0 up"], ["pc", "ip route add default via 10.7.1.1"]],
  },
  "pc-gateway": {
    shows: [trace(/^traceroute[^\n]*\n( *\d +\*\n?)+$/), ["pc", "ip route", "default via 10.7.1.53 dev eth0"], page("till")],
    wrong: [{run: [["pc", "ip route add 10.7.3.0/24 via 10.7.1.1"]], fails: ["pc-route"], slip: 0},
      {run: [["ns", "sysctl -w net.ipv4.ip_forward=1"]], fails: ["pc-route"], slip: 0}],
    other: [["pc", "ip route del default"], ["pc", "ip route add default via 10.7.1.1"]],
  },
  "no-way-back": {
    shows: [ping("r1", "10.7.3.80"), ping("pc", "10.7.3.80", LOST), ["till", "ping -c 1 10.7.1.53", new RegExp(`From 10\\.7\\.3\\.1 icmp_seq=1 ${NET}`)], ["r2", "ip route", /^(?![^]*10\.7\.1\.)/]],
    wrong: [{run: [["r2", "ip route add 10.7.1.10 via 10.7.2.1"]], fails: [...SHOP, "ns-opens-www", "r2-route"], slip: 0}],
    other: [["r2", "ip route add default via 10.7.2.1"]],
  },
  "old-route": {
    shows: [ping("pc", "10.7.3.20"), ping("pc", "10.7.3.80", "Time to live exceeded"), ["r2", "ip route", /^10\.7\.3\.80 via 10\.7\.2\.1 dev eth0/m], page("till")],
    // A route on the other router does not end the loop.
    wrong: [{run: [["r1", "ip route add 10.7.3.80 via 10.7.2.2"]], fails: [...OFFICE, "ns-opens-www", "pc-reaches-web", "r2-route"]},
      {run: [["r2", "ip route del 10.7.3.0/24"]], fails: [...OFFICE, "ns-opens-www", ...SHOP, ...LONG, "r2-route"]}],
    other: [["r2", "ip route replace 10.7.3.80 dev eth1"]],
  },
  "r1-keeps": {
    shows: [ping("pc", "10.7.1.1"), ping("pc", "10.7.2.1"), ping("pc", "10.7.2.2", LOST), ping("r1", "10.7.3.80"), ["r1", "sysctl net.ipv4.ip_forward", "net.ipv4.ip_forward = 0"]],
    wrong: [{run: [["pc", "sysctl -w net.ipv4.ip_forward=1"]], fails: [...OFFICE, "ns-opens-www", ...SHOP, ...LONG, "r1-forwarding"]}],
    other: [["r1", "sysctl -w net.ipv4.conf.all.forwarding=1"]],
  },
  "early-drop": {
    came: {"r2-rules": false},
    shows: [ping("pc", "10.7.3.80"), page("pc", /Connection timed out/, "10.7.3.80"), ["r2", RULES, /policy drop;[^\n]*\n\s*tcp dport 80 drop[^]*tcp dport 80 accept/]],
    number: number("dport 80 drop"),
    wrong: [{run: [["r2", "nft add rule ip shield transit tcp dport 80 accept"]], hints: {"r2-accepts-www-late": true, "r2-rules": false}, fails: [...OFFICE, "ns-opens-www"], slip: 1},
      {run: [["r2", "nft flush chain ip shield transit"], ["r2", "nft add rule ip shield transit ct state established,related accept"], ["r2", "nft add rule ip shield transit iifname eth1 accept"], ["r2", "nft add rule ip shield transit icmp type echo-request accept"]],
        hints: {"r2-rules": false, "r2-accepts-www": false}, fails: [...OFFICE, "ns-opens-www"], slip: 0},
      // The mend lets in too much.
      {run: [["r2", "nft insert rule ip shield transit iifname eth0 accept"]], hints: {"r2-rules": false}, fails: ["staff-page-is-closed", "ns-gets-no-staff-page"]},
      {run: [["r2", "nft delete table ip shield"]], hints: {"r2-rules": false, "r2-accepts-www": false}, fails: ["staff-page-is-closed", "ns-gets-no-staff-page", "r2-protects", "r2-lets-answers-in"], slip: 2},
      // The pc alone gets the page: ns still does not.
      {run: [["r2", "nft insert rule ip shield transit ip saddr 10.7.1.10 tcp dport 80 accept"]], hints: {"r2-rules": false}, fails: ["ns-opens-www"]}],
    other: [["r2", "nft insert rule ip shield transit tcp dport 80 accept"]],
  },
  "no-answers": {
    came: {"r2-rules": false},
    shows: [ping("till", "10.7.1.53", LOST), ping("ns", "10.7.3.20"), ["r2", RULES, /^(?![^]*established)/]],
    wrong: [{run: [["r2", "nft add rule ip shield transit iifname eth0 accept"]], hints: {"r2-rules": false}, fails: ["staff-page-is-closed", "ns-gets-no-staff-page", "r2-lets-answers-in"], slip: 0},
      // The two mends that lesson 10.3 refuses.
      {run: [["r2", "nft add rule ip shield transit ip saddr 10.7.1.53 accept"]], hints: {"r2-rules": false}, fails: ["till-reaches-the-pc", "ns-gets-no-staff-page", "r2-lets-answers-in"], slip: 1},
      {run: [["r2", "nft add rule ip shield transit udp sport 53 accept"]], hints: {"r2-rules": false}, fails: ["till-reaches-the-office", "till-reaches-the-pc", "r2-lets-answers-in"], slip: 2}],
    other: [["r2", "nft add rule ip shield transit ct state != new accept"]],
  },
  "web-is-deaf": {
    came: {"web-rules": false},
    shows: [page("pc"), ["till", "ping -c 1 -M do -s 1372 10.7.1.10", "Frag needed"], ["web", "ping -c 1 -M do -s 1372 10.7.1.10", /^(?![^]*(Frag|too long))[^]*0 received/], ["web", "nft list ruleset", /icmp type destination-unreachable drop/]],
    // Packets that fit the line do not need the message, and the rule is still there.
    wrong: [{run: [["web", "ip link set eth0 mtu 1300"]], fails: ["web-hears-routers"], hints: {"web-rules": false}, slip: 0}],
    other: [["web", "nft flush chain ip guard incoming"]],
  },
  "wrong-record": {
    came: {"file-has-www": false, "file-has-the-old-address": true},
    shows: [page("pc", "Welcome to the bike shop.", "10.7.3.80"), ["pc", "dig www.bikes.test", /www\.bikes\.test\.\s+\d+\s+IN\s+A\s+10\.7\.3\.8\n/], ["ns", "cat /etc/dnsmasq.d/names.conf", /host-record=www\.bikes\.test,10\.7\.3\.8$/]],
    wrong: [{run: [["ns", "sed -i s/10.7.3.8/10.7.3.80/ /etc/dnsmasq.d/names.conf"]], hints: {"file-has-www": true, "file-has-the-old-address": false}, fails: [...OFFICE, "till-opens-www", "ns-knows-www"], slip: 0},
      {run: [["ns", "sed -i s/10.7.3.8/10.7.3.80/ /etc/dnsmasq.d/names.conf"], ["ns", "pkill dnsmasq"]], hints: {"ns-answers": false}, fails: [...OFFICE, "till-opens-www", "ns-knows-www"], slip: 1},
      {run: [["ns", "sed -i s/10.7.3.8/10.7.3.80/ /etc/dnsmasq.d/names.conf"], ["ns", "sed -i s/10.7.3.8/10.7.3.80/ /etc/dnsmasq.d/names.conf"]], hints: {"file-has-www": false}, fails: [...OFFICE, "till-opens-www", "ns-knows-www"], slip: 3},
      // Two lines for one name: ns gives both addresses, and which one is tried is chance.
      {run: [["ns", "echo host-record=www.bikes.test,10.7.3.80 >> /etc/dnsmasq.d/names.conf"], ["ns", "pkill dnsmasq; sleep 1; dnsmasq"]], hints: {"file-has-the-old-address": true}, fails: ["ns-knows-www"], either: [...OFFICE, "till-opens-www"], slip: 2},
      {run: [["pc", "echo 10.7.3.80 www.bikes.test >> /etc/hosts"], ["till", "echo 10.7.3.80 www.bikes.test >> /etc/hosts"]], hints: {"file-has-www": false, "file-has-the-old-address": true}, fails: ["ns-knows-www"], slip: 4}],
    other: [["ns", "sed -i s/10.7.3.8/10.7.3.80/ /etc/dnsmasq.d/names.conf"], ["ns", "pkill dnsmasq; sleep 1; dnsmasq"]],
  },
  "pc-asks-r1": {
    came: {"pc-file-has-ns": false},
    shows: [page("pc", "Welcome to the bike shop.", "10.7.3.80"), page("pc", /bad address/), page("till"), ["pc", "cat /etc/resolv.conf", "nameserver 10.7.1.1"]],
    wrong: [{run: [["pc", "echo 10.7.3.80 www.bikes.test >> /etc/hosts"]], hints: {"pc-file-has-ns": false}, fails: ["pc-asks-ns"], slip: 1},
      {run: [["pc", "echo nameserver 10.7.3.80 > /etc/resolv.conf"]], hints: {"pc-file-has-ns": false}, fails: [...OFFICE, "pc-asks-ns"]},
      // r1 is still asked first.
      {run: [["pc", "echo nameserver 10.7.1.53 >> /etc/resolv.conf"]], fails: ["pc-asks-ns"], slip: 0}],
    other: [["pc", "echo search bikes.test > /etc/resolv.conf"], ["pc", "echo nameserver 10.7.1.53 >> /etc/resolv.conf"]],
  },
});
export const before = [["lab-up practice-office", "LAB-UP practice-office"], ...look()];
export const sections = {
  ...faults,
  // Another fault after the learner has changed much, and mended the fault: every host goes back to the plan.
  "back to the plan": [
    [["pc", "ip addr add 10.7.1.99/24 dev eth0; ip route add 10.7.9.0/24 via 10.7.1.30; echo 10.7.3.80 www.bikes.test >> /etc/hosts; ip link set eth0 mtu 1000"], ["r1", "nft add table ip mine; nft add chain ip mine all '{ type filter hook forward priority 0; policy drop; }'"],
      ["r2", "ip link set eth0 down; sysctl -w net.ipv4.ip_forward=0"], ["till", "ip addr flush dev eth0; echo nameserver 10.7.3.80 > /etc/resolv.conf"], ["web", "pkill httpd; ip route del default"], ["ns", "pkill dnsmasq; echo local=/test/ > /etc/dnsmasq.d/other.conf"]],
    ].flat().map(([host, command]) => [`on ${host} "${command.replace(/[$"`]/g, "\\$&")}"`]).concat([["sh /root/scn/practice-office/faults/as-planned.apply.sh", "applied"]], look(),
      [["on pc cat /etc/hosts; on pc ip -o link show eth0; on pc ip route; on ns ls /etc/dnsmasq.d", /^(?![^]*www\.bikes)[^]*mtu 1500[^]*default via 10\.7\.1\.1 dev eth0 \n10\.7\.1\.0\/24 dev eth0 [^\n]*\nfirm\.conf\s+names\.conf$/]]),
  "rebuild": [["lab-up practice-office wrong-record", "LAB-UP practice-office wrong-record"], ...look(data.faults.find(({key}) => key === "wrong-record").bad)],
};
