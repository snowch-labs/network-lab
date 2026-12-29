# Chapter 28: VXLAN with EVPN

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 11](ipv6.md). The networks are scenarios in the shared format, in `scenarios/evpn-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** ping and its output (1.2), loopback (1.3), `ip addr add` (1.1) and `ip addr del` (2.1), reading a manual page (2.1), hardware addresses and `tcpdump` (2.2), ARP (2.3), prefixes (3.1), a switch and its ports (4.1), `bridge fdb show dynamic`, what a switch learns and how long it keeps it (4.2), broadcasts (4.3), `ip route` (5.1), `traceroute -n` (5.3), `cat`, `sed -i s/OLD/NEW/ FILE` and `pkill` (8.2), `wget -qO -` (9.3). Turning an interface on and off (1.3), taking a port out of a switch (4.1), and STP (4.4) in a hint. From chapters 17 to 19: BIRD, `birdc configure`, AS number, session, to announce, `birdc show route` and its lines, preference. From 24.3: VXLAN, the number of a network (`id`, `vni`), `dstport 4789`, MTU 1450. From chapter 27: rack, leaf, spine, fabric.

Chapters 12 to 16, 20 to 23, 25 and 26 are not needed, and of chapter 24 only 24.3. The chapter page says: "You need Parts 1 and 2, chapters 17 to 19 of Part 4, lesson 24.3, and chapter 27."

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 28.1 One network in two racks | Yes, 3 choices | The switches in the middle need a route for the network that they carry | A leaf has lost the address that the other leaves send to |
| 28.2 A server that rack 1 has not met | Yes, 3 choices | A switch learns an address only from a frame, or the hosts are at the port of the cable | A leaf puts another mark on its news than the others |
| 28.3 A machine moves to rack 2 | Yes, 3 choices | The other switches keep the old place until they hear from the host, or they keep both | The machine was moved, and its old copy still runs |
| Chapter 28 task | No (checked task) | — | A new leaf with a wrong address and a wrong mark, and an old copy that still runs |

Commands this chapter teaches, in order: `bridge fdb show dev INTERFACE`, `birdc show route table evpntab` and `birdc restart NAME` (28.2). It also shows how the tunnel was made: `ip link add NAME type vxlan id N local ADDRESS dstport 4789 nolearning` (28.1).
New words: **EVPN** and **route target** (28.2), **virtual machine** (28.3). In the outputs: `extern_learn`, `dst`, `self` and `permanent` in the table of a switch, and `evpn mac`, `evpn imet`, `mpls` and `(100/?)` in BIRD's list (28.2). In the file for BIRD: `vni` and `route target` (28.2). New message: *net20: restarted* (28.2). The answer of the task's manual question is `ageing_time`.

Each lesson's idea in one sentence:

- **28.1** The leaves carry a network between the racks in packets of their own, so the spines need a way only to each leaf.
- **28.2** Each leaf learns its own hosts from their frames, and tells the other leaves about them with BGP.
- **28.3** When a host moves, its new leaf announces it and its old leaf takes its news back, so all the others follow.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

---

## 28.1 One network in two racks

### The example network (scenario `evpn-two-racks`, no fault)

```text
              spine1
             /      \
        leaf1        leaf2
     10.255.0.1    10.255.0.2
          │            │
          pc         server
     10.0.5.10     10.0.5.20
```

Picture: yes. Each leaf has its own address under its name.

Text before the choices:

> The pc is in rack 1, and the server is in rack 2. Both belong to one network, 10.0.5.0/24. Between the racks is a fabric, as in chapter 27. One spine is enough here.
>
> leaf1 and leaf2 carry this network from rack to rack in a VXLAN tunnel, as two switches did in lesson 24.3. The pc pings the server every three seconds, and gets all the replies.
>
> Every one of these packets goes through spine1. The command shows its routes.

The command, on spine1:

```sh
ip route
```

### Prediction

**What do the routes of spine1 say about the pc and the server?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | There is a route for their network, 10.0.5.0/24 | "The spine passes their packets on, so it needs a route for them." |
| B | There is a route for each of them: 10.0.5.10 and 10.0.5.20 | "The network is in two racks, so the spine has to know where each host is." |
| C (answer) | Nothing: no route begins with 10.0.5 | — |

Feedback after the run:

- **A:** Not right. leaf1 puts each frame of the pc into a packet from leaf1 to leaf2. spine1 reads only this outer packet, so it needs no route for the network inside.
- **B:** Not right. leaf1 puts each frame of the pc into a packet from leaf1 to leaf2. spine1 reads only this outer packet, so it does not have to know where a host is.
- **C:** Right. leaf1 puts each frame of the pc into a packet from leaf1 to leaf2. spine1 reads only this outer packet, so a route to each leaf is enough.
- **No guess:** Answer: C. leaf1 puts each frame of the pc into a packet from leaf1 to leaf2. spine1 reads only this outer packet, so a route to each leaf is enough.

### What happened

Output (verified):

```text
10.0.11.0/24 dev eth0 proto kernel scope link src 10.0.11.1
10.0.12.0/24 dev eth1 proto kernel scope link src 10.0.12.1
10.255.0.1 via 10.0.11.2 dev eth0 proto bird metric 32
10.255.0.2 via 10.0.12.2 dev eth1 proto bird metric 32
```

> The first two lines are the cables to the leaves. The other two came with BGP. Each is for one address only, so it has no slash: 10.255.0.1 is leaf1, and 10.255.0.2 is leaf2.
>
> **Two packets in one.** On spine1, tcpdump shows one of the pings like this:
>
> ```text
> IP 10.255.0.1.34542 > 10.255.0.2.4789: VXLAN, flags [I] (0x08), vni 10
> IP 10.0.5.10 > 10.0.5.20: ICMP echo request, id 24, seq 4, length 64
> ```
>
> The first line is the outer packet, from leaf to leaf. The second line is what is inside, from the pc to the server. In this lab, the number of the network is 10.
>
> **Why does a leaf have one address more?** On leaf1, this line is in the output of `ip addr`, under the interface `lo`:
>
> ```text
> inet 10.255.0.1/32 scope global lo
> ```
>
> The /32 says that it is one address, and not a network. In a real fabric, a leaf has a cable to several spines. An address on one of these cables would be lost with the cable. Loopback has no cable. So this address can be reached as long as any way to the leaf is left. BIRD announces it, as it announced the networks of the racks in chapter 27.
>
> **How the tunnel was made.** On leaf1, it was this command:
>
> ```text
> ip link add vxlan10 type vxlan id 10 local 10.255.0.1 dstport 4789 nolearning
> ```
>
> | Part | Meaning |
> |---|---|
> | `local 10.255.0.1` | The outer packets come from this address |
> | `nolearning` | The tunnel does not learn from its packets which host is behind which leaf |
>
> The rest is as in 24.3. There, the word `remote` named the one other end. It is missing here, because a fabric can have many leaves. So something else has to tell leaf1 which leaf a frame should go to. That is lesson 28.2.
>
> **What this is good for.** A new network needs nothing new on the spines. Only the leaves that have hosts in it have to know it.
>
> Watch for: a host sees nothing of the fabric. When the way between the leaves is broken, ping only says that the other host cannot be reached, as if it were switched off.
>
> Remember: a spine needs a way to each leaf, and no route for the networks inside the tunnels.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On spine1, watch a ping and its reply. Each of them is two lines. Which addresses are in the outer packet? Now and then, one of the two is an ARP question or answer, because these go through the tunnel too.
>
>    ```sh
>    tcpdump -n -c 2 udp
>    ```
>
> 2. On the pc, list the way to the server. Does a leaf or the spine show?
>
>    ```sh
>    traceroute -n 10.0.5.20
>    ```
>
> 3. On spine1, ping the pc. Why does it not work?
>
>    ```sh
>    ping -c 1 10.0.5.10
>    ```

For the reviewer: in 1 the outer packets go from 10.255.0.1 to 10.255.0.2 and back. In 2 there is one line, the server. In 3 ping says *Network is unreachable*: spine1 has no route that fits.

### Fix the network and check it (scenario `evpn-lost-rack`, fault `no-own-address`)

```text
               spine1
            /    |     \
      leaf1    leaf2    leaf3
        │                 │
        pc              server
    10.7.5.10         10.7.5.20
```

> This fabric has three racks. The pc is in rack 1 and the server in rack 3, and both belong to the network 10.7.5.0/24. But the pc gets no reply from the server.
>
> All cables are in, and every leaf has a session with spine1. One leaf was set up anew this morning.
>
> The plan gives each leaf an address on `lo`: 10.255.7.1 for leaf1, 10.255.7.2 for leaf2, and 10.255.7.3 for leaf3, each with /32.
>
> **Should work:** the pc gets a reply from 10.7.5.20, and every leaf has the address of the plan.
>
> 1. On spine1, look at the routes. Which leaf is missing?
>
>    ```sh
>    ip route
>    ```
>
> 2. On this leaf, look at the addresses of `lo`:
>
>    ```sh
>    ip addr
>    ```
>
> 3. Give it the address of the plan:
>
>    ```text
>    ip addr add ADDRESS/32 dev lo
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `leaf3-is-known`, `pc-reaches-server`, `leaf3-has-its-planned-address` | pass |
| `leaf1-has-its-planned-address`, `leaf2-has-its-planned-address`, `leaf1-keeps-its-files`, `leaf2-keeps-its-files`, `leaf3-keeps-its-files`, `leaf1-keeps-its-cable`, `leaf2-keeps-its-cable`, `leaf3-keeps-its-cable`, `spine1-is-as-it-was`, `pc-keeps-its-address` | pass (they were right) |
| `leaf3-has-the-address`, and `-runs-bird` of the four switches | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| any `-runs-bird` fails | BIRD does not run on every switch any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. |
| `leaf3-has-the-address` passes, `leaf3-has-its-planned-address` fails | leaf3 has the address 10.255.7.3 now, but not as in the plan. It belongs on `lo`, with /32. Beside it, only 127.0.0.1 stands there. |
| one of those that were right fails | Something that was right has changed: an address, a route, a file, or an interface of a leaf. Only one address is missing in the whole fabric. Choose **Reset network**, and look at the routes of spine1 again. |
| `leaf3-has-its-planned-address` passes | leaf3 has its address now. The news of it needs a moment. Count to ten, and choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result, first or second wrong check | At the start, spine1 had a route to 10.255.7.1 and one to 10.255.7.2, and none to the third address. Which leaf should announce this one? Look at `lo` on that leaf. |
| Any other result, later wrong checks | The leaf is leaf3. At the start, it had only 127.0.0.1 on `lo`. The plan gives it 10.255.7.3 there, with /32. |

Done: "Lesson 28.1 done. The other leaves have a way to leaf3 again, so rack 3 is back in the network."

Answer (shown after three wrong checks):

> leaf3 has lost the address that the other leaves send their packets to. On leaf3:
>
> ```sh
> ip addr add 10.255.7.3/32 dev lo
> ```

Why this fix step is not the example: in the example both leaves have their addresses, and none of its commands changes one.

### Decisions for 28.1

1. **The title.** The plan had "One network across the fabric". The new one says what is given, and the question is what the fabric knows of it.
2. **The spine is asked, and not the hosts.** Lesson 24.3 has shown that no router shows between the two hosts. New here is that the middle of the fabric does not know the network.
3. **One spine and two leaves** are enough, and the text says so. A second spine would add a second way, which chapter 27 has taught.
4. **BIRD's own list on the spine is not shown.** With EVPN, the spine passes on news about hosts that it does not use itself. 28.2 says it.
5. **The fault is an address on `lo`.** All sessions are up. In 27.1, one was not. So here the learner has to look at the routes.

---

## 28.2 A server that rack 1 has not met

### The example network (scenario `evpn-quiet-rack`, no fault)

```text
              spine1
             /      \
        leaf1        leaf2
          │          /    \
          pc     server   printer
     10.0.5.10  10.0.5.20  10.0.5.30
         …:0a     …:14       …:1e
```

Picture: yes. It has the port names of the leaves, and the end of each host's hardware address.

Text before the choices:

> The server and the printer are in rack 2. They send each other something every few seconds. The pc in rack 1 has been quiet so far, and nothing that the two others sent was meant for it.
>
> Each leaf is also a switch, and its table says at which port a hardware address is (4.2). The server's address ends in 14, and the printer's in 1e. leaf1 has the cable to spine1 at `eth1`. Its tunnel is `vxlan10`.
>
> The command shows the table of leaf1.

The command, on leaf1:

```sh
bridge fdb show dynamic
```

### Prediction

**What does leaf1 know about the server and the printer?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A (answer) | Both are at the tunnel: `…:14 dev vxlan10` and `…:1e dev vxlan10` | — |
| B | Both are at the cable: `…:14 dev eth1` and `…:1e dev eth1` | "Everything from rack 2 comes in through the cable to the spine." |
| C | Neither is in the table | "A switch learns an address only when a frame comes in from it, and nothing has come for rack 1." |

Feedback after the run:

- **A:** Right. leaf2 has told leaf1 about both hosts, over BGP. So leaf1 knows that they are behind the tunnel before anybody in rack 1 needs them.
- **B:** Not right. The packets of the tunnel do use this cable. But `eth1` is not a port of the switch. For the switch, both hosts are at the tunnel. It knows that because leaf2 has told leaf1 about them, over BGP.
- **C:** Not right. In chapter 4, a switch learned an address only from a frame. Here leaf2 has told leaf1 about both hosts, over BGP. So leaf1 knows that they are behind the tunnel before anybody in rack 1 needs them.
- **No guess:** Answer: A. leaf2 has told leaf1 about both hosts, over BGP. So leaf1 knows that they are behind the tunnel before anybody in rack 1 needs them.

### What happened

Output (verified; the two lines can stand the other way round):

```text
02:00:00:00:00:14 dev vxlan10 extern_learn master br10
02:00:00:00:00:1e dev vxlan10 extern_learn master br10
```

> The word `extern_learn` says that the switch did not learn this itself. A program has put it in. Here this program is BIRD.
>
> 1. leaf2 learned both addresses from the frames of its hosts, as in lesson 4.2.
> 2. BIRD on leaf2 read them in the table, and announced them: this hardware address is behind 10.255.0.2.
> 3. spine1 passed the news on. It does not use it itself: it still sends every packet by the address of the leaf. BIRD on leaf1 wrote both addresses into the table there.
>
> Until now, BGP has told routers about networks. The part of BGP that tells switches about hardware addresses is called **EVPN**, *Ethernet virtual private network*.
>
> **Which leaf is it?** On leaf1, this shows what the tunnel knows:
>
> ```sh
> bridge fdb show dev vxlan10
> ```
>
> ```text
> 00:00:00:00:00:00 dst 10.255.0.2 self extern_learn permanent
> 02:00:00:00:00:14 dst 10.255.0.2 self extern_learn permanent
> 02:00:00:00:00:1e dst 10.255.0.2 self extern_learn permanent
> ```
>
> The page leaves out the lines without `dst`. After this word stands the leaf that gets the outer packet.
>
> The line with the zeros is for broadcasts, and for frames to an address that nobody has announced. For these, there is one such line for each other leaf, and each of these leaves gets a copy. So an ARP question still gets to every rack.
>
> Without EVPN, somebody would have to type all these lines, on each leaf, and again for every new host.
>
> **The news itself** is in a list of its own in BIRD. On leaf1:
>
> ```sh
> birdc show route table evpntab
> ```
>
> ```text
> evpn mac 10.255.0.2:10 0 02:00:00:00:00:14 * unicast [spine1 09:42:35.334] * (100/?) [AS65002i]
> 	via 10.0.11.1 on eth1 mpls 10
> evpn imet 10.255.0.2:10 0 10.255.0.2  [spine1 09:42:35.334 from 10.0.11.1] * (100) [AS65002i]
> ```
>
> The page shows two of the entries. The one with *mac* is about one host: first the leaf that announces it, 10.255.0.2, and then the hardware address. The one with *imet* is about the leaf itself. It asks for a copy of each broadcast.
>
> **How does a leaf know which network the news is about?** On each leaf, a small file is about this network:
>
> ```sh
> cat /etc/bird/net10.conf
> ```
>
> ```text
> vni 10;
> route target (rt, 65000, 10);
> ```
>
> The first line is the number of the tunnel. The second one is the **route target**, a mark that the leaf puts on all its news about this network. A leaf takes only news that has its own mark. So many networks can use one fabric, and their news does not mix. Here, the first number is the same on every leaf, and the second one is that of the network. Every leaf with hosts in this network needs the same mark.
>
> Watch for: a host that never sends anything is not in any table, and nobody announces it. A broadcast still gets to it, and when it answers, its leaf learns it.
>
> Remember: a leaf learns its own hosts from their frames, and the hosts of other leaves from BGP.

> **What do the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `self` | The line belongs to the tunnel, and not to the switch that the tunnel is a port of. |
> | `permanent` | The line does not go away by itself after some time. A line without `dst` that ends like this is the port's own address. |
> | `extern_learn` without `dst` | The same host in the table of the switch, as in the first output of this lesson. |
> | `evpn mac` | MAC address is another name for a hardware address (2.2). |
> | `imet` | *Inclusive multicast Ethernet tag*, the name of this entry in the standard. |
> | `10.255.0.2:10` | Who announces this, and for which network. So when two leaves announce one host, there are two entries. |
> | `0` | A number for VLANs inside the network. It is not used here. |
> | `*` | After a hardware address: the IP address of the host could stand here, and is not given. After the brackets: the best way, as in 17.3. |
> | `(100/?)` | The 100 is how much BIRD prefers BGP to other sources (18.3). After the slash stands how far it is to the leaf, which BIRD does not know here. |
> | `mpls 10` | The number of the network once more. The field is older than VXLAN, and has its name from another kind of tunnel. |
> | `unicast`, `[spine1 …]`, `(100)`, `[AS65002i]` | As in 18.3: an ordinary route, from the session with spine1, how much BIRD prefers BGP, and the AS that it comes from. |
> | `via 10.0.11.1 on eth1` | The next switch on the way to that leaf: spine1. |
> | `from 10.0.11.1` | The neighbour that sent this entry: spine1. |
> | `[net10 …]`, `(120)` | This entry comes from this leaf itself. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, ping the server:
>
>    ```sh
>    ping -c 1 10.0.5.20
>    ```
>
>    Then look at the table of leaf2. The pc's address ends in 0a. At which port is it, and at which ports are the two others?
>
>    ```sh
>    bridge fdb show dynamic
>    ```
>
> 2. On leaf1, look at the news again. Which entry is about the pc? What stands in its brackets?
>
>    ```sh
>    birdc show route table evpntab
>    ```

For the reviewer: in 1 the pc is at vxlan10 with `extern_learn`, the server at eth0 and the printer at eth2. In 2 the entry is `evpn mac 10.255.0.1:10 0 02:00:00:00:00:0a * mpls 10  [net10 …] * (120)`.

### Fix the network and check it (scenario `evpn-other-target`, fault `wrong-target`)

The picture is that of 28.1's network to fix.

> Again the pc in rack 1 gets no reply from the server in rack 3. This time every leaf has its address, and spine1 has a route to each of them. BGP is up everywhere.
>
> The number of this network is 20. By the plan, it is also the second number of the route target, on every leaf.
>
> **Should work:** the pc gets a reply from 10.7.5.20. Every leaf has both others in its table, and the numbers are those of the plan.
>
> 1. On leaf1, look at the lines that begin with zeros. Which leaf is missing?
>
>    ```sh
>    bridge fdb show dev vxlan20
>    ```
>
> 2. Read this file on leaf1, and on the leaf that is missing. What is not the same?
>
>    ```sh
>    cat /etc/bird/net20.conf
>    ```
>
> 3. Change the number that is wrong. Let BIRD read the file again, and then begin anew with this network:
>
>    ```text
>    sed -i s/OLD/NEW/ /etc/bird/net20.conf
>    birdc configure
>    birdc restart net20
>    ```
>
>    In BIRD, this network is called net20, and BIRD says *net20: restarted*. The last command is needed because this version of BIRD does not change its *imet* entry by itself.
>
> Then choose **Check**.

The terminal starts on leaf1.

| Check | Must |
|---|---|
| `leaf3-knows-the-others`, `pc-reaches-server`, `leaf1-knows-the-others` | pass |
| the `-has-its-planned-address`, `-keeps-its-files` and `-keeps-its-cable` of the three leaves, `spine1-is-as-it-was`, `pc-keeps-its-address` | pass (they were right). For leaf3, `-keeps-its-files` leaves out the file to change |
| `leaf3-file-is-right`, and `-runs-bird` of the four switches | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| any `-runs-bird` fails | BIRD does not run on every switch any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. |
| one of those that were right fails | Something that was right has changed: an address, a route, a file, or an interface of a leaf. Only one number in one file is wrong. Choose **Reset network**, and compare the files again. |
| `leaf3-file-is-right` passes, `leaf3-knows-the-others` fails | The file on leaf3 is right now. But BIRD reads a file only when you tell it to. On leaf3, run this: `birdc configure`. Then run this: `birdc restart net20`. If you have done both, count to five and choose **Check** again. |
| `leaf3-file-is-right` passes, `leaf1-knows-the-others` fails | leaf3 takes the news of the others now. But leaf1 does not have both others in its lines with zeros. On leaf3, run this: `birdc restart net20`. If you have done that, count to ten and choose **Check** again. |
| `leaf3-file-is-right` passes | All leaves know each other now. Count to five, and choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result, first or second wrong check | A leaf takes only news that has its own route target. At the start, leaf1 had a line with zeros for 10.255.7.2, and none for 10.255.7.3. Compare the files of leaf1 and leaf3, number by number. |
| Any other result, later wrong checks | The file on leaf3 is not right yet. At the start, the last number of its route target was 200. On leaf1 and leaf2, it is 20. The number before it is 65000 everywhere, and the number after *vni* is 20. |

Done: "Lesson 28.2 done. All three leaves use the same mark, so each takes the news of the others."

Answer (shown after three wrong checks):

> leaf3 puts another mark on its news. On leaf3:
>
> ```sh
> sed -i s/200/20/ /etc/bird/net20.conf
> birdc configure
> birdc restart net20
> ```

Why this fix step is not the example: in the example both files have the same mark, and its commands only read.

### Decisions for 28.2

1. **The title.** "BGP tells each switch where hosts are" is the answer. The new one says what makes the question hard.
2. **The question is about a table that the learner knows** from 4.2, and the wrong answers are what 4.2 taught. So the lesson says exactly what is new.
3. **What the text claims about rack 1.** The ARP questions of the two hosts are broadcasts, so they do come out in rack 1. leaf1 does not learn from them, because learning is off for the tunnel. The text says only that nothing was meant for the pc.
4. **The bridge has no VLANs** (`vlan_default_pvid 0`). With Linux's default, each learned line stands there twice, once with *vlan 1*.
5. **`birdc restart`.** After `birdc configure`, BIRD 2.20.1 takes the news of the others and announces its hosts with the new mark, but its *imet* entry keeps the old one. A ping can then work, because the server itself sends something every few seconds, and a quiet host could still not be found. So the step has the third command, and a check notices when it was left out.
6. **The rest of BIRD's settings** is in `/etc/bird/bird.conf`, and the lesson does not show it.

---

## 28.3 A machine moves to rack 2

### The example network (scenario `evpn-moving-host`, no fault)

```text
               spine1
            /    |     \
      leaf1    leaf2    leaf3
        ┆        │        │
      (vm)  ─▶   vm       pc
             10.0.5.50  10.0.5.10
               …:32
```

Picture: yes. The old place of vm is dashed.

Text before the choices:

> vm is a **virtual machine**: a computer that is itself a program, and runs on a real computer. So it can move to another real computer while it works. It keeps its IP address, 10.0.5.50, and its hardware address, which ends in 32.
>
> Until a moment ago, vm ran in rack 1, behind leaf1. Now it runs in rack 2, behind leaf2. Its old port on leaf1 went off, and from its new place vm has sent one frame. The pc in rack 3 has sent nothing at all.
>
> The command shows what the tunnel of leaf3 knows. Look only at the lines with `dst`. After this word stands the leaf that a frame goes to.

The command, on leaf3. Before it, the page puts vm back into rack 1, waits until leaf3 knows that, and moves vm to rack 2:

```sh
bridge fdb show dev vxlan10
```

### Prediction

**What does leaf3 have for the address of vm, which ends in 32?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `…:32 dst 10.255.0.1`, which is leaf1 | "leaf3 keeps what it knows until it hears from vm, or until five minutes are over." |
| B (answer) | `…:32 dst 10.255.0.2`, which is leaf2 | — |
| C | Two lines with `dst`, one with leaf1 and one with leaf2 | "Both leaves have announced vm, so leaf3 has both." |

Feedback after the run:

- **A:** Not right. leaf3 does not wait until it hears from vm itself. leaf1 has taken its news back, and leaf2 has announced vm, so BIRD has changed the line.
- **B:** Right. leaf1 has taken its news back, and leaf2 has announced vm. So BIRD on leaf3 has changed the line, and nobody in rack 3 had to send anything.
- **C:** Not right. leaf1 has noticed that the port went off, and has taken its news back. Only that of leaf2 is left.
- **No guess:** Answer: B. leaf1 has taken its news back, and leaf2 has announced vm. So BIRD on leaf3 has changed the line, and nobody in rack 3 had to send anything.

### What happened

Output (verified), without the lines that have no `dst`; the lines can stand in another order:

```text
00:00:00:00:00:00 dst 10.255.0.2 self extern_learn permanent
00:00:00:00:00:00 dst 10.255.0.1 self extern_learn permanent
02:00:00:00:00:32 dst 10.255.0.2 self extern_learn permanent
```

> Before the move, the line with 32 said 10.255.0.1.
>
> 1. The port of vm on leaf1 went off. The switch forgot the address at this port, and BIRD on leaf1 took back what it had announced.
> 2. leaf2 learned the address from the frame that vm sent there, and BIRD on leaf2 announced it.
> 3. spine1 passed on both. BIRD on leaf3 changed the line.
>
> In this lab, that takes less than a second. The pc notices nothing: the IP address and the hardware address of vm are the same as before.
>
> **And when the old port stays on?** That is common, because several virtual machines share one port. Then leaf1 does not notice that vm has gone. It keeps the address for five minutes after the last frame (4.2), and both leaves announce it.
>
> For this, real switches count the moves. Each time a leaf learns an address that another leaf has announced, it announces it with a number that is one higher. The highest number wins, and the old leaf takes its news back at once. The standard calls this *MAC mobility*.
>
> BIRD 2.20.1, the program in this lab, cannot do that yet. Here leaf3 goes on using the older news, and the packets of the pc go to rack 1, where vm no longer is. The second step of Try it shows it, with the racks the other way round.
>
> Watch for: an address that two leaves announce for more than a moment. Mostly, the machine has left one of them, or two machines have the same address.
>
> Remember: when a host moves, its new leaf announces it, its old leaf takes its news back, and all other leaves follow.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, ping vm at its new place:
>
>    ```sh
>    ping -c 1 10.0.5.50
>    ```
>
> 2. Now move vm back, and leave the port that it had on leaf2 on. First turn its port on leaf1 on again. On leaf1:
>
>    ```sh
>    ip link set eth0 up
>    ```
>
>    A small file on vm has the commands for the move, and `sh` runs them. The number after it is that of the rack. On vm:
>
>    ```sh
>    sh /etc/vm/move 1
>    ```
>
>    Which leaves announce vm now? On leaf3:
>
>    ```sh
>    birdc show route table evpntab
>    ```
>
>    Then ping vm from the pc again:
>
>    ```sh
>    ping -c 1 10.0.5.50
>    ```
>
> 3. Turn the old port off, on leaf2. Count to three, and ping vm from the pc once more:
>
>    ```sh
>    ip link set eth0 down
>    ```

For the reviewer: in 1 there is a reply. In 2 both 10.255.0.1 and 10.255.0.2 have an entry with `evpn mac` for the address that ends in 32, and the ping gets no reply. In 3 there is a reply again.

### Fix the network and check it (scenario `evpn-old-copy`, fault `two-copies`)

```text
               spine1
            /    |     \
      leaf1    leaf2    leaf3
        │        │        │
        pc     rack 2   rack 3
    10.7.5.10
```

Picture: the ports of rack 2 and rack 3 have a line that ends in a question mark.

> app is a virtual machine with a timetable, at 10.7.5.50. Its hardware address ends in 32. This morning it was moved from rack 3 to rack 2, and got the timetable of this year. But the pc still gets the one of last year.
>
> You cannot get to the terminal of app. In each rack, the port of app is `eth0` of the leaf. leaf1 is 10.255.7.1, leaf2 is 10.255.7.2, and leaf3 is 10.255.7.3.
>
> **Should work:** the pc gets the page that names rack 2, and only leaf2 announces app. All three leaves stay in the network.
>
> 1. On the pc, get the page. Which rack does it come from?
>
>    ```sh
>    wget -qO - 10.7.5.50
>    ```
>
> 2. On leaf1, look at the news. Which leaves announce the address that ends in 32?
>
>    ```sh
>    birdc show route table evpntab
>    ```
>
> 3. One of them should not. On that leaf, turn the port off:
>
>    ```text
>    ip link set INTERFACE down
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `app-is-at-one-leaf`, `pc-gets-the-new-page`, `old-copy-is-off` | pass |
| `new-copy-is-on`, `pc-port-is-on`, `leaf2-is-still-there`, `leaf3-is-still-there`, the `-has-its-planned-address`, `-keeps-its-files` and `-keeps-its-cable` of the three leaves, `spine1-is-as-it-was`, `pc-keeps-its-address` | pass (they were right) |
| `-runs-bird` of the four switches | not needed to pass; they only choose a hint |

To take the port out of the switch, with `nomaster`, is right too.

Hints:

| Result | Hint |
|---|---|
| any `-runs-bird` fails | BIRD does not run on every switch any more. A leaf without it is cut off from the others. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. |
| `new-copy-is-on` fails | The port of app in rack 2 is off, or not in the switch any more. That is where app should run. Choose **Reset network**, and turn off the port in the other rack. |
| `pc-port-is-on` fails | The port of the pc, `eth0` of leaf1, is off, or not in the switch any more. Choose **Reset network**, and turn off a port of app. |
| one of the others that were right fails | Something that was right has changed: an address, a route, a file, or an interface of a leaf. Choose **Reset network**, and turn off only the old port of app. |
| `leaf2-is-still-there` or `leaf3-is-still-there` fails, and the addresses, files and cables are right | leaf1 does not have both other leaves in its lines with zeros. If you have just started BIRD again somewhere, count to ten and choose **Check** again. If that does not help, choose **Reset network**. |
| `old-copy-is-off` passes | The old port of app is off now. The news of it needs a moment. Count to five, and choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result, first or second wrong check | At the start, two leaves announced the address that ends in 32. In each entry, the address of the leaf stands before it. app was moved to rack 2. Which leaf should not announce it any more? |
| Any other result, later wrong checks | 10.255.7.3 is leaf3. In rack 3, the old copy of app still runs, at port `eth0`. Turn this port off, on leaf3. |

Done: "Lesson 28.3 done. The old copy is cut off, and only leaf2 announces app."

Answer (shown after three wrong checks):

> The old copy of app still runs in rack 3, so leaf3 announces it too. On leaf3:
>
> ```sh
> ip link set eth0 down
> ```

Why this fix step is not the example: in the example, the ports that go off are those on leaf1 and leaf2, and the pc is behind leaf3. Here the port is on leaf3, and the learner has to find out which of two leaves should not announce.

### Decisions for 28.3

1. **The title.** The plan had "A host that moves". The new one names the rack, so that the question can be about the other racks.
2. **The page makes the move,** and not the learner, because it needs commands on three hosts at once. The learner can do it step by step in Try it.
3. **vm is one host with a cable to each rack,** of which one is on. The text calls it a virtual machine and says that it moves. The file `/etc/vm/move` turns one end off and the other one on, and sends one frame, as real systems for virtual machines do.
4. **What BIRD cannot do is in the lesson,** and not only here. The source of BIRD 2.20.1 names it as work to be done. The learner sees what happens without it, and what real switches do.
5. **In each leaf, its own ports win** over the news of others (`preference 200` in `protocol bridge`). With BIRD's default, a leaf that has heard of an address first from another leaf does not announce its own host. Real switches announce it, with the higher number.
6. **The fault is a second copy.** It gives the page that everybody has seen: something was moved, and the old thing still answers. A learner cannot repair the missing numbers, but can find the leaf that should not announce.

---

## Chapter 28 task: A third rack

### The network (scenario `evpn-task`, fault `half-joined`)

The picture is that of 28.3's network to fix.

> Rack 3 is new. Late in the evening, somebody set up leaf3 for the network of the pc. Then app, a virtual machine, was moved there from rack 2, with the timetable of this year. But the pc still gets the one of last year.
>
> This is the plan:
>
> | | |
> |---|---|
> | The leaves, on `lo` | 10.255.7.1 is leaf1, 10.255.7.2 is leaf2, and 10.255.7.3 is leaf3, each with /32 |
> | The network of the hosts | 10.7.5.0/24, with the number 20 |
> | Its route target | 65000 and 20, on every leaf |
> | app | 10.7.5.50, only in rack 3. Its hardware address ends in 32 |
> | Interfaces of a leaf | `eth0` to its rack, `eth1` to spine1 |
>
> The addresses and files of spine1, leaf1 and leaf2 are right. You cannot get to the terminal of app.

The terminal starts on the pc. The task has two parts.

**Part 1: bring rack 3 into the network**

> **Done when:** the pc gets the page that names rack 3. Every leaf has both others in its table, only leaf3 announces app, and addresses and numbers are those of the plan.
>
> Where to look: the addresses of the leaves are in 28.1, the file of a network and the table of the tunnel in 28.2, and a machine that has moved in 28.3. The file is `/etc/bird/net20.conf`. If you want to begin again, choose **Reset network**.

| Check | Must |
|---|---|
| `app-is-at-one-leaf`, `pc-gets-the-new-page`, `old-copy-is-off`, `leaf3-is-still-there`, `leaf3-knows-the-others`, `leaf3-file-is-right`, `leaf3-has-its-planned-address` | pass |
| `new-copy-is-on`, `pc-port-is-on`, `leaf2-is-still-there`, `leaf1-has-its-planned-address`, `leaf2-has-its-planned-address`, `leaf1-keeps-its-files`, `leaf2-keeps-its-files`, `leaf3-keeps-its-files`, `leaf1-keeps-its-cable`, `leaf2-keeps-its-cable`, `leaf3-keeps-its-cable`, `spine1-is-as-it-was`, `pc-keeps-its-address` | pass (they were right) |
| `-runs-bird` of the four switches | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| any `-runs-bird` fails | BIRD does not run on every switch any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. |
| `new-copy-is-on` or `pc-port-is-on` fails | A port that is needed is off, or not in the switch any more: that of the pc, or that of app in rack 3. Choose **Reset network**, and begin again. |
| one of the others that were right fails | Something that was right has changed: an address, a route, a file, or an interface of a leaf. Choose **Reset network**, and begin again. |
| `leaf2-is-still-there` fails, and the addresses, files and cables are right | leaf1 does not have leaf2 in its lines with zeros. If you have just started BIRD again somewhere, count to ten and choose **Check** again. If that does not help, choose **Reset network**. |
| `leaf3-has-its-planned-address` fails | Compare the addresses of leaf3 with the plan, digit by digit. On `lo` there should be 127.0.0.1 and the one address of the plan, with /32, and no other. |
| `leaf3-file-is-right` fails | leaf3 has its address. But does its file about network 20 say the same as that of leaf1? |
| `leaf3-knows-the-others` fails | The address and the file of leaf3 are right now. But BIRD reads a file only when you tell it to. On leaf3, run this: `birdc configure`. Then run this: `birdc restart net20`. If you have done both, count to ten and choose **Check** again. |
| `leaf3-is-still-there` fails | leaf3 takes the news of the others. But leaf1 does not have leaf3 in its lines with zeros. On leaf3, run this: `birdc restart net20`. Then count to ten, and choose **Check** again. |
| `old-copy-is-off` fails | Rack 3 is part of the network now. But look at the news on leaf1. How many leaves announce app, and how many should? |
| Any other result | Everything that was wrong is right now. The news needs a moment. Count to ten, and choose **Check** again. If that does not help, choose **Reset network**. |

Passed: "Right. Part 1 is done. Rack 3 is part of the network, and the pc gets the timetable of this year."

Answer (shown after three wrong checks):

> leaf3 has another address on `lo` than in the plan, and another route target. On leaf3:
>
> ```sh
> ip addr del 10.255.7.33/32 dev lo
> ip addr add 10.255.7.3/32 dev lo
> sed -i s/30/20/ /etc/bird/net20.conf
> birdc configure
> birdc restart net20
> ```
>
> The old copy of app still runs in rack 2. On leaf2:
>
> ```sh
> ip link set eth0 down
> ```
>
> If you have changed something else before, choose **Reset network** first.

**Part 2: find a word in the manual**

> A switch keeps an address for five minutes after the last frame from it. You can give it a shorter time. For the switch of a leaf, the command has this form:
>
> ```text
> ip link set br20 type bridge WORD NUMBER
> ```
>
> **Which word is it?** Type it as the manual writes it.
>
> The answer is in the manual page of ip link, in the section about the type *bridge*. *FDB* stands there for the table of a switch:
>
> ```sh
> man ip-link
> ```

On the page, "ip link" in the text stands in italics, because inline code has no spaces.

The learner types the word. The page takes `ageing_time`, also in quotation marks, with a number after it, and in a whole command with `ip link`.

| Typed | Reply |
|---|---|
| `ageing` | Almost. This is the word for a tunnel, in the section about VXLAN. The switch has a longer one, in the section about the type *bridge*. |
| `aging_time`, `aging` | Almost. The manual writes it in another way. Copy the word from there. |
| `max_age`, `hello_time`, `forward_delay`, `stp_state`, `priority` | Not this one. It belongs to STP, which closes a port in a loop (4.4). Look for the table of the switch, *FDB*. |
| `fdb_flush`, `flush` | Not this one. It empties the table once. Look for the time that an address stays in it. |
| `mcast_…` or any other word that begins with `mcast` | Not this one. It is about multicast. Look for the table of the switch, *FDB*. |
| `learning`, `nolearning` | Not this one. It turns learning on or off. Look for the time that an address stays in the table. |
| any word that begins with a dash | Not this one. That is an option. The word that you look for stands after *type bridge*. |
| Anything else | Not this one. In the manual, find the section *BRIDGE Type Support*. The first word that it explains is about the time that an address stays in the table. |

Right: "**Right: `ageing_time`.** On leaf1, this makes it ten seconds:", with `ip link set br20 type bridge ageing_time 1000` in a block. "The number counts hundredths of a second, although the manual says seconds. A short time has a price: the leaf also forgets hosts that are only quiet, and takes back its news about them."

Answer (shown after three wrong tries): "The word is `ageing_time`."

Done: "Chapter 28 done. You have brought a new rack into a network that spans the fabric, and you can read which leaf announces a host."

### Decisions for the task

1. **One mistake from each lesson,** in the order in which they can be found: without the address, nothing gets to leaf3, and without the mark, nobody takes its news. The old copy shows as a second announcement only when leaf3 is right.
2. **At the start, everything seems to work.** The pc gets a page, and it is the old one. So the learner does not see an error, but a wrong answer.
3. **The wrong address has one digit too many,** so spine1 has a route for three leaves, and the learner has to read it.
4. **The manual question** is about the time that 28.3 speaks of. The manual says seconds, and Linux counts hundredths: tried in the guest.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `ip addr` | Shows, adds and takes away addresses. | `man ip-address` | [ip-address(8)](https://manpages.debian.org/bookworm/iproute2/ip-address.8.en.html) |
| `ip route` | Shows the routes of a host. | `man ip-route` | [ip-route(8)](https://manpages.debian.org/bookworm/iproute2/ip-route.8.en.html) |
| `ip link` | Shows and changes the interfaces of a host. | `man ip-link` | [ip-link(8)](https://manpages.debian.org/bookworm/iproute2/ip-link.8.en.html) |
| `bridge fdb` | Shows the table of a switch. | `man bridge` | [bridge(8)](https://manpages.debian.org/bookworm/iproute2/bridge.8.en.html) |
| `birdc` | Talks to BIRD while BIRD runs. | `man bird` | [bird(8)](https://manpages.debian.org/bookworm/bird2/bird.8.en.html) |
| `tcpdump -n` | Shows packets, with numbers and no names. | `man tcpdump` | [tcpdump(8)](https://manpages.debian.org/bookworm/tcpdump/tcpdump.8.en.html) |

The course has these pages already. That of BIRD is about version 2.0.12. It names no command of EVPN, and what it says holds for 2.20.1 too. Before the guess, no note says what a spine knows (28.1), who fills the table of a leaf (28.2), or what a leaf does when a host moves (28.3). In the task, no note names the word.

---

## In the guest

- **BIRD 2.20.1, only for this chapter.** Debian 12's BIRD, 2.0.12, has no EVPN. FRR, another free program with EVPN, needs 15 to 16 MB for each router, and does not fit. So the course builds BIRD 2.20.1 from Debian's source package `bird2` 2.20.1-1 of the unstable distribution, with `spike/v86/guest/build-bird-evpn.sh`. It is the one program of the course that is not a package of Debian 12, and it is in no other chapter.
- **The machine does not change.** The pages load `site/bird-evpn/bird-evpn.tar.gz`, 0.41 MB, with `site/programs.mjs`, as chapter 26 loads its C compiler. The two programs take the place of the old ones, so `bird` and `birdc` are typed as before. The client is BIRD's light one, birdcl, under the name birdc: it prints the same, and needs only the C library.
- **Licence.** BIRD is under the GPL, version 2 or later, with a small part of the daemon under version 2 only, so `bird` as a whole is under version 2. The site has the complete source and the build script beside the program, in `site/bird-evpn/source/`, with the notice and the licence texts.
- **A leaf** has a bridge with its port to the rack and the tunnel. `protocol bridge` of BIRD reads what the bridge learned and writes what BGP brought, and `protocol evpn` turns the one into the other.
- **Two settings that BIRD needs** and that do not explain themselves: the `evpn` channel of BGP has `gateway recursive; igp table master4;`, because otherwise it ignores every route without a word, and `protocol bridge` imports only what the bridge learned (`KBR_SRC_DYNAMIC`), because otherwise the leaf announces the addresses of its own ports.
- **The hosts send something every few seconds** where a leaf has to know them. Otherwise a learner who reads for five minutes would find them gone.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), with `spike/v86/bench/vxlan-evpn-steps.mjs`:

- **The outputs** of every quoted command, each fix, each wrong answer that a hint names, and other right answers.
- **The example is not the answer (issue #20).** The commands of each example and of its Try it ran on the hosts of the network to fix, and did not mend it. In 28.3, the command that turns a port off was left out, because on leaf3 it is the repair.
- **28.1** Refused: the address on another interface, with another prefix, or beside a second one, and a route typed on spine1. Accepted: the address typed without /32, which Linux adds.
- **28.2** Refused: the file alone, `birdc configure` without the restart, and the mark of leaf1 and leaf2 made to fit leaf3. Accepted: BIRD stopped and started in place of the two commands.
- **28.3** The move from port to port, with the old port off and with the old port on. With it off, leaf3 had the new place after 0.12 to 0.18 seconds in twelve moves, with one guest on the computer. With the old port on, leaf3 kept the old place for the 20 seconds that were tried. Refused in the fix step: the port of the new copy or of the pc off, the whole switch of leaf3 off, its cable to the spine off, and BIRD stopped there. Accepted: the port taken out of the switch.
- **Task** Accepted: the three repairs. Refused: each of them left out, one at a time, and the port of the new copy off.
- **`ageing_time`** With 1000 on leaf1, its news about vm was gone about ten seconds after the move. Linux shows 30000 before, which is five minutes.
- **The program.** Built twice on one day, `bird-evpn.tar.gz` came out the same, byte for byte.
- **The two clients.** birdc and birdcl of BIRD 2.20.1 printed the same for every `birdc` command of this chapter, in the same network. Only the last digits of a time can differ, also between two runs of one client.
- **Memory.** With four switches and three hosts up, `free` shows 23 of 95 MB available.

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org.
- That real switches number the moves is from RFC 7432, sections 7.7 and 15, and that EVPN is used with VXLAN in this way from RFC 8365. The lab shows neither with a switch that one can buy.
- snapshot.debian.org could not be reached from where the program was built. The source came from Debian's own archive. Its three files are named by their SHA-256 in the build script. The compiler and the libraries are those that Debian 12 had on that day.
- Nothing was run on a real phone. No learner has tried the text.

---

## What I left out

- **IP addresses in the news.** EVPN can announce a host's IP address with its hardware address, and a leaf can then answer ARP questions itself. BIRD 2.20.1 announces only hardware addresses here.
- **Routing between two such networks** on the leaves.
- **A server with cables to two leaves,** which EVPN can treat as one.
- **A second spine.** Chapter 27 has it, and the tunnels use it without a change.
