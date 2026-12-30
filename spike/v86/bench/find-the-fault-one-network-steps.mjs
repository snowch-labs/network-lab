// The practice page of Part 1 (docs/practice/find-the-fault-one-network.md): every fault in the guest, for first-network.mjs --steps. The
// farm is built once (before), and every section starts from there. What a section proves: practice.mjs.
import data from "../../../site/practice/find-the-fault-one-network/practice-faults.mjs";
import { sectionsOf } from "./practice.mjs";
const OK = "1 received, 0% packet loss", HOST = "Destination Host Unreachable", NET = "Network is unreachable", SILENT = /^(?![^]*nreachable)[^]*1 packets transmitted, 0 received/;
const PC = "10.6.8.10", DISK = "10.6.8.126", CAMERA = "10.6.8.30", SCALES = "10.6.8.20", PUMP = "10.6.8.40";
const ping = (host, to, want = OK) => [host, `ping -c 1 ${to}`, want];
const add = (host, address) => [host, `ip addr add ${address} dev eth0`], del = (host, address) => [host, `ip addr del ${address} dev eth0`];
const set = (host, name, what) => [host, `ip link set ${name} ${what}`], again = host => [set(host, "eth0", "down"), set(host, "eth0", "up")];
const bad = key => data.faults.find(fault => fault.key === key).bad;
const off = name => new RegExp(`${name}@if\\d+: <BROADCAST,MULTICAST> `), at = (address, name = "eth0") => new RegExp(`${name}[^]*inet ${address.replace(/\./g, "\\.")} `);

const {look, sections: faults} = sectionsOf(data, {"pump-has-40": true, "pump-has-4": false, "pump-other-prefix": false, "camera-has-30": true, "camera-has-130": false, "camera-other-prefix": false, "disk-has-126": true, "disk-has-127": false, "disk-other-prefix": false,
  "pc-has-25": true, "pc-has-26": false, "scales-have-20": true, "scales-have-30": false, "scales-other-prefix": false, "first-cable-1": true, "first-cable-2": true}, {
  "scales-off": {
    shows: [ping("pc", SCALES, HOST), ping("pc", CAMERA), ping("scales", PC, NET), ["scales", "ip link", off("eth0")]],
    // The port in the place of the interface, off and on again. Then the port alone, off.
    wrong: [{run: [set("switch-2", "eth3", "down"), set("switch-2", "eth3", "up")], fails: bad("scales-off")}, {run: [set("switch-2", "eth3", "down")], fails: [...bad("scales-off"), "switch-2-link"]}],
    other: [set("scales", "dev eth0", "up"), ["pc", `ip neigh del ${SCALES} dev eth0`]],
  },
  "barn-cut": {
    came: {"first-cable-1": false},
    shows: [ping("pc", DISK), ping("pc", CAMERA, HOST), ping("camera", SCALES), ping("camera", PUMP), ["switch-1", "bridge link", off("eth2")],
      // What the page says about this lab: the other end of the cable does not notice.
      ["switch-2", "bridge link", /eth0@if\d+: <BROADCAST,MULTICAST,UP,LOWER_UP> /]],
    // The spare cable in the place of the first one: everybody is reached, and the port is still off.
    wrong: [{run: [set("switch-1", "eth3", "up"), set("switch-2", "eth1", "up")], hints: {"first-cable-1": false}, fails: ["switch-1-link"], slip: 0},
      // The right mend, and the port of the guest room off: no hint may speak about the first cable.
      {run: [set("switch-1", "eth2", "up"), set("switch-1", "eth4", "down")], fails: ["switch-1-link"]}, {run: [set("switch-2", "eth0", "down"), set("switch-2", "eth0", "up")], hints: {"first-cable-1": false}, fails: bad("barn-cut")}],
    other: [set("switch-1", "eth3", "down"), set("switch-1", "dev eth2", "up")],
  },
  "pump-moved": {
    came: {"pump-has-40": false, "pump-has-4": true},
    shows: [ping("pc", PUMP, HOST), ["pump", "ip addr", at("10.6.8.4/25")]],
    wrong: [{run: [add("pump", "10.6.8.40/25")], hints: {"pump-has-4": true}, fails: ["pump-address"], slip: 1}, {run: [add("pump", "10.6.8.40")], hints: {"pump-has-40": false, "pump-has-4": true, "pump-other-prefix": true}, fails: ["pump-address"], slip: 0},
      {run: [del("pump", "10.6.8.4/25")], hints: {"pump-has-40": false}, slip: 2, fails: ["pump-address", "pc-reaches-pump", "pump-reaches-pc"]}],
    other: [del("pump", "10.6.8.4/25"), add("pump", "10.6.8.40/25")],
  },
  "camera-outside": {
    came: {"camera-has-30": false, "camera-has-130": true},
    shows: [ping("pc", CAMERA, HOST), ping("camera", PC, NET), ["camera", "ip addr", at("10.6.8.130/25")]],
    wrong: [{run: [add("camera", "10.6.8.30/25")], hints: {"camera-has-130": true}, fails: ["camera-address"], slip: 1}, {run: [["camera", "ip addr flush dev eth0"], add("camera", "10.6.8.130/24")], hints: {"camera-has-30": false, "camera-has-130": true}, fails: bad("camera-outside")},
      {run: [add("camera", "10.6.8.30")], hints: {"camera-has-30": false, "camera-has-130": true, "camera-other-prefix": true}, fails: bad("camera-outside"), slip: 0}],
    other: [["camera", "ip addr flush dev eth0"], add("camera", "10.6.8.30/25")],
  },
  "disk-last": {
    came: {"disk-has-126": false, "disk-has-127": true},
    shows: [ping("pc", DISK, HOST), ping("pc", "10.6.8.127", "Do you want to ping broadcast?"), ["disk", "ip addr", at("10.6.8.127/25")]],
    wrong: [{run: [add("disk", "10.6.8.126/25")], hints: {"disk-has-127": true}, fails: ["disk-address"], slip: 1}, {run: [del("disk", "10.6.8.127/25"), add("disk", "10.6.8.125/25")], hints: {"disk-has-126": false}, slip: 2, fails: bad("disk-last")},
      {run: [add("disk", "10.6.8.126")], hints: {"disk-has-126": false, "disk-has-127": true, "disk-other-prefix": true}, fails: ["disk-address"], slip: 0}],
    other: [del("disk", "10.6.8.127/25"), add("disk", "10.6.8.126/25")],
  },
  "pc-prefix": {
    came: {"pc-has-25": false, "pc-has-26": true},
    shows: [ping("pc", DISK, NET), ping("camera", DISK), ping("pc", CAMERA), ["pc", "ip addr", at("10.6.8.10/26")]],
    wrong: [{run: [add("pc", "10.6.8.10/25")], hints: {"pc-has-26": true}, fails: ["pc-address"], slip: 0},
      {run: [del("pc", "10.6.8.10/26"), add("pc", "10.6.8.10")], hints: {"pc-has-25": false}, fails: ["pc-reaches-disk", "pc-reaches-camera", "pc-reaches-scales", "pc-reaches-pump", "pump-reaches-pc", "pc-address"], slip: 1},
      // The disk comes to the pc: an address that is local for the pc, too.
      {run: [add("disk", "10.6.8.60/25")], hints: {"pc-has-25": false, "pc-has-26": true}, fails: ["pc-reaches-disk", "pc-address", "disk-address"]}],
    other: [del("pc", "10.6.8.10/26"), add("pc", "10.6.8.10/25")],
  },
  "scales-twin": {
    came: {"scales-have-20": false, "scales-have-30": true},
    shows: [ping("pc", SCALES, HOST), ping("pc", CAMERA), ["scales", "ip addr", at("10.6.8.30/25")]],
    wrong: [{run: [add("scales", "10.6.8.20/25")], hints: {"scales-have-30": true}, fails: ["scales-address"], slip: 0},
      {run: [["scales", "ip addr flush dev eth0"], add("scales", "10.6.8.21/25"), add("scales", "10.6.8.20/25")], fails: ["scales-address"], slip: 2},
      {run: [add("scales", "10.6.8.20")], hints: {"scales-have-20": false, "scales-have-30": true, "scales-other-prefix": true}, fails: ["scales-address"], slip: 1},
      {run: [del("scales", "10.6.8.30/25")], hints: {"scales-have-20": false}, fails: [...bad("scales-twin"), "scales-reach-disk"], slip: 3},
      // The address goes from the wrong host.
      {run: [del("camera", "10.6.8.30/25")], hints: {"scales-have-20": false, "scales-have-30": true, "camera-has-30": false}, fails: [...bad("scales-twin"), "camera-reaches-disk", "camera-address"]}],
    other: [del("scales", "10.6.8.30/25"), add("scales", "10.6.8.20/25")],
  },
  "pc-old-entry": {
    shows: [ping("pc", CAMERA, SILENT), ping("disk", CAMERA), ["pc", "ip neigh", /10\.6\.8\.30 dev eth0 lladdr 5e:21:d0:7f:46:a8 PERMANENT/], ["camera", "ip link", "link/ether 0e:72:a3:49:1c:d5"]],
    wrong: [{run: [add("camera", "10.6.8.31/25")], fails: [...bad("pc-old-entry"), "camera-address"]}],
    other: again("pc"),
  },
  "pump-wrong-entry": {
    shows: [ping("pc", PUMP, SILENT), ["pc", "ip neigh", /10\.6\.8\.40 dev eth0 lladdr 0a:c9:84:2d:f3:17/], ["pump", "ip link", "link/ether 0a:c9:84:2d:f3:17"], ["pump", "ip neigh", /10\.6\.8\.10 dev eth0 lladdr 0e:72:a3:49:1c:d5 PERMANENT/],
      ["pc", "ip link", "link/ether 0a:4e:17:c2:60:3b"], ["camera", "ip link", "link/ether 0e:72:a3:49:1c:d5"]],
    // The entry at the other end, which is right.
    wrong: [{run: [["pc", `ip neigh del ${PUMP} dev eth0`]], fails: bad("pump-wrong-entry")}],
    other: again("pump"),
  },
  "disk-on-guests": {
    shows: [ping("pc", DISK, HOST), ping("disk", PC, HOST), ["disk", "ip link", /eth0@if\d+: <BROADCAST,MULTICAST,UP,LOWER_UP> /], ["switch-1", "bridge link", /eth1@if\d+: [^\n]* master guests /]],
    // The pc goes to the disk: these two reach each other, and nobody else.
    wrong: [{run: [set("switch-1", "eth0", "master guests")], fails: [...bad("disk-on-guests").filter(name => name !== "pc-reaches-disk"), "pump-reaches-pc", "pc-reaches-camera", "pc-reaches-scales", "pc-reaches-pump"]},
      {run: [set("switch-1", "eth1", "nomaster")], fails: bad("disk-on-guests")}],
    other: [set("switch-1", "eth1", "nomaster"), set("switch-1", "eth1", "master farm")],
  },
  "pump-not-asked": {
    shows: [ping("pc", PUMP, HOST), ping("pump", PC), ["switch-2", "bridge -d link", /eth4@[^\n]*\n[^\n]*bcast_flood off/], ["switch-2", "bridge -d link show dev eth3", "bcast_flood on"]],
    // The pump has asked, so the pc knows it for a while. Check asks again.
    wrong: [{run: [ping("pump", PC), ping("pc", PUMP)], fails: bad("pump-not-asked")}, {run: [["switch-1", "bridge link set dev eth0 bcast_flood off"]], fails: [...bad("pump-not-asked"), "pump-reaches-pc", "switch-1-settings"]}],
    other: [set("switch-2", "eth4", "nomaster"), set("switch-2", "eth4", "master farm")],
  },
  // In a loop, what gets through between the pc and the disk is chance: they are on one switch.
  "spare-on": {
    either: ["pc-reaches-disk"],
    shows: [["pc", `ping -c 10 -i 0.4 -W 2 ${CAMERA}`, /10 packets transmitted, [0-7] received/], ["pc", "timeout 9 tcpdump -n -c 20 arp", /(who-has 10\.6\.8\.\d+ tell 10\.6\.8\.\d+,)[^]*\1[^]*\1/], ["switch-1", "bridge link", /eth3@if\d+: <BROADCAST,MULTICAST,UP,LOWER_UP> /]],
    // The wrong one of the two cables is off now. The farm works, over the spare one.
    wrong: [{run: [set("switch-1", "eth2", "down")], hints: {"first-cable-1": false}, fails: ["switch-1-link"], slip: 0}, {run: [set("switch-2", "eth0", "down")], hints: {"first-cable-2": false}, fails: ["switch-2-link"], slip: 1},
      // No broadcasts on the spare port of one switch: the questions still go round, the other way. Then the port in the guests’ switch.
      {run: [["switch-2", "bridge link set dev eth1 bcast_flood off"]], fails: [...bad("spare-on"), "switch-2-settings"], either: ["pc-reaches-disk", ...data.lanes[0]]},
      {run: [set("switch-1", "eth3", "master guests")], fails: ["switch-1-ports"]}],
    other: [["switch-2", "ip link set farm type bridge stp_state 1"]],
  },
});
export const before = [["lab-up practice-one-network", "LAB-UP practice-one-network"], ...look()];
export const sections = {
  ...faults,
  // Another fault after the learner has changed much: every host goes back to the plan.
  "back to the plan": [
    ...[["pc", "ip addr add 10.6.8.99/24 dev eth0; ip link set lo down; ip link set eth0 mtu 1000"], ["disk", `ip addr flush dev eth0; ip neigh replace ${PC} lladdr 5e:21:d0:7f:46:a9 dev eth0 nud permanent`], ["pump", "ip link set eth0 down; ip link set eth0 address 5e:21:d0:7f:46:a7"],
      ["switch-1", "ip link set eth4 master farm; ip link set farm type bridge stp_state 1; ip addr add 10.6.8.1/25 dev farm; bridge link set dev eth0 isolated on"], ["switch-2", "ip link del farm"]].map(([host, command]) => [`on ${host} "${command}"`]),
    ["sh /root/scn/practice-one-network/faults/as-planned.apply.sh", "applied"], ...look(), ["on switch-1 'ip addr show farm; bridge -d link; cat /sys/class/net/farm/bridge/stp_state'; on pc ip link", /^(?![^]*(inet |mtu 1000|isolated on))[^]*eth3@if\d+: <BROADCAST,MULTICAST> [^]*master guests [^]*\n0\n/]],
  "rebuild": [["lab-up practice-one-network disk-on-guests", "LAB-UP practice-one-network disk-on-guests"], ...look(bad("disk-on-guests"))],
};
