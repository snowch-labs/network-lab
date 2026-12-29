# Chapter 27: Spine and leaf

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 11](ipv6.md). The networks are scenarios in the shared format, in `scenarios/fabric-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** ping (1.2), `ip addr add` (1.1), `ip addr del` and reading a manual page (2.1), `ip route` and its parts (5.1), `traceroute`, also with `-n`, `-q 1` and `-w 1` (5.3), `ip route get` and `ip route del` (6.1), `metric` (6.2), *Destination Net Unreachable* (6.1, 7.1), `cat FILE`, `sed -i s/OLD/NEW/ FILE` and `pkill PROGRAM` (8.2). From chapter 17: BIRD, `pgrep -a bird` and `bird`, `birdc configure` and *syntax error*. From chapter 18: AS number, session, `birdc show protocols`, *Established* and the other states, *Bad peer AS*, to announce, `birdc show route export NAME`. From chapter 19: `birdc show route for ADDRESS all`, the AS path, that a router refuses a path with its own number (19.1), that the shorter path wins (19.2), *!N* in a trace (19.3).

Chapters 12 to 16 and 20 to 26 are not needed. The chapter page says this in one line, because the chapter opens an optional part: "You need Parts 1 and 2, and chapters 17 to 19 of Part 4."

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 27.1 Five switches for three racks | Yes, 3 choices | A packet goes along all the big switches in the middle, or from rack to rack | A leaf has the address of another leaf on its cable to spine2, so it has only one way out, and nobody notices |
| 27.2 Two ways, three packets | Yes, 3 choices | Two ways in use means that the packets take turns, or that each packet goes both ways | One leaf uses only one of its two ways |
| 27.3 A spine loses one cable | Yes, 3 choices | A leaf notices only its own cables, or it gives up the whole spine | A route that somebody typed still leads to the spine that has lost its cable |
| Chapter 27 task | No (checked task) | — | A second spine is in place, and each leaf has something that keeps it from using both |

Commands this chapter teaches: none is new. New words in a command that the learner knows: `fibmatch` of `ip route get`, the answer of the task's manual question.
New words: **rack**, **leaf**, **spine** and **fabric** (27.1), **equal-cost multipath** or **ECMP** (27.2). New in the output: `nexthop` and `weight 1` in `ip route` (27.2). In the files for BIRD: `merge paths on` and `off`, in a small file of its own, `/etc/bird/ways.conf` (27.2). No new messages.

Each lesson's idea in one sentence:

- **27.1** Every leaf has a cable to every spine, so from any rack to any other a packet passes three switches.
- **27.2** A leaf uses all its equally good ways, and all packets between the same two addresses take the same one.
- **27.3** A spine that cannot reach a rack stops announcing it, and the leaves drop that way for this rack only.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

---

## 27.1 Five switches for three racks

### The example network (scenario `fabric-three-racks`, no fault)

```text
      spine1              spine2
      AS 65100            AS 65100

leaf1           leaf2           leaf3
AS 65001        AS 65002        AS 65003
  │                               │
  pc                            server
10.0.1.10                       10.0.3.10
```

Picture: yes. It has a line from each leaf to each spine, six in all.

Text before the choices:

> In a data centre, the servers stand in **racks**, which are tall cabinets. Each rack has a switch that joins its servers. Here these are leaf1, leaf2 and leaf3. Two more switches, spine1 and spine2, join the racks to each other. All five also route, as the routers that you know do, and they speak BGP.
>
> The pc is in rack 1, and the server is in rack 3. The picture shows every cable. The command traces the way from one to the other.

The command, on the pc:

```sh
traceroute -n -q 1 -w 1 10.0.3.10
```

### Prediction

**How many switches does a packet pass on this way?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | 5: leaf1, a spine, leaf2, a spine, leaf3 | "The racks stand in a row, so the way to rack 3 leads past rack 2." |
| B (answer) | 3: leaf1, a spine, leaf3 | — |
| C | 4: leaf1, spine1, spine2, leaf3 | "The two in the middle are the main line, and a packet goes along it." |

Feedback after the run:

- **A:** Not right. The packet does not pass rack 2. Each spine has a cable to every leaf, so the spine that gets the packet sends it straight to leaf3. That makes three switches.
- **B:** Right. leaf1 sends the packet to one of the spines. Each spine has a cable to every leaf, so this spine sends it straight to leaf3.
- **C:** Not right. The packet passes only one spine. Each spine has a cable to every leaf, so the first one sends it straight to leaf3. That makes three switches.
- **No guess:** Answer: B. leaf1 sends the packet to one of the spines. Each spine has a cable to every leaf, so this spine sends it straight to leaf3.

### What happened

Output (verified; on another machine, line 2 can be 10.0.21.1 and line 3 10.0.23.2):

```text
traceroute to 10.0.3.10 (10.0.3.10), 30 hops max, 60 byte packets
 1  10.0.1.1  2.100 ms
 2  10.0.11.1  1.000 ms
 3  10.0.13.2  1.560 ms
 4  10.0.3.10  2.626 ms
```

> Three switches, and then the server. Line 2 is spine1 or spine2. Lesson 27.2 is about which one it is.
>
> **This way to join racks is called spine and leaf.** The switches together are a **fabric**. It has two rules:
>
> 1. Each leaf has a cable to every spine.
> 2. No cable joins two leaves, and none joins two spines.
>
> So the way from any rack to any other is the same: up to a spine, and down to the other leaf. No rack is far away.
>
> It is also easy to make larger. For more racks, add leaves. For more traffic between the racks, add a spine. The cables that are there stay as they are.
>
> **How to read the addresses.** Each cable is a network of its own. The cable between spine1 and leaf3 is 10.0.13.0/24: first the number of the spine, then that of the leaf. The spine has the address that ends in .1, and the leaf has the one that ends in .2.
>
> | Interface of a leaf | Leads to |
> |---|---|
> | `eth0` | the servers of its rack |
> | `eth1` | spine1 |
> | `eth2` | spine2 |
>
> **Why BGP, inside one firm?** BGP was made for networks of different owners. Large data centres use it inside as well. Here each leaf has an AS number of its own, as if it belonged to another owner. The two spines share one number. Lesson 27.3 shows what that is good for.
>
> **To see which leaves a spine knows,** ask it for its sessions. On spine1:
>
> ```sh
> birdc show protocols
> ```
>
> ```text
> leaf1      BGP        ---        up     05:13:47.044  Established
> leaf2      BGP        ---        up     05:13:43.582  Established
> leaf3      BGP        ---        up     05:13:45.551  Established
> ```
>
> The page leaves out the lines above these. Each leaf has two sessions, one with each spine.
>
> Watch for: when only one of two ways works, every ping still gets a reply. So nobody notices what is missing until the other way fails too. Count the sessions.
>
> Remember: from any rack to any other, a packet passes a leaf, one spine and a leaf.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. From the pc, trace the way to leaf2, at its address in rack 2. How many lines are there?
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.0.2.1
>    ```
>
> 2. On leaf1, look at the sessions. Which switches does it know?
>
>    ```sh
>    birdc show protocols
>    ```
>
> 3. On leaf1, look at the routes to the server. How many are there, and how long is each path?
>
>    ```sh
>    birdc show route for 10.0.3.10 all
>    ```

For the reviewer: in 1 there are three lines: leaf1, a spine, and leaf2, which is where the trace ends. In 2 there are spine1 and spine2, and no other leaf. In 3 there are two, through 10.0.11.1 and 10.0.21.1. Both have the path `65100 65003`.

### Fix the network and check it (scenario `fabric-silent-leaf`, fault `wrong-address`)

```text
      spine1              spine2
      AS 65200            AS 65200

leaf1           leaf2           leaf3
AS 65010        AS 65020        AS 65030
rack 1          rack 2          rack 3
10.7.1.0/24     10.7.2.0/24     10.7.3.0/24
```

> All racks reach each other. But one leaf has a session with only one of the spines. When that spine is switched off, its rack is cut off.
>
> The plan is as in the example. The cable between spine1 and leaf3 is 10.7.13.0/24: first the spine, then the leaf. The spine ends in .1, and the leaf in .2. On each leaf, eth1 leads to spine1 and eth2 to spine2.
>
> **Should work:** every leaf has a session with both spines, and the addresses are those of the plan.
>
> 1. On each spine, look at the sessions. Which leaf is not *Established*, and on which spine?
>
>    ```sh
>    birdc show protocols
>    ```
>
> 2. On that leaf, compare the addresses with the plan:
>
>    ```sh
>    ip addr
>    ```
>
> 3. Take the wrong address away, and give the interface the right one:
>
>    ```text
>    ip addr del ADDRESS/24 dev INTERFACE
>    ip addr add ADDRESS/24 dev INTERFACE
>    ```
>
> Then choose **Check**.

The terminal starts on spine1.

| Check | Must |
|---|---|
| `leaf2-has-two-ways`, `spine2-has-three-leaves`, `leaf2-has-its-planned-address`, `leaf2-lost-the-other-address` | pass |
| `spine1-has-three-leaves`, `spine2-has-the-other-leaves`, `leaf2-keeps-the-rest`, `spine1-keeps-its-addresses`, `spine2-keeps-its-addresses`, `leaf1-keeps-its-addresses`, `leaf3-keeps-its-addresses`, `nobody-typed-a-route-on-leaf2` | pass (they were right) |
| `spine1-runs-bird`, `spine2-runs-bird`, `leaf1-runs-bird`, `leaf2-runs-bird`, `leaf3-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| any of the five `-runs-bird` fails | BIRD does not run on every switch any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. |
| `nobody-typed-a-route-on-leaf2` fails | leaf2 has a route that somebody typed. The routes should come from the spines, over the sessions. Choose **Reset network**, and change only an address. |
| `leaf2-keeps-the-rest` or one of the four `-keeps-its-addresses` fails | An address or a file that was right has changed, or there is one more address than in the plan. Only one address in the whole fabric is wrong. Choose **Reset network**, and look at the sessions on both spines again. |
| `spine1-has-three-leaves` or `spine2-has-the-other-leaves` fails | A session that was up at the start is gone. If you have just started BIRD again somewhere, count to ten and choose **Check** again. If that does not help, choose **Reset network**. |
| `leaf2-has-its-planned-address` passes, `leaf2-lost-the-other-address` fails | eth2 of leaf2 has the right address now. But it still has another one too, which is not in the plan. Compare the numbers after the slash as well. Take the wrong one away. |
| `leaf2-has-its-planned-address` and `leaf2-lost-the-other-address` pass | The address on leaf2 is right now. The session needs a moment. Count to ten, and choose **Check** again. If that does not help, choose **Reset network**. |
| `leaf2-lost-the-other-address` passes | The wrong address is gone from eth2 of leaf2. Now this interface needs the one from the plan, with /24 at the end. |
| Any other result, first or second wrong check | At the start, spine1 had a session with all three leaves, and spine2 with only two. On the leaf that was not *Established* there, look at the interface that leads to spine2. Which address should it have? |
| Any other result, later wrong checks | The leaf is leaf2. Its eth2 leads to spine2, so the cable is 10.7.22.0/24. The leaf has the address that ends in .2, with /24. At the start, eth2 had 10.7.23.2, the address of leaf3 on another cable. |

Done: "Lesson 27.1 done. Every leaf has a session with both spines, so each rack has two ways out."

Answer (shown after three wrong checks):

> eth2 of leaf2 has the address that belongs to leaf3. On leaf2:
>
> ```sh
> ip addr del 10.7.23.2/24 dev eth2
> ip addr add 10.7.22.2/24 dev eth2
> ```

Why this fix step is not the example: in the example every session is up, and none of its commands changes an address.

### Decisions for 27.1

1. **The title.** The plan had "Wire a two-spine, three-leaf fabric". The new one says how many there are, and not what a packet passes.
2. **The learner does not plug cables.** Chapter 22 teaches how, but there the learner works outside the hosts. What goes wrong in a real fabric is mostly the plan of addresses, and that a missing way is not noticed.
3. **BGP, and not OSPF.** Chapter 28 (EVPN) and chapter 29 (anycast) both need BGP. An AS number for each leaf and one for all spines is the usual plan for this (RFC 7938).
4. **They are called switches,** because everybody calls them so. The text says that they route, so nobody looks for a table of hardware addresses.
5. **Three racks.** With two, nobody would guess a way past another rack. Rack 2 has no host of its own: that keeps the network as small as the largest one of chapter 19.
6. **The question is a number,** and each choice names the switches, so that a learner sees at once which way is meant.

---

## 27.2 Two ways, three packets

### The example network (scenario `fabric-two-ways`, no fault)

```text
            ┌── spine1 ──┐
            │ 10.0.11.1  │
pc ─── leaf1┤            ├leaf2 ─── servers
10.0.1.10   │ 10.0.21.1  │          10.0.2.11 to
            └── spine2 ──┘          10.0.2.18
```

Picture: yes. It has the address of each spine on the side of leaf1.

Text before the choices:

> The pc is in rack 1, and eight servers are in rack 2. leaf1 has two ways to rack 2: one through spine1, and one through spine2. They are equally good, and leaf1 uses both.
>
> The pc traces the way to the first server. traceroute sends three packets for each line. On line 2 stand the spines that these three packets got to.

The command, on the pc:

```sh
traceroute -n -w 1 10.0.2.11
```

### Prediction

**What is on line 2?** (The times are left out.)

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | The spines take turns: 10.0.11.1, 10.0.21.1, 10.0.11.1 | "Both ways are used, so one packet goes here and the next one there." |
| B | Six addresses: both spines, for each packet | "Both ways are used, so each packet goes out twice, to be safe." |
| C (answer) | One address: the same spine for all three packets | — |

Feedback after the run:

- **A:** Not right. leaf1 does use both ways, but it does not take turns. It chooses by the two addresses in the packet, the sender's and the receiver's. They are the same in all three packets, so the spine is the same too.
- **B:** Not right. No packet goes out twice. For each one, leaf1 chooses one way by the two addresses in it, the sender's and the receiver's. They are the same in all three packets, so the spine is the same too.
- **C:** Right. leaf1 chooses by the two addresses in the packet, the sender's and the receiver's. They are the same in all three packets, so the spine is the same too.
- **No guess:** Answer: C. leaf1 chooses by the two addresses in the packet, the sender's and the receiver's. They are the same in all three packets, so the spine is the same too.

### What happened

Output (verified; on another machine, lines 2 and 3 can be 10.0.21.1 and 10.0.22.2):

```text
traceroute to 10.0.2.11 (10.0.2.11), 30 hops max, 60 byte packets
 1  10.0.1.1  1.201 ms  0.634 ms  2.850 ms
 2  10.0.11.1  1.000 ms  4.100 ms  0.901 ms
 3  10.0.12.2  6.249 ms  1.500 ms  6.580 ms
 4  10.0.2.11  1.950 ms  3.150 ms  1.880 ms
```

> When all three packets of a line get to the same router, traceroute prints its address once.
>
> **Both ways are in the list of leaf1,** in one route. On leaf1:
>
> ```sh
> ip route
> ```
>
> ```text
> 10.0.2.0/24 proto bird metric 32
> 	nexthop via 10.0.11.1 dev eth1 weight 1
> 	nexthop via 10.0.21.1 dev eth2 weight 1
> ```
>
> The page leaves out the lines for leaf1's own networks. Each line with `nexthop` is one way. The number after `weight` says how big its share is. Here both have the same.
>
> **How leaf1 chooses.** It works out a number from the address of the sender and that of the receiver. This number picks the way. So the packets between the same two hosts always take the same way, and those between two other hosts may take the other one. With many hosts, each spine gets about half of them.
>
> **Why not take turns?** Two ways are never equally fast at every moment. A packet on one could overtake a packet on the other. The parts of a web page would then arrive in the wrong order, and TCP, which puts them together, would take some of them for lost and slow down.
>
> The name for all this is **equal-cost multipath**, or ECMP.
>
> **With BGP, BIRD uses several ways only when it is told to.** When nobody says so, it gives Linux only one way, even when another one is just as good. On a leaf, one small file has the line for this:
>
> ```sh
> cat /etc/bird/ways.conf
> ```
>
> ```text
> merge paths on;
> ```
>
> To *merge paths* means to put all equally good ways into one route. In this fabric, two ways are equally good because they have the same local preference and AS paths of the same length.
>
> Watch for: two hosts that send each other a lot use only one of the ways, even when the other one is empty.
>
> Watch for: many switches also look at the ports of a packet. Then two connections between the same hosts can take two ways. Linux looks only at the addresses unless a setting says otherwise.
>
> Remember: a leaf uses all its equally good ways, but packets between the same two hosts take only one.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. From the pc, trace the way to other servers, until line 2 shows the other spine. The last number of the address can be 12 to 18:
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.0.2.12
>    ```
>
> 2. On spine1, look at the routes. How many ways does a spine have to rack 2?
>
>    ```sh
>    ip route
>    ```

For the reviewer: in 1 the ways to some of the servers pass spine1, and the others spine2. Linux mixes a secret number into its choice. It is part of the saved machine, so every learner sees the same, until somebody builds a new machine. That all eight then pass the same spine happens about once in 128 times, and the steps file would notice. In 2 there is one way, straight to leaf2.

### Fix the network and check it (scenario `fabric-idle-spine`, fault `one-way`)

The picture is that of 27.1's network to fix.

> Somebody has measured the traffic. Two of the three leaves send through both spines. One leaf sends everything through spine1, although all its cables and sessions are up.
>
> **Should work:** every leaf has two ways to each of the other racks, and all routes come from BGP.
>
> 1. On each leaf, look at the routes. Which one has no line with *nexthop*?
>
>    ```sh
>    ip route
>    ```
>
> 2. Read this file on that leaf and on another one. What is not the same?
>
>    ```sh
>    cat /etc/bird/ways.conf
>    ```
>
> 3. Change the word that is wrong, and let BIRD read the file again:
>
>    ```text
>    sed -i s/OLD/NEW/ /etc/bird/ways.conf
>    birdc configure
>    ```
>
>    BIRD says *Reconfiguration in progress*, and gives Linux its routes again. The sessions stay up.
>
> Then choose **Check**.

The terminal starts on leaf1.

| Check | Must |
|---|---|
| `leaf3-has-two-ways` | pass |
| `leaf1-has-two-ways`, `leaf2-has-two-ways`, `leaf3-has-both-sessions`, `nobody-typed-a-route-on-leaf1`, `nobody-typed-a-route-on-leaf2`, `nobody-typed-a-route-on-leaf3` | pass (they were right) |
| `leaf3-file-is-right`, and the five `-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| any of the five `-runs-bird` fails | BIRD does not run on every switch any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. |
| any of the three `nobody-typed-a-route-` fails | A leaf has a route that somebody typed. BIRD should give Linux both ways. Choose **Reset network**, and change only the file. |
| `leaf3-has-both-sessions` fails | leaf3 does not have a session with both spines any more, and at first it did. If you have just started BIRD again, count to ten and choose **Check** again. If that does not help, choose **Reset network**. |
| `leaf3-file-is-right` passes, `leaf3-has-two-ways` fails | The file on leaf3 is right now. But BIRD reads a file only when you tell it to. On leaf3, run this: `birdc configure`. If you have done that, count to five and choose **Check** again. If that does not help, choose **Reset network**. |
| `leaf1-has-two-ways` or `leaf2-has-two-ways` fails | leaf1 and leaf2 used both ways at the start, and one of them does not any more, or its file has changed. If you have just started BIRD again somewhere, count to ten and choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result, first or second wrong check | Look for the leaf whose routes to the other racks say *via* in the first line. In its file, does BIRD get told to use all equally good ways? |
| Any other result, later wrong checks | The leaf is leaf3. At the start, its file said *merge paths off*. On the other leaves, the last word is *on*. |

Done: "Lesson 27.2 done. Rack 3 uses both spines again."

Answer (shown after three wrong checks):

> leaf3 uses only one of its ways. On leaf3:
>
> ```sh
> sed -i s/off/on/ /etc/bird/ways.conf
> birdc configure
> ```

Why this fix step is not the example: in the example the file is right, and its commands only read.

### Decisions for 27.2

1. **The title.** The plan had "Equal-cost paths". The new one says what is given.
2. **The text says that both ways are used.** Then the question is what "used" means for a packet, and that is where people go wrong. Without it, a learner of chapter 19 would rightly guess that BGP takes one way.
3. **No choice names a spine as the answer.** Which spine it is can change with every new machine. The page accepts either.
4. **Eight servers in one host.** One pc and one server would only ever show one way. With eight addresses, the learner finds the other spine after a few tries.
5. **Two racks** are enough here, so the network builds faster, and the list of leaf1 is short.
6. **Linux's setting is left as it is** (`net.ipv4.fib_multipath_hash_policy`), and the lesson does not name it: the last project of the final part needs it.
7. **The cables are not measured in the fix step.** Nobody can see the traffic of a minute at a glance. The routes show what is wrong.

---

## 27.3 A spine loses one cable

### The example network (scenario `fabric-lost-cable`, fault `cable-off`)

```text
      spine1              spine2
      AS 65100            AS 65100
         (✕ on its cable to leaf3)

leaf1           leaf2           leaf3
AS 65001        AS 65002        AS 65003
rack 1          rack 2          rack 3
10.0.1.0/24     10.0.2.0/24     10.0.3.0/24
```

Picture: yes. The cable between spine1 and leaf3 has a cross.

Text before the choices:

> Until a minute ago, every leaf had two ways to each of the other racks. Then the cable between spine1 and leaf3 broke. The other five cables work, and so do all the switches.
>
> Nobody has changed anything on leaf1, and its own two cables are fine. The command shows its routes.

The command, on leaf1:

```sh
ip route
```

### Prediction

**How many ways does leaf1 have now?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | Two to rack 2, and two to rack 3 | "leaf1 sees only its own cables, and both of them work." |
| B (answer) | Two to rack 2, and one to rack 3 | — |
| C | One to rack 2, and one to rack 3 | "spine1 is broken, so leaf1 does not use it any more." |

Feedback after the run:

- **A:** Not right. leaf1 does not see the broken cable. But spine1 has told it that rack 3 cannot be reached there any more. So only the way through spine2 is left for rack 3.
- **B:** Right. spine1 has told leaf1 that rack 3 cannot be reached there any more. For rack 2, spine1 is as good as before.
- **C:** Not right. spine1 has lost only one cable, and it still reaches rack 2. It announces each network by itself, so leaf1 has lost only the way to rack 3 through spine1.
- **No guess:** Answer: B. spine1 has told leaf1 that rack 3 cannot be reached there any more. For rack 2, spine1 is as good as before.

### What happened

Output (verified):

```text
10.0.1.0/24 dev eth0 proto kernel scope link src 10.0.1.1
10.0.2.0/24 proto bird metric 32
	nexthop via 10.0.11.1 dev eth1 weight 1
	nexthop via 10.0.21.1 dev eth2 weight 1
10.0.3.0/24 via 10.0.21.1 dev eth2 proto bird metric 32
10.0.11.0/24 dev eth1 proto kernel scope link src 10.0.11.2
10.0.21.0/24 dev eth2 proto kernel scope link src 10.0.21.2
```

> The network of rack 2 still has two lines with *nexthop*. The network of rack 3 has one way, *via* spine2.
>
> 1. spine1 noticed that its cable to leaf3 was dead, and ended the session with leaf3.
> 2. So spine1 had no route to rack 3 any more. It told leaf1 and leaf2 that it takes back what it had announced about this network.
> 3. Both of them took this way out of their list, and kept the one through spine2.
>
> Nobody had to look for a new way: the second one was in use all the time. The packets that went through spine1 now go through spine2. Rack 3 has only half of its cables, but it is not cut off.
>
> **Could spine1 not send the packets down to leaf2, and from there up to spine2?** leaf2 does tell spine1 that it has a way to rack 3. But the AS path of this news is 65002 65100 65003, and 65100 is the number of spine1 itself: the spines share it. A router refuses a path that has its own number in it. So no packet goes down to a leaf and up again.
>
> That is why the spines share a number. A leaf should carry the packets of its own rack, and not those of others.
>
> **When a whole spine fails,** the same happens for all racks: every leaf has one way left to each of the others. The fabric works on, but it can carry only half as much.
>
> Watch for: a spine has to announce each rack by itself. If it announced one large network for all racks together, leaf1 would not hear that rack 3 is gone from there. Then the packets that take spine1 would be lost.
>
> Remember: a spine that cannot reach a rack stops announcing it, and the leaves stop using that spine for this rack only.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On spine1, look at the routes. Which rack is missing?
>
>    ```sh
>    ip route
>    ```
>
> 2. On leaf2, look at what it announces to spine1:
>
>    ```sh
>    birdc show route export spine1
>    ```
>
> 3. On spine2, stop BIRD, as if this spine had failed. Count to three, and look at the routes of leaf1. Which rack can it still reach?
>
>    ```sh
>    pkill bird
>    ```
>
>    ```sh
>    ip route
>    ```
>
> 4. On spine2, start BIRD again. Count to ten, and look at the routes of leaf1 once more.
>
>    ```sh
>    bird
>    ```

For the reviewer: in 1 there is no line for 10.0.3.0/24. In 2 there are 10.0.3.0/24 from spine2, and rack 2's own network. spine1 gets the first one and refuses it. In 3 leaf1 has one way to rack 2, through spine1, and no line for rack 3. In 4 it is as it was in the output above.

### Fix the network and check it (scenario `fabric-old-route`, fault `typed-by-hand`)

```text
      spine1              spine2
      AS 65200            AS 65200
         (✕ on its cable to leaf3)

leaf1           leaf2           leaf3
AS 65010        AS 65020        AS 65030
  │             rack 2          rack 3
  pc            10.7.2.0/24     10.7.3.0/24
10.7.1.10
```

> In this fabric too, the cable between spine1 and leaf3 is broken, and it stays off until a new one comes. That should be no problem, because there is a way through spine2. But the pc in rack 1 gets no reply from rack 3.
>
> The cable between spine1 and leaf1 is 10.7.11.0/24: first the spine, then the leaf. The spine ends in .1.
>
> **Should work:** the pc gets a reply from 10.7.3.1, the address of leaf3 in rack 3. The cable is still off, and all routes to other racks come from BGP.
>
> 1. On the pc, ping leaf3. Which switch says that it has no way?
>
>    ```sh
>    ping -c 1 10.7.3.1
>    ```
>
> 2. On leaf1, look at the routes. Why do the packets go to this switch?
>
>    ```sh
>    ip route
>    ```
>
> 3. Mend the routes of leaf1. This takes one route away:
>
>    ```text
>    ip route del NETWORK via ADDRESS
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `pc-reaches-rack-3`, `nobody-typed-a-route-on-leaf1` | pass |
| `leaf1-has-the-route-of-bird`, `leaf1-has-two-ways-to-rack-2`, `spine1-cable-is-off`, `leaf3-cable-is-off`, and `nobody-typed-a-route-on-` for spine1, spine2, leaf2 and leaf3 | pass (they were right) |
| the five `-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| any of the five `-runs-bird` fails | BIRD does not run on every switch any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. |
| `spine1-cable-is-off` or `leaf3-cable-is-off` fails | The broken cable is turned on again at one end or both. It has to stay off until the new one comes. Choose **Reset network**, and mend the way through spine2. |
| `nobody-typed-a-route-on-` fails for spine1, spine2, leaf2 or leaf3 | A switch other than leaf1 has a route that somebody typed, and at first it had none. Choose **Reset network**, and mend only leaf1. |
| `leaf1-has-the-route-of-bird` fails | The route that BIRD gave leaf1 for rack 3 is not there. If you have just started BIRD again, count to ten and choose **Check** again. If you have taken this route away, choose **Reset network**. |
| `leaf1-has-two-ways-to-rack-2` fails | leaf1 does not have two ways to rack 2 any more, and at first it did. If you have just started BIRD again, count to ten and choose **Check** again. If that does not help, choose **Reset network**. |
| `nobody-typed-a-route-on-leaf1` fails, `pc-reaches-rack-3` passes | The pc gets a reply now. But leaf1 still has a route that somebody typed, and such a route stays as it is when the next cable breaks. BIRD has given leaf1 a route for rack 3 as well. Leave only that one. |
| `nobody-typed-a-route-on-leaf1` passes | The typed route is gone. The pc should get a reply in a moment. Choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result, first or second wrong check | leaf1 has more than one line for 10.7.3.0/24, and only one of them has *proto bird*. A route without a metric counts as 0, and the lowest metric wins. Which one is used? |
| Any other result, later wrong checks | Somebody typed a route for rack 3 on leaf1, *via* 10.7.11.1. That is spine1, which has lost its cable to leaf3. Take this route away, and the one of BIRD is used. |

Done: "Lesson 27.3 done. leaf1 has only what BGP tells it, so it knows which spine still reaches rack 3."

Answer (shown after three wrong checks):

> The typed route wins over the one of BIRD, and leads to spine1. On leaf1:
>
> ```sh
> ip route del 10.7.3.0/24 via 10.7.11.1
> ```

Why this fix step is not the example: in the example leaf1 has no typed route, and there is nothing to mend on it. The commands of Try it only look, or stop and start BIRD.

### Decisions for 27.3

1. **One cable, and not a whole spine.** The plan had "A failed spine". When a whole spine fails, everybody guesses that the other one is used. With one cable, the question is who hears of it, and what for. The whole spine is in Try it.
2. **`ip route` on leaf1** shows both racks in one output, so that all three choices can be told apart. A trace would show only one of them, and by chance the way that works.
3. **The way down and up again** is what a learner of OSPF expects. The answer uses the rule of 19.1, and gives the reason for the shared number, which 27.1 left open.
4. **The fault is a typed route.** After a failure this is what people find: somebody helped out by hand once, and forgot it. All other chapters say "nobody typed a route", and here the learner sees why.
5. **The cable is off at both ends,** as when it is unplugged. A cable that looks fine and carries nothing is chapter 21.
6. **How fast the others hear of it** is chapter 21 too.

---

## Chapter 27 task: A second spine

### The network (scenario `fabric-task`, fault `half-ready`)

The picture is that of 27.1's network to fix.

> This fabric had only one spine, spine1. Today spine2 was put in, and somebody set up the three leaves for it, late in the evening. Tomorrow spine1 is switched off for a repair. Before that, every leaf needs both ways to the other racks.
>
> This is the plan:
>
> | | |
> |---|---|
> | AS number of both spines | 65200 |
> | AS numbers of leaf1, leaf2 and leaf3 | 65010, 65020 and 65030 |
> | Network of a rack | 10.7.1.0/24 for rack 1, and so on. The leaf has .1 |
> | Network of a cable | 10.7.13.0/24 between spine1 and leaf3: first the spine, then the leaf. The spine has .1, and the leaf has .2 |
> | Interfaces of a leaf | eth0 to its rack, eth1 to spine1, eth2 to spine2 |
>
> Both spines are right as they are. Each leaf has at least one mistake.

The terminal starts on spine2. The task has two parts.

**Part 1: get every leaf ready**

> **Done when:** both spines have a session with all three leaves. Each leaf has two ways to each of the other racks, all from BGP, and the addresses and numbers are those of the plan.
>
> Where to look: sessions and addresses are in 27.1, the two ways are in 27.2, and routes that do not come from BGP are in 27.3. What *Bad peer AS* means is in 18.1. The files about the spines are `/etc/bird/spine1.conf` and `/etc/bird/spine2.conf` on each leaf. If you want to begin again, choose **Reset network**.

| Check | Must |
|---|---|
| `spine2-has-three-leaves`, `leaf1-has-two-ways`, `leaf2-has-two-ways`, `leaf3-has-two-ways`, `leaf3-has-its-planned-addresses`, `leaf1-names-spine2`, `nobody-typed-a-route-on-leaf3` | pass |
| `spine1-has-three-leaves`, `spine1-is-as-planned`, `spine2-is-as-planned`, `leaf1-has-its-planned-addresses`, `leaf2-has-its-planned-addresses`, `leaf1-keeps-the-rest`, `leaf2-keeps-its-files`, `leaf3-keeps-its-files`, `nobody-typed-a-route-on-leaf1`, `nobody-typed-a-route-on-leaf2` | pass (they were right) |
| `leaf2-file-is-right`, and the five `-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| any of the five `-runs-bird` fails | BIRD does not run on every switch any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. |
| `spine1-is-as-planned` or `spine2-is-as-planned` fails | An address or a file on a spine has changed, and both spines were right. Choose **Reset network**, and change only the leaves. |
| `nobody-typed-a-route-on-leaf1` or `nobody-typed-a-route-on-leaf2` fails | leaf1 or leaf2 has a route that somebody typed, and at first they had none. BGP should bring all the ways. Choose **Reset network**, and begin again. |
| `leaf1-has-its-planned-addresses` or `leaf2-has-its-planned-addresses` fails | An address on leaf1 or leaf2 has changed, and these were right. Choose **Reset network**, and begin again. |
| `leaf1-keeps-the-rest`, `leaf2-keeps-its-files` or `leaf3-keeps-its-files` fails | In a file on one of the leaves, something has changed that was right. Choose **Reset network**, and begin again. |
| `leaf1-names-spine2` fails | leaf1 and spine2 do not agree about a number. Look at the session on both. Which one says *BGP Error*? Compare its file about the other one with the plan. |
| `leaf3-has-its-planned-addresses` fails | Compare the addresses of leaf3 with the plan, digit by digit. Each interface has one address, with /24 at the end. |
| `leaf2-file-is-right` fails | leaf2 has a session with both spines. But does its file let it use more than one way? |
| `nobody-typed-a-route-on-leaf3` fails | On leaf3, look for a route to another rack that BIRD has not added. |
| `spine1-has-three-leaves` or `spine2-has-three-leaves` fails | All files and addresses are right now. But a session is still missing. BIRD reads a file only when you tell it to. On leaf1, run this: `birdc configure`. Then count to ten, and choose **Check** again. If that does not help, choose **Reset network**. |
| `leaf2-has-two-ways` fails | All sessions are up. But leaf2 does not use both ways yet. BIRD reads a file only when you tell it to. On leaf2, run this: `birdc configure`. Then count to five, and choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result | All sessions are up. But leaf1 or leaf3 does not use both ways. Count to five, and choose **Check** again. If you have taken away a route of BIRD on one of them, stop BIRD there with this: `pkill bird`. Then type `bird` to start it, and count to ten. If that does not help, choose **Reset network**. |

Passed: "Right. Part 1 is done. Every leaf uses both spines, so spine1 can be switched off."

Answer (shown after three wrong checks):

> leaf1 expects another number from spine2. On leaf1:
>
> ```sh
> sed -i s/65201/65200/ /etc/bird/spine2.conf
> birdc configure
> ```
>
> leaf2 uses only one way. On leaf2:
>
> ```sh
> sed -i s/off/on/ /etc/bird/ways.conf
> birdc configure
> ```
>
> leaf3 has two digits the wrong way round, and an old route. On leaf3:
>
> ```sh
> ip addr del 10.7.32.2/24 dev eth2
> ip addr add 10.7.23.2/24 dev eth2
> ip route del 10.7.1.0/24 via 10.7.13.1
> ```
>
> If you have changed something else before, choose **Reset network** first.

**Part 2: find a word in the manual**

> On leaf1, this asks Linux for the way to rack 3:
>
> ```sh
> ip route get 10.7.3.1
> ```
>
> It prints only one way: the one that Linux takes for this packet. With one more word after *get*, it prints the whole route from the list, with every way that is in it.
>
> **Which word is it?** Type it as the manual writes it.
>
> The answer is in the manual page of ip route, in the section about `get`:
>
> ```sh
> man ip-route
> ```

On the page, "ip route" and "ip route get" in the text stand in italics, because inline code has no spaces.

The learner types the word. The page takes `fibmatch`, also in quotation marks and in a whole command with `ip route get`.

| Typed | Reply |
|---|---|
| `show`, `list` | Not this one. It is a command of its own beside `get`, and it prints every route of the list. Look for a word that is used together with `get`. |
| `nexthop`, `via`, `weight` | Not this one. It stands in a route that you add, or in the output. Look at the words under *get*. |
| `from`, `to`, `iif`, `oif`, `mark`, `tos`, `dsfield`, `vrf`, `ipproto`, `sport`, `dport`, `connected` | Not this one. It says more about the packet that you ask about. The answer is still one way. |
| `cache`, `cached`, `cloned`, `table`, `all` | Not this one. It belongs to the command that shows the list. Look at the words under *get*. |
| `-d`, `-s` or any other word that begins with a dash | Not this one. That is an option, and options stand before *route*. Look for a word after *get*. |
| Anything else | Not this one. In the manual, find the part that begins with *get a single route*. Below it is a list of words. The first one is about the route as it stands in the list. |

Right: "**Right: `fibmatch`.** Run this on leaf1:", with `ip route get fibmatch 10.7.3.1` in a block. "It prints the network of rack 3 with both ways. *FIB* is short for forwarding information base, another name for the list of routes."

Answer (shown after three wrong tries): "The word is `fibmatch`."

Done: "Chapter 27 done. You have brought a second spine into use, and you can read which ways a leaf has."

### Decisions for the task

1. **One mistake from each lesson, and a number.** The wrong number is the one that a careful person writes who thinks that every switch needs its own: 27.1 says that the spines share one.
2. **Nothing looks broken.** Every ping works at the start, as in 27.1. The reason to look is the repair of tomorrow.
3. **The learner does not switch spine1 off.** With all four repairs done, each leaf has both ways, and the check reads that. Nobody has to bring the fabric back afterwards.
4. **The text says which switches are right,** and that each leaf has at least one mistake. It does not say which kind.
5. **The hints go leaf by leaf,** in the order of the table, and say where to look and not what is wrong.
6. **The manual question** is about the command that the learner would use to check the work, and why it seems to show that a way is missing.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `traceroute -n -w 1 ADDRESS` | Shows the routers on the way, and waits at most a second for each reply. | `man traceroute` | [traceroute(1)](https://manpages.debian.org/bookworm/traceroute/traceroute.1.en.html) |
| `birdc` | Talks to BIRD while BIRD runs. | `man bird` | [bird(8)](https://manpages.debian.org/bookworm/bird2/bird.8.en.html) |
| `ip addr` | Shows, adds and takes away addresses. | `man ip-address` | [ip-address(8)](https://manpages.debian.org/bookworm/iproute2/ip-address.8.en.html) |
| `ip route` | Shows, adds and takes away routes. | `man ip-route` | [ip-route(8)](https://manpages.debian.org/bookworm/iproute2/ip-route.8.en.html) |
| `ping -c 1 ADDRESS` | Sends one ping. | `man ping` | [ping(8)](https://manpages.debian.org/bookworm/iputils-ping/ping.8.en.html) |

The course has these pages already. Before the guess, no note says how many switches are on the way (27.1), how a leaf chooses between two ways (27.2), or what a spine tells the leaves (27.3). In the task, no note names the word.

---

## In the guest

- **No new program and no new module.**
- **BIRD's own file** `/etc/bird/bird.conf` is in each scenario, and no lesson shows it. On a leaf, it takes in `/etc/bird/ways.conf` inside `protocol kernel`. A leaf announces only the network of its rack. So a list of routes has one entry for each rack, and the cables do not show in the lists of others.
- **The smallest networks that teach it.** With a pc and a server, the whole fabric has seven hosts, as many as the largest network of chapter 19. 27.2's example has two leaves, and so six hosts. Where only routes and sessions are read (four of the seven networks), the five switches are enough. 27.3's network to fix has a pc too.
- **leaf1 starts last of the switches,** and waits until it has both ways to every rack.
- **A broken cable is off at both ends.** The network between two hosts is a switch of its own, so an interface that is off at one end does not show at the other.
- **Linux also limits *Destination Net Unreachable* by itself.** With `net.ipv4.icmp_ratelimit` set to 0, as here, such a message was left out when it came within a second of another one. So 27.3 uses one ping, and not a trace right after it: that one would show stars.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), with `spike/v86/bench/spine-leaf-steps.mjs`:

- **The outputs** of every quoted command, each fix, each wrong answer that a hint names, and other right answers.
- **The example is not the answer (issue #20).** The commands of each example and of its Try it ran on the hosts of the network to fix, and did not mend it.
- **27.1** Refused: the right address beside the wrong one, 10.7.22.2 with /16, and an extra address on another interface. The session comes up in the first two cases.
- **27.2** Refused: the file alone, and a route with both ways typed by hand. Accepted: BIRD started again in place of `birdc configure`.
- **27.3** Refused: another typed route on leaf1 or on spine1, though the ping then works, and the cable turned on.
- **Task** Accepted: the four repairs. Refused: each of them left out, one at a time or not loaded; an address or a file changed on spine2 or leaf3 so that the wrong address of leaf3 fits.
- **Which spine a pair of addresses gets.** Three starts of the same saved machine gave the same spine for each of the eight servers. The next machine, with the programs of several later chapters, gave another split. So it depends on the machine that the site has, and not on the learner. All steps passed on both machines.
- **Memory.** With the whole fabric up, `free` shows 23 of 95 MB available.

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org.
- That large data centres use BGP inside, and one number for all spines, is from RFC 7938. That many switches look at the ports too is common knowledge. The lab shows neither.
- Nothing was run on a real phone. No learner has tried the text.

---

## What I left out

- **Taking the ports into the choice.** The setting for it stays for the last project of the final part.
- **Plugging the cables.** Chapter 22 teaches how to join two hosts.
- **Three stages of switches,** as very large data centres have them.
- **How fast a fabric notices a failure,** and a cable that looks fine but carries nothing: chapter 21.
