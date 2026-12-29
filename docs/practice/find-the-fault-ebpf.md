# The practice page of Part 7: Find the fault, with eBPF

An optional page at the end of Part 7. How a practice page works, and why, is in [find-the-fault.md](find-the-fault.md). This one has its own network, a small
museum, and 7 faults: Part 7 has only two chapters, so it is shorter than the others.

| What | Where |
|---|---|
| Page | `site/practice/find-the-fault-ebpf/`, id `practice-7` |
| Network | `scenarios/practice-ebpf` |
| Proof in the guest | `spike/v86/bench/find-the-fault-ebpf-steps.mjs` |
| Browser test | `tests/find-the-fault-ebpf-browser.cjs`, port 8214 |

**Relies on:** chapters 30 and 31 for the programs, and on 1.4, 3.4, 5.2, 5.4, 5.5, 7.3, 9.2 and 10.4 for what lies below and beside them. The learner writes no C.

**The idea of the page.** A packet from the street passes four places on gate, in this order: XDP, tcpdump, the counter, the firewall. What XDP drops, the other three never see. So where a packet was
seen last says who dropped it. In four of the seven faults an XDP program is wrong, in one the counter, and in two the programs are right and something older is to blame.

## The network

```text
desk  10.7.1.20 --+                                      +-- guest  10.7.2.36
                  +-- house ---- gate ---- street -------+
web   10.7.1.80 --+      10.7.1.1    10.7.2.1            +-- robot  10.7.2.63
                             eth0    eth1, MTU 1300
```

The texts of the page are in its `index.html`, and those of its faults in its `practice-faults.mjs`.

- **gate** forwards. At eth1 it has `drop_blocked` with XDP, and only the robot in its map, and `count`, attached with `tc` for ingress. After them comes a firewall of nft for what goes through.
- **web** has its pages at port 80, a page for the staff at 8080, and a guest book that takes messages at UDP port 6001.
- **guest** opens the list of events and sends a message every few seconds, and **robot** asks for the first page about once in a second. Both do it by themselves, because a learner runs one command at a time: so
  there is always something for tcpdump and the maps to show.

## The hints of the layers

| Layer | When it is good | When it is not |
|---|---|---|
| Link | Every interface is on, and has the MTU of the plan. | One interface is not on, or does not have the MTU of the plan. |
| Address | Every host has its address and its prefix. | One host does not have the address or the prefix of the plan. |
| Route | Every host sends its packets the way that the plan says. | One host does not send its packets the way that the plan says. |
| Forwarding | gate passes packets on. | The router does not pass packets on. |
| XDP | The program drop_blocked is at eth1 of gate, its map has the robot and nobody else, and no other host has a program at its interface. | Something about the XDP programs is not as the plan says. |
| Counter | The program count is attached at eth1 of gate, for the packets that come in, and nowhere else. | The program count is not as the plan says. |
| Firewall | The rules of gate do what the plan says. | The rules are not those of the plan. |

## The faults

| Fault | Layer | Lesson | What somebody says |
|---|---|---|---|
| `receiver-in-the-map` The map had the address of web, and not that of the robot | xdp | 31.2 | The robot is back. It gets our page again, many times in a minute. |
| `only-pings` Another XDP program, no_icmp, was at the gate | xdp | 31.1 | The robot is back. It gets our page again, many times in a minute. |
| `swapped-digits` The map had the address of the guest in the place of that of the robot | xdp | 31.3 | The guest cannot open our pages. The desk can. |
| `page-rule` The rule for the pages on gate named the wrong port | firewall | 10.4 | The guest cannot open our pages. The desk can. |
| `web-no-way-back` web had no route back to the street | route | 5.5 | The guest cannot open our pages. The desk can. |
| `counts-the-house` The program count was on the side of the house | counter | 30.1 | In our report, the number of messages does not grow any more. But new ones still come into the guest book. |
| `web-hears-no-icmp` An XDP program on web dropped the message that a packet is too big | xdp | 31.1 | The guest gets our first page. But the list of events never comes. |

### The map had the address of web, and not that of the robot

`receiver-in-the-map`, xdp, lesson 31.2. Fails with it: `robot-gets-nothing`, `gate-drops-the-robot`, `gate-drops-nobody-else`. All other checks pass.

> The robot is back. It gets our page again, many times in a minute.

- **The last hint:** The map has 10.7.1.80. That is web, whom the robot asks. drop_blocked compares the **sender** of each packet with its map, and the sender is the robot, 10.7.2.63.
- **A short way to find it:**
  1. *ip link show* on gate has drop_blocked at `eth1`, the right place.
  2. Its map has one address, 10.7.1.80, and *dropped* stays 0: no packet from the street has this sender.
  3. The program looks at who sends a packet, and not at where it goes. So the map needs the robot.
- **Its mend:** gate: `bpftool map delete name blocked key 10 7 1 80`; gate: `bpftool map update name blocked key 10 7 2 63 value 0 0 0 0`
- **Another one that passes:** gate: `ip link set dev eth1 xdp off`; gate: `ip link set dev eth1 xdp obj /srv/blocked.o sec xdp`; gate: `bpftool map update name blocked key 10 7 2 63 value 0 0 0 0`
- **Refused:** gate: `bpftool map update name blocked key 10 7 2 63 value 0 0 0 0`. Hint: The robot is in the map now, and that is right. But the address of web is still there too, and the plan has only the robot. Take it out.
- **Refused:** gate: `bpftool map delete name blocked key 10 7 1 80`. Hint: The map of drop_blocked is empty now. Write the address of the robot, 10.7.2.63, into it.
- **Refused:** web: `nft add table ip t; nft add chain ip t in '{ type filter hook input priority 0; }'; nft add rule ip t in ip saddr 10.7.2.63 drop`; web: `tc filter add dev eth0 ingress bpf da obj /srv/count.o`; gate: `bpftool map delete name blocked key 10 7 1 80`; gate: `bpftool map update name blocked key 10 7 2 63 value 0 0 0 0`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** gate: `bpftool map delete name blocked key 10 7 1 80`; gate: `nft insert rule ip wall passing ip saddr 10.7.2.63 drop`. Hint: The robot gets nothing now. But something else stops it, and not drop_blocked: its address, 10.7.2.63, is not in the map. The plan drops its packets at the first place where gate can.
- **Refused:** gate: `ip link set dev eth1 xdp off`. Hint: drop_blocked is not at `eth1` of gate now, and the plan has it there. A program that is loaded begins with an empty map. So load it, and then write the address of the robot into its map.
- **Refused:** robot: `kill $(cat /run/asks.pid)`. Hint: The robot does not ask any more, because it was stopped on its own host. It belongs to somebody else, and another one can come. Choose **Reset network**, and work on the hosts of the museum.

### Another XDP program, no_icmp, was at the gate

`only-pings`, xdp, lesson 31.1. Fails with it: `robot-gets-nothing`, `guest-reaches-web`, `gate-has-the-program`, `gate-drops-the-robot`. All other checks pass.

> The robot is back. It gets our page again, many times in a minute.

- **The last hint:** At `eth1` of gate is no_icmp, and not drop_blocked. It drops every ICMP packet that comes in from the street, and nothing else. Take it away, load `/srv/blocked.o`, and write the address of the robot into its map.
- **A short way to find it:**
  1. The guest gets the page, but no reply to a ping. So something drops ICMP, and lets the robot pass.
  2. *bpftool map dump name blocked* prints nothing at all. An empty map would print *[]*, so there is no map with this name.
  3. *ip link show* on gate has a program at `eth1`, and its name is no_icmp.
- **Its mend:** gate: `ip link set dev eth1 xdp off`; gate: `ip link set dev eth1 xdp obj /srv/blocked.o sec xdp`; gate: `bpftool map update name blocked key 10 7 2 63 value 0 0 0 0`
- **Another one that passes:** gate: `ip -force link set dev eth1 xdp obj /srv/blocked.o sec xdp`; gate: `bpftool map update name blocked key 10 7 2 63 value 0 0 0 0`
- **Refused:** gate: `ip link set dev eth1 xdp off`; gate: `ip link set dev eth1 xdp obj /srv/blocked.o sec xdp`. Hint: The right program is at `eth1` now. But its map is empty: a program that is loaded begins with a new one. Write the address of the robot into it.
- **Refused:** gate: `ip link set dev eth1 xdp off`. Hint: drop_blocked is not at `eth1` of gate now, and the plan has it there. A program that is loaded begins with an empty map. So load it, and then write the address of the robot into its map.
- **Refused:** gate: `ip link set dev eth1 xdp off`; gate: `ip link set dev eth0 xdp obj /srv/blocked.o sec xdp`; gate: `bpftool map update name blocked key 10 7 2 63 value 0 0 0 0`. Hint: gate has an XDP program at `eth0` now, the side of the house. The plan has none there. Take it away. If you loaded it with *xdpgeneric*, use that word to take it away too.

### The map had the address of the guest in the place of that of the robot

`swapped-digits`, xdp, lesson 31.3. Fails with it: `guest-opens-the-page`, `guest-gets-the-events`, `guest-reaches-web`, `messages-arrive`, `messages-are-counted`, `robot-gets-nothing`, `gate-drops-the-robot`, `gate-drops-nobody-else`. All other checks pass.

> The guest cannot open our pages. The desk can.

- **The last hint:** The map has 10.7.2.36, and that is the guest. The robot is 10.7.2.63: somebody has swapped two digits. Take the entry out, and write the right one.
- **A short way to find it:**
  1. *tcpdump* on gate shows no IP packet of the guest, at most ARP. But the guest sends some every few seconds, and *ip neigh* there has the hardware address of gate. So something drops them before tcpdump.
  2. Only XDP does that, and drop_blocked looks at nothing but IPv4, so ARP still gets through. The map of drop_blocked has 10.7.2.36, and *dropped* grows.
  3. The plan has 10.7.2.63 there.
- **Its mend:** gate: `bpftool map delete name blocked key 10 7 2 36`; gate: `bpftool map update name blocked key 10 7 2 63 value 0 0 0 0`
- **Another one that passes:** gate: `ip link set dev eth1 xdp off`; gate: `ip link set dev eth1 xdpgeneric obj /srv/blocked.o sec xdp`; gate: `bpftool map update name blocked key 10 7 2 63 value 0 0 0 0`
- **Refused:** gate: `bpftool map delete name blocked key 10 7 2 36`. Hint: The guest is out of the map, and that is right. But the map does not have the robot, 10.7.2.63, so the robot gets the page.
- **Refused:** gate: `bpftool map update name blocked key 10 7 2 63 value 0 0 0 0`. Hint: The robot is in the map now, and that is right. But the guest is still there too. Take its entry out.
- **Refused:** gate: `ip link set dev eth1 xdp off`. Hint: drop_blocked is not at `eth1` of gate now, and the plan has it there. A program that is loaded begins with an empty map. So load it, and then write the address of the robot into its map.

### The rule for the pages on gate named the wrong port

`page-rule`, firewall, lesson 10.4. Fails with it: `guest-opens-the-page`, `guest-gets-the-events`, `gate-opens-the-pages`, `gate-keeps-8000-closed`. All other checks pass.

> The guest cannot open our pages. The desk can.

- **The last hint:** The list of gate has a rule for port 8000, and none for port 80, where web gives its pages. Take the wrong rule away, and add the right one.
- **A short way to find it:**
  1. The guest gets a reply to a ping, so the way is good, and the guest is not in the map of drop_blocked.
  2. *tcpdump -n -i any* on gate shows its packets for port 80 come in at `eth1`, and not go out at `eth0`. So they get past XDP, and gate drops them later.
  3. *nft list ruleset* on gate has a rule for port 8000, with *packets 0*, and the plan says 80.
- **Its mend:** gate: `nft -a list ruleset`; gate: `nft delete rule ip wall passing handle NUMBER`; gate: `nft add rule ip wall passing tcp dport 80 counter accept`
- **Another one that passes:** gate: `nft insert rule ip wall passing iifname eth1 ip saddr 10.7.2.0/24 tcp dport 80 accept`; gate: `nft delete rule ip wall passing handle $(nft -a list ruleset | sed -n 's/.*dport 8000 .* handle //p')`
- **Refused:** gate: `nft add rule ip wall passing ip saddr 10.7.2.36 accept`. Hint: The pages open again. But your rule lets in more than that: the guest gets the page for the staff now. Take your rule away, and let in only TCP port 80.
- **Refused:** gate: `nft add rule ip wall passing tcp dport 80 counter accept`. Hint: The pages open again. But the rule for port 8000 is still there, and the plan has none. *nft -a list ruleset* shows its handle.
- **Refused:** gate: `nft add rule ip wall passing iifname eth0 tcp dport 80 accept`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** gate: `nft add rule ip wall passing ip saddr 10.7.2.36 tcp dport 80 accept`. Hint: The guest gets the pages again. But gate has no rule that opens TCP port 80, and only that port, for the whole street. Compare your rule with the plan.
- **Refused:** gate: `nft add rule ip wall passing ip saddr 10.7.2.36 accept`; web: `nft add table ip t; nft add chain ip t in '{ type filter hook input priority 0; }'; nft add rule ip t in tcp dport 8080 drop`. Hint: The guest gets the pages again. But gate has no rule that opens TCP port 80, and only that port, for the whole street. Compare your rule with the plan.
- **Refused:** gate: `nft delete table ip wall`. Hint: The page does not find the list of the plan on gate, with policy drop. Without it, the firewall can let in what nobody has allowed. Choose **Reset network**.
- **Refused:** gate: `ip link set dev eth1 xdp off`. Hint: drop_blocked is not at `eth1` of gate now, and the plan has it there. A program that is loaded begins with an empty map. So load it, and then write the address of the robot into its map.

### web had no route back to the street

`web-no-way-back`, route, lesson 5.5. Fails with it: `guest-opens-the-page`, `guest-gets-the-events`, `guest-reaches-web`, `web-route`. All other checks pass.

> The guest cannot open our pages. The desk can.

- **The last hint:** web has no default route. The packets of the guest arrive, and web does not know where to send its answers.
- **A short way to find it:**
  1. New messages of the guest come into the guest book. They need no answer. So the way to web is good, and nothing drops the messages.
  2. *tcpdump* on web shows that the requests of the guest for the pages arrive too, and that no answer leaves.
  3. *ip route* on web has no default route.
- **Its mend:** web: `ip route add default via 10.7.1.1`
- **Another one that passes:** web: `ip route add 10.7.2.0/24 via 10.7.1.1`; web: `ip route add default via 10.7.1.1 dev eth0`
- **Refused:** web: `ip route add 10.7.2.0/24 via 10.7.1.1`. Hint: The guest gets its answers again. But web still does not send all its packets for other networks to 10.7.1.1, as the plan says.
- **Refused:** gate: `ip link set dev eth1 xdp off`. Hint: drop_blocked is not at `eth1` of gate now, and the plan has it there. A program that is loaded begins with an empty map. So load it, and then write the address of the robot into its map.

### The program count was on the side of the house

`counts-the-house`, counter, lesson 30.1. Fails with it: `messages-are-counted`, `counter-at-the-street`, `counter-nowhere-else`. All other checks pass.

> In our report, the number of messages does not grow any more. But new ones still come into the guest book.

- **The last hint:** count is attached at `eth0` of gate, and there it sees only what comes from the house. Take it away there, and attach `/srv/count.o` at `eth1`.
- **A short way to find it:**
  1. The map has key 6, TCP, and no key 17, UDP. So the program runs, and does not see the messages.
  2. *tc filter show dev eth1 ingress* on gate prints nothing. The same command for `eth0` shows count.
  3. At `eth0` it counts what comes from the house: the answers of web.
- **Its mend:** gate: `tc filter del dev eth0 ingress`; gate: `tc filter add dev eth1 ingress bpf da obj /srv/count.o`
- **Another one that passes:** gate: `tc filter add dev eth1 ingress bpf da obj /srv/count.o`; gate: `tc filter del dev eth0 ingress pref 49152`
- **Refused:** gate: `tc filter add dev eth1 ingress bpf da obj /srv/count.o`. Hint: count is at the right place now. But a program is still attached at another place of gate too, so there can be two maps, and nobody knows which one to read. Look at both directions of `eth0` and `eth1`, and take it away.
- **Refused:** gate: `tc filter del dev eth0 ingress`. Hint: count is not attached anywhere on gate now. Attach `/srv/count.o` at `eth1`, for the packets that come in.
- **Refused:** gate: `tc filter del dev eth0 ingress`; gate: `tc filter add dev eth1 egress bpf da obj /srv/count.o`. Hint: count is at `eth1` now, but for the packets that go out. The messages come in there.

### An XDP program on web dropped the message that a packet is too big

`web-hears-no-icmp`, xdp, lesson 31.1. Fails with it: `guest-gets-the-events`, `guest-reaches-web`, `desk-reaches-web`, `web-has-no-program`. All other checks pass.

> The guest gets our first page. But the list of events never comes.

- **The last hint:** web has the program no_icmp at `eth0`. It drops every ICMP packet, also the one in which gate says that a packet is too big for the street. Take it away.
- **A short way to find it:**
  1. The short page comes, and the long one does not. So the size matters, and the MTU to the street is 1300.
  2. *tcpdump -n -i any -c 3 icmp* on gate shows that gate says *need to frag* to web, again and again. On web, tcpdump shows none of it.
  3. Only XDP comes before tcpdump, so XDP drops it on web: *ip link show* there has no_icmp at `eth0`.
- **Its mend:** web: `ip link set dev eth0 xdp off`
- **Another one that passes:** web: `ip link set eth0 down`; web: `ip link set dev eth0 xdp off`; web: `ip link set eth0 up`; web: `ip route add default via 10.7.1.1`
- **Refused:** web: `ip link set eth0 mtu 1300`. Hint: The guest gets the list again. But web still has a program that drops every ICMP packet, and the plan has none there.
- **Refused:** gate: `ip link set eth1 mtu 1500`; web: `ip link set dev eth0 xdp off`. No hint of its own: the page lists what does not work, and what the learner has changed.
- **Refused:** gate: `nft add rule ip wall passing icmp type destination-unreachable accept`. No hint of its own: the page lists what does not work, and what the learner has changed.

## Decisions

1. **Seven faults.** Two chapters taught two programs that this page can use well. More faults would be the same ones with other numbers.
2. **No fault is a fix step or a task of these chapters.** Those are: count for the wrong direction (30.1), a program that is loaded and not attached (30.2), a name server that is silent (30.3), an old address (task of 30), no_icmp at the
   wrong one of two interfaces (31.1), an address back to front (31.2), a customer beside the noisy host in the map (31.3), and no program at all (task of 31). Here the map names the receiver, or the guest in the place of the robot; the program is
   another one; the counter is at the other interface; and no_icmp breaks something that nobody would think of.
3. **An address in another byte order is no fault here,** because 31.2 has it as its fix step.
4. **Taking the program away is refused,** although the guest then gets its pages again: the robot comes back. In 31.3, a rule of nft in the place of the program was right. Here the plan has the program, and Check holds the network to it.
5. **`see_connects` and `see_waits` are left out.** All hosts of the lab share one group at the top, so `see_connects` would show the connections of every host. `see_waits` would need a fault of speed, and such a check fails by chance.
6. **The robot asks for a page, and does not ping.** no_icmp in the place of drop_blocked would stop a ping, and the symptom would be another one.
7. **MTU 1300 stands at eth1 of gate only,** so web has to hear of it with ICMP. That is what no_icmp on web breaks.
8. **web forgets the size it has learned** when that fault comes, because its default route is taken out and put back.
9. **`as-planned`, and not `rebuild`.** Taking all programs off the interfaces and waiting until their maps are gone is faster than a build. gate is the last host in it, because its services wait until no map named *blocked* or *packets* is left.
10. **The whole plan is checked,** also what no fault touches: the MTU of gate, web and the guest, that the other hosts have no rules and no program at their interface, and that the desk still opens the page for the staff. Otherwise something that a
   learner tried first and left behind would pass, although the page says that it finds nothing else that is broken.
11. **The rule for port 8000 has to go.** Nobody listens there, but the plan has no such rule. The rule for port 80 may be written in many ways. It has to be for the whole street, and not for one sender.
    More rules on gate that only drop, such as one for the robot, are allowed once the map is right: they open nothing.
12. **The rules have counters** where 31.3 taught them, on the two rules for ports. Hint compares the rules without the numbers (`nft -s`).

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), on the site's own machine, with this scenario and the programs of `site/bpf-tools/`. In `spike/v86`:

```sh
node bench/first-network.mjs --steps ./find-the-fault-ebpf-steps.mjs
```

On 2026-12-29 all 211 expectations held. For every fault they prove:

- the fault makes the listed checks fail, and all others pass;
- what the short way to find it says, as far as a command shows it;
- each refused mend above gives the listed result, and the page has the hint above for it. No such hint fits before the learner has changed anything;
- the page's mend and another one pass every check.

They also prove that every host is back to the plan after a learner has changed much, also programs and rules on the wrong hosts, and that a build with a fault gives the same as the fault on a network that runs.

`tests/find-the-fault-ebpf-browser.cjs` goes through every fault once on the page, four at 390 px light and three at 1200 px dark, side by side. It passed in 9 minutes beside another emulator, and in 50 minutes with the
browser's processor at a third of its speed (`SLOW=3`).

What the guest taught:

- drop_blocked lets ARP through. In 80 seconds with the guest in the map, tcpdump on gate showed one ARP request and its reply, and no IP packet.
- With no_icmp on web, tcpdump on gate shows *need to frag* going out to web, and tcpdump on web shows nothing.
- `/etc/lab/rules` exists on every host as an empty file, because the hosts share one file system and a file is mounted over it. So a check cannot ask whether it is there.

**Not verified**

- Nothing was run on a real phone. No learner has tried the page.
