// The practice page of Part 7 (docs/practice/find-the-fault-ebpf.md): every fault in the guest, for first-network.mjs --steps. The
// museum is built once (before), and every section starts from there. What a section proves: practice.mjs.
import data from "../../../site/practice/find-the-fault-ebpf/practice-faults.mjs";
import { sectionsOf } from "./practice.mjs";
export const tools = "bpf-tools";
const OK = "1 received, 0% packet loss", LOST = /1 packets transmitted, 0 received,/, WEB = "10.7.1.80", GUEST = "10.7.2.36";
const ping = (host, to, want = OK) => [host, `ping -c 1 -W 2 ${to}`, want], page = (host, want, path = "") => [host, `timeout 4 wget -qO - ${WEB}${path}; true`, want];
const PAGES = ["guest-opens-the-page", "guest-gets-the-events"], MAP = "bpftool map dump name blocked", BACK = ["robot-gets-nothing", "gate-drops-the-robot"];
const entry = (address, dropped = "\\d+") => new RegExp(`^\\[\\{\\s+"key": \\{\\s+"address": \\[${address.replace(/\./g, ",")}\\s+\\]\\s+\\},\\s+"value": \\{\\s+"dropped": ${dropped}\\s+\\}\\s+\\}\\s*\\]$`);
const put = address => ["gate", `bpftool map update name blocked key ${address.replace(/\./g, " ")} value 0 0 0 0`], out = address => ["gate", `bpftool map delete name blocked key ${address.replace(/\./g, " ")}`];
const OFF = ["gate", "ip link set dev eth1 xdp off"], LOAD = ["gate", "ip link set dev eth1 xdp obj /srv/blocked.o sec xdp"], UNCOUNT = ["gate", "tc filter del dev eth0 ingress"], COUNT = ["gate", "tc filter add dev eth1 ingress bpf da obj /srv/count.o"];
const link = (host, want) => [host, "ip link show", want], only = change => ({...USUAL, ...change});
const USUAL = {"gate-rules": true, "gate-has-no-icmp": false, "blocked-at-the-street": true, "program-at-the-house": false, "guest-in-the-map": false, "web-in-the-map": false, "counter-for-egress": false};
const NONE = {"blocked-at-the-street": false}, ICMP = {"blocked-at-the-street": false, "gate-has-no-icmp": true}, CUT = ["guest-opens-the-page", "guest-gets-the-events", "guest-reaches-web", "messages-arrive", "messages-are-counted"];
// The places of the page's general hints, after those of a fault.
const at = (key, n) => data.faults.find(fault => fault.key === key).slips.length + n;

const {look, sections: faults} = sectionsOf(data, USUAL, {
  "receiver-in-the-map": {
    came: {"web-in-the-map": true},
    shows: [page("robot", "Welcome to the museum."), link("gate", /eth1@[^]*prog\/xdp id \d+ name drop_blocked /), ["gate", MAP, entry(WEB, "0")]],
    wrong: [{run: [put("10.7.2.63")], hints: {"web-in-the-map": true}, fails: ["gate-drops-nobody-else"], slip: 0},
      {run: [out(WEB), ["gate", "nft insert rule ip wall passing ip saddr 10.7.2.63 drop"]], hints: {"gate-rules": false}, fails: ["gate-drops-the-robot"], slip: at("receiver-in-the-map", 4)},
      {run: [OFF], hints: NONE, fails: ["robot-gets-nothing", "gate-has-the-program", "gate-drops-the-robot"], slip: at("receiver-in-the-map", 3)},
      {run: [["robot", "kill $(cat /run/asks.pid)"]], hints: {"web-in-the-map": true}, fails: [...BACK, "gate-drops-nobody-else", "robot-asks"], slip: at("receiver-in-the-map", 1)}],
    other: [OFF, LOAD, put("10.7.2.63")],
  },
  "only-pings": {
    came: ICMP,
    shows: [page("robot", "Welcome to the museum."), page("guest", "Welcome to the museum."), ping("guest", WEB, LOST), ["gate", MAP, /^$/], link("gate", /eth1@[^]*prog\/xdp id \d+ name no_icmp /)],
    wrong: [{run: [OFF, LOAD], fails: BACK, slip: 0},
      {run: [OFF], hints: NONE, fails: [...BACK, "gate-has-the-program"], slip: at("only-pings", 3)},
      {run: [OFF, ["gate", "ip link set dev eth0 xdp obj /srv/blocked.o sec xdp"], put("10.7.2.63")], hints: {...NONE, "program-at-the-house": true}, fails: [...BACK, "gate-has-the-program"], slip: at("only-pings", 2)}],
    other: [["gate", "ip -force link set dev eth1 xdp obj /srv/blocked.o sec xdp"], put("10.7.2.63")],
  },
  "swapped-digits": {
    came: {"guest-in-the-map": true},
    shows: [page("guest", /^$/), page("desk", "Welcome to the museum."), ["gate", "timeout 8 tcpdump -n -i any -c 1 host 10.7.2.36 2>&1; true", "0 packets captured"], ["guest", "ip neigh", /10\.7\.2\.1 dev eth0 lladdr/], ["gate", MAP, entry(GUEST, "[1-9]\\d*")]],
    wrong: [{run: [out(GUEST)], fails: BACK, slip: 1},
      {run: [put("10.7.2.63")], hints: {"guest-in-the-map": true}, fails: [...CUT, "gate-drops-nobody-else"], slip: 0},
      {run: [OFF], hints: NONE, fails: [...BACK, "gate-has-the-program"], slip: at("swapped-digits", 3)}],
    other: [OFF, ["gate", "ip link set dev eth1 xdpgeneric obj /srv/blocked.o sec xdp"], put("10.7.2.63")],
  },
  "page-rule": {
    came: {"gate-rules": false},
    shows: [page("guest", /^$/), page("desk", "Welcome to the museum."), ping("guest", WEB), ["gate", "timeout 20 tcpdump -n -i any -c 2 host 10.7.2.36 and tcp port 80 2>&1", /^(?=[^]*eth1 +In +IP 10\.7\.2\.36\.\d+ > 10\.7\.1\.80\.80: Flags \[S\])(?![^]*eth0 +Out)/], ["gate", "nft list ruleset", "tcp dport 8000 counter packets 0 bytes 0 accept"]],
    wrong: [{run: [["gate", "nft add rule ip wall passing ip saddr 10.7.2.36 accept"]], hints: {"gate-rules": false}, fails: ["staff-page-is-closed"], slip: 0},
      {run: [["gate", "nft delete table ip wall"]], hints: {"gate-rules": false}, fails: ["staff-page-is-closed", "gate-protects", "gate-lets-answers-in"], slip: at("page-rule", 0)},
      {run: [OFF], hints: {...NONE, "gate-rules": false}, fails: [...PAGES, "gate-has-the-program", "gate-drops-the-robot"], slip: at("page-rule", 3)}],
    other: [["gate", "nft insert rule ip wall passing iifname eth1 tcp dport 80 accept"]],
  },
  "web-no-way-back": {
    shows: [page("guest", /^$/), page("desk", "Welcome to the museum."), ["web", "sleep 4; tail -n 1 /srv/book.txt", "10.7.2.36: I like the big clock"], ["web", "timeout 20 tcpdump -n -c 2 host 10.7.2.36 and tcp 2>&1", /^(?=[^]*10\.7\.2\.36\.\d+ > 10\.7\.1\.80\.80: Flags \[S\])(?![^]*10\.7\.1\.80\.80 >)/], ["web", "ip route", /^(?![^]*default)/]],
    wrong: [{run: [["web", "ip route add 10.7.2.0/24 via 10.7.1.1"]], fails: ["web-route"], slip: 0},
      {run: [OFF], hints: NONE, fails: [...PAGES, "guest-reaches-web", "web-route", "gate-has-the-program", "gate-drops-the-robot"], slip: at("web-no-way-back", 3)}],
    other: [["web", "ip route add 10.7.2.0/24 via 10.7.1.1"], ["web", "ip route add default via 10.7.1.1 dev eth0"]],
  },
  "counts-the-house": {
    shows: [["gate", "sleep 4; bpftool map dump name packets", /^(?=[^]*"key": 6,)(?![^]*"key": 17,)/], ["web", "tail -n 1 /srv/book.txt", "10.7.2.36: I like the big clock"], ["gate", "tc filter show dev eth1 ingress", /^$/], ["gate", "tc filter show dev eth0 ingress", / name count /]],
    wrong: [{run: [COUNT], fails: ["counter-nowhere-else"], slip: 0},
      {run: [UNCOUNT], fails: ["messages-are-counted", "counter-at-the-street"], slip: 2},
      {run: [UNCOUNT, ["gate", "tc filter add dev eth1 egress bpf da obj /srv/count.o"]], hints: {"counter-for-egress": true}, fails: ["messages-are-counted", "counter-at-the-street", "counter-nowhere-else"], slip: 1}],
    other: [COUNT, ["gate", "tc filter del dev eth0 ingress pref 49152"]],
  },
  "web-hears-no-icmp": {
    shows: [page("guest", "Welcome to the museum."), ping("guest", WEB, LOST), ["gate", "timeout 20 tcpdump -n -i any -c 3 icmp 2>&1", /10\.7\.1\.1 > 10\.7\.1\.80: ICMP 10\.7\.2\.36 unreachable - need to frag \(mtu 1300\)/], ["web", "timeout 8 tcpdump -n -c 1 icmp 2>&1; true", "0 packets captured"], ["web", "nft list ruleset", /^$/], link("web", /prog\/xdp id \d+ name no_icmp /)],
    wrong: [{run: [["web", "ip link set eth0 mtu 1300"]], fails: ["guest-reaches-web", "desk-reaches-web", "web-has-no-program"], slip: 0},
      {run: [["gate", "nft add rule ip wall passing icmp type destination-unreachable accept"]], hints: {"gate-rules": false}, fails: ["guest-gets-the-events", "guest-reaches-web", "desk-reaches-web", "web-has-no-program"]}],
    other: [["web", "ip link set eth0 down"], ["web", "ip link set dev eth0 xdp off"], ["web", "ip link set eth0 up"], ["web", "ip route add default via 10.7.1.1"]],
  },
});
export const before = [["lab-up practice-ebpf", "LAB-UP practice-ebpf"], ...look()];
export const sections = {
  ...faults,
  // Another fault after the learner has changed much: every host goes back to the plan.
  "back to the plan": [
    ...[["desk", "ip link set dev eth0 xdp obj /srv/no-icmp.o sec xdp; tc filter add dev eth0 ingress bpf da obj /srv/count.o"], ["web", "ip link set dev eth0 xdpgeneric obj /srv/blocked.o sec xdp; pkill httpd; pkill book; ip route del default"],
      ["gate", "nft flush ruleset; ip link set dev eth0 xdp obj /srv/no-icmp.o sec xdp; tc filter add dev eth1 egress bpf da obj /srv/count.o; ip addr flush dev eth1"], ["guest", "ip link set eth0 down"], ["robot", "kill $(cat /run/asks.pid)"]].map(([host, command]) => [`on ${host} "${command.replace("$(", "\\$(")}"`]),
    ["sh /root/scn/practice-ebpf/faults/as-planned.apply.sh", "applied"], ...look(),
  ],
  "rebuild": [["lab-up practice-ebpf swapped-digits", "LAB-UP practice-ebpf swapped-digits"], ...look(data.faults.find(({key}) => key === "swapped-digits").bad, {"guest-in-the-map": true})],
};
