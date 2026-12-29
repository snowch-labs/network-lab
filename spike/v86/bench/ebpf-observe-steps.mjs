// The commands that chapter 30 (docs/chapters/ebpf-observe.md) quotes, for first-network.mjs --steps.
// Each step: [command, what its output must contain (text or a pattern; optional), stop after ms (optional)].
// "everywhere" steps run the commands of the example and of Try it on every host of the network to
// fix: afterwards the network must still be broken (issue #20).
export const tools = "bpf-tools";            // the guest gets bpftool and the programs of guest/bpf/, as on the pages
const up = (name, fault = "") => [`lab-up ${name}${fault ? " " + fault : ""}`, `LAB-UP ${name} ${fault}`.trim()];
const checks = want => {                     // {check: pass or not} in the order that lab-check prints
  const names = Object.keys(want);
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, "LAB-CHECK " + names.map(n => `${n}=${want[n] ? "pass" : "fail"}`).join(" ")];
};
const but = (state, ...names) => ({...state, ...Object.fromEntries(names.map(n => [n, !state[n]]))});   // the same, with these the other way round
const everywhere = (hosts, commands) => [[`for h in ${hosts.join(" ")}; do (${commands.map(c => `on $h 'timeout -s INT 4 ${c}'`).join("; ")}) >/dev/null 2>&1 & done; wait; echo tried`, "tried"]];
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const NONE = /^$/, on = (host, command, want) => [`on ${host} '${command}'`, want];
const wait = seconds => [`sleep ${seconds}`, NONE];
// The entries of a map, as bpftool prints them. A number is open where it is a pattern.
const n = value => value instanceof RegExp ? value.source : String(value);
const map = (...entries) => new RegExp("^\\[\\{" + entries.map(([key, value]) => `\\s+"key": ${key},\\s+"value": ${value}\\s+`).join("\\},\\{") + "\\}\\n\\]$");
const packets = (protocol, number) => [n(protocol), n(number)], pair = (address, port, fields) =>
  [`\\{\\s+"address": \\[${address.split(".").join(",")}\\s+\\],\\s+"port": ${port}\\s+\\}`, `\\{\\s+${Object.entries(fields).map(([name, value]) => `"${name}": ${n(value)}`).join(",\\s+")}\\s+\\}`];
const EMPTY = /^\[\]$/, D = "bpftool map dump name ";
const add = (host, way, file = "count.o", want = NONE) => on(host, `tc filter add dev eth0 ${way} bpf da obj /srv/${file}`, want), del = (host, way) => on(host, `tc filter del dev eth0 ${way}`, NONE);
const FILTER = file => new RegExp(`^filter protocol all pref 49152 bpf chain 0 \\nfilter protocol all pref 49152 bpf chain 0 handle 0x1 ${esc(file)}:\\[classifier\\] direct-action not_in_hw id \\d+ name count tag [0-9a-f]{16}\\s*$`);
const C = "/sys/fs/cgroup", PIN = "/sys/fs/bpf/connects", ATTACH = `bpftool cgroup attach ${C} sock_ops pinned ${PIN}`, LOAD = `bpftool prog load /srv/connects.o ${PIN}`;
const SHOWN = /^ID +AttachType +AttachFlags +Name +\nlibbpf: failed to find valid kernel BTF\n\d+ +cgroup_sock_ops +see_connects\s*$/;
const PROGRAM = /^\d+: sock_ops  name see_connects  tag [0-9a-f]{16}  gpl\n\s+loaded_at \S+  uid 0\n\s+xlated \d+B  not jited  memlock 4096B  map_ids \d+\n\s+btf_id \d+$/;
// What the pages run before the command of the example.
const clear = (host, name, ...keys) => `on ${host} '${keys.map(key => `bpftool map delete name ${name} key ${key}`).join("; ")}' >/dev/null 2>&1`;
const bytes = (address, port) => `${address.split(".").join(" ")} ${port & 255} ${port >> 8} 0 0`;
export const BEFORE = {
  "30-1": `${clear("cafe", "packets", "1 0 0 0", "6 0 0 0", "17 0 0 0")}; on pc 'ping -c 3 -i 0.2 10.0.1.80' >/dev/null 2>&1`,
  "30-2": `${clear("pc", "connects", bytes("10.0.1.80", 5001), bytes("10.0.1.80", 5002))}; on pc '/srv/order 5001; /srv/order 5002'`,
  "30-3": `${clear("cafe", "waits", bytes("10.0.2.80", 0), bytes("10.0.1.10", 0))}; on pc 'ping -c 3 -i 0.3 10.0.2.80' >/dev/null 2>&1`,
};
const before = lesson => [BEFORE[lesson]];
const ping = (count, address) => `ping -c ${count} ${address}`, replies = count => `${count} packets transmitted, ${count} received`;

const OLD1 = {"counts-the-orders": false, "nothing-for-egress": false, "count-for-ingress": false, "other-for-ingress": false, "count-for-egress": true, "orders-come": true}, OK1 = but(OLD1, "counts-the-orders", "nothing-for-egress", "count-for-ingress", "count-for-egress");
const OLD2 = {"notes-the-connections": false, "program-is-loaded": true, "program-has-its-name": true, "program-is-attached": false, "till-asks": true}, OK2 = but(OLD2, "notes-the-connections", "program-is-attached");
const OLD3 = {"name-comes-at-once": false, "asks-ns-2-first": false, "asks-ns-1-first": true, "name-is-in-hosts": false, "ns-2-answers": true}, OK3 = but(OLD3, "name-comes-at-once", "asks-ns-2-first", "asks-ns-1-first");
const OLD4 = {"program-is-attached": false, "copies-arrive": false, "program-is-loaded": false, "program-has-its-name": false, "others-as-before": true, "copies-to-the-old-address": true, "copies-to-the-archive": false, "servers-listen": true};
const LOADED4 = but(OLD4, "program-is-loaded", "program-has-its-name"), SEEN4 = but(LOADED4, "program-is-attached"), OK4 = but(SEEN4, "copies-arrive", "copies-to-the-old-address", "copies-to-the-archive");
const TRY1 = [ping(2, "10.0.1.80"), D + "packets", "tc filter show dev eth0 ingress", "tc filter add dev eth0 egress bpf da obj /srv/count.o", "tc filter show dev eth0 egress", "tc filter del dev eth0 egress"];
const TRY2 = ["/srv/order 5001", D + "connects", `bpftool cgroup show ${C}`, "bpftool prog show name see_connects"], TRY3 = [ping(3, "10.0.1.10"), D + "waits", ping(1, "10.0.2.80")];
const CONF = "/etc/shop/shop.conf", sed = (from, to) => on("shop", `sed -i s/${from}/${to}/ ${CONF}`, NONE), resolver = (...a) => on("shop", `echo nameserver ${a[0]} > /etc/resolv.conf${a[1] ? `; echo nameserver ${a[1]} >> /etc/resolv.conf` : ""}`, NONE);

export const sections = {
  "30.1": [
    up("bpf-front-door"), before("30-1"), on("cafe", D + "packets", map(packets(1, 3))), on("pc", ping(2, "10.0.1.80"), replies(2)), on("cafe", D + "packets", map(packets(1, 5))),
    on("cafe", "tc filter show dev eth0 ingress", FILTER("count.o")), add("cafe", "egress"), on("cafe", "tc filter show dev eth0 egress", FILTER("count.o")), on("pc", ping(2, "10.0.1.80"), replies(2)), on("cafe", D + "packets", /"name": "packets"[^]*"key": 1,\s+"value": 7\s[^]*"name": "packets"[^]*"key": 1,\s+"value": 2\s/),
    del("cafe", "egress"), on("cafe", "tc filter show dev eth0 egress", NONE), before("30-1"), on("cafe", D + "packets", map(packets(1, 3))),
  ],
  "30.1-fix": [
    up("bpf-wrong-way", "attached-for-egress"), wait(2), checks(OLD1), on("shop", D + "packets", map(packets(1, /\d+/))), on("shop", "tcpdump -n -c 4 udp or icmp", /10\.7\.1\.10\.\d+ > 10\.7\.1\.80\.6001: UDP, length 6[^]*ICMP 10\.7\.1\.80 udp port 6001 unreachable/),
    on("shop", "tc filter show dev eth0 ingress", NONE), on("shop", "tc filter show dev eth0 egress", FILTER("count.o")), ...everywhere(["shop", "customer"], TRY1.filter(c => !/ del /.test(c))), checks(OLD1),
    del("shop", "egress"), checks(but(OLD1, "nothing-for-egress", "count-for-egress")), on("shop", D + "packets", NONE), add("shop", "ingress"), wait(3), checks(OK1), on("shop", D + "packets", map(packets(17, /\d+/))),
  ],
  "30.1-more": [
    // The new one first and the old one still there, the wrong program, and the same one twice.
    up("bpf-wrong-way", "attached-for-egress"), add("shop", "ingress"), checks(but(OK1, "nothing-for-egress", "count-for-egress")), del("shop", "egress"), checks(OK1), del("shop", "ingress"), add("shop", "ingress", "waits.o"), checks(but(OLD1, "nothing-for-egress", "count-for-egress", "other-for-ingress")),
    del("shop", "ingress"), add("shop", "egress", "waits.o"), checks(but(OLD1, "count-for-egress")), del("shop", "egress"), add("shop", "ingress"),
    del("shop", "ingress"), add("shop", "ingress"), add("shop", "ingress"), checks(OK1), on("shop", "tc filter add dev eth0 ingress bpf da obj /srv/cuont.o", "Cannot initialize ELF context!\nUnable to load program"),
  ],
  "30.2": [
    up("bpf-two-orders"), before("30-2"), on("pc", D + "connects", /"port": 500[12]/), on("pc", D + "connects", new RegExp(`"port": 5001\\s+\\},\\s+"value": \\{\\s+"tried": 1,\\s+"opened": 1\\s`)), on("pc", D + "connects", new RegExp(`"port": 5002\\s+\\},\\s+"value": \\{\\s+"tried": 1,\\s+"opened": 0\\s`)),
    on("pc", "/srv/order 5001", NONE), on("pc", D + "connects", /"tried": 2,\s+"opened": 2/), on("pc", `bpftool cgroup show ${C}`, SHOWN), on("pc", "bpftool prog show name see_connects", PROGRAM), on("cafe", "cat /run/kitchen.txt", /^(?:[\d:]{8} soup\n?){2}$/),
    on("pc", `bpftool cgroup detach ${C} sock_ops pinned ${PIN}`, NONE), on("pc", "/srv/order 5001", NONE), on("pc", D + "connects", /"tried": 2,\s+"opened": 2/), on("pc", ATTACH, NONE), on("pc", "/srv/order 5001", NONE), on("pc", D + "connects", /"tried": 3,\s+"opened": 3/),
    before("30-2"), on("pc", D + "connects", /"tried": 1,\s+"opened": 1/),
  ],
  "30.2-fix": [
    up("bpf-no-numbers", "loaded-only"), wait(3), checks(OLD2), on("till", D + "connects", EMPTY), on("till", "bpftool prog show name see_connects", PROGRAM), on("till", `bpftool cgroup show ${C}`, NONE), ...everywhere(["till", "stock"], TRY2), checks(OLD2),
    on("till", ATTACH, NONE), wait(3), checks(OK2), on("till", D + "connects", map(pair("10.7.1.80", 6001, {tried: /\d+/, opened: /\d+/}))), on("till", `bpftool cgroup show ${C}`, SHOWN),
  ],
  "30.2-more": [
    // Loaded again under another name and attached; the program taken away; a name that is not there.
    up("bpf-no-numbers", "loaded-only"), on("till", "bpftool cgroup attach /sys/fs/cgroup sock_ops pinned /sys/fs/bpf/connect", "Error: bpf obj get (/sys/fs/bpf/connect): No such file or directory"), on("till", "bpftool prog load /srv/connects.o /sys/fs/bpf/new", NONE), on("till", `bpftool cgroup attach ${C} sock_ops pinned /sys/fs/bpf/new`, NONE), checks(OK2),
    on("till", `bpftool cgroup detach ${C} sock_ops pinned /sys/fs/bpf/new; rm /sys/fs/bpf/new ${PIN}`, NONE), wait(1), checks(but(OLD2, "program-is-loaded", "program-has-its-name")), on("stock", "mount -t bpf bpf /sys/fs/bpf; bpftool prog load /srv/connects.o /sys/fs/bpf/connects", NONE), checks(but(OLD2, "program-has-its-name")), on("stock", "rm /sys/fs/bpf/connects", NONE), on("till", LOAD, NONE), on("till", ATTACH, NONE), checks(OK2), on("till", LOAD, "Error: failed to pin program sockops\nWarning: bpftool is now running in libbpf strict mode"),
    // No route: the kernel does not begin the connection, so there is no entry.
    on("till", "busybox nc -w 1 10.99.0.1 80 2>&1", "Network is unreachable"), on("till", D + "connects", /^(?![^]*10,99,0,1)[^]*"tried"/),
    // The next network begins without the program of this one.
    up("bpf-two-orders"), on("pc", `bpftool cgroup show ${C}`, SHOWN),
  ],
  "30.3": [
    up("bpf-far-cafe"), on("pc", ping(3, "10.0.2.80"), /time=1\d\d(?:\.\d)? ms/), before("30-3"), on("cafe", D + "waits", map(pair("10.0.2.80", 0, {asked: 3, answered: 3, last_us: /\d{1,4}/}))),
    on("cafe", ping(3, "10.0.1.10"), replies(3)), on("cafe", D + "waits", /"address": \[10,0,1,10\s+\],\s+"port": 0\s+\},\s+"value": \{\s+"asked": 3,\s+"answered": 3,\s+"last_us": 1\d{5}\s/), before("30-3"), on("cafe", D + "waits", map(pair("10.0.2.80", 0, {asked: 3, answered: 3, last_us: /\d{1,4}/}))),
  ],
  "30.3-fix": [
    up("bpf-slow-names", "old-server-first"), wait(12), checks(OLD3), on("shop", D + "waits", new RegExp(pair("10.7.1.53", 53, {asked: /\d+/, answered: 0, last_us: 0}).join(",\\s+\"value\": "))), on("shop", D + "waits", new RegExp(pair("10.7.1.54", 53, {asked: /\d+/, answered: /[1-9]\d*/, last_us: /\d+/}).join(",\\s+\"value\": "))),
    on("shop", "cat /etc/resolv.conf", /^nameserver 10\.7\.1\.53\nnameserver 10\.7\.1\.54$/), ...everywhere(["shop"], TRY3), checks(OLD3), resolver("10.7.1.54"), checks(OK3), on("shop", "ping -c 1 stock.shop.test", replies(1)),
  ],
  "30.3-more": [
    // Both, the good one first; only the old one; nobody at that address; and the name written into /etc/hosts.
    up("bpf-slow-names", "old-server-first"), resolver("10.7.1.54", "10.7.1.53"), checks(OK3), resolver("10.7.1.53"), checks(OLD3), resolver("10.7.1.45"), checks(but(OLD3, "asks-ns-1-first")),
    resolver("10.7.1.53"), on("shop", "echo 10.7.1.90 stock.shop.test >> /etc/hosts", NONE), checks(but(OLD3, "name-comes-at-once", "name-is-in-hosts")),
    // Lines that are not right, and the change with sed that the page speaks of.
    up("bpf-slow-names", "old-server-first"), on("shop", "sed -i s/10.7.1.53/10.7.1.54/ /etc/resolv.conf 2>&1", "Device or resource busy"), on("shop", "echo nameserver ns-2 > /etc/resolv.conf", NONE), checks(but(OLD3, "asks-ns-1-first")),
    on("shop", "echo nameserver 10.7.1.54 10.7.1.53 > /etc/resolv.conf", NONE), checks(but(OLD3, "name-comes-at-once", "asks-ns-1-first")),
  ],
  "30-task": [
    up("bpf-quiet-shop", "old-address"), checks(OLD4), on("shop", D + "connects", NONE), ...everywhere(["shop", "server", "archive"], [...TRY1, ...TRY2, ...TRY3].filter(c => !/filter add/.test(c))), checks(OLD4), on("shop", LOAD, NONE), checks(LOADED4), on("shop", ATTACH, NONE), checks(SEEN4), wait(6),
    on("shop", D + "connects", /"address": \[10,7,1,81\s+\],\s+"port": 6003\s+\},\s+"value": \{\s+"tried": [1-9]\d*,\s+"opened": 0\s/), on("shop", `cat ${CONF}`, "stock=10.7.1.80:6001\ncards=10.7.1.80:6002\ncopies=10.7.1.81:6003"), sed("10.7.1.81", "10.7.1.82"), checks(OK4), wait(4),
    on("shop", D + "connects", /"address": \[10,7,1,82\s+\],\s+"port": 6003\s+\},\s+"value": \{\s+"tried": [1-9]\d*,\s+"opened": [1-9]/),
    on("shop", "bpftool prog load /srv/connects.o /sys/fs/bpf/again --debug; rm /sys/fs/bpf/again", /BEGIN PROG LOAD LOG[^]*processed \d+ insns/), on("shop", D + "connects", /^\[\{\s+"key"/),
  ],
  "30-task-more": [
    // The file first and no program; the server's address; another port; every line changed.
    up("bpf-quiet-shop", "old-address"), sed("10.7.1.81", "10.7.1.82"), checks(but(OLD4, "copies-arrive", "copies-to-the-old-address", "copies-to-the-archive")), sed("10.7.1.82", "10.7.1.80"), checks(but(OLD4, "copies-to-the-old-address")),
    sed("copies=10.7.1.80:6003", "copies=10.7.1.82:6001"), checks(but(OLD4, "copies-to-the-old-address", "copies-to-the-archive")), sed("10.7.1.80", "10.7.1.82"), checks(but(OLD4, "copies-to-the-old-address", "copies-to-the-archive", "others-as-before")),
    on("server", "mount -t bpf bpf /sys/fs/bpf; bpftool prog load /srv/connects.o /sys/fs/bpf/connects", NONE), checks(but(OLD4, "copies-to-the-old-address", "copies-to-the-archive", "others-as-before", "program-is-loaded")),
  ],
};
