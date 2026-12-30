# The project of Part 7: Count unwanted traffic, then drop it

An optional project at the end of Part 7, in four steps on one network. The network is the scenario `scenarios/count-and-drop`, in the shared format. The
learner completes three short programs in C, and a script. Every command and output below was run in a real guest: see "What I verified".

**Relies on:** chapter 30 (a hook, a map with *key* and *value*, `bpftool map dump`, the verifier), chapter 31 (`ip link set dev eth0 xdp obj FILE sec xdp` and `xdp off`, the verdicts, `bpftool map update`),
a router that puts its own address into packets (9.1), ports and who listens (12.1, 12.2), *port unreachable* (12.2), the filter words of tcpdump (12.4), `tcpdump -n -c` (2.2), and a file in C that is saved, compiled and run (26.1), with `htons` (26.1). The steps name lessons only where they say so; the
closed hints name the others.

## Summary

| Step | What the learner does | Ideas from | What is in the way |
|---|---|---|---|
| 1. Count what comes in | Completes a program that counts packets, and finds in its map the port that nobody asked for | 30.1, 12.2 | All packets have the same sender. The number of the port has its two bytes in the order of the network |
| 2. Drop what nobody asked for | Completes a program that drops exactly these packets | 31.1 | The verifier refuses it at first: the file looks at the end of the packet too early |
| 3. Change the rule while the program runs | Completes a program that asks a map, finds a second port, and writes both into the map | 31.2 | The verifier refuses an address that can be NULL |
| 4. Keep the numbers | Finds in the manual how to leave an entry alone that is there | The manual | A script writes the entries again every five seconds, and the numbers with them |

How to read this document: quoted text (`>`) is what the learner reads. In the tables and the "Done when" lines a command stands
inside the sentence to save space; on the page, a command with arguments gets a block of its own. Hints are tried from
the top, and the first one that fits is shown.

The introduction:

> A server tells the time, and it has a page. Its owner sees more packets than the visitors send. In this project you find out what else comes in, with a small program of your own
> inside the kernel. Then you change the program: it drops what nobody asked for, and every visitor still gets an answer.
>
> You need what chapters 30 and 31 taught, ports from chapter 12, how to save and compile a file in C from 26.1, and one word from the manual. You do not write whole programs. Each file is nearly ready, and you complete it. There are four steps, all on
> the same network, and the page checks each one. The project is optional.
>
> The page remembers your step and what you wrote. The network itself lives in this tab only. When you come back later, the page builds it again as it is
> at the start of your step. Then save your file again.

---

## Step 1: Count what comes in

```text
 the visitors ──┐
                ├── town ──── router ──── server
      ?       ──┘                 10.7.1.1    10.7.1.80
```

Picture: yes. It has the question mark, and no name and no address for it.

> The server listens at two ports: UDP port 123 for the time, and TCP port 80 for the page. Its visitors live in a town. The router of the town puts its own address into every packet that leaves it, as in 9.1. So on the server, all packets have the same
> sender, 10.7.1.1.
>
> Something in the town also sends packets that nobody asked for. The sender's address does not tell you which ones they are. But each packet also says for which port it is.
>
> The file below is an XDP program. It counts packets in the map *ports*, and lets all of them go on. One line is missing, so it puts everything into the entry 0. Complete it: the map should have an entry for each port that packets are sent to.
>
> | In the program | What it is |
> |---|---|
> | `ip->saddr` | The address of the sender |
> | `ip->protocol` | The number of the protocol: 6 is TCP, and 17 is UDP |
> | `udp->source` | The port that the packet comes from |
> | `udp->dest` | The port that the packet is sent to, *destination* |
> | `bpf_ntohs` | Turns the two bytes of a port round, as `htons` in 26.1 does |
>
> The arrow means: this part of the header. A TCP header has its two ports at the same place as a UDP header, so *udp* is right for both.

The field: `/srv/count.c` on server.

> Choose **Save**, and compile the file on the server:
>
> ```sh
> bpf-cc -o /srv/count.o /srv/count.c
> ```
>
> Then attach the program at `eth0` for the hook XDP, as in lesson 31.1. Wait a few seconds, and look at the map *ports*.
>
> On visitors, this file asks five times for the time and five times for the page:
>
> ```sh
> sh /srv/visit.sh
> ```
>
> **Done when:** the map has an entry for each port that packets are sent to, every visitor still gets an answer, and you have found the port that nobody asked for.

A closed part, "What is bpf-cc?":

> bpf-cc is a small compiler of this course. It knows only as much of C as short programs for packets need. On your own computer you use clang for the same file:
>
> ```text
> clang -target bpf -O2 -g -c count.c -o count.o
> ```
>
> It also needs `packet.h` beside the file, and the package libbpf-dev. On Debian and Ubuntu on a 64-bit PC, add `-I/usr/include/x86_64-linux-gnu`.
>
> The first line of the file reads `packet.h`, which has the names of the kernel, such as `XDP_PASS`.

Tabs: server, visitors. Chips: `bpf-cc -o /srv/count.o /srv/count.c`, `bpftool map dump name ports`, `ip link show dev eth0`, `ss -lun`, `sh /srv/visit.sh`.

Closed hints:

> **Hint 1.** The map shows only the entry 0? Then the file is not complete, not saved, not compiled, or the old program is still attached. An interface has room for one XDP program, so take the old one away first (lesson 31.1).
>
> **Hint 2.** A packet has two ports. Which one tells you what the packet is for: the port that it comes from, or the port that it is sent to?
>
> **Hint 3.** For the question: `ss -lun` shows the UDP ports at which programs listen (lesson 12.2), and `ss -ltn` the TCP ports.
>
> **Outline**
>
> 1. In the file, put the right port into the variable *port*, in the order of this computer. The line ends with a semicolon.
> 2. Save, compile, and attach the program.
> 3. Wait some seconds, and look at the map. Each *key* is a port, and its *value* is the number of packets.
> 4. Compare the ports with those at which the server listens.

| Check | Must |
|---|---|
| `visitors-ask`, `map-before`, `known-packets`, `map-after` | pass always: they send packets, and write down what the next checks read |
| `visitors-get-the-time`, `visitors-get-the-page`, `other-ports-go-on`, `a-senders-port-does-not-count`, `device-still-sends` | pass (they were right) |
| `counts-udp-by-port`, `counts-tcp-by-port` | pass: six packets for UDP port 2000 are in the entry 2000, and one for TCP port 2001 in the entry 2001 |
| `counts-back-to-front`, `counts-the-senders-port`, `counts-in-one-entry`, `has-the-map-ports`, `a-program-is-at-eth0`, `count-compiles`, `count-is-taken`, `count-is-loaded` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| `device-still-sends` fails | What nobody asked for does not come any more, and at first it did. Choose **Reset network**. |
| One of the other four that were right fails | Some visitors get no answer any more. In this step, no packet is dropped: the program ends with `XDP_PASS` for each one. If you changed something else, choose **Reset network**. |
| `count-compiles` fails | The compiler does not take the file. On the server, compile it and read what it says. After the name of the file stands the number of the line: `bpf-cc -o /srv/count.o /srv/count.c` |
| `count-is-taken` fails | The file compiles, but the verifier refuses the program. On the server, attach it and read the end of the list that it prints. |
| `a-program-is-at-eth0` fails | No XDP program is at eth0 of the server. Compile the file, and attach it: `ip link set dev eth0 xdp obj /srv/count.o sec xdp` |
| `count-is-loaded` fails | The program at eth0 is not the one that your file makes. Compile the file again. Then take the old program away, and attach the new one. If you loaded the old one with *xdpgeneric*, use that word here too: `ip link set dev eth0 xdp off` |
| `has-the-map-ports` fails | The program at eth0 has no map with the name *ports*. Leave the first part of the file as it was. |
| `counts-in-one-entry` passes | Everything is in the entry 0. The program puts nothing into the variable *port* yet. |
| `counts-back-to-front` passes | Each packet is in an entry of its port, but the two bytes of the number are in the wrong order. The table has the function that turns them. |
| `counts-the-senders-port` passes | The map counts by the port that a packet comes from. Every new question of a visitor comes from another port, so the map gets longer and longer. Use the other port. |
| `counts-udp-by-port` passes | UDP packets are in the right entries, but TCP packets are not. The page comes over TCP. Leave the line with `IPPROTO_TCP` as it was. |
| Any other result | Check sent six packets to UDP port 2000, and the entry 2000 did not grow by six. The variable *port* needs the port that the packet is sent to, in the order of this computer. For the two bytes of a port, the function is `bpf_ntohs`. |

The question:

> **Which port gets packets that nobody asked for?**
>
> Packets for it come all the time, and no program of the server listens there. When you have used Check, the map also has the ports 162, 2000, 2001 and 5000: Check sent a few packets there.
>
> The number of the port

| Answer | Reply |
|---|---|
| 161, also as *port 161*, *udp 161* or *161/udp* | Right. It gets about four packets a second, and no program listens there. |
| 123 | Not this one. A program of the server listens at UDP port 123: it tells the time. `ss -lun` shows it. |
| 80 | Not this one. The web server listens at TCP port 80: visitors ask it for the page. `ss -ltn` shows it. |
| 162, 2000, 2001, 5000 | Not this one. Check sent a few packets there, to test your program. The port that you look for gets new packets all the time. |
| 0 | Not this one. The program puts everything into the entry 0 as long as its line is missing. |
| 41216 | Nearly: the two bytes of this number are in the wrong order. Turn them in the program, and look again. |
| Any other | Not this one. Look at the map two times, with some seconds between. Which numbers grow? Then compare the ports with those at which the server listens. |

Answer, after three wrong tries: "Port 161. Its number grows by about four each second, and `ss -lun` shows only port 123."

Passed:

> **Step 1 is done.** UDP port 161 belongs to SNMP, with which a program asks machines how they are. Some old device in the town thinks that it has to watch your server, and never stops asking. It means no harm, but the server
> answers each packet with *port unreachable* (12.2), and that is work for nothing.

Answer (shown after three wrong Checks):

> The missing line is:
>
> ```c
> port = bpf_ntohs(udp->dest);
> ```
>
> Save the file. Then, on the server:
>
> ```sh
> bpf-cc -o /srv/count.o /srv/count.c
> ip link set dev eth0 xdp off
> ip link set dev eth0 xdp obj /srv/count.o sec xdp
> ```

Why this is not lesson 30.1 again: there the program is ready, and counts by protocol. Time and unwanted packets are both UDP here, so that count would not tell them apart.

---

## Step 2: Drop what nobody asked for

Nothing changes when the step begins. The picture is that of step 1.

> Now drop these packets, and only these. The program below lets everything go on. Write what is missing: which packets are dropped?
>
> The owner will start more programs on this server later. So packets for all other ports have to go on, also for ports where nobody listens yet.

The field: `/srv/drop.c` on server.

> Save, compile, and attach the program in the place of *count*:
>
> ```sh
> bpf-cc -o /srv/drop.o /srv/drop.c
> ```
>
> The verifier looks at every program before the kernel takes it (30.1). When it refuses yours, it prints a long list, and the reason stands near its end.
>
> **Done when:** no packet for the port that you found gets past your program, packets for all other ports go on, and every visitor gets an answer.

A closed part, "When the verifier says no":

> This stands near the end of such a list. Here the program wanted to read `udp->len`:
>
> ```text
> ; if (udp->len == 0)
> 31: …
> 32: …
> invalid access to packet, off=38 size=2, R0(id=0,off=38,r=34)
> R0 offset is outside of the packet
> ```
>
> | In the list | What it means |
> |---|---|
> | the line after `;` | The line of your program that the verifier was at |
> | the lines with a number | What the compiler made of it. You do not need them |
> | *invalid access to packet* | The program reads bytes that the packet perhaps does not have |
> | *off=38 size=2* | It wants to read two bytes, and the first one is number 38. The verifier begins to count at 0 |
> | *r=34* | So far, the program has made sure of 34 bytes only: the Ethernet header has 14, and the IPv4 header 20 |
> | the lines after that | They say once more that the program was not loaded |
> | *Permission denied*, near the beginning | The verifier did not take the program |
>
> A packet can be short. So a program first compares the place that it wants to read with the end of the packet, and lets a packet go on that is too short.

Tabs: as in step 1. Chips: `bpf-cc -o /srv/drop.o /srv/drop.c`, `ip link set dev eth0 xdp off`, `ip link show dev eth0`, `sh /srv/visit.sh`.

Closed hints:

> **Hint 1.** Two things are true for these packets, and not for others: the protocol, and the port that they are sent to. In C, `&&` between two conditions means that both have to be true.
>
> **Hint 2.** The port in a packet has its bytes in the order of the network, and a number in your program does not. The function `bpf_htons` puts a number into the order of the network.
>
> **Hint 3.** The verifier says *invalid access to packet*? Compare the first `if` of this file with the first `if` of `count.c` in step 1. How far does each of them look?
>
> **Outline**
>
> 1. Write an `if`: when the protocol is `IPPROTO_UDP` and the port is the one that you found, the program gives back `XDP_DROP`.
> 2. Before that, the program has to make sure that the packet has a whole UDP header.
> 3. Save and compile. Take *count* away, and attach the new program.
> 4. On visitors, look whether everybody gets an answer.

| Check | Must |
|---|---|
| The first six of step 1 (`visitors-ask` to `device-still-sends`) | pass |
| `listen-at-the-door` | pass always: tcpdump writes down what it sees for some seconds |
| `no-packet-for-161`, `the-kernel-refuses-none` | pass: tcpdump saw no packet for UDP port 161, and in the same time the kernel had no UDP packet to refuse. The second one also holds when tcpdump starts slowly |
| `a-program-is-at-eth0` | pass: with a very slow start of tcpdump, a firewall alone would look right |
| `drop-compiles`, `drop-is-taken`, `drop-is-loaded` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| `device-still-sends` fails | As in step 1 |
| `drop-is-loaded` passes, and the time and the page fail | No visitor gets an answer any more. Do you drop every packet, or by the address of the sender? The router gives the same address to all packets from the town. |
| `drop-is-loaded` passes, `visitors-get-the-time` fails | Not every visitor gets the time. It comes over UDP too, at port 123, and a question can have any length. Look only at the protocol, and at the port that a packet is sent to. |
| `drop-is-loaded` passes, `visitors-get-the-page` fails | Not every visitor gets the page. Your program should drop only UDP packets for port 161. |
| `drop-is-loaded` passes, `other-ports-go-on` fails | The visitors get their answers. But the program also drops packets for other ports, where nobody listens yet. Check tried ports 162 and 5000. Drop only what is for port 161. |
| `drop-is-loaded` passes, `a-senders-port-does-not-count` fails | One visitor got no answer: its own port was 161. A sender can have any port. Look only at the port that the packet is sent to. |
| One of these four fails, and `drop-is-loaded` too | Some visitors get no answer any more, and the program at eth0 is not the one that your file makes. Take it away, or choose **Reset network**. When no program is at eth0: Some visitors get no answer any more, and no XDP program is at eth0. So something else stops them. Choose **Reset network**. |
| `drop-compiles` fails | As `count-compiles`, with `drop` |
| `drop-is-taken` fails | The file compiles, but the verifier refuses the program. Attach it, and read the end of the list that it prints. The part above, "When the verifier says no", explains it. |
| `a-program-is-at-eth0` fails and `the-kernel-refuses-none` passes | The server does not refuse packets for port 161 any more, but tcpdump still sees them. So something drops them later than XDP does. Attach your program at eth0. |
| `a-program-is-at-eth0` fails | No XDP program is at eth0 of the server. Compile the file, and attach it: `ip link set dev eth0 xdp obj /srv/drop.o sec xdp` |
| `drop-is-loaded` fails | As `count-is-loaded`, with `drop` |
| Any other result | Your program is attached, but packets for port 161 still go on. Is your condition in the file? If it is: a number in your program has its bytes in the order of this computer, and the port in the packet has them in the order of the network. |

Passed:

> **Step 2 is done.** The kernel drops these packets before tcpdump, a firewall or a program of the server sees them. The server does not answer them any more either.
>
> The device does not notice, and sends as before. A defence like this one saves the work of your server, and it does not end the traffic on the line.

Answer:

> Two changes. The first `if` has to look as far as the end of the UDP header:
>
> ```c
> if ((void *)(udp + 1) > end)
>   return XDP_PASS;
> ```
>
> And in the place of the comment:
>
> ```c
> if (ip->protocol == IPPROTO_UDP &&
>     udp->dest == bpf_htons(161))
>   return XDP_DROP;
> ```
>
> Save the file. Then, on the server:
>
> ```sh
> bpf-cc -o /srv/drop.o /srv/drop.c
> ip link set dev eth0 xdp off
> ip link set dev eth0 xdp obj /srv/drop.o sec xdp
> ```

Why this is not the task of chapter 31 again: there the program is ready, and stops one address. Here the address is that of every visitor, and the learner writes the condition.

---

## Step 3: Change the rule while the program runs

When the step begins, the device also sends to UDP port 69, and the server gets `/srv/list.c`. Program and rule stay as the learner left them. The page does not say which port it is.

Picture: that of step 1.

> A few minutes ago, packets for another port began to come. Nobody listens there either. You could write its number into the program too. But then you change, compile and attach the program again for each new port.
>
> In 31.2 a program asked a map for each packet. The program below does this with ports: it looks for the port in the map *closed*. After that, `n` is the place of the number that belongs to this port. When the port is not in the map, `n` is `NULL`, which means no place at all.
>
> Write what follows. When the port is in the map, count the packet there, and drop it. All other packets go on.

The field: `/srv/list.c` on server.

> ```sh
> bpf-cc -o /srv/list.o /srv/list.c
> ```
>
> Attach this program in the place of *drop*. Find the new port. Then write both ports into the map, while the program runs. Here is port 7:
>
> ```sh
> bpftool map update name closed key 7 0 0 0 value 0 0 0 0
> ```
>
> The key has four bytes. For a port below 256, the first one is the port, and the others are 0.
>
> **Done when:** packets for both ports are counted in the map and dropped, a change of the map works at once, and every visitor gets an answer.

A closed part, "When the verifier says no":

> ```text
> R0 invalid mem access 'map_value_or_null'
> R0 invalid mem access 'scalar'
> ```
>
> The first one: the program uses a place that it got from a map, and this place can be `NULL`. The verifier takes the program when it asks first whether there is a place. The second one: here, the program has no place at all. Does it use `n` just where `n` is `NULL`?

Tabs: as in step 1. Chips: `bpf-cc -o /srv/list.o /srv/list.c`, `ip link set dev eth0 xdp off`, `bpftool map dump name closed`, `ip link show dev eth0`, `sh /srv/visit.sh`.

Closed hints:

> **Hint 1.** In `count.c` of step 1, the program looks into a map too. What does it ask before it adds 1? A star before `n` means: the number at this place.
>
> **Hint 2.** tcpdump sees what your program lets go on. This shows the UDP packets that do not ask for the time:
>
> ```sh
> tcpdump -n -c 4 udp and not port 123
> ```
>
> The port that a packet is sent to stands after the last dot of the second address. What comes after it is tcpdump's attempt to read the text, and you do not need it.
>
> **Outline**
>
> 1. Write an `if`: when `n` is a place, add 1 to the number there, and give back `XDP_DROP`. Both lines belong to the `if`, so they need `{` and `}`.
> 2. Save and compile. Take *drop* away, and attach the new program. Its map is empty, so everything goes on.
> 3. Write the port of step 1 into the map. Find the other port, and write it into the map too.
> 4. Look at the map two times. Do both numbers grow?

| Check | Must |
|---|---|
| The first six of step 1, and `listen-at-the-door` | pass |
| `has-the-map-closed` | pass: the program at eth0 has a map *closed*, with a key and a value of four bytes |
| `no-packet-for-161`, `no-packet-for-69`, `the-kernel-refuses-none` | pass |
| `close-another-port`, `another-port-is-closed`, `open-it-again`, `it-is-open-again` | pass: port 200 goes into the map and gets no answer, and comes out of it and gets one |
| `counts-what-it-drops` | pass: the numbers of both ports grow |
| `a-program-is-at-eth0`, `port-161-is-in-the-map`, `port-69-is-in-the-map`, `a-strange-port-is-in-the-map`, `list-compiles`, `list-is-taken`, `list-is-loaded` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| `device-still-sends` fails | As in step 1 |
| One of the four for visitors fails, and `a-strange-port-is-in-the-map` passes | The map has a port that does not belong there. Take out every entry except those of the two ports that nobody asked for. This takes out port 7: `bpftool map delete name closed key 7 0 0 0` |
| `list-is-loaded` passes, and one of the four for visitors fails | The program drops packets for ports that are not in the map. It should drop a packet only when `n` is a place. Without `{` and `}`, only the first line after the `if` belongs to it. An exclamation mark turns a condition round: `!n` is true when there is no place. |
| One of the four fails, and `list-is-loaded` too | As in step 2 |
| `list-compiles` fails | As `count-compiles`, with `list` |
| `list-is-taken` fails | As in step 2, with the closed part of this step |
| `a-program-is-at-eth0` fails | As in step 2, with `list` |
| `list-is-loaded` fails | As `count-is-loaded`, with `list`, and: Its map begins empty, so write the ports into it again. |
| `has-the-map-closed` fails | The program at eth0 has no map with the name *closed*, or its parts have another size. Leave the first part of the file as it was. |
| `another-port-is-closed` fails | Check wrote port 200 into your map, and packets for it still went on. The program looks into the map, but does not drop yet when it finds the port. |
| `port-161-is-in-the-map` fails | Your program drops what is in its map. But port 161 is not in the map, so its packets go on. |
| `port-69-is-in-the-map` fails, first or second wrong Check | Port 161 is closed now. The other port is not in the map yet. See which packets still come: `tcpdump -n -c 4 udp and not port 123` |
| `port-69-is-in-the-map` fails, later wrong Checks | Port 161 is closed now. The other one is port 69. |
| `counts-what-it-drops` fails | Both ports are closed, but their numbers in the map do not grow. Add 1 to the number at the place `n` before you drop the packet. |
| Any other result | Something else changed. Choose **Reset network**, and do this step again. |

Passed:

> **Step 3 is done.** Port 69 belongs to TFTP, with which simple devices get a file when they start. The device wants one, and your server has none.
>
> Now the program is the tool, and the map is the rule. The next time, one command is enough, and the program stays where it is.

Answer:

> In the place of the comment:
>
> ```c
> if (n) {
>   *n += 1;
>   return XDP_DROP;
> }
> ```
>
> Save the file. The other port is 69. On the server:
>
> ```sh
> bpf-cc -o /srv/list.o /srv/list.c
> ip link set dev eth0 xdp off
> ip link set dev eth0 xdp obj /srv/list.o sec xdp
> bpftool map update name closed key 161 0 0 0 value 0 0 0 0
> bpftool map update name closed key 69 0 0 0 value 0 0 0 0
> ```

Why this is not lesson 31.2 again: there the program is ready, and the map has addresses. Here the learner writes what happens after the look into the map, finds the port, and meets the verifier's second rule.

---

## Step 4: Keep the numbers

When the step begins, the server gets `/srv/rules.sh`, and starts to run it every five seconds. The program and its map stay as the learner left them.

Picture: that of step 1.

> The owner has written your two commands into the file below, and the server runs it every five seconds. So when somebody adds a port to the file, it is closed a moment later.
>
> That works. But the owner also wants to know how much was dropped. Look at the map a few times:
>
> ```sh
> bpftool map dump name closed
> ```
>
> The numbers begin again at 0 all the time, because bpftool writes the whole entry, and the number is a part of it. It can also leave an entry alone that is there already. The course has not shown how. The answer is in the manual:
>
> ```sh
> man bpftool-map
> ```
>
> Change the file. A `\` at the end of a line means that the command goes on in the next line, and `$port` is each port of the list in turn.

The field: `/srv/rules.sh` on server.

> **Done when:** the file still closes a port that is not in the map, and the number of a port that is in the map goes on.

Tabs: as in step 1. Chips: `bpftool map dump name closed`, `sh /srv/rules.sh`, `man bpftool-map`.

Closed hints:

> **Hint 1.** In the manual, search for `update`. What stands in brackets you do not have to write. Look at the last one.
>
> **Hint 2.** The manual has three words for this part. One of them is what bpftool does when you write none. What do the other two do when the entry is there, and what when it is not?
>
> **Hint 3.** The word comes last in the command, after the value.
>
> **Outline**
>
> 1. In the manual, find what can stand after the value of `bpftool map update`.
> 2. Choose the word for: write the entry only when there is none.
> 3. Write it at the end of the command in the file, and save.
> 4. Run the file yourself, and read what bpftool says. Then look at the map a few times.

| Check | Must |
|---|---|
| Those of step 3, without the four with port 200 and `counts-what-it-drops` | pass |
| `script-keeps-the-numbers` | pass: the number of port 161 is made very large, the script runs once, and it is still large |
| `script-adds-what-is-missing` | pass: both ports are taken out, the script runs once, and both are there. The old numbers come back after it |
| `script-says-an-error`, `a-program-is-at-eth0`, `port-161-is-in-the-map`, `port-69-is-in-the-map`, `a-strange-port-is-in-the-map` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| `device-still-sends` fails | As in step 1 |
| `has-the-map-closed` fails | The program *list* is not at eth0 any more, or its map has changed. Choose **Reset network**, and change only the file. |
| One of the four for visitors fails, and `a-strange-port-is-in-the-map` passes | As in step 3, with: Is it in the file too? Then take it out there first. |
| One of the four for visitors fails | Some visitors get no answer any more, and at the start of this step all did. Choose **Reset network**, and change only the file. |
| `script-adds-what-is-missing` fails, `script-says-an-error` passes | bpftool does not take the command in the file. Run it, and read what it says. Is the new word written as in the manual, and does it stand after the four numbers of the value? `sh /srv/rules.sh` |
| `script-adds-what-is-missing` fails | Check took both ports out of the map and ran the file. After that, one of them was still missing. The file has to write an entry when there is none. |
| `script-keeps-the-numbers` fails, `script-says-an-error` passes | The numbers still begin again, and the file does not run without a mistake. Run it, and read what it says. A command goes on in the next line only after a `\`: `sh /srv/rules.sh` |
| `script-keeps-the-numbers` fails | The file still writes the whole entry each time, and the number with it. In the manual, look at what can stand after the value of *update*. |
| Any other result | Something else changed. Choose **Reset network**, and do this step again. |

Passed:

> **Step 4 is done.** With *noexist*, bpftool writes an entry only when there is none. For the others it says *File exists*, and leaves them alone. Here that is no mistake.

Answer:

> The word is *noexist*. The last line of the command becomes:
>
> ```text
> value 0 0 0 0 noexist
> ```
>
> Save the file.

Done: "**Project done.** You counted what came in, and found out what nobody asked for. Your own program drops it at the door, and you change its rule while it runs."

---

## Decisions

1. **A compiler for BPF in the guest.** Chapters 30 and 31 say that the learner writes no program, because the guest has no compiler that makes BPF code. The packages of clang have more than 100 MB, and the guest has 128 MB of memory in all. So this project brings `bpf-cc`, a small
   compiler of the course (`spike/v86/guest/bpf-cc/`, 52 KB). It reads the same C as clang, for whole numbers, pointers, structs and maps, and says so when it meets something else. Its object files are of the same form, with the lines of the source in them. So the messages of the verifier are the kernel's own.
2. **The port tells the two kinds apart, and the address does not.** With the router in front, the map of 31.2 would stop the visitors too, as its "Watch for" says. A count by protocol, as in 30.1, puts the time and the unwanted packets into one number.
3. **Both ports are below 256,** so the key in step 3 is the number of the port and three zeros. A larger one would need a calculation that has nothing to do with the step.
4. **The page says that Check sends packets of its own.** They are in the learner's map in step 1, and a learner should not take one of them for the answer.
5. **Programs that drop TCP port 161 too pass step 2.** Nobody uses it, and the text speaks of the port. A program that drops all but the two ports in use does not pass: the text says that others have to go on.
6. **What XDP is for.** A drop in nft or in `tc` is refused in step 2: tcpdump still sees the packets, and the hint says why.
7. **The device is harmless.** It sends four short packets a second to each port. It is not on the page, and no tab leads to it. The page says nothing about how to send unwanted traffic, and step 2 says what such a defence cannot do.
8. **`bpf-cc` puts every variable on the stack,** so the list of the verifier is longer than with clang. The page shows its end only, and says that the lines with a number are not needed.
9. **The clock is a program of its own** (`clock.c`, 14 KB). With socat, which starts a process for each question, about one of 50 answers was lost when five visitors asked at once, and here a learner counts them.
10. **`*n += 1`, and not `__sync_fetch_and_add`.** The first can lose a count when several processors run the program at the same time. The guest has one, and the short form is easier to read. Check takes both.
11. **The files of steps 3 and 4 come when their step begins,** with the text that the page has. `list.c` has the line that is missing in step 1, and `rules.sh` both ports, and a learner looks around in `/srv`. When a learner has made a file with one of these names, it is replaced. The page shows each field only
    when the learner has come to its step.
12. **The example of the verifier's list leaves the instructions out.** One of them has the number 69, which is a port that the learner looks for later.
13. **Headers of a fixed length.** The programs take the IPv4 header as 20 bytes long, as those of chapter 31 do. A learner who uses `ip->ihl` first works out the place of the UDP header, and then compares that place with the end. The verifier
    does not take a place that is worked out a second time after the comparison.
14. **What runs beside the learner is small.** The device was a loop in the shell first, with a new process for each packet, and the visitors asked every second. That kept 20% of a fast guest busy. With the browser at a third of its speed and a load of 15 on four processors, a Check of step 4 then took more than five minutes.
    Now the device is a program that sleeps (`old-device.c`, 14 KB), the visitors ask every five seconds or so, all of it together takes 5%, and the same Check takes two and a half.

## Manuals panel for this project

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `bpftool-map` | Shows and changes a map. The answer of step 4 is in this page. | `man bpftool-map` | [bpftool-map(8)](https://manpages.debian.org/bookworm/bpftool/bpftool-map.8.en.html) |
| `ip link` | Attaches an XDP program to an interface, and takes it away. | `man ip-link` | [ip-link(8)](https://manpages.debian.org/bookworm/iproute2/ip-link.8.en.html) |
| `ss` | Shows at which ports programs listen. | `man ss` | [ss(8)](https://manpages.debian.org/bookworm/iproute2/ss.8.en.html) |
| `tcpdump` | Shows the packets that XDP lets go on. | `man tcpdump` | [tcpdump(8)](https://manpages.debian.org/bookworm/tcpdump/tcpdump.8.en.html) |

The course has all these pages already. No note names a port, or the word that step 4 looks for.

## In the guest

The page puts two files into the running machine: `site/bpf-tools/` of chapters 30 and 31, for bpftool, and `site/bpf-cc/` (28 KB) with the compiler, the clock and the program of the device. Both are built in a container
(`spike/v86/guest/build-bpf-cc.sh`), and `tests/site_test.py` compares the archive with the sources. The machine stays as it is, and no other page loads the second file.

`bpf-cc` reads whole numbers, pointers, arrays, structs, unions, bit fields, `if`, loops, maps with `__uint` and `__type`, and seven of the kernel’s helpers. It has the names of the kernel's headers in itself, and passes over an `#include` with `<` and `>`. It does not know `switch`, functions of the learner's own, or global variables, and its message says so.

## What I verified

In the course's own machine (Debian 12, kernel 6.1.0-59-686, 32-bit, 128 MB, under v86 in headless Chromium), with `site/bpf-tools/` and `site/bpf-cc/` put in as the page does it. This runs
one section, and without a name all sixteen, with 266 expectations. Each of them held:

```sh
node bench/first-network.mjs --steps ./count-and-drop-steps.mjs "2 drop"
```

- **Step 1** Refused: no program, the file as it is, `udp->dest` without a turn, the sender's port, the protocol, `bpf_ntohl`, only UDP, a file that is right and not compiled, a missing semicolon. Accepted: `bpf_ntohs(udp->dest)`, and the two bytes turned by hand.
- **Step 2** Without the longer look at the end, the verifier says *invalid access to packet, off=36 size=2, R0(id=0,off=36,r=34)*. Refused: the file as it is, by address, by length, every packet, every UDP packet, all but port 123, the number in the wrong order, the sender's port too, a rule of nft, `=` in place of `==`.
  Accepted: the look at the end in one condition or in two, `bpf_ntohs(…) == 161`, *xdpgeneric*, and `ip -force`.
- **Step 3** The verifier says *map_value_or_null* without the question for a place, and *scalar* with the question turned round. Refused: an empty map, one port of two, the file as it is, no count, no braces, the condition turned round, port 162 or 123 in the map, both ports in the program. Accepted: `if (n)`, `n > 0`, `n != NULL`, `!n` with `XDP_PASS`, and `__sync_fetch_and_add`.
- **Step 4** Refused: the script as it is, `any`, `exist`, a mistyped word, the word on a line of its own without a sign before it, a list with one port. Accepted: *noexist* after the value or before it, and a script that looks first whether the entry is there.
- **The build** of step 4 from nothing took 15 s beside three other guests, and gives the same results of the checks as going there step by step.
- **The clock** answered 500 of 500 questions, five at a time, in four guests side by side.
- **bpf-cc and clang** The reviewer ran 2900 random programs and about 450 short ones through both compilers, and compared what they do with the same packets. About 65 more went to the verifier of a newer kernel (6.18). The random ones showed no difference. The faults that the
  short ones showed were mended. What stays: C that bpf-cc refuses with a message, such as `switch`, a comma or `static`, and the place that is worked out twice (decision 13). Clang 14 also takes the three files of the page, as they are and completed.

`tests/count-and-drop-browser.cjs` does all four steps in Chromium at 390 px light and 1200 px dark. It also passes with the browser's processor at a third of its
speed (`SLOW=3`) beside four other emulators, at a mean load of 15 on four processors. The longest Check took 160 s there. At a load of 21 the machine did not start within the four minutes that the test waits.

**Not verified**

- The links to manpages.debian.org: this session's network was not used for them. That SNMP has port 161 and TFTP port 69 is known from the list of ports, and was not looked up again.
- The clang command on a computer of a learner. It ran in a container of Debian 12 with the headers of 32 bits.
- Nothing was run on a real phone. No learner has tried the text.
