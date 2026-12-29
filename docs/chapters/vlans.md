# Chapter 23: VLANs and trunks

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 11](ipv6.md). The networks are scenarios in the shared format, in `scenarios/vlan-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** `ip addr`, `ip addr add` and the name after the @ (1.1, 22.2), ping and its messages (1.2, 1.4), turning an interface on (1.3), reading a manual page (2.1), frames and `tcpdump -e` (2.2), ARP (2.3), a prefix (3.1), a switch, its ports, `bridge link` and two switches in one box (4.1),
`bridge fdb show dynamic` (4.2), broadcasts (4.3), `tcpdump -i any` (9.1), a router, its addresses and the default gateway (5.1, 5.2), `ip route` (5.1), *Destination Net Unreachable* (6.1), *File exists* (22.4) and `ip link add` and `ip link del` (22.2). It relies on nothing of chapters 12 to 21.

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 23.1 A number for each port | Yes, 3 choices | Hosts on one switch with addresses of one network always reach each other, or the host itself knows its VLAN | The port of a server has the number of the phones |
| 23.2 One cable between two switches | Yes, 3 choices | The tag stays in the frame up to the host, or a host cannot take a frame that had one | One end of the cable leaves out one VLAN |
| 23.3 A router with one cable | Yes, 3 choices | The tag belongs to the packet and stays the same, or only switches see tags | The router has no interface for one of three VLANs |
| Chapter 23 task | No (checked task) | — | Only one of three VLANs is there |

Commands this chapter teaches, in order: `bridge vlan`, `bridge vlan add … pvid untagged`, `bridge vlan del`, `vlan_filtering` (23.1), `tcpdump -i INTERFACE`, `bridge vlan add` without the two words (23.2),
`ip link add link … type vlan id` (23.3). The task's manual question is about `bridge vlan` too.

Each lesson's idea in one sentence:

- **23.1** A VLAN is a number on the ports of a switch, and frames stay between ports with the same number.
- **23.2** On a cable that carries several VLANs, frames carry a tag with the number of their VLAN, and the switches put it in and take it out.
- **23.3** Between VLANs packets need a router, and one cable is enough when the router has an interface for each VLAN.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

**The switch has a tab, as in chapter 4.** Every host, switch and router is a tab, and not a namespace that the learner makes, as in chapter 22. The lessons are about what passes between
hosts, and a command on each of them is shorter this way. The shared scenario format is unchanged.

---

## 23.1 A number for each port

### The example network (scenario `vlan-two-numbers`, no fault)

```text
pc-a ──── 10  eth0 switch eth2  10 ──── pc-c
10.0.1.10          eth1                 10.0.1.30
                    20
                    │
                   pc-b
                   10.0.1.20
```

Picture: yes. It shows the number of each port beside its cable, because the question is about these numbers.

Text before the choices:

> Three hosts are on one switch. Their addresses are all in one network, 10.0.1.0/24.
>
> A switch can give a number to each of its ports. This number is called a **VLAN**. Here the ports of pc-a and pc-c have VLAN 10, and the port of pc-b has VLAN 20.
>
> pc-a pings pc-b.

The command, on pc-a:

```sh
ping -c 1 10.0.1.20
```

### Prediction

**What does this command print?** (Each choice shows the words that matter.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `64 bytes from 10.0.1.20: … ttl=64` | "They are on one switch and in one network, so the number is only a label." |
| B (answer) | `Destination Host Unreachable` | — |
| C | `ping: connect: Network is unreachable` | "pc-a knows that pc-b is in another VLAN, so it does not even try." |

Feedback after the run:

- **A:** Not right. The addresses fit, but the switch passes a frame on only to ports with the same VLAN. So pc-a's question never gets to pc-b.
- **B:** Right. pc-a asks who has 10.0.1.20. The switch passes this question on only to ports with the same VLAN, so pc-b never hears it.
- **C:** Not right. This message comes from a host that has no route. pc-a has one, and knows nothing of VLANs. It asks for pc-b, but the switch does not pass the question on to another VLAN.
- **No guess:** Answer: B. pc-a asks who has 10.0.1.20. The switch passes this question on only to ports with the same VLAN, so pc-b never hears it.

### What happened

Output (verified):

```text
PING 10.0.1.20 (10.0.1.20) 56(84) bytes of data.
From 10.0.1.10 icmp_seq=1 Destination Host Unreachable

--- 10.0.1.20 ping statistics ---
1 packets transmitted, 0 received, +1 errors, 100% packet loss, time 0ms
```

> pc-a asked with ARP who has 10.0.1.20. This question is a broadcast, and a switch sends it out of every port (4.3). With VLANs, that means every port with the same number. So pc-c got the question, and pc-b did not.
>
> **One switch now works like two.** In 4.1 a box held two switches with two names. Here it is one switch, and the numbers keep its ports apart. *VLAN* is short for virtual LAN, and a LAN is a local network.
>
> People use VLANs for three things:
>
> - The guests of an office do not get to its server, although they use the same switch.
> - A broadcast gets to fewer hosts.
> - A host moves to another network with a command on the switch. Nobody has to move a cable.
>
> **The hosts know nothing of it.** The number belongs to the port, and not to the host. pc-a has the same address and the same route as without VLANs. In a real network, each VLAN has addresses of its own, so that a router can join them (23.3).
>
> On the switch, this command lists the ports with their VLANs:
>
> ```sh
> bridge vlan
> ```

```text
port              vlan-id
eth0              10 PVID Egress Untagged
eth1              20 PVID Egress Untagged
eth2              10 PVID Egress Untagged
```

> The words `PVID` and `Egress Untagged` say that this port is for an ordinary host. Lesson 23.2 says what each of them means.
>
> **To give a port another VLAN,** use two commands. The first puts the port in the new VLAN, and the second takes it out of the old one:
>
> ```text
> bridge vlan add dev INTERFACE vid NUMBER pvid untagged
> bridge vlan del dev INTERFACE vid NUMBER
> ```
>
> *vid* is short for VLAN ID, the number. A port for a host needs the last two words of the first command.
>
> Watch for:
>
> - A port can be in more than one VLAN. Until you take it out of the old one, its host still gets the broadcasts from there.
> - `bridge link` says nothing about VLANs. A port with a wrong number looks right there.
>
> Remember: a VLAN is a number on the ports of a switch, and frames stay between ports with the same number.

> **Where do the numbers come from?** (closed on the page)
>
> The person who looks after the network chooses them, from 1 to 4094. On most new switches, every port is in VLAN 1. So all hosts reach each other until somebody changes that.
>
> A Linux switch looks at the numbers only when this setting is on. In this chapter it is:
>
> ```sh
> ip link set br0 type bridge vlan_filtering 1
> ```

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On pc-a, ping pc-c:
>
>    ```sh
>    ping -c 1 10.0.1.30
>    ```
>
>    Then look at the table on the switch. Which words are new since 4.2?
>
>    ```sh
>    bridge fdb show dynamic
>    ```
>
>    They are *vlan 10*. The switch learns the addresses for each VLAN by itself.
>
> 2. Put the port of pc-b in VLAN 10, and look at the list. How many VLANs does it have now?
>
>    ```sh
>    bridge vlan add dev eth1 vid 10 pvid untagged
>    bridge vlan
>    ```
>
> 3. Take the port out of VLAN 20. Then ping pc-b from pc-a:
>
>    ```sh
>    bridge vlan del dev eth1 vid 20
>    ```
>
>    ```sh
>    ping -c 1 10.0.1.20
>    ```

For the reviewer: in 2, eth1 has two lines, `10 PVID Egress Untagged` and `20 Egress Untagged`. In 3 pc-b replies.

### Fix the network and check it (scenario `vlan-wrong-number`, fault `server-in-phones`)

```text
desk    10.23.30.10 ── eth0 ┐
phone   10.23.40.10 ── eth1 ┤ switch
server  10.23.30.20 ── eth2 ┘
```

The picture has the VLAN of each host under its address. The caption says: "The plan: the port of each host, and the VLAN where the host belongs".

> An office has its computers in VLAN 30 and its phones in VLAN 40. The addresses are right. The server is new, and since somebody plugged it in, the desk gets no reply from it.
>
> **Should work:** on the desk, `ping -c 1 10.23.30.20` gets a reply, and each port is only in the VLAN of the plan.
>
> 1. On the switch, compare the VLANs of the ports with the plan:
>
>    ```sh
>    bridge vlan
>    ```
>
> 2. Put the wrong port in its VLAN, and take it out of the other one:
>
>    ```text
>    bridge vlan add dev INTERFACE vid NUMBER pvid untagged
>    bridge vlan del dev INTERFACE vid NUMBER
>    ```
>
> Then choose **Check**.

The terminal starts on the desk. There, ping prints `Destination Host Unreachable`.

| Check | Must |
|---|---|
| `desk-reaches-server` | pass |
| `server-port-only-in-30` | pass: eth2 has VLAN 30, with both words, and no other |
| `other-ports-unchanged`, `ports-on-switch`, `switch-looks-at-vlans`, `desk-address-unchanged`, `phone-address-unchanged`, `server-address-unchanged` | pass (they were right) |
| `server-port-has-30`, `server-port-is-for-a-host` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| A check with `address-unchanged` fails | A host has another address than before, or its `eth0` is off. Both were right. Choose **Reset network**, and change only the switch. |
| `switch-looks-at-vlans` fails | The switch does not look at VLANs any more, so every host reaches every port. Choose **Reset network**, and change only the VLAN of one port. |
| `other-ports-unchanged` or `ports-on-switch` fails | The port of the desk or the phone has other VLANs than before, or a port is off or not on the switch. All that was right. Choose **Reset network**, and change only the VLAN of the server's port. |
| `server-port-only-in-30` passes | The server's port is right now, but the desk still gets no reply. Something else changed. Choose **Reset network**, and change only the VLAN of the server's port. |
| `server-port-is-for-a-host` passes | The server's port is in VLAN 30 now. But it is still in another VLAN too, so the server gets broadcasts from there. Take it out with the second command in step 2. |
| `server-port-has-30` passes | The server's port has VLAN 30 now, but not as a port for a host: `bridge vlan` does not show both PVID and Egress Untagged after the 30. Run the first command in step 2 once more, with `pvid untagged` at the end. |
| First or second wrong check | On the switch, run `bridge vlan`. The picture says which host is at which port. Which port is not in the VLAN of its host? A port that is not in the list has no VLAN. |
| Later wrong checks | The server is at eth2, and belongs in VLAN 30. Put eth2 in VLAN 30 with the first command in step 2. If it still has VLAN 40, take it out with the second. |

Done: "Lesson 23.1 done. The server's port is in VLAN 30 now, and nowhere else."

Answer (shown after three wrong checks):

> The server's port, eth2, is in VLAN 40 and belongs in 30. On the switch:
>
> ```sh
> bridge vlan add dev eth2 vid 30 pvid untagged
> bridge vlan del dev eth2 vid 40
> ```

Why this fix step is not the example: the example's commands change eth1, which is the phone's port here, and name VLANs that this office does not have.

### Decisions for 23.1

1. **It begins with the switch.** The plan's idea was "A VLAN interface tags frames". A learner who meets the tag first does not know what it is for. The number on a port is what people set up, and 4.1 has prepared it with two switches in one box. The VLAN interface comes in 23.3, where the router needs it.
2. **The title.** "Several networks on one link" is about the cable of 23.2. The new title does not say what the number does.
3. **All three hosts have addresses of one network,** which a real plan would not do. So only the VLAN can be the reason, and the learner sees that the host does not know it.
4. **No VLAN 1 on the ports.** Linux gives VLAN 1 to each new port. The scenario turns that off, so that the list has only the numbers that the text speaks of. The task has VLAN 1.
5. **A port has to leave its old VLAN.** With the first command alone, ping works. The check asks for the second one too, because the server would go on hearing the phones, and this is easy to forget.

---

## 23.2 One cable between two switches

### The example network (scenario `vlan-trunk`, with `pc-a-pings`)

```text
pc-a  10.0.1.10  VLAN 10 ─┐                             ┌─ pc-c  10.0.1.30  VLAN 10
                          switch-1 eth2 ─── eth2 switch-2
pc-b  10.0.2.20  VLAN 20 ─┘                             └─ pc-d  10.0.2.40  VLAN 20
```

Picture: yes. It shows the way from pc-a to pc-c, and that both VLANs share one cable. The caption says that pc-a pings pc-c all the time.

Text before the choices:

> Two switches are joined by one cable. Each of them has a host in VLAN 10 and a host in VLAN 20, so the cable carries the frames of both VLANs.
>
> switch-2 has to know which frame belongs to which VLAN. So switch-1 writes the number of the VLAN into each frame that it sends over this cable. This is called a **tag**.
>
> pc-a pings pc-c every few seconds, and both are in VLAN 10. The next command runs on pc-c. It waits for one ping packet, and would show it with its frame.

The command, on pc-c:

```sh
tcpdump -e -n -c 1 icmp
```

### Prediction

**What does pc-c see?** (Each choice shows the words that matter.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `vlan 10, … 10.0.1.10 > 10.0.1.30: ICMP echo request` | "The tag is in the frame now, so it goes all the way." |
| B | Nothing: tcpdump waits | "pc-c knows nothing of VLANs, so it cannot take a frame with a tag." |
| C (answer) | The same line without a VLAN: `10.0.1.10 > 10.0.1.30: ICMP echo request` | — |

Feedback after the run:

- **A:** Not right. The tag is there only for the way between the switches. switch-2 takes it out before it sends the frame on to pc-c.
- **B:** Not right. The frame does have a tag on the cable between the switches. But switch-2 takes it out, so pc-c gets an ordinary frame.
- **C:** Right. switch-2 reads the tag, and takes it out before it sends the frame on. So pc-c gets an ordinary frame.
- **No guess:** Answer: C. switch-2 reads the tag, and takes it out before it sends the frame on. So pc-c gets an ordinary frame.

### What happened

Output (verified), without the lines that tcpdump prints at the start and the end:

```text
05:13:07.854699 02:00:00:00:00:0a > 02:00:00:00:00:0c, ethertype IPv4 (0x0800), length 98: 10.0.1.10 > 10.0.1.30: ICMP echo request, id 33, seq 1, length 64
```

> This is an ordinary frame, as in 2.2. To see the tag, look at the cable between the switches. It is at the port `eth2` of switch-2. The option `-i`, which you know from 9.1 with the word *any*, says at which interface tcpdump listens. This runs on switch-2:
>
> ```sh
> tcpdump -e -n -i eth2 -c 1 icmp
> ```

```text
05:13:09.904399 02:00:00:00:00:0a > 02:00:00:00:00:0c, ethertype 802.1Q (0x8100), length 102: vlan 10, p 0, ethertype IPv4 (0x0800), 10.0.1.10 > 10.0.1.30: ICMP echo request, id 35, seq 1, length 64
```

> | Words | Meaning |
> |---|---|
> | `ethertype 802.1Q (0x8100)` | After the two addresses comes a tag. 802.1Q is the name of the rules for it. |
> | `length 102` | The frame is 4 bytes longer than the 98 on pc-c. That is the tag. |
> | `vlan 10` | The number of the VLAN. |
> | `p 0` | The priority, from 0 to 7. A network can let the frames with a higher number go first, such as those of phones. Here nobody does. |
> | `ethertype IPv4 (0x0800)` | What comes after the tag: an IP packet, as before. |
>
> The two hardware addresses are those of pc-a and pc-c. A switch adds only the tag, and does not put its own address in the frame.
>
> **Two kinds of ports.** This is `bridge vlan` on switch-1. It looks the same on switch-2:

```text
port              vlan-id
eth0              10 PVID Egress Untagged
eth1              20 PVID Egress Untagged
eth2              10
                  20
```

> - `PVID` is about frames that come in. One without a tag belongs to this VLAN. *PVID* is short for port VLAN ID.
> - `Egress Untagged` is about frames that go out. They go without a tag. *Egress* means the way out.
> - The port `eth2` has two VLANs, and none of these words. So its frames have a tag in both directions.
>
> Many real switches let one VLAN cross a trunk without a tag. This chapter does not do that.
>
> A cable that carries several VLANs with tags is called a **trunk**. This command lets one more VLAN use a trunk, and here the words `pvid untagged` are left out:
>
> ```text
> bridge vlan add dev INTERFACE vid NUMBER
> ```
>
> Watch for: both ends of the trunk need the VLAN. A switch throws away a frame whose VLAN its port does not have. No message says so, and the other VLANs work as before.
>
> Remember: on a trunk, frames carry a tag with the number of their VLAN. The switches put it in and take it out, and an ordinary host does not see it.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On switch-2, look at the same ping twice: at the trunk, and at the port of pc-c. Which line has the tag?
>
>    ```sh
>    tcpdump -e -n -i eth2 -c 1 icmp
>    tcpdump -e -n -i eth0 -c 1 icmp
>    ```
>
> 2. On switch-2, take VLAN 20 off the trunk:
>
>    ```sh
>    bridge vlan del dev eth2 vid 20
>    ```
>
>    Then ping pc-d from pc-b. Does pc-a still get replies from pc-c?
>
>    ```sh
>    ping -c 1 10.0.2.40
>    ```
>
>    ```sh
>    ping -c 1 10.0.1.30
>    ```
>
> 3. Put VLAN 20 back, and ping once more:
>
>    ```sh
>    bridge vlan add dev eth2 vid 20
>    ```

For the reviewer: the line of the trunk has the tag, and the one of eth0 has not. In 2, pc-b gets no reply, and pc-a still gets one. In 3, pc-d replies again.

### Fix the network and check it (scenario `vlan-one-dropped`, fault `forty-is-dropped`)

```text
desk-1   10.23.30.10  VLAN 30 ─ eth0 ┐                           ┌ eth0 ─ desk-2   10.23.30.20  VLAN 30
                                     floor-1 eth2 ─── eth2 floor-2
phone-1  10.23.40.10  VLAN 40 ─ eth1 ┘                           └ eth1 ─ phone-2  10.23.40.20  VLAN 40
```

> An office has two floors, with a switch on each and one cable between them. On both floors the computers are in VLAN 30, and the phones in VLAN 40. The desks reach each other, but the phones do not. All addresses are right, and so are the ports of the four hosts.
>
> **Should work:** on phone-1, `ping -c 1 10.23.40.20` gets a reply, and on desk-1, `ping -c 1 10.23.30.20` still does.
>
> 1. Look at the ports of both switches. Where do they differ?
>
>    ```sh
>    bridge vlan
>    ```
>
> 2. Mend the port that is wrong, on its own switch. You need one of the commands from the lesson.
>
> Then choose **Check**.

The terminal starts on phone-1. There, ping prints `Destination Host Unreachable`.

| Check | Must |
|---|---|
| `phones-reach-each-other`, `desks-reach-each-other` | pass |
| `host-ports-of-floor-1-unchanged`, `ports-on-floor-1`, `floor-1-looks-at-vlans`, the same three for floor-2, and `address-unchanged` for the four hosts | pass (they were right) |
| `cable-of-floor-1-as-before`, `cable-of-floor-2-has-30`, `cable-of-floor-2-has-40`, `floor-2-tags-40` | not needed to pass; they only choose a hint |

VLAN 40 without a tag, with `pvid untagged` at both ends of the cable, works and is accepted too.

Hints:

| Result | Hint |
|---|---|
| A check with `address-unchanged` fails | A host has another address than before, or its `eth0` is off. Both were right. Choose **Reset network**, and change only a switch. |
| A check with `looks-at-vlans` fails | One of the switches does not look at VLANs any more. Choose **Reset network**, and change only one port. |
| A check with `host-ports` or `ports-on` fails | A port of a host has other VLANs than before, or a port is off or not on its switch. All that was right. Choose **Reset network**, and change only the VLANs at the cable between the switches. |
| `cable-of-floor-1-as-before` fails | On floor-1, eth2 has other VLANs or other words than before, and it was right. Choose **Reset network**, and work only on floor-2. |
| `cable-of-floor-2-has-30` fails | On floor-2, eth2 does not carry VLAN 30 with a tag any more, and at first it did. Choose **Reset network**, and leave VLAN 30 as it is. |
| `floor-2-tags-40` passes | The cable carries both VLANs now, but the phones or the desks do not reach each other. Something else changed. Choose **Reset network**, and change only eth2 of floor-2. |
| `cable-of-floor-2-has-40` passes | On floor-2, eth2 has VLAN 40 now, but as a port for a host: with PVID or Egress Untagged. floor-1 sends these frames with a tag, and expects one. Run the command again on floor-2, without `pvid` and `untagged`. |
| First or second wrong check | Run `bridge vlan` on floor-1, and then on floor-2. Compare the lines for eth2, the cable between them. What does one have that the other does not? |
| Later wrong checks | On floor-2, eth2 does not have VLAN 40. So floor-2 throws away the frames of the phones. Add VLAN 40 there. |

Done: "Lesson 23.2 done. The cable carries both VLANs again."

Answer (shown after three wrong checks):

> On floor-2, the port eth2 does not have VLAN 40. On floor-2:
>
> ```sh
> bridge vlan add dev eth2 vid 40
> ```

Why this fix step is not the example: the example's commands name VLAN 20, which this office does not have. The learner has to find the switch and the number.

### Decisions for 23.2

1. **The question is about the host.** "Which mark does the frame have on the cable?" answers itself, because the right choice is the only one with a VLAN in it. That the tag is gone at the host is what surprises, and it explains why a host needs no change.
2. **The title.** "A trunk carries them all" uses the new word before it is explained.
3. **One word for one kind of port.** The other kind, for a host, is often called an *access port*. The lesson does not need the word, and the commands do not use it.
4. **PVID has its place here.** In 23.1 it would have to speak of tags, which the learner does not know there.
5. **Tags at both ends or at neither.** A VLAN without a tag on a trunk is common on real switches. The lesson only says that it exists, and the check takes it when it is right at both ends.

---

## 23.3 A router with one cable

### The example network (scenario `vlan-one-cable`, with `pc-a-pings`)

```text
pc-a  10.0.1.10  VLAN 10 ─┐
                          switch eth2 ─── eth0 r1   10.0.1.1 and 10.0.2.1
pc-b  10.0.2.20  VLAN 20 ─┘
```

Picture: yes. The learner has to see that r1 has only one cable. The caption says that pc-a pings pc-b all the time.

Text before the choices:

> pc-a is in VLAN 10 and pc-b in VLAN 20. The switch keeps them apart, so they need a router (chapter 5). r1 is the default gateway of both. It has only one cable to the switch.
>
> pc-a pings pc-b every few seconds, and gets replies. The next command runs on r1, and shows two frames at its cable: the request as it comes in, and the same request as it goes out again.

The command, on r1:

```sh
tcpdump -e -n -i eth0 -c 2 icmp
```

### Prediction

**Which VLAN do the two frames have?** (Each choice shows the words that matter.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A (answer) | `vlan 10`, and then `vlan 20` | — |
| B | `vlan 10` both times | "The packet comes from VLAN 10, and that does not change on the way." |
| C | No `vlan` in either line | "Only switches use tags, and a router is not a switch." |

Feedback after the run:

- **A:** Right. The request comes in from VLAN 10. pc-b is in VLAN 20, so r1 sends the request on in a new frame with that number.
- **B:** Not right. The tag belongs to the frame, and not to the packet. r1 sends the packet on in a new frame, and pc-b is in VLAN 20.
- **C:** Not right. The cable is a trunk, so its frames have tags. r1 has to read them, because both VLANs come in at the same interface.
- **No guess:** Answer: A. The request comes in from VLAN 10. pc-b is in VLAN 20, so r1 sends the request on in a new frame with that number.

### What happened

Output (verified), without the lines that tcpdump prints at the start and the end:

```text
05:12:57.510950 02:00:00:00:00:0a > 9e:aa:5f:8c:d4:e5, ethertype 802.1Q (0x8100), length 102: vlan 10, p 0, ethertype IPv4 (0x0800), 10.0.1.10 > 10.0.2.20: ICMP echo request, id 30, seq 1, length 64
05:12:57.511300 9e:aa:5f:8c:d4:e5 > 02:00:00:00:00:0b, ethertype 802.1Q (0x8100), length 102: vlan 20, p 0, ethertype IPv4 (0x0800), 10.0.1.10 > 10.0.2.20: ICMP echo request, id 30, seq 1, length 64
```

> The same packet crosses the cable twice: once from pc-a to r1, and once from r1 to pc-b. That is what a router does (5.1). Only here, both networks are on one cable.
>
> **How can one interface be in two networks?** r1 has made two more interfaces on top of `eth0`, one for each VLAN. This is a part of `ip addr` on r1:

```text
2: eth0@if10: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP group default qlen 1000
    link/ether 9e:aa:5f:8c:d4:e5 brd ff:ff:ff:ff:ff:ff link-netnsid 0
3: eth0.10@eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP group default qlen 1000
    link/ether 9e:aa:5f:8c:d4:e5 brd ff:ff:ff:ff:ff:ff
    inet 10.0.1.1/24 scope global eth0.10
       valid_lft forever preferred_lft forever
4: eth0.20@eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP group default qlen 1000
    link/ether 9e:aa:5f:8c:d4:e5 brd ff:ff:ff:ff:ff:ff
    inet 10.0.2.1/24 scope global eth0.20
       valid_lft forever preferred_lft forever
```

> - `eth0.10` is a **VLAN interface**. After the @ stands the interface that it uses, `eth0`.
> - A frame that comes in at `eth0` with the tag 10 goes to `eth0.10`, and the tag is taken out. What r1 sends through `eth0.10` leaves at `eth0` with the tag 10.
> - All three have the same hardware address, because they share one card.
> - `eth0` has no address of its own. It only carries the other two.
>
> For the rest of Linux, `eth0.10` is an interface like any other. It has an address and a route, and r1 passes packets on from one to the other as in chapter 5.
>
> **To make a VLAN interface,** use three commands. The last two are those of chapter 1:
>
> ```text
> ip link add link eth0 name eth0.NUMBER type vlan id NUMBER
> ip addr add ADDRESS/24 dev eth0.NUMBER
> ip link set eth0.NUMBER up
> ```
>
> Watch for:
>
> - The number after `id` counts. The name is only a name, but nearly everybody writes the number into it.
> - r1 does not see a VLAN that it has no interface for. Its frames come in at `eth0`, and nothing takes them.
>
> A router with one cable and several VLANs is often called a *router on a stick*. Many networks also use a switch that has a router inside. It works in the same way.
>
> Remember: between VLANs, packets need a router. It can do with one cable, when it has an interface for each VLAN.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On pc-a, ping pc-b. What does `ttl` say about the way?
>
>    ```sh
>    ping -c 1 10.0.2.20
>    ```
>
> 2. On r1, listen at the VLAN interface. Where is the tag now?
>
>    ```sh
>    tcpdump -e -n -i eth0.10 -c 2 icmp
>    ```
>
> 3. On r1, look at the routes. Which interface leads to pc-b?
>
>    ```sh
>    ip route
>    ```

For the reviewer: `ttl=63`, so there is one router on the way. At `eth0.10` the frames have no tag, and the second one is the reply. The route to 10.0.2.0/24 is through `eth0.20`.

### Fix the network and check it (scenario `vlan-no-interface`, fault `no-interface-for-50`)

```text
desk    10.23.30.10  VLAN 30 ─┐
phone   10.23.40.10  VLAN 40 ─┤ switch ─── eth0 r1   10.23.30.1, 10.23.40.1 and 10.23.50.1
camera  10.23.50.10  VLAN 50 ─┘
```

The picture shows the plan, with the three addresses of r1 and their VLANs.

> This office has put a camera in a VLAN of its own, 50. Everything on the switch is ready for it, also the trunk to r1. The camera has its address, and r1 as its default gateway. But nobody reaches it.
>
> Here the third number of each address is the number of the VLAN. Many people do that, because it is easy to read. The network does not need it.
>
> **Should work:** on the desk and on the phone, `ping -c 1 10.23.50.10` gets a reply. The desk and the phone still reach each other.
>
> 1. On the desk, ping the camera. Who sends the answer, and what does it say?
>
>    ```sh
>    ping -c 1 10.23.50.10
>    ```
>
> 2. On r1, compare the interfaces with the picture:
>
>    ```sh
>    ip addr
>    ```
>
> 3. Add on r1 what is missing. The lesson has the three commands.
>
> Then choose **Check**.

The terminal starts on the desk. There, ping prints `From 10.23.30.1 icmp_seq=1 Destination Net Unreachable`.

| Check | Must |
|---|---|
| `desk-reaches-camera`, `phone-reaches-camera`, `camera-reaches-desk` | pass |
| `r1-vlan-50-has-address` | pass: 10.23.50.1/24 is on the interface for VLAN 50 |
| `desk-reaches-phone`, `r1-has-the-other-two`, `host-ports-unchanged`, `router-port-unchanged`, `ports-on-switch`, `switch-looks-at-vlans`, and `address-unchanged` for the three hosts | pass (they were right) |
| `r1-has-camera-address`, `r1-has-vlan-50`, `r1-name-50-is-taken`, `r1-address-50-elsewhere`, `r1-vlan-50-has-no-24`, `r1-vlan-50-is-on` | not needed to pass; they only choose a hint |

The name of the interface is free.

Hints:

| Result | Hint |
|---|---|
| A check with `address-unchanged` fails | A host has another address or another default gateway than before, or its `eth0` is off. All that was right. Choose **Reset network**, and work only on r1. |
| `host-ports-unchanged`, `router-port-unchanged`, `ports-on-switch` or `switch-looks-at-vlans` fails | Something on the switch changed, and it was right. Choose **Reset network**, and work only on r1. |
| `r1-has-the-other-two` fails | On r1, the interface for VLAN 30 or for VLAN 40 is not as it was. Both were right. Choose **Reset network**, and only add what is missing. |
| `r1-has-camera-address` passes | r1 has 10.23.50.10, and that is the address of the camera. So r1 replies in its place. Take the address away with `ip addr del 10.23.50.10/24 dev INTERFACE`, with the number after the slash that `ip addr` shows. r1 gets 10.23.50.1/24. |
| `r1-has-vlan-50` fails, `r1-name-50-is-taken` passes | r1 has an interface with the name eth0.50, but it is not for VLAN 50 on eth0. The number after `id` decides, and not the name. Take it away with `ip link del eth0.50`, and make it again. |
| `r1-has-vlan-50` fails, first or second wrong check | On r1, run `ip addr`. The picture shows three VLANs. For which one has r1 no interface? |
| `r1-has-vlan-50` fails, later wrong checks | r1 has no interface for VLAN 50. Make one on eth0, with the name eth0.50 and 50 after `id`. The first of the three commands in the lesson does this. |
| `r1-address-50-elsewhere` passes | r1 has 10.23.50.1 on another interface than the one for VLAN 50. Take it away there with `ip addr del 10.23.50.1/24 dev INTERFACE`, with the number after the slash that `ip addr` shows. It belongs on the interface for VLAN 50. |
| `r1-vlan-50-has-address` fails, `r1-vlan-50-has-no-24` passes | r1 has 10.23.50.1 in VLAN 50, but without `/24`: `ip addr` shows `/32` there. Give it once more, with `/24` straight after the address. |
| `r1-vlan-50-has-address` fails | r1 has an interface for VLAN 50 now, but not the address in the picture. Give it 10.23.50.1/24. |
| `r1-vlan-50-is-on` fails | The interface for VLAN 50 has its address, but it is off. A new one always is. Turn it on. |
| Any other result | r1 has everything for VLAN 50, but a host still gets no reply. Something else changed. Did a command for r1 run on another host? Choose **Reset network**, and add only what is missing, on r1. |

Done: "Lesson 23.3 done. r1 has an interface in all three VLANs now."

Answer (shown after three wrong checks):

> r1 has no interface for VLAN 50. On r1:
>
> ```sh
> ip link add link eth0 name eth0.50 type vlan id 50
> ip addr add 10.23.50.1/24 dev eth0.50
> ip link set eth0.50 up
> ```
>
> If a command says *File exists*, you have done that part already.

Why this fix step is not the example: the example's commands only look, and those in the explanation have placeholders. So the learner has to find the number and the address.

### Decisions for 23.3

1. **The question is about the tag, not about the reply.** That a router joins two networks was chapter 5. New is that the packet goes in and out at the same cable, and that the number changes there.
2. **The title.** "Routing between VLANs" is a good name for the topic, but says that the request goes on into the other VLAN. The new one says only what is special about this router.
3. **The VLAN interface comes here and not in 23.1,** because the router is the first host that has to know about VLANs.
4. **The message tells the fault.** r1 has no route to the camera's network, so it says *Destination Net Unreachable*, as in 6.1.

---

## Chapter 23 task: Split an office into three VLANs

### The network (scenario `vlan-task`, fault `only-the-desk-is-done`)

```text
desk   10.23.10.10  VLAN 10 ─ eth0 ┐
phone  10.23.20.10  VLAN 20 ─ eth1 ┤ switch eth3 ─── eth0 r1   10.23.10.1, 10.23.20.1 and 10.23.30.1
guest  10.23.30.10  VLAN 30 ─ eth2 ┘
```

Picture: yes. It is the plan that the learner carries out.

> This office had one network for everybody, in VLAN 1. Now it gets three, as in the picture. The desk is done: its port, the trunk to r1 and the interface on r1 are ready for VLAN 10. The phone and the guest are not. Their addresses are right already, and r1 is their default gateway.

The terminal starts on the switch. The task has two parts.

**Part 1: the other two VLANs**

> Do for the phone and for the guest what is done for the desk:
>
> - On the switch, their ports are in VLANs 20 and 30, and not in VLAN 1 any more.
> - The trunk, at `eth3`, carries these VLANs too.
> - On r1, each of the two VLANs has an interface, with its address from the picture and `/24`.
>
> **Done when:** the desk, the phone and the guest all get replies from each other, and each one is only in its own VLAN.
>
> It takes 12 commands: 6 for the phone, and the same 6 for the guest with other numbers. **Check** tells you what is missing next.
>
> Where to look: the port of a host is in 23.1, the trunk in 23.2, and the interface on r1 in 23.3. On the switch and on r1, you can also look at how VLAN 10 is done.

| Check | Must |
|---|---|
| `desk-reaches-phone`, `desk-reaches-guest`, `phone-reaches-guest`, `phone-reaches-desk`, `guest-reaches-desk` | pass |
| `phone-port-only-in-20`, `guest-port-only-in-30`, `r1-vlan-20-has-address`, `r1-vlan-30-has-address` | pass |
| `desk-port-unchanged`, `ports-on-switch`, `switch-looks-at-vlans`, and `address-unchanged` for the three hosts | pass (they were right) |
| `router-port-tags-10`, `r1-has-vlan-10-as-before`, and for each of the two hosts `HOST-port-has-N`, `HOST-port-is-for-a-host`, `router-port-has-N`, `router-port-tags-N`, `r1-has-HOST-address`, `r1-has-vlan-N`, `r1-name-N-is-taken`, `r1-address-N-elsewhere`, `r1-vlan-N-has-no-24`, `r1-vlan-N-is-on` | not needed to pass; they only choose a hint |

Hints. The rows with HOST go through the phone first, all of them, and then through the guest. N is the number of its VLAN, and PORT is its port:

| Result | Hint |
|---|---|
| A check with `address-unchanged` fails | A host has another address or another default gateway than before, or its `eth0` is off. All that was right. Choose **Reset network**, and work only on the switch and on r1. |
| `ports-on-switch` or `switch-looks-at-vlans` fails | A port is off or not on the switch any more, or the switch does not look at VLANs. All that was right. Choose **Reset network**, and change only VLANs. |
| `desk-port-unchanged`, `router-port-tags-10` or `r1-has-vlan-10-as-before` fails | Something of VLAN 10 changed: the desk's port, the trunk or the interface on r1. It was ready. Choose **Reset network**, and leave VLAN 10 as it is. |
| `HOST-port-only-in-N` fails, `HOST-port-is-for-a-host` passes | The port of the HOST is in VLAN N now, but still in another VLAN too. Take it out of that one. Lesson 23.1 has the command. |
| `HOST-port-only-in-N` fails, `HOST-port-has-N` passes | The port of the HOST has VLAN N, but not as a port for a host: `bridge vlan` does not show both PVID and Egress Untagged after the N. Lesson 23.1 has the command with both words. |
| `HOST-port-only-in-N` fails | The port of the HOST, PORT, is not in VLAN N yet. Lesson 23.1 has the command. |
| `router-port-tags-N` fails, `router-port-has-N` passes | The trunk, eth3, has VLAN N, but with PVID or Egress Untagged. On a trunk, the frames keep their tag. Add VLAN N again, as in lesson 23.2, without these words. |
| `router-port-tags-N` fails | The port of the HOST is right. But the trunk to r1, eth3, does not carry VLAN N yet. Lesson 23.2 has the command. |
| `r1-has-HOST-address` passes | r1 has 10.23.N.10, and that is the address of the HOST. So r1 replies in its place. Take the address away with `ip addr del 10.23.N.10/24 dev INTERFACE`, with the number after the slash that `ip addr` shows. r1 gets 10.23.N.1/24. |
| `r1-has-vlan-N` fails, `r1-name-N-is-taken` passes | r1 has an interface with the name eth0.N, but it is not for VLAN N on eth0. The number after `id` decides. Take it away with `ip link del eth0.N`, and make it again. |
| `r1-has-vlan-N` fails | The switch is ready for the HOST. But r1 has no interface for VLAN N yet. Lesson 23.3 has the command. |
| `r1-address-N-elsewhere` passes | r1 has 10.23.N.1 on another interface than the one for VLAN N. Take it away there with `ip addr del 10.23.N.1/24 dev INTERFACE`, with the number after the slash that `ip addr` shows. |
| `r1-vlan-N-has-address` fails, `r1-vlan-N-has-no-24` passes | r1 has 10.23.N.1 in VLAN N, but without `/24`: `ip addr` shows `/32` there. Give it once more, with `/24` straight after the address. |
| `r1-vlan-N-has-address` fails | r1 has an interface for VLAN N, but not the address in the picture yet. |
| `r1-vlan-N-is-on` fails | On r1, the interface for VLAN N is off. A new one always is. Turn it on. |
| Any other result | All three VLANs are there, on the switch and on r1. But a host still gets no reply from another one, so something else changed. Did a command for r1 run on another host? Choose **Reset network**, and do the 12 commands again. |

Passed: "Part 1 is done. The office has three VLANs, and r1 joins them."

Answer (shown after three wrong checks):

> For the phone, on the switch:
>
> ```sh
> bridge vlan add dev eth1 vid 20 pvid untagged
> bridge vlan del dev eth1 vid 1
> bridge vlan add dev eth3 vid 20
> ```
>
> Then on r1:
>
> ```sh
> ip link add link eth0 name eth0.20 type vlan id 20
> ip addr add 10.23.20.1/24 dev eth0.20
> ip link set eth0.20 up
> ```
>
> For the guest, the same six with `eth2` in the first two, and with 30 in place of 20 everywhere. If a command says *File exists*, you have done that part already.

**Part 2: find an option in the manual**

> The trunk to r1 is a busy cable, because packets between two VLANs cross it twice. Which VLAN fills it? The switch counts the bytes of each VLAN at each port, and `bridge vlan` can show the counts. For that it needs an option straight after `bridge`:
>
> ```text
> bridge OPTION vlan
> ```
>
> **Which option stands in place of OPTION?**
>
> The answer is in the manual page for `bridge`, under *bridge vlan show*:
>
> ```sh
> man bridge
> ```

The learner types the option. The page takes `-s`, `-stats` and `-statistics`, and any shorter form that `bridge` takes, also with two dashes or none, in quotation marks, in capitals, and in a whole command.

| Typed | Reply |
|---|---|
| `-d`, `-details` | Not this one. It shows the settings of each VLAN, and not how much goes through. The next paragraph in the manual names another option. |
| `-j`, `-json`, `-p`, `-pretty`, `-c`, `-color`, `-o`, `-oneline` | Not this one. It changes only how the output looks. |
| `monitor`, `link`, `fdb`, `mdb`, `vni` | Not this one. It stands in the place of `vlan`. The option begins with a dash and stands before it. |
| `show`, `tunnelshow`, `global` | Not this one. It is a command, and it stands after `vlan`. The option begins with a dash and stands before it. |
| Anything else | Not this one. In the manual, look for *bridge vlan show*. One sentence there is about the traffic of each VLAN. |

Right: "**Right: `-statistics`.** The short form is `-s`. To try it, ping the phone from the desk, and then run this on the switch:", with `bridge -s vlan` in a block. "Under each VLAN of a port stand two lines. RX counts what came in at this port, and TX what went out."

Answer (shown after three wrong tries): "The option is `-statistics`, or `-s` for short."

Done: "Chapter 23 done. You split one switch into three networks, and joined them with one router and one cable."

### Decisions for the task

1. **One VLAN is there already.** Three VLANs from nothing would take 18 commands on a phone, and the same six three times. Now the desk is a model that the learner can look at with `bridge vlan` and `ip addr`.
2. **The office begins in VLAN 1,** as a new switch does. So the learner has to take a port out of a VLAN that nobody chose.
3. **Check goes along with the learner,** as in the task of chapter 22: its hints are in the order of the work.
4. **The question is about counting.** Lessons 23.1 to 23.3 show where a VLAN goes, and not how much. The option is one sentence in the manual, and it works in this lab. Linux counts for each VLAN only when it is told to, so the scenario turns that on.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `bridge vlan` | Lists the ports of the switch with their VLANs. | `man bridge` | [bridge(8)](https://manpages.debian.org/bookworm/iproute2/bridge.8.en.html) |
| `bridge vlan add dev INTERFACE vid NUMBER` | Puts a port in a VLAN. With `del` in place of `add`, it takes the port out. | `man bridge` | the same page |
| `tcpdump -e -n -i INTERFACE -c 1 icmp` | Shows one packet with its frame, at this interface. | `man tcpdump` | [tcpdump(8)](https://manpages.debian.org/bookworm/tcpdump/tcpdump.8.en.html) |
| `ip link add link eth0 name eth0.10 type vlan id 10` | Makes a VLAN interface on `eth0`. | `man ip-link` | [ip-link(8)](https://manpages.debian.org/bookworm/iproute2/ip-link.8.en.html) |

The course has these pages already. In 23.1 the panel does not say what a VLAN does to a frame, in 23.2 not where the tag goes, and in 23.3 not which one a frame has. In the task it does not name the option.

---

## In the guest

**No new program and no new kernel module.** `bridge vlan` is part of iproute2, and the modules `bridge` and `8021q` were in the guest from the start.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), on the site's own machine, with the scenarios compiled by
`course-and-lab-shared/platform/scenario`. This runs every command below and compares the result:

```sh
node bench/first-network.mjs --steps ./vlans-steps.mjs
```

Each step that says what it expects gave it. The outputs quoted in the lessons come from these runs or an earlier one of the same commands in the same guest. Times change from run to run, and so does the hardware address of r1.

**The example is not the answer (issue #20).** For 23.1 to 23.3, the steps file runs the example's commands and the Try it commands on
the network to fix, and then the checks. The network was still broken each time.

- **23.1** The message quoted, and a reply from pc-c. A broadcast of pc-a gets to pc-c and not to pc-b. The table of the switch has `vlan 10` in its lines. After the first command eth1 is in both VLANs and pc-b replies; after the second only in VLAN 10. With `vlan_filtering` off, pc-b replies as well. A bridge as Linux makes it puts a new port in VLAN 1. `bridge vlan` takes 1 and 4094, and refuses 5000. Accepted: the two commands in either order. Refused: only the first one;
  VLAN 30 without `pvid untagged`, or with `pvid` only; the desk moved to VLAN 40; VLANs turned off on the switch; the server's port out of the switch.
- **23.2** The line on pc-c has no tag and 98 bytes, and the one at eth2 has `vlan 10` and 102 bytes, on both switches. Without VLAN 20 on the trunk, pc-d gives no reply and pc-c still does. Accepted: the command of the answer; `pvid untagged` at both ends of the cable. Refused: `pvid untagged` at one end; VLAN 30 taken off; a phone's port in VLAN 30; VLANs turned off on both switches.
- **23.3** The two lines quoted, and with `-c 4` the two of the reply, with 20 and then 10. At `eth0.10` no frame has a tag. The ping has `ttl=63`. An interface for VLAN 20 with another name works too. Accepted: the three commands; the interface turned on before it has the address; another name. Refused: each state on the way; the name eth0.50 with another number; the address on `eth0`; the address without `/24`; the camera's own address on r1, where r1 answers the pings in its place; the camera's port in VLAN 30; the interface for VLAN 40 deleted.
- **Task** Accepted: the 12 commands of the answer, with a check after each group. Refused: each state on the way; the two words forgotten at a port of a host, or given at the trunk; VLANs 20 and 30 swapped at the switch; the guest's own address on r1; VLANs turned off on the switch. `bridge -s vlan` shows the bytes of each VLAN, and `-stats` and `-statistics` do the same. `-d` shows none.

**The manual page.** bridge(8) says under *bridge vlan show*: "With the -statistics option, the command displays per-vlan traffic statistics."

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- Real switches. Their VLANs have other commands.
- That most new switches have every port in VLAN 1, and what people use VLANs for, are common knowledge, not measurements.
- The links to manpages.debian.org: this session's network does not allow that host.
- Nothing was run on a real phone. No learner has tried the text.
