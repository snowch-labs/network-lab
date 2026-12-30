// The practice page of Part 6 (docs/practice/find-the-fault-data-centre.md): every fault in the guest, for first-network.mjs
// --steps. The fabric is built once (before), and every section starts from there. What a section proves: practice.mjs.
import data from "../../../site/practice/find-the-fault-data-centre/practice-faults.mjs";
import { sectionsOf } from "./practice.mjs";
export const tools = "bird-evpn";
const OK = "1 received, 0% packet loss", LOST = /1 packets transmitted, 0 received/;
const ping = (host, to, want = OK) => [host, `ping -c 1 -W 2 ${to}`, want], has = (host, command, want) => [host, command, want];
const PROTOCOLS = "birdc show protocols", WAYS = "ip route", ZEROS = "bridge fdb show dev vxlan20", LO = "ip addr show dev lo";
const twelve = want => ["office", "curl -s -S -K /etc/twelve 2>&1", want];
const up = (name, not) => new RegExp(`^${name} +BGP .* ${not ? "(?!.*Established)" : ".*Established"}`, "m");
const INNER = ["office-reaches-web1", "office-reaches-web2"], BOTH = ["rack1-uses-both-spines", "rack2-uses-both-spines"];
const again = host => [[host, "pkill bird; sleep 1; bird"]], read = [["leaf1", "birdc configure"], ["leaf1", "birdc restart net20"]];
const one = net => new RegExp(`^${net.replace(/\./g, "[.]")} via 10[.]7[.]1[12][.]1 dev eth1 proto bird`, "m"), two = net => new RegExp(`^${net.replace(/\./g, "[.]")} proto bird metric 32 *\\n\\s+nexthop via \\S+ dev eth\\d weight 1 *\\n\\s+nexthop via`, "m");

const bad = key => data.faults.find(fault => fault.key === key).bad, usually = {...Object.fromEntries(data.hintChecks.map(name => [name, true])), "web1-has-a-25": false};
const T = {leaf1: 6, leaf2: 7, spine2: 8};         // the places of the common slips: BIRD stopped (as in ALL), then a typed route
const {look, sections: faults} = sectionsOf(data, usually, {
  "cable-off": {
    shows: [has("leaf1", WAYS, one("10.7.2.0/24")), has("leaf2", WAYS, one("10.7.1.0/24")), has("spine2", PROTOCOLS, up("leaf1", true)), has("spine2", PROTOCOLS, up("leaf2")), has("leaf1", "ip link", /eth2@if\d+: <BROADCAST,MULTICAST> /), twelve(/^(Sun all day[^\n]*\n?){12}$/)],
    wrong: [{run: [["leaf2", "ip link set eth2 down"]], fails: [...bad("cable-off"), "leaf2-link"]},
      {run: [["leaf2", "ip route add 10.7.1.0/24 nexthop via 10.7.12.1 nexthop via 10.7.22.1"]], hints: {"leaf2-has-no-typed-route": false}, fails: bad("cable-off").filter(name => name !== "rack2-uses-both-spines"), either: ["office-gets-the-forecast"], slip: T.leaf2}],
    other: [["leaf1", "ip link set dev eth2 down"], ["leaf1", "ip link set dev eth2 up"]],
  },
  "cable-address": {
    came: {"spine2-has-the-planned-address": false, "spine2-lost-the-other-address": false},
    shows: [has("spine2", PROTOCOLS, up("leaf2", true)), has("spine2", PROTOCOLS, up("leaf1")), has("leaf2", "ip addr", "inet 10.7.22.2/24"), has("spine2", "ip addr", /inet 10\.7\.22\.11\/24 scope global eth1/), has("leaf2", WAYS, one("10.7.1.0/24"))],
    wrong: [{run: [["spine2", "ip addr add 10.7.22.1/24 dev eth1"]], hints: {"spine2-lost-the-other-address": false}, fails: ["spine2-address"], slip: 0},
      {run: [["leaf2", "sed -i s/10.7.22.1/10.7.22.11/ /etc/bird/spine2.conf"], ["leaf2", "birdc configure"]], hints: {"spine2-has-the-planned-address": false, "spine2-lost-the-other-address": false, "leaf2-looks-for-spine2": false}, fails: ["spine2-address", "leaf2-session"], slip: 1},
      {run: [["spine2", "ip addr del 10.7.22.11/24 dev eth1"]], hints: {"spine2-has-the-planned-address": false}, fails: bad("cable-address")}],
    other: [["spine2", "ip addr flush dev eth1"], ["spine2", "ip addr add 10.7.22.1/24 dev eth1"]],
  },
  "web2-number": {
    came: {"web2-file-is-right": false, "web2-gets-visitors": false},
    shows: [has("leaf2", WAYS, "10.7.50.0/24 via 10.7.2.11 dev eth0 proto bird"), has("leaf2", PROTOCOLS, up("web2", true)), has("leaf2", PROTOCOLS, up("web1")), has("web2", "cat /etc/bird/leaf2.conf", "neighbor 10.7.2.1 as 65010;"), twelve(/^(Sun all day[^\n]*from web1\.\n?){12}$/)],
    wrong: [{run: [["web2", "sed -i s/65010/65020/ /etc/bird/leaf2.conf"]], hints: {"web2-gets-visitors": false}, fails: bad("web2-number"), slip: 0},
      {run: [["leaf2", "sed -i s/65020/65010/ /etc/bird/web2.conf"], ["leaf2", "birdc configure"]], hints: {"web2-file-is-right": false}, fails: ["web2-session", "leaf2-session"], slip: 1},
      {run: [["web2", "sed -i s/65010/65020/ /etc/bird/leaf2.conf"], ["web2", "pkill bird"]], hints: {"web2-runs-bird": false, "web2-gets-visitors": false}, fails: bad("web2-number"), slip: 2 + 5},
      {run: [["leaf2", "sed -i s/65060/65061/ /etc/bird/web2.conf"], ["web2", "sed -i s/65010/65020/ /etc/bird/leaf2.conf"], ["web2", "birdc configure"]], fails: ["leaf2-session"], slip: 1}],
    other: [["web2", "sed -i s/65010/65020/ /etc/bird/leaf2.conf"], ...again("web2")],
  },
  "one-way": {
    came: {"leaf1-ways-are-right": false},
    shows: [has("spine1", PROTOCOLS, /leaf1 .*Established[^]*leaf2 .*Established/), has("spine2", PROTOCOLS, /leaf1 .*Established[^]*leaf2 .*Established/), has("leaf2", WAYS, two("10.7.1.0/24")), has("leaf1", WAYS, one("10.7.2.0/24")), has("leaf1", "cat /etc/bird/ways.conf", "merge paths off;"), has("leaf2", "cat /etc/bird/ways.conf", "merge paths on;")],
    wrong: [{run: [["leaf1", "sed -i s/off/on/ /etc/bird/ways.conf"]], fails: bad("one-way"), slip: 0},
      {run: [["leaf1", "ip route add 10.7.2.0/24 nexthop via 10.7.11.1 nexthop via 10.7.21.1"]], hints: {"leaf1-ways-are-right": false, "leaf1-has-no-typed-route": false}, fails: ["leaf1-route"], slip: 1 + T.leaf1},
      {run: [["leaf1", "echo \"# merge paths on;\" >> /etc/bird/ways.conf"], ["leaf1", "birdc configure"]], hints: {"leaf1-ways-are-right": false}, fails: bad("one-way")},
      {run: [["leaf1", "sed -i s/off/on/ /etc/bird/ways.conf"], ["leaf1", "birdc configure"], ["spine2", "pkill bird"]], hints: {"spine2-runs-bird": false}, fails: [...BOTH, "spine2-session", "spine2-knows-both-leaves", "spine2-route", "leaf1-route", "leaf2-route"], slip: 1 + 1}],
    other: [["leaf1", "echo \"merge paths yes;\" > /etc/bird/ways.conf"], ...again("leaf1")],
  },
  "typed-route": {
    came: {"spine1-has-no-typed-route": false},
    shows: [has("leaf2", "curl http://10.7.2.11", "from web1."), has("leaf2", "curl http://10.7.2.12", "from web2."), has("leaf2", WAYS, two("10.7.50.0/24")), has("leaf1", WAYS, two("10.7.50.0/24")), twelve(/^(?=[^]*Sun all day)(?=[^]*curl: \(\d+\))/), has("spine1", WAYS, /^10\.7\.50\.0\/24 via 10\.7\.11\.2 dev eth0 *$/m), has("spine2", WAYS, /^(?![^]*10\.7\.50\.0\/24 via \S+ dev eth\d *$)/m)],
    wrong: [{run: [["spine1", "ip route replace 10.7.50.0/24 via 10.7.12.2"]], hints: {"spine1-has-no-typed-route": false}, fails: ["spine1-route"], slip: 0},
      {run: [["leaf1", "ip link set eth1 down"], ["spine1", "ip route del 10.7.50.0/24 via 10.7.11.2"]], fails: [...BOTH, "leaf1-link", "leaf1-route", "leaf2-route", "spine1-route", "spine1-knows-both-leaves"]}],
    // The second one takes the route of BIRD away too. BIRD brings it again within five seconds.
    other: [["spine1", "ip route del 10.7.50.0/24"], ["spine1", "ip route del 10.7.50.0/24"]],
  },
  "same-end": {
    came: {"leaf2-lost-the-other-address": false},
    shows: [has("spine1", WAYS, /^(?=[^]*10\.255\.7\.1 )(?![^]*10\.255\.7\.2 )/), has("leaf2", "ip addr", "inet 10.255.7.1/32 scope global lo"), has("leaf1", "ip addr", "inet 10.255.7.1/32 scope global lo"), ping("office", "10.7.5.11", LOST), twelve(/^(Sun all day[^\n]*\n?){12}$/)],
    wrong: [{run: [["leaf2", "ip addr add 10.255.7.2/32 dev lo"]], hints: {"leaf2-lost-the-other-address": false}, fails: ["leaf2-tunnel", "leaf2-has-a-way-to-leaf1", ...INNER], slip: 0},
      {run: [["leaf2", "ip addr del 10.255.7.1/32 dev lo"]], fails: ["leaf2-tunnel", "leaf1-has-a-way-to-leaf2", ...INNER]}],
    other: [["leaf2", "ip addr flush dev lo"], ["leaf2", "ip addr add 10.255.7.2 dev lo"]],
  },
  "other-mark": {
    came: {"leaf1-file-is-right": false, "leaf1-has-the-mark": false},
    shows: [has("leaf1", WAYS, two("10.255.7.2")), has("leaf2", WAYS, two("10.255.7.1")), has("leaf1", ZEROS, /^(?![^]*00:00:00:00:00:00 dst)/), has("leaf2", ZEROS, /^(?![^]*00:00:00:00:00:00 dst)/), has("leaf1", "cat /etc/bird/net20.conf", "(rt, 65010, 20)"), has("leaf2", "cat /etc/bird/net20.conf", "(rt, 65000, 20)"), ping("office", "10.7.5.11", LOST)],
    wrong: [{run: [["leaf1", "sed -i s/65010/65000/ /etc/bird/net20.conf"]], hints: {"leaf1-has-the-mark": false}, fails: bad("other-mark"), slip: 0},
      {run: [["leaf1", "sed -i s/65010/65000/ /etc/bird/net20.conf"], read[0]], hints: {"leaf1-has-the-mark": false}, fails: ["leaf1-network", "leaf2-has-the-other-end"], either: [...INNER, "leaf1-has-the-other-end"], slip: 0},
      {run: [["leaf2", "sed -i s/65000/65010/ /etc/bird/net20.conf"], ["leaf2", "birdc configure"], ["leaf2", "birdc restart net20"]], hints: {"leaf1-file-is-right": false, "leaf1-has-the-mark": false}, fails: ["leaf1-network", "leaf2-network"], slip: 1},
      {run: [["leaf1", "sed -i s/65010/65000/ /etc/bird/net20.conf"], ...read, ["leaf2", "ip link set eth3 nomaster"]], fails: ["leaf2-network", ...INNER]},
      {run: [["leaf2", "sed -i s/65000/65010/ /etc/bird/net20.conf"], ["leaf1", "sed -i s/65010/65000/ /etc/bird/net20.conf"], ...read], fails: ["leaf2-network"]}],
    other: [["leaf1", "sed -i s/65010/65000/ /etc/bird/net20.conf"], ...again("leaf1")],
  },
  "port-out": {
    shows: [has("leaf1", ZEROS, "00:00:00:00:00:00 dst 10.255.7.2"), has("leaf2", ZEROS, "00:00:00:00:00:00 dst 10.255.7.1"), ping("web1", "10.7.5.12"), has("leaf2", "bridge link", /^(?=[^]*vxlan20)(?![^]*eth3)/), has("leaf1", "bridge link", /eth3[^]*vxlan20/), ping("office", "10.7.5.12", LOST)],
    wrong: [{run: [["leaf2", "ip link set eth3 up"]], fails: bad("port-out")}, {run: [["leaf2", "ip addr add 10.7.5.1/24 dev eth3"]], fails: [...bad("port-out"), "leaf2-address"]},
      {run: [["leaf2", "ip link set eth3 master br20"], ["leaf2", "birdc disable net20"]], hints: {"leaf2-net20-is-up": false}, fails: ["leaf2-network", "leaf1-has-the-other-end", "leaf2-has-the-other-end", ...INNER], slip: 10}],
    other: [["leaf2", "ip link set dev eth3 master br20 up"]],
  },
  "longer-prefix": {
    came: {"web1-has-a-24": false, "web1-has-a-25": true, "web2-gets-visitors": false},
    shows: [has("leaf2", PROTOCOLS, /web1 .*Established[^]*web2 .*Established/), has("leaf2", WAYS, /10\.7\.50\.0\/24 via 10\.7\.2\.12 [^]*10\.7\.50\.0\/25 via 10\.7\.2\.11 |10\.7\.50\.0\/25 via 10\.7\.2\.11 [^]*10\.7\.50\.0\/24 via 10\.7\.2\.12 /), has("web1", LO, "inet 10.7.50.1/25"), twelve(/^(Sun all day[^\n]*from web1\.\n?){12}$/)],
    wrong: [{run: [["web1", "ip addr add 10.7.50.1/24 dev lo"]], hints: {"web1-has-a-25": true, "web2-gets-visitors": false}, fails: bad("longer-prefix"), slip: 0},
      {run: [["web1", "ip addr del 10.7.50.1/25 dev lo"]], hints: {"web1-has-a-24": false}, fails: bad("longer-prefix"), slip: 1},
      {run: [["web2", "ip addr del 10.7.50.1/24 dev lo"], ["web2", "ip addr add 10.7.50.1/25 dev lo"]], hints: {"web1-has-a-24": false, "web1-has-a-25": true}, fails: ["web1-service", "web2-service"], slip: 2},
      {run: [["web1", "ip addr del 10.7.50.1/25 dev lo"], ["web1", "ip addr add 10.7.50.1/24 dev lo"], ["web2", "pkill nginx"]], fails: ["office-gets-the-forecast", "web2-service"]}],
    other: [["web1", "ip addr flush dev lo"], ["web1", "ip addr add 10.7.50.1/24 dev lo"]],
  },
  "page-off": {
    shows: [twelve(/^(?=[^]*from web1)(?=[^]*Failed to connect)(?![^]*from web2)/), has("leaf2", "curl http://10.7.2.11", "from web1."), has("leaf2", "curl http://10.7.2.12 2>&1", "Failed to connect"), ping("leaf2", "10.7.2.12"), has("web2", "pgrep -a bird", "bird"), has("web2", "pgrep -a nginx", /^$/), has("leaf2", WAYS, two("10.7.50.0/24"))],
    wrong: [{run: [["web2", "ip addr del 10.7.50.1/24 dev lo"]], hints: {"web2-gets-visitors": false}, fails: ["both-servers-get-visitors", "web2-service"], slip: 0},
      {run: [["web1", "pkill bird"], ["web2", "nginx"]], hints: {"web1-runs-bird": false}, fails: ["both-servers-get-visitors", "leaf2-knows-both-servers", "web1-session"], slip: 1 + 4}],
    other: [["web2", "nginx -t"], ["web2", "nginx; sleep 1; nginx -s reload"]],
  },
});
export const before = [["lab-up practice-data-centre", "LAB-UP practice-data-centre"], ...look()];
export const sections = {
  ...faults,
  // Another fault after the learner has changed much: every host goes back to the plan.
  "back to the plan": [
    ...[["leaf1", "ip link set eth1 down; echo > /etc/bird/spine2.conf; pkill bird; ip link del vxlan20"], ["leaf2", "ip addr flush dev eth0; ip route add 10.9.0.0/16 via 10.7.12.1"], ["spine1", "sysctl -w net.ipv4.ip_forward=0; ip route del 10.7.50.0/24"],
      ["web1", "pkill nginx; echo x > /etc/nginx/conf.d/more.conf; ip addr del 10.7.50.1/24 dev lo"], ["web2", "ip route del default; ip link set eth1 down"], ["office", "ip addr flush dev eth0"]].map(([host, command]) => [`on ${host} "${command}"`]),
    ["sh /root/scn/practice-data-centre/faults/as-planned.apply.sh", "applied"], ...look(), ["on web1 ls /etc/nginx/conf.d", /page\.conf$/],
  ],
  "rebuild": [["lab-up practice-data-centre one-way", "LAB-UP practice-data-centre one-way"], ...look(bad("one-way"), {"leaf1-ways-are-right": false})],
};
