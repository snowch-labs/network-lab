# Chapter 4: Switches and broadcasts

Written in the shared lesson form (read and guess, run
it, what happened, fix one fault and check it), like [chapter 3](subnets.md). The networks are
scenarios in the shared format, in `scenarios/switch-*`. Every command and output below was run in a
real guest: see "What I verified".

**Relies on:** addresses and `ip addr` (1.1), ping and its output, including `ttl` (1.2), turning an interface on and
off (1.3), `ip link` (1.4), reading a manual page (2.1), hardware addresses, frames and `tcpdump` (2.2), ARP and
`ip neigh` (2.3), and what a router does with a frame and with `ttl` (3.4).

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 4.1 A switch joins several hosts | Yes, 3 choices | A switch needs an IP address to pass anything on; or it counts as a stop on the way, like a router | The printer is plugged into the wrong one of two switches |
| 4.2 A switch learns where hosts are | Yes, 3 choices | A switch knows every host that is plugged in; or it notes where it sends frames | Nothing is broken: a strange host is on the switch. Find its port in the table, and turn that port off |
| 4.3 Broadcasts reach everyone | Yes, 3 choices | Every host on a switch hears everything; or a host hears only what is for it | The switch sends no broadcasts to the printer's port, so nobody can ask for the printer |
| 4.4 A loop between two switches | Yes, 3 choices | A switch passes a frame on once; or two cables make two copies | Both ends of one cable are in the same switch |
| Chapter 4 task | No (checked task) | — | A port on the wrong switch, a port without broadcasts, and a loop |

Commands this chapter teaches, in order: `bridge link`, `ip link set … master` and `nomaster` (4.1), `bridge fdb` (4.2),
`bridge -d link` and `bridge link set` (4.3), `ip link set … type bridge stp_state` (4.4).

Each lesson's idea in one sentence:

- **4.1** A switch passes frames between its ports, and changes nothing in them.
- **4.2** A switch learns where a host is from the frames that the host sends.
- **4.3** A switch sends a broadcast out of every port, and other frames only where they have to go.
- **4.4** In a loop, a broadcast goes round for ever, and STP prevents that by closing a port.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines,
a command stands inside the sentence to save space; on the page, a command with arguments gets a block of its
own, as the shared guide asks. Hints are tried from the top, and the first one that fits is shown.

**The learner gets to the switch.** In the shared scenario format every network is a Linux bridge outside the hosts, and
no tab leads there. So in this chapter the switch is a host of its own, with a tab of its own. The scenario gives it one
interface for each cable, and a service of the scenario (the format has them already) joins these interfaces with a
bridge. Every cable is a network of its own in the file. The shared format is unchanged.

---

## 4.1 A switch joins several hosts

### The example network (scenario `switch-three-hosts`, no fault)

```text
pc-a ──── eth0 switch eth2 ──── pc-c
10.0.1.10       eth1            10.0.1.30
                 │
                pc-b
                10.0.1.20
```

Picture: yes. It shows the switch for the first time, with the port that each cable goes into.

Text before the choices:

> A **switch** is a box that joins the hosts of one network. Each host has a cable to it, and the socket for a cable is
> called a **port**.
>
> This switch has no IP address. pc-a pings pc-b.

The command, on pc-a:

```sh
ping -c 1 10.0.1.20
```

### Prediction

**What does this command print?** (Each choice shows the words that matter.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `Destination Host Unreachable` | "The switch has no address, so nothing can be sent through it." |
| B (answer) | `64 bytes from 10.0.1.20: … ttl=64` | — |
| C | `64 bytes from 10.0.1.20: … ttl=63` | "The switch is a stop on the way, so it takes one off, as a router does." |

Feedback after the run:

- **A:** Not right. pc-a does not send to the switch, but to pc-b. The switch passes the frame on, and needs no address for that.
- **B:** Right. The switch passes the frame on as it is. Only a router takes one off `ttl`.
- **C:** Not right. A router takes one off `ttl`, because it opens the frame and sends the packet on in a new one. A switch passes the frame on as it is.
- **No guess:** Answer: B. The switch passes the frame on as it is. Only a router takes one off `ttl`.

### What happened

Output (verified):

```text
PING 10.0.1.20 (10.0.1.20) 56(84) bytes of data.
64 bytes from 10.0.1.20: icmp_seq=1 ttl=64 time=3.20 ms

--- 10.0.1.20 ping statistics ---
1 packets transmitted, 1 received, 0% packet loss, time 0ms
rtt min/avg/max/mdev = 3.200/3.200/3.200/0.000 ms
```

> Every network in this course has had a switch in it. The pictures showed only a line. A switch and a router both pass things on, but in different ways:
>
> | | A switch | A router |
> |---|---|---|
> | It joins | the hosts of one network | several networks |
> | It looks at | the hardware address on the frame | the IP address on the packet inside |
> | The frame | stays as it is | is new for each network |
> | `ttl` | stays as it is | goes down by one |
>
> **The switch in this lab** is a Linux host that does a switch's work. Linux calls a switch a **bridge**. On the switch,
> this command lists its ports:
>
> ```sh
> bridge link
> ```
>
> It prints a line for each port:

```text
2: eth0@if8: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 master br0 state forwarding priority 32 cost 2
3: eth1@if9: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 master br0 state forwarding priority 32 cost 2
4: eth2@if10: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 master br0 state forwarding priority 32 cost 2
```

> - `eth0` is the port. What stands after the `@` is the other end of the cable. Here it is on another host, so you see
>   only a number.
> - `master br0` says which switch the port belongs to. This one is called br0.
> - `state forwarding` means that the port passes frames on.
> - `priority` and `cost` are for STP, which comes in lesson 4.4. This chapter does not need them.
>
> **Ports can change their switch.** One box can hold several switches, each with its own name. They are as separate as
> two boxes. The first command here puts a port in a switch, and the second one takes it out:
>
> ```text
> ip link set INTERFACE master SWITCH
> ip link set INTERFACE nomaster
> ```
>
> Watch for: `ip addr` on the switch shows no address of the network, and that is right. Hosts send through a switch, and
> not to it.
>
> Remember: a switch passes frames between its ports, and changes nothing in them.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the switch, list the ports, and look for an IP address that begins with 10:
>
>    ```sh
>    bridge link
>    ip addr
>    ```
>
> 2. Take pc-b's port out of the switch:
>
>    ```sh
>    ip link set eth1 nomaster
>    ```
>
>    Then ping pc-b from pc-a:
>
>    ```sh
>    ping -c 1 10.0.1.20
>    ```
>
> 3. Put the port back, and ping again:
>
>    ```sh
>    ip link set eth1 master br0
>    ```

For the reviewer: without its port, pc-b does not reply. The cable is still in, so pc-a and pc-b see no other change.

### Fix the network and check it (scenario `switch-wrong-one`, fault `printer-on-guests`)

```text
laptop ──── eth0 ┐
10.4.1.10        │
printer ─── eth1 ┤ switch
10.4.1.20        │
visitor ─── eth2 ┘
10.4.9.10
```

> This box holds two switches, called office and guests. The laptop and the printer belong on office, and the visitor's
> computer on guests. The addresses are right, but the laptop gets no reply from the printer.
>
> **Should work:** each host's port is on its own switch, and on the laptop, `ping -c 1 10.4.1.20` gets a reply.
>
> 1. On the switch, look at which switch each port belongs to:
>
>    ```sh
>    bridge link
>    ```
>
> 2. Move the port that is on the wrong one:
>
>    ```text
>    ip link set INTERFACE master SWITCH
>    ```
>
> Then choose **Check**.

The terminal starts on the laptop. There, ping prints `Destination Host Unreachable`.

| Check | Must |
|---|---|
| `laptop-reaches-printer` | pass |
| `laptop-port-on-office`, `printer-port-on-office`, `visitor-port-on-guests` | pass |
| `laptop-address-unchanged`, `printer-address-unchanged` | pass |
| `printer-port-on-guests` | not needed to pass; it only chooses a hint |

Hints:

| Result | Hint |
|---|---|
| `laptop-address-unchanged` or `printer-address-unchanged` fails | The laptop or the printer has other addresses than before, and theirs were right. Choose **Reset network**. Then change only a port of the switch. |
| `laptop-port-on-office` or `visitor-port-on-guests` fails | The port of the laptop or of the visitor is not on its switch any more. Both were right. Choose **Reset network**, and move only the port that is on the wrong switch. |
| `printer-port-on-office` passes, `laptop-reaches-printer` fails | The printer's port is on office now, but the laptop still gets no reply. Something else changed. Choose **Reset network**, and move only the printer's port. |
| `printer-port-on-guests` passes, first or second wrong check | On the switch, run `bridge link`. After the word `master` stands the switch of each port. Which port is not where its host belongs? |
| `printer-port-on-guests` passes, later wrong checks | The printer's port is eth1, and it is on guests. It belongs on office. The command in step 2 moves it. |
| Any other result | The printer's port, eth1, is on neither office nor guests now. Put it in office with the command in step 2. |

Done: "Lesson 4.1 done. The printer's port is on office now, so the laptop's frames get to it."

Answer (shown after three wrong checks):

> The printer's port, eth1, is on guests and belongs on office. On the switch:
>
> ```sh
> ip link set eth1 master office
> ```

Why this fix step is not the example: here one box holds two switches, with other names. The example's commands take the
port out and then name a switch, br0, that does not exist here.

### Owner decisions for 4.1

1. **How a port moves.** The plan's fault, a host on the wrong network, needs a command that no chapter had:
   `ip link set … master`. The lesson teaches it. Chapter 22 uses it again when the learner builds a bridge.
2. **Two switches in one box.** A learner cannot pull a cable in this lab, but can change a port's switch, which is what
   people do on real switches too. There it is called a VLAN (chapter 23), and the lesson leaves the word out.

---

## 4.2 A switch learns where hosts are

### The example network (scenario `switch-three-hosts`, no fault)

The picture of 4.1, with the end of each host's hardware address under its IP address: `…:0a`, `…:0b` and `…:0c`.

Picture: yes. The learner matches the table with the hosts and their ports.

Text before the choices:

> The switch keeps a table: which hardware address is at which port. The table is empty. Now pc-a pings pc-b once, and
> pc-b replies. Then the command prints the table.
>
> The hardware addresses here are easy to read: pc-a's ends in 0a, pc-b's in 0b, and pc-c's in 0c.

The command, on the switch, after the page has emptied the table and run the ping on pc-a:

```sh
bridge fdb show dynamic
```

### Prediction

**Which hosts are in the table now?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | Only pc-b | "The switch notes where it has to send, and the ping was for pc-b." |
| B (answer) | pc-a and pc-b | — |
| C | pc-a, pc-b and pc-c | "The switch knows every host that is plugged in." |

Feedback after the run:

- **A:** Not right. The switch notes who sent a frame, not who it is for. Both hosts sent something: pc-a the ping, and pc-b the reply.
- **B:** Right. The switch notes who sent a frame, and at which port it came in. pc-a sent the ping and pc-b the reply. pc-c has sent nothing.
- **C:** Not right. A cable alone tells the switch nothing. It learns an address when a frame from it comes in, and pc-c has sent nothing.
- **No guess:** Answer: B. The switch notes who sent a frame, and at which port it came in. pc-a sent the ping and pc-b the reply. pc-c has sent nothing.

### What happened

Output (verified; the hardware addresses are set by hand in this lab, so they are the same in each run):

```text
02:00:00:00:00:0a dev eth0 master br0
02:00:00:00:00:0b dev eth1 master br0
```

> Each line says: this hardware address is at this port, `dev`, of this switch, `master`. The table is called the
> **forwarding table**. *Fdb* in the command is short for forwarding database, and `dynamic` leaves out the lines that
> the switch did not learn, such as its own addresses.
>
> **How the switch uses it.** When a frame comes in, the switch does two things:
>
> 1. It reads who **sent** the frame, and notes that this address is at the port where the frame came in.
> 2. It reads who the frame is **for**, and looks in the table. If the address is there, the frame goes out of that one
>    port. If not, it goes out of every port except the one where it came in.
>
> So a frame for an unknown address still arrives. When its host replies, the switch learns that one too.
>
> A line goes when nothing has come from its address for five minutes. If a host moves to another port, the switch
> learns the new one from its next frame.
>
> Watch for: this is not the list that `ip neigh` prints. A host's list says which hardware address belongs to an IP
> address. A switch's table says at which port a hardware address is.
>
> Remember: a switch learns where a host is from the frames that the host sends.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Let pc-c send something:
>
>    ```sh
>    ping -c 1 10.0.1.10
>    ```
>
>    Then look at the table on the switch again. What is new?
>
>    ```sh
>    bridge fdb show dynamic
>    ```
>
> 2. Compare the new line with pc-c's own hardware address. Run this on pc-c:
>
>    ```sh
>    ip link
>    ```

### Fix the network and check it (scenario `switch-unknown-host`, `table-is-empty`)

```text
          ┌─ laptop   10.4.2.10
          ├─ printer  10.4.2.20
switch ───┤
          ├─ camera   10.4.2.30
          └─ ?        10.4.2.66
```

The picture shows no port names, and its caption says that nobody wrote down which cable goes into which port. The page has
tabs only for the laptop and the switch.

> Somebody has plugged a strange computer into the switch. It has the address 10.4.2.66, and you cannot get to its
> terminal. So you turn off its port on the switch. But which port is it?
>
> **Should work:** the computer with 10.4.2.66 is cut off, and the laptop still gets replies from 10.4.2.20 and
> 10.4.2.30.
>
> 1. On the laptop, ping the computer once, and look up its hardware address:
>
>    ```sh
>    ping -c 1 10.4.2.66
>    ip neigh
>    ```
>
> 2. On the switch, find the port with this hardware address in the table:
>
>    ```sh
>    bridge fdb show dynamic
>    ```
>
> 3. On the switch, turn that port off:
>
>    ```text
>    ip link set INTERFACE down
>    ```
>
> Then choose **Check**.

The terminal starts on the laptop.

| Check | Must |
|---|---|
| `stranger-is-cut-off` | pass: the stranger gets no reply from the printer |
| `laptop-reaches-printer`, `laptop-reaches-camera` | pass |
| `laptop-address-unchanged` | pass |
| `laptop-link-up` | not needed to pass; it only chooses a hint |

To take the port out of the switch, with `nomaster`, is right too.

Hints:

| Result | Hint |
|---|---|
| `laptop-address-unchanged` fails | The laptop has other addresses than before, and its own was right. Choose **Reset network**. Then change only one port of the switch. |
| `laptop-link-up` fails | The laptop's own `eth0` is off. Choose **Reset network**. Then turn off a port on the switch, and nothing on the laptop. |
| `laptop-reaches-printer` and `laptop-reaches-camera` both fail | The laptop reaches neither the printer nor the camera now. That can happen when the laptop's own port is off or not in the switch, or when several ports are. Choose **Reset network**, and turn off only the port that you found in the table. |
| One of the two fails | The laptop does not reach the printer (or: the camera) any more. Its port is off, or not in the switch. Choose **Reset network**, and turn off only the port that has the hardware address of 10.4.2.66 in the table. |
| `stranger-is-cut-off` fails, first or second wrong check | The computer with 10.4.2.66 still gets replies. Ping it from the laptop, and find its hardware address in the output of `ip neigh`. Which line of the switch's table begins with the same address? |
| `stranger-is-cut-off` fails, later wrong checks | The computer with 10.4.2.66 is at the port eth2. Turn that port off, on the switch. |

Done: "Lesson 4.2 done. You found the port from the table, without a look at the cables."

Answer (shown after three wrong checks):

> `ip neigh` on the laptop gives the hardware address of 10.4.2.66. In the switch's table, that address is at eth2. On
> the switch:
>
> ```sh
> ip link set eth2 down
> ```

Why this fix step is not the example: the example only reads the table. Here the learner has to bring two lists together,
the laptop's and the switch's, and then act.

### Owner decisions for 4.2

1. **A task in place of a fault.** The plan's step, "Read the table to find which port a host is on", changes nothing that
   a check could see. So the learner finds a host that should not be there, and turns its port off.
2. **2.2 has a step that looks like it.** There the learner reads from frames which of three hosts sends pings, and turns
   that host's `eth0` off. Here the learner cannot get to the host, which is the usual reason to look at a switch's table.
3. **Easy hardware addresses in the example.** With real ones, the learner would compare six pairs of digits for each line
   before thinking about the question. The network to fix has ordinary ones.

---

## 4.3 Broadcasts reach everyone

### The example network (scenario `switch-three-hosts`, with `pc-a-asks`)

The picture of 4.1. The caption says that pc-a pings pc-b all the time.

Picture: yes. The learner has to see that pc-c is on the same switch, and has no part in the ping.

Text before the choices:

> Every few seconds pc-a forgets the hardware addresses that it knows, and then pings pc-b. So each time it first asks
> with ARP who has 10.0.1.20, and pc-b answers. pc-c has no part in this.
>
> The command shows the ARP packets that get to pc-c. It stops after two, if there are that many.

The command, on pc-c:

```sh
tcpdump -n -c 2 arp
```

### Prediction

**What does pc-c see?** (Each choice shows the words that matter.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `Request who-has 10.0.1.20`, `Reply 10.0.1.20 is-at …` | "They are on one network, so pc-c hears everything." |
| B (answer) | `Request who-has 10.0.1.20`, `Request who-has 10.0.1.20` | — |
| C | Nothing: tcpdump waits | "The question is not for pc-c, so the switch does not send it there." |

Feedback after the run:

- **A:** Not right. The question is for everyone, but the answer is for pc-a alone. The switch knows pc-a's port, and sends the answer only there.
- **B:** Right. pc-c gets each question, because a question goes to everyone. The answer is for pc-a alone, and the switch knows its port.
- **C:** Not right. pc-a does not know pc-b's hardware address yet, so it asks everyone. The switch sends such a frame out of every port, also to pc-c.
- **No guess:** Answer: B. pc-c gets each question, because a question goes to everyone. The answer is for pc-a alone, and the switch knows its port.

### What happened

Output (verified), without the lines that tcpdump prints at the start and the end:

```text
11:39:44.233800 ARP, Request who-has 10.0.1.20 tell 10.0.1.10, length 28
11:39:46.300100 ARP, Request who-has 10.0.1.20 tell 10.0.1.10, length 28
```

> The two lines are two questions, from two pings. pc-c saw no answer, and no ping either.
>
> | Frame | It is for | The switch sends it |
> |---|---|---|
> | ARP request | `ff:ff:ff:ff:ff:ff`, everyone | out of every port except the one where it came in |
> | ARP reply | pc-a | out of eth0 |
> | ping, and its reply | pc-b, and pc-a | out of eth1, and out of eth0 |
>
> A frame to `ff:ff:ff:ff:ff:ff` is a **broadcast**. Sending a frame out of every port is called **flooding**.
>
> Every host has to look at each broadcast, if only to throw it away. That is one reason why big networks are divided: a
> broadcast stays in its own network, because a router does not pass it on.
>
> **A switch can leave a port out.** With `-d`, for details, this command also shows the settings of each port:
>
> ```sh
> bridge -d link
> ```
>
> It prints many settings, and you need only one of them here: `bcast_flood`. When it is on, broadcasts go out of this
> port. Some networks turn it off to save traffic. This turns it on again:
>
> ```text
> bridge link set dev INTERFACE bcast_flood on
> ```
>
> Watch for: a host that gets no broadcasts can still ask others, and get answers. But nobody who does not know it yet can
> ask for it.
>
> Remember: a broadcast goes out of every port. A frame for one host goes only to that host's port, once the switch knows it.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Run the same command on pc-b. What does pc-b see that pc-c does not?
>
>    ```sh
>    tcpdump -n -c 2 arp
>    ```
>
> 2. On pc-c, look at a question with its frame. After the first `>` stands the address that it goes to:
>
>    ```sh
>    tcpdump -e -n -c 1 arp
>    ```
>
> 3. Does pc-c ever see a ping? Let this run for ten seconds on pc-c, and choose **Stop**:
>
>    ```sh
>    tcpdump -n icmp
>    ```

For the reviewer: pc-b sees its own reply as well. The frame goes to `ff:ff:ff:ff:ff:ff`. pc-c sees no ping.

### Fix the network and check it (scenario `switch-no-questions`, fault `printer-port-no-broadcasts`)

```text
laptop ──── eth0 switch eth2 ──── printer
10.4.3.10        eth1             10.4.3.20
                  │
                camera
                10.4.3.30
```

> The laptop and the camera reach each other, but neither of them reaches the printer. All addresses are right, and all
> three ports are on the same switch.
>
> **Should work:** every host can ask for every other one, and gets an answer. So on the laptop, `ping -c 1 10.4.3.20`
> gets a reply.
>
> 1. Ping the laptop from the printer:
>
>    ```sh
>    ping -c 1 10.4.3.10
>    ```
>
>    That works. So the printer's question gets out, and the answer gets back. Which frames do not get to the printer?
>
> 2. On the switch, compare the settings of the three ports:
>
>    ```sh
>    bridge -d link
>    ```
>
> 3. Change the one that is different:
>
>    ```text
>    bridge link set dev INTERFACE SETTING on
>    ```
>
> Then choose **Check**.

The terminal starts on the laptop. There, ping prints `Destination Host Unreachable`. After step 1 the laptop's ping works for a
while, because the laptop has learned the printer's address from its question. The check asks again, so it still fails.

| Check | Must |
|---|---|
| `laptop-reaches-printer` | pass. It runs first, because the laptop learns the printer's address when the printer asks |
| `laptop-asks-printer`, `camera-asks-printer` | pass: a question gets an answer from the printer |
| `printer-asks-laptop`, `printer-asks-camera` | pass |
| `ports-on-switch`, `printer-port-gets-broadcasts`, `laptop-port-gets-broadcasts`, `camera-port-gets-broadcasts` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `ports-on-switch` fails | One of the three ports is not on the switch any more. They were all right there. Choose **Reset network**, and change only a setting of a port. |
| `laptop-port-gets-broadcasts` or `camera-port-gets-broadcasts` fails | The switch does not send broadcasts to the laptop or the camera now, and before it did. Choose **Reset network**, and change only the port that is different. |
| `printer-port-gets-broadcasts` passes, another check fails | The setting of the printer's port is right now, but one of the hosts still gets no answer. Something else changed. Choose **Reset network**, and change only that setting. |
| `laptop-reaches-printer` passes, first or second wrong check | The laptop gets a reply just now, because it already knows the printer's hardware address. But the check asked for the printer again, and no answer came. On the switch, run `bridge -d link`, and compare the words under the three ports. One of them is different. |
| First or second wrong check | The question for the printer is a broadcast. On the switch, run `bridge -d link`, and compare the words under the three ports. One of them is different. |
| Later wrong checks | Under eth2, the printer's port, the setting `bcast_flood` is off. So no question gets to the printer. Turn it on with the command in step 3. |

Done: "Lesson 4.3 done. Questions get to the printer again, so everyone can find it."

Answer (shown after three wrong checks):

> The switch sends no broadcasts out of eth2, the printer's port. On the switch:
>
> ```sh
> bridge link set dev eth2 bcast_flood on
> ```

Why this fix step is not the example: the example only listens. Here the learner has to see from what works, and what does
not, which kind of frame is missing.

### Owner decisions for 4.3

1. **A fault in place of counting.** The plan's step was "Count who sees a broadcast". The question before the run asks
   that already, so the fix step has a port that gets no broadcasts. It shows the two halves of the lesson at once: the
   printer's question goes out, the answer comes back, and nobody can ask for the printer.
2. **One new setting.** `bridge -d link` prints about fifteen settings. The lesson explains one, and says that the others can
   wait. The fix step asks only for the one that differs.

---

## 4.4 A loop between two switches

### The example network (scenario `switch-two-cables`, with `second-cable`)

```text
pc-a ──── eth0 switch-1 eth1 ════ eth1 switch-2 eth0 ──── pc-b
10.0.1.10               eth2 ════ eth2               10.0.1.20
```

Picture: yes. The question is about what two cables between the same two switches do, so the learner has to see both.

Text before the choices:

> Two switches, with two cables between them. The second cable is a spare, in case the first one breaks.
>
> pc-a asks once, with ARP, who has 10.0.1.99. No host has this address, so nobody answers. The command shows the
> questions that get to pc-b, and stops after five, if there are that many.

The command, on pc-b, after the page has put both cables back as in the picture, and let pc-a ask once:

```sh
tcpdump -n -c 5 arp
```

### Prediction

**pc-a asked once. How often does pc-b see the question?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | Once | "The switch sees that it is the same question, and passes it on only once." |
| B | Twice: once for each cable | "Each cable brings a copy, and that is all." |
| C (answer) | Again and again | — |

Feedback after the run:

- **A:** Not right. A switch does not remember which frames it has passed on. It sends each copy out of every other port, so the question goes round, and comes past pc-b again and again.
- **B:** Not right. Each cable does bring a copy. But switch-2 then sends each copy back on the other cable, so the question goes round, and comes past pc-b again and again.
- **C:** Right. The two cables make a circle. Each switch sends the question on, back into the circle, so it never ends.
- **No guess:** Answer: C. The two cables make a circle. Each switch sends the question on, back into the circle, so it never ends.

### What happened

Output (verified), without the lines that tcpdump prints at the start and the end:

```text
12:10:15.021500 ARP, Request who-has 10.0.1.99 tell 10.0.1.10, length 28
12:10:15.021599 ARP, Request who-has 10.0.1.99 tell 10.0.1.10, length 28
12:10:15.227100 ARP, Request who-has 10.0.1.99 tell 10.0.1.10, length 28
12:10:15.227200 ARP, Request who-has 10.0.1.99 tell 10.0.1.10, length 28
12:10:15.428400 ARP, Request who-has 10.0.1.99 tell 10.0.1.10, length 28
```

> This is one question, five times. A broadcast goes out of every port except the one where it came in:
>
> 1. switch-1 sends the question out of both cables.
> 2. switch-2 gets two copies. It sends each one to pc-b, and back to switch-1 on the other cable.
> 3. switch-1 does the same again, and so it goes on.
>
> Nothing ends this. An IP packet has a `ttl`, and each router takes one off. A frame has nothing of the kind.
>
> It does more harm than noise. In every round, pc-a's question comes in at another port, so the switches learn the wrong
> port for pc-a, and replies to it get lost. This is called a **broadcast storm**. In a real network it can stop everything
> within seconds. In this lab the two cables are slow on purpose, so that the browser keeps up.
>
> **STP keeps the spare cable without the loop.** With STP, the *Spanning Tree Protocol*, switches send each other small
> messages, and so find out that there are two ways. They close one port. When the cable in use breaks, they open it
> again. On Linux, STP is off at first. This turns it on for the switch br0:
>
> ```sh
> ip link set br0 type bridge stp_state 1
> ```
>
> A closed port has the word `blocking` in the output of `bridge link`, where the others have `forwarding`.
>
> Watch for: STP takes its time, often about 30 seconds. This lab uses shorter times.
>
> Remember: in a loop, a broadcast goes round for ever. STP closes one port, and that ends it.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On pc-a, ping pc-b. Does a reply come?
>
>    ```sh
>    ping -c 3 10.0.1.20
>    ```
>
> 2. Turn STP on. Run this on switch-1, and then on switch-2:
>
>    ```sh
>    ip link set br0 type bridge stp_state 1
>    ```
>
> 3. Wait 15 seconds, and look at both switches. Which port is closed?
>
>    ```sh
>    bridge link
>    ```
>
> 4. On pc-a, ping pc-b again.
> 5. Now let the cable in use break. On switch-1:
>
>    ```sh
>    ip link set eth1 down
>    ```
>
>    Wait 15 seconds, and ping once more. Which way do the frames go now?

For the reviewer: no reply comes in step 1. With STP, eth2 is `blocking` on one of the two switches; which one differs from run to
run. After step 5 it is `forwarding`, and pc-b replies.

### Fix the network and check it (scenario `switch-cable-loop`, fault `cable-in-twice`)

```text
laptop ──── eth0 switch eth2 ──── printer
10.4.4.10        eth1             10.4.4.20
                  │     ┌──┐
                camera  └──┘ a cable with both ends in the switch
                10.4.4.30
```

The picture shows the cable, without the names of its two ports.

> Three hosts on one switch, called office. Somebody has plugged both ends of one cable into this switch. Since then,
> pings get lost.
>
> **Should work:** no broadcast goes round any more, and the hosts get a reply from each other every time.
>
> 1. On the switch, find the two ports of this cable. Look at what stands after the `@`: usually it is a number, because the
>    other end is on another host.
>
>    ```sh
>    bridge link
>    ```
>
> 2. End the loop. There are two ways, and one is enough: turn off one port of that cable, or turn on STP for the switch.
>
>    ```text
>    ip link set INTERFACE down
>    ip link set SWITCH type bridge stp_state 1
>    ```
>
> Then choose **Check**.

The terminal starts on the laptop.

| Check | Must |
|---|---|
| `loop-is-open` | pass: the two ports of the cable do not both pass frames in the same switch. The check waits up to 8 seconds for STP |
| `laptop-reaches-all`, `printer-reaches-all` | pass: each forgets what it knows, asks again, and gets a reply from the other two |
| `stp-is-on`, `laptop-port-works`, `camera-port-works`, `printer-port-works` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `…-port-works` fails for a host | The port of HOST does not pass frames now. The ports of the three hosts are eth0, eth1 and eth2, and they were right. Choose **Reset network**, and turn off only a port of the extra cable. |
| `loop-is-open` passes, another check fails | The loop is gone, but a host still gets no reply from another one. Wait ten seconds, and choose **Check** again. If that does not help, something else changed: choose **Reset network**, and end only the loop. |
| `stp-is-on` passes, `loop-is-open` fails | STP is on, but it has not closed a port yet. Wait ten seconds, and choose **Check** again. |
| `loop-is-open` fails, first or second wrong check | The circle is still closed: both ends of one cable are in the same switch, and both pass frames. On the switch, run `bridge link`. At two ports, the name after the `@` is another port of the same switch. |
| `loop-is-open` fails, later wrong checks | The cable joins eth3 and eth4. Turn off one of them, or turn on STP for the switch office. |

HOST is the first of the laptop, the camera and the printer whose port does not work.

Done: "Lesson 4.4 done. The circle is open, so a broadcast gets to each host once."

Answer (shown after three wrong checks):

> The cable joins eth3 and eth4. Turn off one of them, on the switch:
>
> ```sh
> ip link set eth4 down
> ```
>
> Or turn on STP, which closes one of them:
>
> ```sh
> ip link set office type bridge stp_state 1
> ```

Why this fix step is not the example: here the loop is in one switch, with another name, and the learner has to find the
cable first. The example's commands name br0, eth1 and a second switch.

### Owner decisions for 4.4

1. **The loop is slow on purpose.** A frame waits 0.1 seconds in the cables of the loop, and only three wait at a time. The
   flood then goes on for ever, as a real one does, but the emulator keeps up: see "The flood" under "What I verified". The lesson
   says so.
2. **A shorter STP.** The scenario sets a forward delay of 2 seconds, not 15, a maximum age of 6, not 20, and lets the
   table forget after 10 seconds, not 300. With Linux's own values a port takes 30 seconds to open, and wrong entries from the flood can stay for minutes. The
   lesson says that STP often takes about 30 seconds.
3. **Another loop in the fix step.** The plan had the loop between two switches in both steps. In the fix step both ends of a
   cable are in one switch, which is a common way to make a loop by mistake. So the example's commands do not mend it.
4. **Both ways are right.** The plan names two, and the check takes either.

---

## Chapter 4 task: Bring four hosts together

### The network (scenario `switch-task`, fault `three-faults`)

```text
          ┌─ eth0  laptop   10.4.5.10
          ├─ eth1  printer  10.4.5.20
switch ───┤
          ├─ eth2  camera   10.4.5.30
          └─ eth3  server   10.4.5.40
```

Picture: yes. The learner needs the port of each host. It does not show the extra cable: the learner finds that.

> Four hosts should be together on one switch, called office. Their addresses are right, but three things are wrong on the
> switch: one from each of the lessons 4.1, 4.3 and 4.4.

The terminal starts on the switch. The task has two parts.

**Part 1: let every host reach every other**

> Find the three faults on the switch, and mend them. Your commands from the three lessons are enough.
>
> **Done when:** every host gets a reply from each of the other three, every time.
>
> Where to look: the switch of a port is in 4.1, broadcasts are in 4.3, and loops are in 4.4. Begin with the loop. While a
> broadcast goes round, replies get lost, and you cannot trust a ping.

| Check | Must |
|---|---|
| `loop-is-open` | pass. A cable from office to guests is not a loop, so that is right too |
| `HOST-port-on-office`, `HOST-port-gets-broadcasts` for each host | pass |
| `HOST-reaches-all` for each host | pass: it forgets what it knows, asks again, and gets three replies |
| `stp-is-on` | not needed to pass; it only chooses a hint |

Hints. The second and third are tried for the laptop, the printer, the camera and the server in turn, and HOST stands for the
first that fits:

| Result | Hint |
|---|---|
| `loop-is-open` fails, `stp-is-on` passes | STP is on, but it has not closed a port yet. Wait ten seconds, and choose **Check** again. |
| `loop-is-open` fails | The circle is still closed: both ends of one cable are in the same switch, and both pass frames. On the switch, run `bridge link`, and look for the two ports. Lesson 4.4 has two ways to end a loop. |
| `HOST-port-on-office` fails | The port of HOST is not on the switch office. Lesson 4.1 has the command that moves a port. |
| `HOST-port-gets-broadcasts` fails | The switch sends no broadcasts to the port of HOST, so nobody can ask for it. Lesson 4.3 has the setting. |
| Any other result | The loop is gone, and all four ports are on office and get broadcasts. But one host still gets no reply from another. Wait ten seconds, and choose **Check** again. If that does not help, a port may be off, or have a setting that keeps it from another port. Choose **Reset network**, and mend the three faults again. |

Passed: "Part 1 is done. The loop is gone, and all four hosts are on office and get broadcasts."

Answer (shown after three wrong checks):

> A cable joins eth4 and eth5, the camera's port is on guests, and the server's port gets no broadcasts. On the switch:
>
> ```sh
> ip link set eth5 down
> ip link set eth2 master office
> bridge link set dev eth3 bcast_flood on
> ```

**Part 2: find a setting in the manual**

> Visitors use the laptop and the printer. Both should still reach the server, but not each other. A port has a setting
> for that. You turn it on for both ports, eth0 and eth1:
>
> ```text
> bridge link set dev eth0 SETTING on
> ```
>
> **Which word stands in place of SETTING?**
>
> The answer is in the manual page for `bridge`. Open it, and look at the settings of `bridge link set`:
>
> ```sh
> man bridge
> ```

The learner types one word. The page takes `isolated`, also with `on` after it, in quotation marks, and in a whole command in any
order.

| Typed | Reply |
|---|---|
| `isolated off` | Almost. That is the setting, but it has to be on. |
| `bcast_flood`, `flood`, `mcast_flood` | Not this one. It is about frames that go out of every port. Once the switch knows where the two are, they would still reach each other. |
| `guard`, `root_block` | Not this one. It is about the messages of STP. |
| `learning`, `locked`, `hairpin` | Not this one. Read its entry again: it does not say which other ports a port can reach. |
| Anything else | Not this one. In the manual, look for a setting that says which other ports a port can communicate with. |

Right: "**Right: isolated.** A port with this setting reaches only ports without it. With it on eth0 and eth1, the laptop and
the printer both reach the server, and not each other."

Answer (shown after three wrong tries): "The word is `isolated`."

Done: "Chapter 4 done. You found three faults on one switch, and a setting in the manual."

### Owner decisions for the task

1. **Three faults, one from each lesson.** The plan says "make every pair reach each other". A switch with nothing plugged
   in would need the same command four times. Three faults ask for the whole chapter, and the page tells the learner which
   lessons to use. It also says to begin with the loop, because no ping can be trusted before that.
2. **4.2 has no fault here.** The picture has the ports, so the table is not needed.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `bridge link` | Lists the ports of the switches on this host; with `-d`, their settings too. | `man bridge` | [bridge(8)](https://manpages.debian.org/bookworm/iproute2/bridge.8.en.html) |
| `bridge link set dev INTERFACE SETTING on` | Turns a setting of a port on. | `man bridge` | the same page |
| `bridge fdb show dynamic` | Shows which hardware address the switch has learned at which port. | `man bridge` | the same page |
| `ip link set INTERFACE master SWITCH` | Puts a port in a switch. With `nomaster`, it takes the port out. | `man ip-link` | [ip-link(8)](https://manpages.debian.org/bookworm/iproute2/ip-link.8.en.html) |
| `ip link set SWITCH type bridge stp_state 1` | Turns STP on for a switch. | `man ip-link` | the same page |
| `tcpdump -n -c 2 arp` | Shows two ARP packets. | `man tcpdump` | [tcpdump(8)](https://manpages.debian.org/bookworm/tcpdump/tcpdump.8.en.html) |

The course has all these pages already. In the task, the panel does not name the setting.

---

## The pages

`site/lessons/4-1/` to `4-4/` and `4-task/`, with `site/chapters/switches/`. They follow the text above. Commands with
spaces stand in blocks, as the shared guide asks, so some sentences say "this command". Every network of the chapter is
built in the page; the saved machine starts with chapter 1's. In 4.2 and 4.4 the page itself runs a ping before the command, and the page
says so.

`tests/chapter4-browser.cjs` does each lesson from the guess to the done mark in Chromium, with the real hosts. On each
network to fix it first runs commands of the example, and the first Check still fails. It stops a tcpdump in the middle of the
flood, types right and wrong words in the task, and checks where the home page goes on after chapters 3 and 4.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), built with
`spike/v86/guest/build-min.sh` from this branch and with the scenarios compiled by
`course-and-lab-shared/platform/scenario`. This runs every command below and compares the result:

```sh
node bench/first-network.mjs --steps ./switches-steps.mjs
```

Of 140 steps, 108 say what they expect, and each of those gave it. Each section had a guest of its own. The outputs quoted in the lessons come from this run or an earlier one of the
same commands in the same guest. Times change from run to run, and so do the hardware addresses of the networks to fix.

**The example is not the answer (issue #20).** For 4.1 to 4.4, the steps file runs the example's command and the Try it
commands on every host of the network to fix, and then the checks. They still failed each time. In 4.4 the check of the loop is
the one that tells, because pings get lost by chance there.

- **4.1** The reply has `ttl=64`. The switch has no address that begins with 10. Without its port, pc-b gives no reply, and with it
  it does. Refused: the printer's port on neither switch; the laptop's port on guests.
- **4.2** After one ping the table has pc-a at eth0 and pc-b at eth1, and nothing else. pc-c comes in when it pings. With an empty
  table, pc-c saw the ping for pc-b, so the frame did go out of every port. In the network to fix, the hardware address that the laptop's
  `ip neigh` shows is at eth2 in the table. Accepted: eth2 turned off, or taken out of the switch. Refused: the camera's port
  turned off.
- **4.3** pc-c sees two questions and no reply, and in 9 seconds nothing that is not ARP. pc-b sees the question and its own
  reply. In the network to fix the printer's ping to the laptop works, and after it the laptop's ping works for a while. Accepted: `bcast_flood on`;
  also the port taken out and put in again, because that sets it back. Refused: the laptop's port turned to `off` as well.
- **4.4** One question came past pc-b five times in less than half a second. While it goes round, three pings from pc-a to pc-b got no reply. With STP
  on both switches, eth2 of one of them is `blocking`, no ARP packet comes past any more, and pc-b replies. With eth1 of switch-1 off, eth2
  opens and pc-b replies again, after about 8 seconds. In the network to fix, pings get lost: five of five in one run, two of three in another.
  Accepted: STP; one port of the cable off; one port out of the switch. Refused: the printer's port off.
- **Task** All four hosts miss somebody at first. With only the loop gone, they still do. Accepted: the three commands of the
  answer; also the extra cable from office to guests, which is no loop. Refused: both its ends on guests. With `isolated on` for eth0 and eth1, the laptop and the printer reach the server and not each other.

**The flood.** A loop without a limit goes round as fast as the emulator can: 72 frames came in 4 milliseconds. The machine still
answered, but this would keep a phone busy all the time. With the slow cables, and after twelve different questions at once, the
page's main thread was at 30 % of one processor core of this computer, against 15 % with the hosts idle (measured with a flood five to ten times bigger than the final one).
With the browser slowed to a quarter and to a sixth of its speed, the final flood filled the processor, and the
machine still answered a command within 0.2 seconds. These figures, and the 8 seconds above, are from runs of their own, not from the steps file. **Stop** ended a tcpdump without `-c` at once.

**Found in the guest, and mended in the scenarios.** STP's messages got lost in the flood's queue, so they do not wait in it. The
networks outside the hosts sent IPv6 messages of their own, and the switches learned addresses from them; `init-min` turns
that off for those networks only, and the hosts keep IPv6 as before. After STP had closed a port, the tables kept wrong entries for minutes. Each
cable is a bridge of its own outside the hosts, and it learned addresses as well, so after a flood it could swallow a frame. `lab-up` now
gives these bridges no memory, as a cable has none.

**In the guest.** One kernel module is new, `sch_prio`. No Debian package was added, and the versions are the same as in
`packages.txt`. The seven new networks are in `scenarios/`. The steps of chapters 1 to 3
still gave what they gave, on a build of the same day. After it, only the memory of chapter 4's cables in `lab-up` changed, and
checks of chapter 4.

**The manual pages.** Read in the course's own set: `isolated` in bridge(8), "able to communicate with non-isolated ports only".

**Not verified**

- Real switches. Their STP and their settings have other commands.
- The links to manpages.debian.org: this session's network does not allow that host.
- Nothing was run on a real phone. No learner has tried the text.
