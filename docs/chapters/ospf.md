# Chapter 17: OSPF inside one network

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 11](ipv6.md). The networks are scenarios in the shared format, in `scenarios/ospf-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** `ip addr` (1.1), ping and its output (1.2), turning an interface on and off (1.3, 1.4), reading a manual page (2.1), hardware addresses and tcpdump (2.2, 2.4), a switch (4.1), `ip route` and its parts (5.1), a route through a router (5.2), `traceroute`, also with
`-n`, `-q 1` and `-w 1` (5.3), a route back (5.5), `metric` and the backup route (6.2), *Destination Net Unreachable* (6.1, 7.1), `cat FILE`, `sed -i s/OLD/NEW/ FILE`, `pkill PROGRAM` and `pgrep -a` (8.1, 8.2), and that a group has an address of its own (11.3, said again in 17.1).

Chapters 12 to 16 are not needed.

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 17.1 One ping, how many replies? | Yes, 4 choices | A packet is for one host or for all of them | The program that joins the group does not run on one of four routers |
| 17.2 Three routers, and nobody typed a route | Yes, 3 choices | A route leads to the router that has the network, not to the next one | The file of a router names an interface that it does not have, so one link is left out |
| 17.3 Two ways to one server | Yes, 3 choices | The way with the fewest routers wins, or both ways are used | One link has a cost with a zero too many |
| 17.4 A link fails far away | Yes, 3 choices | A router notices only what happens to its own links | The second way was never ready: two routers have different dead times |
| Chapter 17 task | No (checked task) | — | Five routers, and four of their files or programs are not as the plan says |

Commands this chapter teaches, in order: `ip -4 maddr` and `bird` (17.1), `birdc show ospf neighbors`, `birdc configure` and `birdc show ospf state` (17.2), `birdc show route for ADDRESS` (17.3).
New words: **group** and **multicast**, taught in full, **OSPF** and **hello** (17.1), **neighbour** of a router, **router ID** and the map (17.2), **cost** (17.3), **dead time** (17.4). In the file for BIRD: `interface`, `stub`, `type ptp`, `hello` and `dead` (17.2), `cost` (17.3).
New messages: `Reconfigured`, a syntax error of BIRD and `Unable to connect to server control socket` (17.2), and `dead interval mismatch` in a hint of 17.4. The option of the task's manual question is `-r`.

Each lesson's idea in one sentence:

- **17.1** A packet for a group gets a reply from each host that has joined the group.
- **17.2** Routers that speak OSPF describe their links to each other, and each works out its routes from that.
- **17.3** Of several ways, OSPF takes the one whose costs add up to the least.
- **17.4** When a link fails, the routers tell each other, and each one works out its ways again.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

---

## 17.1 One ping, how many replies?

### The example network (scenario `ospf-one-packet`, no fault)

```text
pc ──────┐      ┌────── r1
10.0.1.10│      │ 10.0.1.1
         ├─ lan ┤
printer ─┘      └────── r2
10.0.1.20         10.0.1.2
```

Picture: yes. The learner looks for the address of the ping in it, and does not find it.

Text before the choices:

> Four hosts are on one network. The pc pings 224.0.0.5. No host in the picture has this address: it belongs to a **group**. A program on r1 and r2 has joined this group.
>
> The pc sends two pings. The question is about the first one, with `icmp_seq=1`.

The command, on the pc:

```sh
ping -c 2 224.0.0.5
```

### Prediction

**Who replies to the first ping?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | Nobody | "No host has this address, so the ping has nowhere to go." |
| B | r1 or r2, but not both | "One request gets one reply." |
| C (answer) | r1 and r2 | — |
| D | r1, r2 and the printer | "What is not for one host is for everybody." |

Feedback after the run:

- **A:** Not right. No host has the address for itself, but r1 and r2 have joined its group. Each of them takes the packet, and each one replies.
- **B:** Not right. The pc sent one packet, but both routers have joined the group. Each of them takes the packet, and each one replies.
- **C:** Right. Both routers have joined the group, so each of them takes the packet, and each one replies.
- **D:** Not right. The packet gets to the printer too, but the printer has not joined the group, so it ignores the packet. Only r1 and r2 reply.
- **No guess:** Answer: C. Both routers have joined the group, so each of them takes the packet, and each one replies.

### What happened

Output (verified; which router comes first changes):

```text
PING 224.0.0.5 (224.0.0.5) 56(84) bytes of data.
64 bytes from 10.0.1.2: icmp_seq=1 ttl=64 time=4.13 ms
64 bytes from 10.0.1.1: icmp_seq=1 ttl=64 time=4.23 ms
64 bytes from 10.0.1.2: icmp_seq=2 ttl=64 time=1.10 ms

--- 224.0.0.5 ping statistics ---
2 packets transmitted, 2 received, +1 duplicates, 0% packet loss, time 1002ms
rtt min/avg/max/mdev = 1.099/3.149/4.225/1.450 ms
```

> Two lines have `icmp_seq=1`: one packet went out, and two replies came back. For ping, the second one is one too many, so it counts it under *duplicates*. After the last request, ping stops at the first reply, so `icmp_seq=2` has only one line.
>
> **This is called multicast.** You now know three kinds of address:
>
> | The packet goes to | Who takes it |
> |---|---|
> | the address of a host | that host |
> | the broadcast address | every host on the network |
> | the address of a group | every host that has joined the group |
>
> The addresses of groups begin with a number from 224 to 239. A sender does not have to join, and the pc has not.
>
> **To see the groups of a host,** use `maddr`, which is short for *multicast address*. The `-4` leaves IPv6 out. On r1:
>
> ```sh
> ip -4 maddr
> ```
>
> ```text
> 1:	lo
> 	inet  224.0.0.1
> 2:	eth0
> 	inet  224.0.0.5
> 	inet  224.0.0.1
> ```
>
> Every host is in 224.0.0.1, the group of all hosts. The printer has only this one.
>
> The word *MULTICAST* in the list of `ip addr` is about this too. It says that the interface can send and take packets for groups.
>
> **Why r1 and r2 have joined.** A program called BIRD runs on both. It speaks **OSPF**, a language in which routers tell each other about their networks. The address 224.0.0.5 is reserved for OSPF. BIRD joins this group when it starts, and leaves it when it stops. While it runs, it sends a short **hello** to the group every second. So routers find each other, and nobody has to give them a list of addresses.
>
> A packet for an address that begins with 224.0.0 stays on its own network. No router passes it on.
>
> Watch for: no reply does not prove that nobody is in a group. By default, Linux does not reply to pings for groups. In this lab, a setting has turned these replies on.
>
> Remember: a packet for a group is taken by every host that has joined, and by nobody else.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the printer, watch two packets. It has not joined the group. Do the hellos get to it?
>
>    ```sh
>    tcpdump -n -c 2
>    ```
>
> 2. On the printer, look at its groups:
>
>    ```sh
>    ip -4 maddr
>    ```
>
> 3. From the pc, ping the group of all hosts. How many replies does the first ping get?
>
>    ```sh
>    ping -c 2 224.0.0.1
>    ```

For the reviewer: in 1 the hellos are there, such as *IP 10.0.1.2 > 224.0.0.5: OSPFv2, Hello, length 48*. The page says under the step: "The switch sends them out of every port, and tcpdump shows all that arrives. *OSPFv2* is the version of OSPF for IPv4." In 2 the printer has only 224.0.0.1. In 3 there are four replies: the pc is in this group too, and answers itself.

### Fix the network and check it (scenario `ospf-not-joined`, fault `silent-router`)

```text
r1  10.7.1.1 ──┐         ┌── r3  10.7.1.3
r2  10.7.1.2 ──┼── lan ──┼── r4  10.7.1.4
pc  10.7.1.10 ─┘         
```

> Four routers should find each other with OSPF. One of them hears nothing of what the others say.
>
> **Should work:** all four routers reply to a ping for 224.0.0.5, and each one hears the hellos of the other three.
>
> 1. On the pc, ping the group. Which router is missing?
>
>    ```sh
>    ping -c 2 224.0.0.5
>    ```
>
> 2. On that router, look at its groups:
>
>    ```sh
>    ip -4 maddr
>    ```
>
> 3. Look for the program that should have joined. When it runs, this prints a number and its name:
>
>    ```sh
>    pgrep -a bird
>    ```
>
> 4. If a program does not run, type its name to start it.
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `r3-hears-the-others`, `all-routers-reply` | pass |
| `r3-runs-bird`, `r3-is-in-the-group`, `r1-runs-bird`, `r2-runs-bird`, `r4-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-bird`, `r2-runs-bird` or `r4-runs-bird` fails | BIRD does not run on one of the other routers any more, and at first it did. Choose **Reset network**, and change only the router that is missing. |
| `r3-runs-bird` passes | BIRD runs on r3 now. It may need a moment to hear the others. Choose **Check** again. If that does not help, choose **Reset network**. |
| `r3-is-in-the-group` passes | r3 is in the group now, and replies to the ping. But no program there reads the hellos of the others. Start the one that speaks OSPF. |
| `r3-runs-bird` fails, first or second wrong check | Each reply names the router that it comes from. Compare the replies with the addresses in the picture. Which router does not reply? The list on that router shows which group is missing. |
| `r3-runs-bird` fails, later wrong checks | The router is r3. No program called *bird* runs there. Start it: type its name on r3. |

Done: "Lesson 17.1 done. r3 is in the group, and hears what the other routers say."

Answer (shown after three wrong checks):

> BIRD does not run on r3, so nobody there has joined the group. On r3:
>
> ```sh
> bird
> ```

Why this fix step is not the example: in the example everybody who should be in the group is in it, and no command there starts a program.

### Decisions for 17.1

1. **The title.** The plan's "One packet for every host that joined" is the answer.
2. **The router joins because its program starts.** A command that joins a group by hand is rare, and leads to a host that is in the group and reads nothing. `ip -4 maddr` shows the group either way.
3. **The choices are in words.** The order of the replies changes, so an output with two lines could be right and look wrong.
4. **On these networks no router speaks for the others** (priority 0 in their files, which the lesson does not show). Otherwise two of them would also be in the group 224.0.0.6, and the lists would need one more word.
5. **Setting `net.ipv4.icmp_echo_ignore_broadcasts`** is 0 on every host, the printer too. So the printer is silent because it has not joined, and not because of the setting. IPv6 is off on these hosts: a new host sends a few messages with it, and in Try it the learner could see one in place of a hello.

---

## 17.2 Three routers, and nobody typed a route

### The example network (scenario `ospf-far-network`, no fault)

```text
pc ──── r1 ──────────── r2 ──────────── r3 ──── server
10.0.1.10  10.0.12.1  10.0.12.2  10.0.23.2  10.0.23.3    10.0.3.10
```

Picture: yes. The learner compares the addresses in the choices with it. r1 has 10.0.1.1 on eth0, and r3 has 10.0.3.1.

Text before the choices:

> Three routers stand between the pc and the server. Each router was given only its addresses. Nobody has typed a route.
>
> But BIRD, a program that speaks OSPF, runs on every router. In this language, routers tell each other about their networks. The command shows the routes of r1.

The command, on r1:

```sh
ip route
```

### Prediction

**What does r1 have for 10.0.3.0/24, the network of the server?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | No line for this network | "Nobody typed one, and r1 is not on that network." |
| B | `10.0.3.0/24 via 10.0.23.3 dev eth1 proto bird metric 32` | "r3 has the network, so r1 sends to r3." |
| C (answer) | `10.0.3.0/24 via 10.0.12.2 dev eth1 proto bird metric 32` | — |

Feedback after the run:

- **A:** Not right. r1 has learned about this network from the other routers, and BIRD has added a route for it.
- **B:** Not right. r3 does have the network, but r1 cannot send to r3 directly. A route names the next router, and that is r2.
- **C:** Right. r1 has learned about the network from the other routers. The route names the next router on the way, and that is r2.
- **No guess:** Answer: C. r1 has learned about the network from the other routers. The route names the next router on the way, and that is r2.

### What happened

Output (verified):

```text
10.0.1.0/24 dev eth0 proto kernel scope link src 10.0.1.1
10.0.3.0/24 via 10.0.12.2 dev eth1 proto bird metric 32
10.0.12.0/24 dev eth1 proto kernel scope link src 10.0.12.1
10.0.23.0/24 via 10.0.12.2 dev eth1 proto bird metric 32
```

> Two of the routes come from Linux itself, for r1's own networks. The other two say `proto bird`: BIRD has added them. It gives all its routes the metric 32.
>
> **How r1 knows about the server's network:**
>
> 1. Every second, each router sends a hello out of the interfaces that lead to other routers. Two routers that hear each other become **neighbours**.
> 2. Each router describes itself: these are my networks, and these are my neighbours. It gives this description to its neighbours, and they pass it on unchanged.
> 3. So every router ends up with the same descriptions. Together they are a map of the whole network. Each router looks for its own ways in this map, and gives them to Linux as routes.
>
> **To talk to BIRD while it runs,** use `birdc`. The *c* is for *control*. This shows the neighbours of r1:
>
> ```sh
> birdc show ospf neighbors
> ```
>
> ```text
> BIRD 2.0.12 ready.
> ospf1:
> Router ID   	Pri	     State     	DTime	Interface  Router IP
> 2.2.2.2     	  1	Full/PtP  	 3.179	eth1       10.0.12.2
> ```
>
> The neighbour is r2. The first line is BIRD's greeting, and *ospf1* is BIRD's name for its OSPF part. The table is wide, so on a phone the terminal breaks its lines. The values still come in the order of the columns.
>
> | Column | Meaning |
> |---|---|
> | `Router ID` | The name of the router in OSPF. It looks like an address, but nobody sends packets to it. In this course r1 is 1.1.1.1, r2 is 2.2.2.2, and so on. |
> | `Pri` | Priority. It counts only where many routers share one network. |
> | `State` | *Full*: the two have the same map. *PtP* is short for *point to point*, a link with one router at each end. |
> | `DTime` | The neighbour counts as gone after this many seconds without a hello. Each hello puts it back to 4. |
> | `Interface`, `Router IP` | Where the neighbour is, and its address there. |
>
> If birdc prints *Unable to connect to server control socket*, BIRD does not run on this router.
>
> **Which interfaces speak OSPF?** BIRD reads that from files. Here the lines about the interfaces are in a small file of their own. On r1:
>
> ```sh
> cat /etc/bird/ospf.conf
> ```
>
> ```text
> interface "eth0" { stub; };
> interface "eth1" { type ptp; hello 1; dead 4; };
> ```
>
> | Words | Meaning |
> |---|---|
> | `stub` | Only hosts are here. r1 tells the others about this network, but looks for no routers in it. |
> | `type ptp` | A link with one router at each end. |
> | `hello 1` | Send a hello every second. |
> | `dead 4` | Give a neighbour up after 4 seconds without a hello. |
>
> Many routers use 10 and 40 seconds. The times in this course are short, so that you do not have to wait.
>
> **After a change of the file,** BIRD has to read it again:
>
> ```sh
> birdc configure
> ```
>
> It names its main file, `/etc/bird/bird.conf`, which takes in the small one, and then says *Reconfigured*. If there is a mistake in the file, it prints the file, the line and the place of the mistake with *syntax error*, and goes on with its old settings.
>
> Watch for: an interface that is not in the file is not in OSPF. The link works, and ping gets through it, but the routers at its ends do not become neighbours.
>
> Remember: routers that speak OSPF tell each other about their networks, and each one works out its own routes.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. How many neighbours does r2 have?
>
>    ```sh
>    birdc show ospf neighbors
>    ```
>
> 2. On r1, look at the map. r1 has a part in it for every router, also for r3, which is not its neighbour:
>
>    ```sh
>    birdc show ospf state
>    ```
>
> 3. On r3, stop BIRD. Count to five, and look at the routes of r1. Which one is gone?
>
>    ```sh
>    pkill bird
>    ```
>
>    ```sh
>    ip route
>    ```
>
> 4. On r3, start BIRD again. Count to fifteen, and look at r1 once more.
>
>    ```sh
>    bird
>    ```

Under step 2, closed on the page:

> **What do the words in the map mean?**
>
> | Words | Meaning |
> |---|---|
> | `area 0.0.0.0` | A very large network can be cut into areas, each with its own map. Here there is one. |
> | `router 3.3.3.3` at the front | Here begins the description that this router gave of itself. |
> | `distance` | How far away it is from the router that you ask. Lesson 17.3 is about this number. |
> | `router 2.2.2.2 metric 10` | One of its neighbours, and what the link to it costs (17.3). |
> | `stubnet 10.0.3.0/24` | One of its networks. |

For the reviewer: in 1 r2 has two, 1.1.1.1 on eth0 and 3.3.3.3 on eth1. In 2 there are three parts. In 3 the route for 10.0.3.0/24 goes, and in 4 it comes back. After about three seconds it may show for a moment and go again: until r3 has described itself anew, the others still use its old description.

### Fix the network and check it (scenario `ospf-left-out`, fault `wrong-interface`)

```text
pc ──── r1 ──────────── r2 ──────────── r3 ──── server
10.7.1.10  eth1    eth0    eth1    eth0          10.7.3.10
        10.7.12.1  10.7.12.2  10.7.23.2  10.7.23.3
```

> The pc gets no reply from the server. All links work, and BIRD runs on every router. But two routers next to each other are not neighbours.
>
> **Should work:** the pc gets a reply from 10.7.3.10, and all routes come from OSPF.
>
> 1. On each router, look at its neighbours. Which two do not know each other?
>
>    ```sh
>    birdc show ospf neighbors
>    ```
>
> 2. On these two, read the file. Compare it with the interfaces in the picture:
>
>    ```sh
>    cat /etc/bird/ospf.conf
>    ```
>
> 3. Change the word that is wrong, and let BIRD read the file again:
>
>    ```text
>    sed -i s/OLD/NEW/ /etc/bird/ospf.conf
>    birdc configure
>    ```
>
> Then choose **Check**.

The terminal starts on the pc, where ping prints *From 10.7.1.1 icmp_seq=1 Destination Net Unreachable*: r1 has no route.

| Check | Must |
|---|---|
| `r2-has-the-routes`, `pc-reaches-server`, `r2-has-both-neighbours`, `routes-come-from-ospf` | pass |
| `nobody-typed-a-route` | pass (it was right) |
| `r2-names-eth1`, `r2-names-eth0`, `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-bird`, `r2-runs-bird` or `r3-runs-bird` fails | BIRD does not run on every router any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in the file, so choose **Reset network**. |
| `nobody-typed-a-route` fails | r1 has a route that somebody typed. OSPF should find the way. Choose **Reset network**, and change only the file. |
| `r2-names-eth0` fails | The file on r2 does not name eth0 any more, and that line was right. Choose **Reset network**, and change only the word that is wrong. |
| `r2-names-eth1` passes | The file on r2 names both interfaces now. But BIRD reads it only when you tell it to. On r2, run this: `birdc configure`. If you have done that, count to ten and choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result, first or second wrong check | r3 has no neighbour, and r2 has only r1. So the link between r2 and r3 is not in OSPF. Read the file on both. Which one names an interface that the router does not have? |
| Any other result, later wrong checks | r2 has eth0 and eth1. Its file names eth0 and eth2. |

Done: "Lesson 17.2 done. r2 and r3 are neighbours, and the pc reaches the server without a typed route."

Answer (shown after three wrong checks):

> The file on r2 names eth2, but its link to r3 is eth1. On r2:
>
> ```sh
> sed -i s/eth2/eth1/ /etc/bird/ospf.conf
> birdc configure
> ```

Why this fix step is not the example: nothing in the example is wrong, and none of its commands changes a file.

### Decisions for 17.2

1. **The title.** "Routers share their links" is the explanation. The new title says what is given, and not whether r1 has a route.
2. **The question is about the next router.** That the routers tell each other something stands in the text already. What a beginner gets wrong is where the route leads.
3. **The interfaces are in a file of their own.** The whole file for BIRD has a dozen lines that no lesson here needs. It takes `/etc/bird/ospf.conf` in with one line. The learner reads two or three lines, and knows every word in them.
4. **A wrong name in place of a missing line.** The learner's terminal has no editor, and a new line for this file has quotation marks and braces. To change one word with `sed` is enough.
5. **Points of OSPF that are left out:** areas, except one sentence, and how several routers on one network choose one that speaks for them. All links here have two ends.

---

## 17.3 Two ways to one server

### The example network (scenario `ospf-two-ways`, no fault)

```text
      ┌─────────────── cost 100 ───────────────┐
      │ 10.0.14.1                    10.0.14.4 │
r1 ───┤                                        ├─── r4 ──── server
      │ 10.0.12.1                              │            10.0.4.10
      └── cost 10 ── r2 ── cost 10 ── r3 ── cost 10
              10.0.12.2      10.0.23.3      10.0.34.4
```

Picture: yes. It has the number of each link.

Text before the choices:

> r1 can send to the server in two ways: over one link straight to r4, or through r2 and r3. The routers speak OSPF, and nobody has typed a route.
>
> Each link has a number, called its **cost**. The picture shows it. The command sends three packets for each line.

The command, on r1:

```sh
traceroute -n -w 1 10.0.4.10
```

### Prediction

**Which router is on line 1?** (The times are left out.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `1  10.0.14.4` | "That way has the fewest routers." |
| B (answer) | `1  10.0.12.2` | — |
| C | `1  10.0.14.4  10.0.12.2  10.0.14.4` | "There are two ways, so the packets are shared out." |

Feedback after the run:

- **A:** Not right. The way straight to r4 has fewer routers, but OSPF adds up the costs. That way costs 100, and the way through r2 and r3 costs 10 + 10 + 10 = 30.
- **B:** Right. OSPF adds up the costs. The way through r2 and r3 costs 10 + 10 + 10 = 30, and the one straight to r4 costs 100.
- **C:** Not right. OSPF adds up the costs, and uses only the way with the lowest sum. Through r2 and r3 that is 30, and straight to r4 it is 100.
- **No guess:** Answer: B. OSPF adds up the costs. The way through r2 and r3 costs 10 + 10 + 10 = 30, and the one straight to r4 costs 100.

### What happened

Output (verified):

```text
traceroute to 10.0.4.10 (10.0.4.10), 30 hops max, 60 byte packets
 1  10.0.12.2  5.800 ms  0.901 ms  0.634 ms
 2  10.0.23.3  0.734 ms  1.401 ms  1.434 ms
 3  10.0.34.4  1.551 ms  2.761 ms  1.226 ms
 4  10.0.4.10  1.750 ms  5.883 ms  1.700 ms
```

> **The lowest sum wins,** however many routers are on the way. It is like a trip by car: three short pieces of motorway can be better than one long lane.
>
> **Who sets the costs?** The people who run the network. A fast link gets a low cost, and a slow or expensive one gets a high cost. OSPF does not measure anything. The link that costs 100 could be an old radio link, for example.
>
> **To see what BIRD has chosen** for an address, ask it on r1:
>
> ```sh
> birdc show route for 10.0.4.10
> ```
>
> ```text
> BIRD 2.0.12 ready.
> Table master4:
> 10.0.4.0/24          unicast [ospf1 07:38:40.200] * I (150/40) [4.4.4.4]
> 	via 10.0.12.2 on eth0
> ```
>
> The number to look at is the 40 in *(150/40)*. It is the sum of the costs: 30 for the three links, and 10 for the network of the server itself, because BIRD gives a network without a cost of its own a 10.
>
> **The cost is in the file,** in the line of the interface:
>
> ```text
> interface "eth0" { type ptp; cost 10; hello 1; dead 4; };
> interface "eth1" { type ptp; cost 100; hello 1; dead 4; };
> ```
>
> Watch for: each router has its own cost for a link, and uses it for the packets that it **sends** there. So a link has a cost at each end. When the two differ, packets can go one way and come back another.
>
> Watch for: when two ways have the same sum, BIRD uses both.
>
> Remember: OSPF takes the way whose costs add up to the least.

> **What do the other words mean?** (closed on the page)
>
> | Words | Meaning |
> |---|---|
> | `Table master4` | BIRD's own list of routes for IPv4. BIRD passes the best ones on to Linux. |
> | `unicast` | An ordinary route, to a next router or a link. |
> | `ospf1`, and a time | BIRD has this route from OSPF, since this time. |
> | `*` | The best route for this network. |
> | `I` | The network is in the same area as r1. Here there is only one area. |
> | `150` | How much BIRD prefers routes from OSPF to routes from elsewhere. It counts only when a network has routes of both kinds. |
> | `4.4.4.4` | The router that told the others about this network. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On r1, make the straight link cheaper, and let BIRD read the file:
>
>    ```sh
>    sed -i s/100/20/ /etc/bird/ospf.conf
>    ```
>
>    ```sh
>    birdc configure
>    ```
>
> 2. Count to five. Which way do the packets of r1 take now, and what is the sum?
>
>    ```sh
>    traceroute -n -w 1 10.0.4.10
>    ```
>
>    ```sh
>    birdc show route for 10.0.4.10
>    ```
>
> 3. Now trace from the server to r1. Is it the same way?
>
>    ```sh
>    traceroute -n -w 1 10.0.12.1
>    ```

For the reviewer: in 2 the packets go straight to 10.0.14.4, and the sum is 30: 20 for the link and 10 for the network of the server. In 3 they still go through r3 and r2. The cost on the side of r4 is still 100, and only r1 has a new one.

### Fix the network and check it (scenario `ospf-dear-link`, fault `wrong-cost`)

```text
             ┌── cost 10 ── r2 ── cost 10 ──┐
             │  10.7.12.2    10.7.24.4      │
pc ──── r1 ──┤                              ├── r4 ──── server
10.7.1.10    │  10.7.13.3    10.7.34.4      │           10.7.4.10
             └── cost 30 ── r3 ── cost 30 ──┘
```

> The picture shows the plan of this network. The links through r2 are fast, and cost 10 each. The links through r3 are slow, and cost 30 each.
>
> The network works, but the pc's packets to the server take the slow way.
>
> On r1, eth1 leads to r2 and eth2 to r3. On r2 and r3, eth0 leads to r1 and eth1 to r4. On r4, eth0 leads to r2 and eth1 to r3.
>
> **Should work:** the packets go through r2, and every link has the cost of the plan.
>
> 1. On the pc, trace the way:
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.7.4.10
>    ```
>
> 2. On r1 and r2, read the costs, and compare them with the plan:
>
>    ```sh
>    cat /etc/bird/ospf.conf
>    ```
>
> 3. Change the one that is wrong, and let BIRD read the file again:
>
>    ```text
>    sed -i s/OLD/NEW/ /etc/bird/ospf.conf
>    birdc configure
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `costs-are-as-planned`, `pc-goes-through-r2`, `packets-take-the-fast-way` | pass |
| `nobody-typed-a-route` | pass (it was right) |
| `r2-file-is-right`, `r2-uses-its-file`, `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird`, `r4-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird` or `r4-runs-bird` fails | BIRD does not run on every router any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in the file, so choose **Reset network**. |
| `nobody-typed-a-route` fails | r1 has a route that somebody typed. The costs should decide. Choose **Reset network**, and change only a cost. |
| `r2-file-is-right` passes, `r2-uses-its-file` fails | The cost in the file on r2 is right now. But BIRD reads the file only when you tell it to. On r2, run this: `birdc configure`. If you have done that, count to ten and choose **Check** again. If that does not help, choose **Reset network**. |
| `r2-file-is-right`, `r2-uses-its-file` and `costs-are-as-planned` pass | Every cost is right now. The routers need a moment to work out their ways. Choose **Check** again. If that does not help, choose **Reset network**. |
| `r2-file-is-right` and `r2-uses-its-file` pass | r2 has the cost of the plan now. But r1 does not see the planned cost on every link yet. If you have started BIRD again, count to ten and choose **Check** again. If you have changed another cost, choose **Reset network**, and change only the cost that was wrong. |
| `pc-goes-through-r2` passes | The packets go through r2 now. But not every cost is that of the plan, and the next change could turn the packets round again. Which cost on r2 is not 10? |
| Any other result, first or second wrong check | Add up the costs of each way, as they stand in the files. On the fast way, r1 sends to r2 out of eth1, and r2 sends to r4 out of eth1. So look at eth1 on r1, and at eth1 on r2. |
| Any other result, later wrong checks | In the file on r2, eth1 had a cost of 100 at the start, and the plan says 10. After the change, r2 has to read its file again: `birdc configure` |

Done: "Lesson 17.3 done. The fast way costs 20 again, and the slow one 60, so the packets go through r2."

Answer (shown after three wrong checks):

> On r2, the link to r4 has a cost of 100 in place of 10. On r2:
>
> ```sh
> sed -i s/100/10/ /etc/bird/ospf.conf
> birdc configure
> ```

Why this fix step is not the example: the example's Try it writes 20 on r1. On this network, that changes nothing on r1, and on r2 it leaves a cost that is not in the plan.

### Decisions for 17.3

1. **The title.** "Shortest paths" says that the costs do not matter, or that they do, depending on what the reader takes for short.
2. **Three packets on a line,** as in 6.2, so that choice C can be ruled out by the output.
3. **The plan is part of the goal.** To make the slow links dearer also moves the packets. It hides the mistake, and the next person finds two wrong costs in place of one. The check asks for the costs, and a hint says so.
4. **The reply takes the fast way all the time,** because the cost on the side of r4 is right. The steps do not ask for it, but a learner who traces from the server sees what "Watch for" says.
5. **A router answers traceroute from the address where the packet came in.** Linux normally takes the address where the answer goes out. When the two ways differ, as here, the trace would then show an address that is not on the way. The networks of this chapter set `net.ipv4.icmp_errors_use_inbound_ifaddr` to 1.
6. **`birdc show route for`** and not the whole list, which has two lines for each network.

---

## 17.4 A link fails far away

### The example network (scenario `ospf-cut-link`, fault `link-off`)

```text
             ┌── cost 10 ── r2 ──── ✕ ──────┐
             │  10.0.12.2    10.0.24.4      │
pc ──── r1 ──┤                              ├── r4 ──── server
10.0.1.10    │  10.0.13.3    10.0.34.4      │           10.0.4.10
             └── cost 30 ── r3 ── cost 30 ──┘
```

Picture: yes. The link between r2 and r4 has a cross.

Text before the choices:

> These routers speak OSPF. Until a minute ago, r1 sent the packets for the server through r2, because that way costs less.
>
> Then somebody turned off the link between r2 and r4. The two links of r1 itself still work, and nobody has changed anything on r1. The command traces the way to the server.

The command, on r1:

```sh
traceroute -n -q 1 -w 1 10.0.4.10
```

### Prediction

**What does traceroute print?** (The times are left out.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `1  10.0.12.2`, then a `*` on each line | "r1 sees only its own links, so it goes on sending to r2." |
| B | `1  10.0.12.2`, `2  10.0.12.1`, `3  10.0.13.3`, `4  10.0.34.4`, `5  10.0.4.10` | "r2 notices, and sends the packets back to look for another way." |
| C (answer) | `1  10.0.13.3`, `2  10.0.34.4`, `3  10.0.4.10` | — |

Feedback after the run:

- **A:** Not right. With typed routes, r1 would go on sending to r2. But r2 has told the other routers that its link is gone, and r1 has worked out a new way, through r3.
- **B:** Not right. The packets do not go to r2 at all. r2 has told the other routers that its link is gone, and r1 has worked out a new way, through r3.
- **C:** Right. r2 has told the other routers that its link is gone, and r1 has worked out a new way, through r3.
- **No guess:** Answer: C. r2 has told the other routers that its link is gone, and r1 has worked out a new way, through r3.

### What happened

Output (verified):

```text
traceroute to 10.0.4.10 (10.0.4.10), 30 hops max, 60 byte packets
 1  10.0.13.3  2.534 ms
 2  10.0.34.4  14.701 ms
 3  10.0.4.10  2.800 ms
```

> Nobody typed anything, and the packets take another way. This is what happened:
>
> 1. r2 noticed that its link to r4 was gone. In its new description, r4 is not a neighbour any more.
> 2. r2 gave this description to its neighbours, and they passed it on.
> 3. Every router put it into its map, and worked out its ways again. In r1's map, only the way through r3 leads to the server now.
>
> In this lab, all of that takes a few seconds. When the link comes back, the same happens again, and the cheaper way is used once more.
>
> A backup route with a higher metric cannot do this. It helps only when the router's own link is off. OSPF brings the news from anywhere in the network.
>
> **How does a router notice?** There are two ways:
>
> | What happens | How the router notices |
> |---|---|
> | Its own end of the link goes off, or the cable is out | At once: the interface has no signal |
> | The link looks fine, but nothing comes through | The hellos stay away. After the **dead time** it gives the neighbour up |
>
> The dead time is the number after `dead` in the file. Chapter 21 is about how fast this can be.
>
> **Both ends of a link need the same times.** Each hello also says which times its sender uses. A router that has other numbers ignores the hello. So the two never become neighbours, although the link works.
>
> Watch for: while the first way works, nobody notices that the second one does not. So look at the neighbours of every router before you need them.
>
> Remember: with OSPF, routers tell each other when a link fails, and each one finds the next best way.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On r2, look at the neighbours. Who is missing?
>
>    ```sh
>    birdc show ospf neighbors
>    ```
>
> 2. On r2, turn the link to r4 on again. Count to ten, and trace the way from r1:
>
>    ```sh
>    ip link set eth1 up
>    ```
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.0.4.10
>    ```
>
> 3. Turn eth1 off on r2 **and** on r3. Count to six, and ping the server from r1. What does r1 say when there is no way left?
>
>    ```sh
>    ip link set eth1 down
>    ```
>
>    ```sh
>    ping -c 1 10.0.4.10
>    ```

For the reviewer: in 1 only 1.1.1.1 is there. In 2 the trace goes through 10.0.12.2 and 10.0.24.4. In 3 r1 has no route for the network, so ping prints *ping: connect: Network is unreachable*.

### Fix the network and check it (scenario `ospf-no-second-way`, fault `no-second-way`)

```text
             ┌── cost 10 ── r2 ──── ✕ ──────┐
             │  10.7.12.2    10.7.24.4      │
pc ──── r1 ──┤                              ├── r4 ──── server
10.7.1.10    │  10.7.13.3    10.7.34.4      │           10.7.4.10
             └── cost 30 ── r3 ── cost 30 ──┘
```

> The link between r2 and r4 is off until tonight, because somebody is working on it. That should be no problem: there is a second way through r3, and its links work. But the pc gets no reply from the server.
>
> On r1, eth1 leads to r2 and eth2 to r3. On r2 and r3, eth0 leads to r1 and eth1 to r4. On r4, eth0 leads to r2 and eth1 to r3.
>
> **Should work:** the pc gets a reply from 10.7.4.10 while the link between r2 and r4 is off.
>
> 1. On r3 and on r4, look at the neighbours:
>
>    ```sh
>    birdc show ospf neighbors
>    ```
>
> 2. On both, read the line for the link between them. What is not the same?
>
>    ```sh
>    cat /etc/bird/ospf.conf
>    ```
>
> 3. Make it the same, and let BIRD read the file again:
>
>    ```text
>    sed -i s/OLD/NEW/ /etc/bird/ospf.conf
>    birdc configure
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `pc-reaches-server`, `r4-has-r3` | pass |
| `link24-is-off`, `r1-keeps-its-times`, `r3-keeps-its-times`, `r4-keeps-its-other-times`, `r3-has-r1`, `r1-has-both-neighbours`, `nobody-typed-a-route` | pass (they were right) |
| `r4-has-the-dead-time-of-r3`, `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird`, `r4-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `link24-is-off` fails | The link between r2 and r4 is on. Somebody is working on it, so it has to stay off until tonight. On r2, turn eth1 off again, and mend the way through r3. |
| `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird` or `r4-runs-bird` fails | BIRD does not run on every router any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in the file, so choose **Reset network**. |
| `nobody-typed-a-route` fails | r1 has a route that somebody typed. OSPF should find the way. Choose **Reset network**, and change only the file. |
| `r1-keeps-its-times`, `r3-keeps-its-times`, `r3-has-r1` or `r1-has-both-neighbours` fails | Something about a link of r1 has changed, to r2 or to r3, and it was right. Perhaps `sed` has changed more than one line of a file. Choose **Reset network**, and change only the number that is not like all the others. |
| `r4-keeps-its-other-times` fails | In the file on r4, the line for eth0 was right, and a time in it has changed. Choose **Reset network**, and change only the number that is not like all the others. |
| `r4-has-the-dead-time-of-r3` passes | The file on r4 is right now. But BIRD reads it only when you tell it to. On r4, run this: `birdc configure`. If you have done that, count to ten and choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result, first or second wrong check | r3 and r4 are not neighbours, although their link works. In both files, look at the line for eth1, and compare it word by word. After a change, that router has to read its file again: `birdc configure` |
| Any other result, later wrong checks | On r3 the dead time is 4, as on every link of this network. On r4 it is 40 for eth1. BIRD on r3 has also written that down. This shows the last line of its log: `tail -n 1 /run/bird.log`. The words *dead interval mismatch* mean that the dead times do not fit. |

Done: "Lesson 17.4 done. The second way is ready, and the pc reaches the server while the first one is off."

Answer (shown after three wrong checks):

> r4 has a dead time of 40 on its link to r3, and r3 has 4. On r4:
>
> ```sh
> sed -i s/40/4/ /etc/bird/ospf.conf
> birdc configure
> ```

Why this fix step is not the example: the example's way through r3 works, and its commands only look, or turn links on and off. A link that is turned on again on r2 does not count here.

### Decisions for 17.4

1. **The title.** The plan's "A link fails" stays, with the point of the question: the link is not r1's own.
2. **The plan's fix step is the example.** "Predict the new path" is a question, and the lesson form has it at the beginning. The fix step is what goes wrong with it in real life: a second way that nobody has tried.
3. **The link is off before the learner arrives.** The terminal runs one command at a time, so the learner cannot watch a ping while turning a link off. In Try it, the learner does it by hand.
4. **How long it takes** is chapter 21. Here "a few seconds" is enough.
5. **The dead time stays in 17.4,** because without it the fault would have no name. That the two ends have to agree is the one new rule of the fix step, and stands in the text before it.
6. **`tail` is only in a hint.** The course has not taught it, so the hint gives the whole command and says what it prints.

---

## Chapter 17 task: Five routers from one plan

### The network (scenario `ospf-task`, fault `as-copied`)

```text
                ┌── cost 10 ── r2 ───────── cost 100 ───────┐
                │                                           │
pc ──── r1 ─────┤                                           ├──── r5 ──── server
10.7.1.10       │                                           │             10.7.5.10
                └── cost 10 ── r3 ── cost 10 ── r4 ── cost 10
```

Picture: yes. It has the costs. The interfaces are in the table.

> A firm has five routers. They should find all their routes with OSPF. Somebody set r1 up, and copied its file to the other routers. Then this person had to change the names and numbers on each one, and did not get everything right.
>
> This is the plan. Each link has the same cost at both ends:
>
> | Link | Interfaces | Cost |
> |---|---|---|
> | r1 to r2 | eth1 on r1, eth0 on r2 | 10 |
> | r2 to r5 | eth1 on r2, eth1 on r5 | 100 |
> | r1 to r3 | eth2 on r1, eth0 on r3 | 10 |
> | r3 to r4 | eth1 on r3, eth0 on r4 | 10 |
> | r4 to r5 | eth1 on r4, eth0 on r5 | 10 |
>
> On every link, a hello goes out every second, and the dead time is 4 seconds. The networks of the pc and of the server have only hosts. r1 is right as it is.

The terminal starts on r1. The task has two parts.

**Part 1: make the network as planned**

> **Done when:** every router has the neighbours and the costs of the plan. The pc reaches the server through r3 and r4, and the replies come back the same way.
>
> Where to look: whether BIRD runs is in 17.1, neighbours and the file are in 17.2, costs are in 17.3, and times are in 17.4. If you want to begin again, choose **Reset network**.

| Check | Must |
|---|---|
| `costs-are-as-planned`, `r1-has-its-neighbours`, `r4-has-its-neighbours`, `r5-has-its-neighbours`, `pc-reaches-server`, `the-way-there-is-the-cheap-one`, `the-way-back-is-the-cheap-one`, `r4-has-the-planned-times` | pass |
| `nobody-typed-a-route-on-r1`, `nobody-typed-a-route-on-r5`, and the planned times on r1, r2, r3 and r5 | pass (they were right) |
| `r1-runs-bird` to `r5-runs-bird`, `r3-names-its-interfaces`, `r5-has-the-planned-cost` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `nobody-typed-a-route-on-r1` or `nobody-typed-a-route-on-r5` fails | A router has a route that somebody typed. OSPF should find all of them. Choose **Reset network**, and change only what BIRD does. |
| `r1-runs-bird`, `r3-runs-bird`, `r4-runs-bird` or `r5-runs-bird` fails | BIRD does not run any more on a router where it did. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in the file, so choose **Reset network**. |
| the planned times fail on r1, r2, r3 or r5 | In a file whose times were right, a time has changed. Perhaps `sed` has changed more than one line. Choose **Reset network**, and begin again. |
| `r2-runs-bird` fails | r1 has no neighbour on its link to r2. Is there a program on r2 that speaks OSPF? How to find out is in 17.1. |
| `r3-names-its-interfaces` fails | r3 does not speak OSPF on both of its links. Compare the interfaces in the file on r3 with the plan. |
| `r4-has-the-planned-times` fails | r4 and r5 do not become neighbours. Compare the file on r4 with the plan, number by number. |
| `r5-has-the-planned-cost` fails | A link has a cost at each end. For the link between r2 and r5, compare both ends with the plan. |
| `costs-are-as-planned` passes | All costs and neighbours are as planned. The routers need a moment to work out their ways. Choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result | The files look right, but the routers do not all use them yet. After a change, that router has to read its file again: `birdc configure`. Then count to ten. If you have done that everywhere, another name or number is not as planned: compare each file with the plan once more. |

Passed: "Right. Part 1 is done. Five routers know every network, and nobody typed a route."

Answer (shown after three wrong checks):

> On r2, BIRD does not run:
>
> ```sh
> bird
> ```
>
> On r3, the link to r4 has the wrong name:
>
> ```sh
> sed -i s/eth2/eth1/ /etc/bird/ospf.conf
> birdc configure
> ```
>
> On r4, the dead time on the link to r5 is wrong:
>
> ```sh
> sed -i s/40/4/ /etc/bird/ospf.conf
> birdc configure
> ```
>
> On r5, the cost of the link to r2 is wrong:
>
> ```sh
> sed -i s/5/100/ /etc/bird/ospf.conf
> birdc configure
> ```
>
> If you have changed something else before, choose **Reset network** first.

**Part 2: find an option in the manual**

> A new colleague should be able to look at everything on these routers with `birdc`, but not change anything by mistake.
>
> **Which option do you give birdc for this?** Type it as the manual writes it.
>
> The answer is in the manual page that BIRD and birdc share, under `OPTIONS`:
>
> ```sh
> man bird
> ```

The learner types the option. Capitals count, because `bird` has a `-R` of its own. The page takes `-r`, also in quotation marks and in a whole command with `birdc`.

| Typed | Reply |
|---|---|
| `r`, `birdc r` | Almost. An option begins with a dash. |
| `-p` | Not this one. It is for `bird`, which then only looks for mistakes in its file. Look further down, at the options for `birdc`. |
| `-l`, `-s`, `-v` | Not this one. It is an option for `birdc`, but it is about where birdc finds BIRD, or about showing a number code with each answer. Look for one that allows only some commands. |
| `restricted`, `show` | Almost. That is what the option does. Type the option itself. |
| `-R` | Not this one. Capitals matter here: this is an option for `bird`. Look in the list for `birdc`. |
| Any other option that begins with a dash | Not this one. The manual has two lists of options: one for `bird`, and below it one for `birdc`. Look in the second one. |
| Anything else | Not this one. In the section `OPTIONS`, the second list is for `birdc`. Look there for an option that allows only commands which show something. |

Right: "**Right: `-r`.** Run this on r1:", with `birdc -r configure` in a block. "BIRD prints *Access restricted* and then *Access denied*, and reads nothing. The commands that begin with *show* still work."

Answer (shown after three wrong tries): "The option is `-r`."

Done: "Chapter 17 done. You have brought up OSPF on five routers, and you can read who is whose neighbour and which way a packet takes."

### Decisions for the task

1. **One mistake from each lesson.** The learner does not know which router has which, and one of them, r1, has none. The page says that, so that r1 is a model to compare with.
2. **A table as the plan.** The picture alone would be too full on a phone.
3. **Four mistakes, and not everything from nothing.** To write the file by hand needs an editor.
4. **The order of the hints** is the order of the routers, and not that of the lessons.
5. **The manual question** is about `birdc`, which chapters 18 to 21 use all the time.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `ping -c 2 ADDRESS` | Sends two pings, and prints a line for each reply. | `man ping` | [ping(8)](https://manpages.debian.org/bookworm/iputils-ping/ping.8.en.html) |
| `bird`, `birdc` | The program that speaks OSPF, and the one to talk to it. | `man bird` | [bird(8)](https://manpages.debian.org/bookworm/bird2/bird.8.en.html) |
| `ip route` | Shows the routes of this host. | `man ip-route` | [ip-route(8)](https://manpages.debian.org/bookworm/iproute2/ip-route.8.en.html) |
| `traceroute -n -q 1 -w 1 ADDRESS` | Shows the routers on the way to an address. | `man traceroute` | [traceroute(1)](https://manpages.debian.org/bookworm/traceroute/traceroute.1.en.html) |

The course has these pages already. There is no page for `ip maddr` among them: see "What I left out". The page for BIRD names no command of `birdc` such as `show ospf neighbors`, and sends the reader to the website of BIRD. So the lessons explain them in full. Before the guess, no note says who is in a group (17.1), that BIRD adds routes (17.2), which way wins (17.3), or what happens after a failure (17.4). In the task, no note names the option.

---

## In the guest

- **No new program and no new module.** BIRD is in the guest since the beginning.
- **BIRD's own file** `/etc/bird/bird.conf` is in each scenario, and no lesson shows it. It passes on to Linux only routes with a next router, because Linux has its own for the networks of the host. Without that, `ip route` shows each own network twice.
- **A second trace soon after the first one shows stars,** because Linux limits how many ICMP errors a host sends in a short time. So the networks in which the learner traces set `net.ipv4.icmp_ratelimit` to 0 on every host, also on the pc and the server.
- **After a start, OSPF needs about seven seconds** until all routes are there, and about twelve when a router comes back after a stop. A router describes itself anew at most every five seconds, and this cannot be set. So the networks are ready only when a ping gets through, the lessons say how far to count, and the first check of each list waits.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), with the scenarios compiled by
`course-and-lab-shared/platform/scenario`. This runs every command below and compares the result:

```sh
node bench/first-network.mjs --steps ./ospf-steps.mjs
```

Of its 254 steps, 252 say what they expect, and each gave it. Each section had a guest of its own. The outputs quoted in the lessons come from these runs or an earlier
one of the same commands in the same guest. Times, and the order of the replies to a group, change from run to run.

**The example is not the answer (issue #20).** For 17.1 to 17.4, the steps file runs the example's commands and the Try it commands on
the hosts of the network to fix, and then the checks. The network was still broken each time.

- **17.1** Two replies to one ping, the groups of r1 and of the printer, the hellos on the printer, and four replies from the group of all hosts. Accepted: `bird` on r3. Refused: r3 put into the group by hand, without the program; another router stopped.
- **17.2** The routes of r1, the neighbours, the map, and the route going and coming back with BIRD on r3. Accepted: the right name and `birdc configure`, or BIRD started again. Refused: the file alone; the other line changed; routes typed by hand. A mistake in the file gives the syntax error, and BIRD goes on.
- **17.3** The way with the sum of 40, and the straight one with 30 after Try it, while the server still sends through r3 and r2. Two ways with the same sum are both in Linux's list. Eight traces one after the other show no star, here and in 17.4 and the task. Accepted: 10, with `birdc configure` or with BIRD started again. Refused: 20; the slow way made dearer; the file alone.
- **17.4** The way through r3, the way back to r2 when the link is on again, and *Network is unreachable* with both ways off. Accepted: 4 on r4, or 40 at both ends of that link only. Refused: the link turned on; 40 on every link of r3; 40 on r4's link to r2.
- **Task** Accepted: the four repairs. Refused: each of them left out, one at a time or not loaded. `birdc -r` shows the neighbours, and refuses `configure`.

**Memory.** With the task's network up, with BIRD on four routers, `free` shows 24 of 95 MB available.

**The manual page.** The page of BIRD says of `-r`: "Run birdc in restricted mode: only the `show ...' commands are allowed."

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org: this session's network does not allow that host.
- That many routers use 10 and 40 seconds is common knowledge and BIRD's own default, and not a measurement.
- Nothing was run on a real phone. No learner has tried the text.

---

## What I left out

- The page for `ip maddr` is not in the course's manual set (#75).
- IPv6 and OSPF: BIRD can do both, and the lessons say nothing about it.
