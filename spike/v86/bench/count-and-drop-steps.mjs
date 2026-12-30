// The commands of the project "Count unwanted traffic, then drop it" (docs/projects/count-and-drop.md), and the checks of each step in the
// states that a learner can reach, for first-network.mjs --steps. Each step: [command, what its output must contain (text or a
// pattern; optional)]. The network is built once (before), and every section starts from there.
export const tools = ["bpf-tools", "bpf-cc"];
const S = "count-and-drop";
const sh = (...faults) => [`for f in ${faults.join(" ")}; do sh /root/scn/${S}/faults/$f.apply.sh || exit; done`, `fault '${faults.at(-1)}' applied`];
const TIME = "visitors-get-the-time", PAGE = "visitors-get-the-page", OTHER = "other-ports-go-on", FROM = "a-senders-port-does-not-count", SENDS = "device-still-sends";
const ASK = "visitors-ask", LET_IN = [TIME, PAGE, OTHER, FROM], file = name => [`${name}-compiles`, `${name}-is-taken`, `${name}-is-loaded`];
const LISTEN = "listen-at-the-door", NO161 = "no-packet-for-161", NO69 = "no-packet-for-69", AT = "a-program-is-at-eth0", MAP = "has-the-map-closed", NONE = "the-kernel-refuses-none";
const ANOTHER = ["close-another-port", "another-port-is-closed", "open-it-again", "it-is-open-again"], CLOSED = ANOTHER.slice(0, 3), COUNTS = "counts-what-it-drops";
const IN161 = "port-161-is-in-the-map", IN69 = "port-69-is-in-the-map", STRANGE = "a-strange-port-is-in-the-map";
const UDP = "counts-udp-by-port", TCP = "counts-tcp-by-port", BACK = "counts-back-to-front", SENDER = "counts-the-senders-port", ONE = "counts-in-one-entry", PORTS = "has-the-map-ports";
const KEEPS = "script-keeps-the-numbers", ADDS = "script-adds-what-is-missing", ERROR = "script-says-an-error";
// The checks of a step as the page has them: those that must pass, and those that only choose a hint.
export const STEPS = {
  1: [[ASK, ...LET_IN, SENDS, "map-before", "known-packets", "map-after", UDP, TCP], [BACK, SENDER, ONE, PORTS, AT, ...file("count")]],
  2: [[ASK, ...LET_IN, SENDS, LISTEN, NONE, NO161, AT], [...file("drop")]],
  3: [[ASK, ...LET_IN, SENDS, MAP, LISTEN, NONE, NO161, NO69, ...ANOTHER, COUNTS], [AT, IN161, IN69, STRANGE, ...file("list")]],
  4: [[ASK, ...LET_IN, SENDS, MAP, LISTEN, NONE, NO161, NO69, KEEPS, ADDS], [ERROR, AT, IN161, IN69, STRANGE]],
};
// want: {name: false or true} for the checks that do not have their usual result (pass, and for a hint check fail); null is either.
const check = (step, want = {}) => {
  const [must, hint] = STEPS[step], names = [...must, ...hint];
  for (const name of Object.keys(want)) if (!names.includes(name)) throw new Error(`Step ${step} has no check ${name}`);
  const line = names.map(name => `${name}=${want[name] === null ? "(pass|fail)" : (want[name] ?? !hint.includes(name)) ? "pass" : "fail"}`).join(" ");
  return [`LAB_TIMEOUT_SCALE=2 lab-check ${names.join(" ")}`, new RegExp(`LAB-CHECK ${line}\\s*$`)];
};
const to = (value, names) => Object.fromEntries(names.flat().map(name => [name, value]));
const off = (...names) => to(false, names), on = (...names) => to(true, names), either = (...names) => to(null, names);
// Changes a file of the server, as the learner does it in the field: [what stands there, what the learner writes].
const edit = (name, ...changes) => {
  const js = changes.map(([a, b]) => [Buffer.from(a).toString("base64"), Buffer.from(b).toString("base64")]);
  // awk replaces the first place, over the ends of lines too.
  return [`on server '[ -e /run/first/${name} ] || cp /srv/${name} /run/first/; cp /run/first/${name} /srv/${name}'` + js.map(([a, b]) =>
    ` && on server 'a=$(echo ${a} | base64 -d); b=$(echo ${b} | base64 -d); A="$a" B="$b" awk "BEGIN {RS = sprintf(\\"%c\\", 1); ORS = \\"\\"} {i = index(\\$0, ENVIRON[\\"A\\"]); if (!i) {print \\"NOT FOUND\\" > \\"/dev/stderr\\"; exit 1} print substr(\\$0, 1, i - 1) ENVIRON[\\"B\\"] substr(\\$0, i + length(ENVIRON[\\"A\\"]))}" /srv/${name} > /run/new && cat /run/new > /srv/${name}'`).join(""), /^$/];
};
const make = name => [`on server bpf-cc -o /srv/${name}.o /srv/${name}.c`, /^$/];
const OFF = ["on server ip link set dev eth0 xdp off; sleep 1", /^$/];
const load = (name, word = "xdp") => [`on server ip link set dev eth0 ${word} obj /srv/${name}.o sec xdp`, /^$/];
// Writes the line, compiles it and puts the program in place of the one before.
const use = (name, ...changes) => [edit(`${name}.c`, ...changes), make(name), OFF, load(name)];
const L1 = "/* Your line: port = ... */", L2 = "/* Your lines: which packets\n     are dropped? */", L3 = "/* Your lines: count the packet\n     and drop it, or not? */";
const SHORT = ["(void *)(ip + 1) > end", "(void *)(udp + 1) > end"];
const dump = (map, want) => [`on server bpftool map dump name ${map}`, want];
const VISIT = ["on visitors sh /srv/visit.sh", /^The time: 5 of 5 got an answer\.\nThe page: 5 of 5 got an answer\.$/];
const LOADED = n => on(AT, file(n)), UP2 = ["done-1"], UP3 = [...UP2, "done-2", "begin-3"], UP4 = [...UP3, "done-3", "begin-4"];
const IS = "if (ip->protocol == IPPROTO_UDP &&\n      udp->dest == bpf_htons(161))\n    return XDP_DROP;";
const RIGHT3 = "if (n) {\n    *n += 1;\n    return XDP_DROP;\n  }", REFUSED = /BPF program load failed: Permission denied/;
const add = (port, more = "") => [`on server bpftool map update name closed key ${port} 0 0 0 value 0 0 0 0${more}`, /^$/];

// The first files as the scenario has them, because done-N changes them. list.c and rules.sh come with begin-3 and begin-4, and edit keeps them.
// Neither of them is on the server before, and no file there names a port.
export const before = [[`lab-up ${S}`, `LAB-UP ${S}`], ["on server 'mkdir /run/first && cp /srv/*.c /run/first/'", /^$/]];
export const sections = {
  "1 count": [
    // The programs of chapters 30 and 31 are in /srv too: they come with bpftool.
    ["on server ls /srv/list.c /srv/rules.sh 2>&1", /^ls: [^\n]*list\.c[^\n]*No such file or directory\nls: [^\n]*rules\.sh[^\n]*No such file or directory$/], ["on server 'grep -lE \"ntohs|161|69\" /srv/count.c /srv/drop.c /srv/packet.h'", /^$/], ["on server 'grep -lwE \"161|69\" /srv/*.c'", /^$/], VISIT, check(1, {...off(UDP, TCP), ...on("count-compiles", "count-is-taken")}),
    // As it is: everything in one entry.
    make("count"), load("count"), check(1, {...off(UDP, TCP), ...on(ONE, PORTS), ...LOADED("count")}),
    ...use("count", [L1, "port = bpf_ntohs(udp->dest);"]), check(1, {...on(PORTS), ...LOADED("count")}),
    dump("ports", /"key": 161,\n\s+"value": \d+/), dump("ports", /"key": 123,/), dump("ports", /"key": 80,/),
    ["on server ss -lun", /10\.7\.1\.80:123 /], ["on server ss -ltn", /0\.0\.0\.0:80 /], ["on server ss -lun", /^(?![^]*:161)/],
  ],
  "1 wrong": [
    ...use("count", [L1, "port = udp->dest;"]), check(1, {...off(UDP, TCP), ...on(BACK, PORTS), ...LOADED("count")}),
    ...use("count", [L1, "port = bpf_ntohs(udp->source);"]), check(1, {...off(UDP, TCP), ...on(SENDER, PORTS), ...LOADED("count")}),
    ...use("count", [L1, "port = bpf_ntohl(udp->dest);"]), check(1, {...off(UDP, TCP), ...on(PORTS), ...LOADED("count")}),
    ...use("count", [L1, "port = ip->protocol;"]), check(1, {...off(UDP, TCP), ...on(PORTS), ...LOADED("count")}),
  ],
  "1 on the way": [
    // The file is right, and the program is still the old one; then it does not compile.
    make("count"), load("count"), edit("count.c", [L1, "port = bpf_ntohs(udp->dest);"]), check(1, {...off(UDP, TCP), ...on(ONE, PORTS, AT, "count-compiles", "count-is-taken")}),
    edit("count.c", [L1, "port = bpf_ntohs(udp->dest)"]), ["on server bpf-cc -o /srv/count.o /srv/count.c 2>&1", "/srv/count.c:33: error: ';' expected at the end of this line"],
    check(1, {...off(UDP, TCP), ...on(ONE, PORTS, AT)}),
    // An old program is in the way.
    edit("count.c", [L1, "port = bpf_ntohs(udp->dest);"]), make("count"), ["on server ip link set dev eth0 xdp obj /srv/count.o sec xdp 2>&1", "XDP program already attached"],
  ],
  "1 other ways": [
    // Only UDP: the page is not counted.
    ...use("count", [L1, "port = bpf_ntohs(udp->dest);"], ["ip->protocol != IPPROTO_UDP\n   && ip->protocol != IPPROTO_TCP", "ip->protocol != IPPROTO_UDP"]), check(1, {...off(TCP), ...on(PORTS), ...LOADED("count")}),
    // Right: the two bytes by hand, and with a safe addition.
    ...use("count", [L1, "port = udp->dest >> 8 |\n    (udp->dest & 0xff) << 8;"], ["*n += 1;", "__sync_fetch_and_add(n, 1);"]), check(1, {...on(PORTS), ...LOADED("count")}),
  ],
  "2 drop": [
    sh(...UP2), check(2, {...off(NONE, NO161), ...on("drop-compiles", "drop-is-taken")}),
    // The file as it is, attached.
    ...use("drop"), check(2, {...off(NONE, NO161), ...on(file("drop"))}),
    // Without a look at the end of the packet, the verifier does not take it.
    edit("drop.c", [L2, IS]), make("drop"), OFF,
    ["on server ip link set dev eth0 xdp obj /srv/drop.o sec xdp 2>&1 | tail -n 14", /; if \(ip->protocol == IPPROTO_UDP &&[^]*invalid access to packet, off=36 size=2, R0\(id=0,off=36,r=34\)\nR0 offset is outside of the packet\n[^]*Permission|; udp->dest == bpf_htons\(161\)\)[^]*invalid access to packet, off=36 size=2, R0\(id=0,off=36,r=34\)\nR0 offset is outside of the packet/],
    ["on server ip link set dev eth0 xdp obj /srv/drop.o sec xdp 2>&1", REFUSED], check(2, {...off(NONE, NO161, AT), ...on("drop-compiles")}),
    ...use("drop", SHORT, [L2, IS]), check(2, {...on(file("drop"))}), VISIT,
  ],
  "2 too much": [
    sh(...UP2),
    // By the address of the sender, which is that of every visitor.
    ...use("drop", [L2, "if (ip->saddr == bpf_htonl(0x0a070101))\n    return XDP_DROP;"]), check(2, {...off(LET_IN), ...on(file("drop"))}),
    // Every UDP packet, and all but the two ports that are in use.
    ...use("drop", [L2, "if (ip->protocol == IPPROTO_UDP)\n    return XDP_DROP;"]), check(2, {...off(TIME, OTHER, FROM), ...on(file("drop"))}),
    ...use("drop", SHORT, [L2, "if (ip->protocol == IPPROTO_UDP &&\n      udp->dest != bpf_htons(123))\n    return XDP_DROP;"]), check(2, {...off(OTHER), ...on(file("drop"))}),
  ],
  "2 other words": [
    sh(...UP2),
    // By the length: a visitor whose question is as long as the text of the device gets no answer.
    ...use("drop", SHORT, [L2, "if (ip->protocol == IPPROTO_UDP &&\n      udp->len == bpf_htons(15))\n    return XDP_DROP;"]), check(2, {...off(TIME), ...on(file("drop"))}), VISIT,
    // Everything.
    ...use("drop", [L2, "return XDP_DROP;"], ["\n\n  return XDP_PASS;\n}", "\n}"]), check(2, {...off(LET_IN), ...on(file("drop"))}),
  ],
  "2 too little": [
    sh(...UP2),
    // = in place of ==: the compiler says so.
    edit("drop.c", SHORT, [L2, IS.replace("==", "=")]), ["on server bpf-cc -o /srv/drop.o /srv/drop.c 2>&1", "/srv/drop.c:22: error: = stores a value here. To compare, write =="], check(2, {...off(NONE, NO161)}),
    ...use("drop", SHORT, [L2, "if (udp->dest == 161)\n    return XDP_DROP;"]), check(2, {...off(NONE, NO161), ...on(file("drop"))}),
    // The port of the sender too, and a firewall that drops after XDP.
    ...use("drop", SHORT, [L2, "if (udp->dest == bpf_htons(161) ||\n      udp->source == bpf_htons(161))\n    return XDP_DROP;"]), check(2, {...off(FROM), ...on(file("drop"))}),
    OFF, ["on server \"nft add table ip f; nft add chain ip f input '{ type filter hook input priority 0; }'; nft add rule ip f input udp dport 161 drop\""],
    check(2, {...off(NO161, AT), ...on("drop-compiles", "drop-is-taken")}),
  ],
  "2 other ways": [
    sh(...UP2),
    ...use("drop", [L2, "if (ip->protocol != IPPROTO_UDP)\n    return XDP_PASS;\n  if ((void *)(udp + 1) > end)\n    return XDP_PASS;\n  if (bpf_ntohs(udp->dest) == 161)\n    return XDP_DROP;"]), check(2, {...on(file("drop"))}),
    ...use("drop", [L2, "if ((void *)(udp + 1) <= end &&\n      udp->dest == bpf_htons(161))\n    return XDP_DROP;"]), check(2, {...on(file("drop"))}),
    // The other word for the hook, and -force of the task of chapter 31.
    OFF, load("drop", "xdpgeneric"), check(2, {...on(file("drop"))}), ["on server ip link set dev eth0 xdpgeneric off"],
    load("count"), ["on server ip -force link set dev eth0 xdp obj /srv/drop.o sec xdp", /^$/], check(2, {...on(file("drop"))}),
  ],
  "3 a list": [
    sh(...UP3), check(3, {...off(MAP, NONE, NO69, CLOSED, COUNTS), ...on(AT, "list-compiles", "list-is-taken")}),
    ["on server tcpdump -n -c 2 udp and not port 123", /10\.7\.1\.1\.\d+ > 10\.7\.1\.80\.69: /],
    ...use("list", [L3, RIGHT3]), check(3, {...off(NONE, NO161, NO69, COUNTS), ...LOADED("list")}),
    add(161), check(3, {...off(NONE, NO69, COUNTS), ...on(IN161), ...LOADED("list")}),
    add(69), check(3, {...on(IN161, IN69), ...LOADED("list")}), VISIT, dump("closed", /"key": 161,\n\s+"value": [1-9]/),
  ],
  "3 the verifier": [
    sh(...UP3), edit("list.c", [L3, "*n += 1;\n  return XDP_DROP;"]), make("list"), OFF,
    ["on server ip link set dev eth0 xdp obj /srv/list.o sec xdp 2>&1 | tail -n 9", /; \*n \+= 1;[^]*R0 invalid mem access 'map_value_or_null'/],
    edit("list.c", [L3, "if (!n)\n    *n += 1;"]), make("list"), ["on server ip link set dev eth0 xdp obj /srv/list.o sec xdp 2>&1 | tail -n 9", /R0 invalid mem access 'scalar'/],
    check(3, {...off(MAP, NONE, NO161, NO69, CLOSED, COUNTS), ...on("list-compiles")}),
    // The file as it is drops nothing, whatever is in the map.
    ...use("list"), add(161), add(69), check(3, {...off(NONE, NO161, NO69, "another-port-is-closed", COUNTS), ...on(IN161, IN69), ...LOADED("list")}),
  ],
  "3 wrong": [
    sh(...UP3),
    // Drops without counting; the other way round; and the time server's port in the map.
    ...use("list", [L3, "if (n)\n    return XDP_DROP;"]), add(161), add(69), check(3, {...off(COUNTS), ...on(IN161, IN69), ...LOADED("list")}),
    // Without braces, only the first line belongs to the if.
    ...use("list", [L3, "if (n)\n    *n += 1;\n    return XDP_DROP;"]), check(3, {...off(TIME, OTHER, FROM, "it-is-open-again", COUNTS), ...LOADED("list")}),
    ...use("list", [L3, "if (!n)\n    return XDP_DROP;"]), add(161), add(69), check(3, {...off(TIME, OTHER, FROM, NONE, NO161, NO69, "another-port-is-closed", "it-is-open-again", COUNTS), ...on(IN161, IN69), ...LOADED("list")}),
    ...use("list", [L3, RIGHT3]), add(161), add(69), add(162), check(3, {...off(OTHER), ...on(IN161, IN69, STRANGE), ...LOADED("list")}),
    [`on server bpftool map delete name closed key 162 0 0 0`, /^$/], add(123), check(3, {...off(TIME, FROM), ...on(IN161, IN69, STRANGE), ...LOADED("list")}),
  ],
  "3 other ways": [
    sh(...UP3),
    // Both ports in the program, and no list.
    ...use("drop", SHORT, [L2, "if (udp->dest == bpf_htons(161) ||\n      udp->dest == bpf_htons(69))\n    return XDP_DROP;"]), check(3, {...off(MAP, CLOSED, COUNTS), ...on(AT, "list-compiles", "list-is-taken")}),
    // Without braces, only the first line belongs to the if.
    ...use("list", [L3, "if (n)\n    *n += 1;\n    return XDP_DROP;"]), check(3, {...off(TIME, OTHER, FROM, "it-is-open-again", COUNTS), ...LOADED("list")}),
    ...use("list", [L3, "if (n > 0) {\n    if (++*n)\n      return XDP_DROP;\n  }"]), add(161), add(69), check(3, {...on(IN161, IN69), ...LOADED("list")}),
    edit("list.c", [L3, "if (NULL != n) {\n    *n += 1;\n    return XDP_DROP;\n  }"]), make("list"), OFF, load("list"),
    // A loop over the bytes of the header, which the verifier follows.
    edit("list.c", [L3, "for (int i = 0; i < 8; i++)\n    port += ((__u8 *)udp)[i];\n  if (n && port)\n    return XDP_DROP;"]), make("list"), OFF, load("list"),
    ...use("list", [L3, "if (!n)\n    return XDP_PASS;\n  (*n)++;\n  return XDP_DROP;"]), add(161), add(69), check(3, {...on(IN161, IN69), ...LOADED("list")}),
    ...use("list", [L3, "if (n != NULL) {\n    __sync_fetch_and_add(n, 1);\n    return XDP_DROP;\n  }"], ["return XDP_PASS;\n}", "return n ? XDP_DROP : XDP_PASS;\n}"]), add(161), add(69), check(3, {...on(IN161, IN69), ...LOADED("list")}),
  ],
  "4 the numbers": [
    sh(...UP4), check(4, {...off(KEEPS), ...on(AT, IN161, IN69)}),
    edit("rules.sh", ["value 0 0 0 0", "value 0 0 0 0 noexist"]), ["on server sh /srv/rules.sh 2>&1", /^Error: update failed: File exists\nError: update failed: File exists$/], check(4, on(AT, IN161, IN69)),
    edit("rules.sh", ["value 0 0 0 0", "value 0 0 0 0 exist"]), check(4, {...off(ADDS, KEEPS), ...on(AT, IN161, IN69)}),
    edit("rules.sh", ["value 0 0 0 0", "value 0 0 0 0 any"]), check(4, {...off(KEEPS), ...on(AT, IN161, IN69)}),
  ],
  "4 other ways": [
    sh(...UP4),
    // bpftool also takes the word before the value.
    edit("rules.sh", ["value 0 0 0 0", "noexist value 0 0 0 0"]), check(4, on(AT, IN161, IN69)),
    // The word on a line of its own, and no sign that the command goes on.
    edit("rules.sh", ["value 0 0 0 0", "value 0 0 0 0\n    noexist"]), check(4, {...off(KEEPS), ...on(ERROR, AT, IN161, IN69)}),
    // A word that it does not know, and a list with a port less.
    edit("rules.sh", ["value 0 0 0 0", "value 0 0 0 0 noexists"]), check(4, {...off(ADDS), ...on(ERROR, AT, IN161, IN69)}),
    edit("rules.sh", ["161 69", "161"]), check(4, {...off(ADDS, KEEPS), ...on(AT, IN161, IN69)}),
    // Right: asks first whether the entry is there.
    edit("rules.sh", ["bpftool map update", "bpftool map lookup name closed key $port 0 0 0 > /dev/null || bpftool map update"]), check(4, on(AT, IN161, IN69)),
  ],
  // The page builds the start of a step anew after a reload or Reset network. 4 is the longest.
  "rebuild": [[`time lab-up ${S} ${UP4.join(" ")}`, `LAB-UP ${S} ${UP4.join(" ")}`], check(4, {...off(KEEPS), ...on(AT, IN161, IN69)}), [`lab-up ${S} ${UP3.join(" ")}`, "LAB-UP"], check(3, {...off(MAP, NONE, NO69, CLOSED, COUNTS), ...on(AT, "list-compiles", "list-is-taken")})],
};
