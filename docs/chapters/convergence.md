# Chapter 21: Failure and convergence

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 18](bgp-sessions.md). The networks are scenarios in the shared format, in `scenarios/fail-*` and `scenarios/gateway-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** `ip addr` (1.1), ping and its summary (1.2), interfaces that are up or off (1.3, 1.4), `ping -q` and reading a manual page (2.1), hardware addresses, `tcpdump -n -c` and `ip neigh` (2.2, 2.3), a host that answers for its address (2.3, 2.4), a switch (4.1), a gateway and `ip route` (5.1, 5.2), `traceroute` with `-n`, `-q 1` and `-w 1` (5.3), a route back, with `ping -c 3 -W 1` (5.5), `ip route del` (6.1), `metric` (6.2), `cat FILE`, `sed -i s/OLD/NEW/ FILE` and `pkill PROGRAM` (8.2), address translation (9.1). From chapter 17: a group and multicast, `bird`, `pgrep -a bird` (17.1), `birdc`, `birdc configure`, *Reconfigured* and *syntax error*, `proto bird` and `metric 32` (17.2), hello and dead time (17.2, 17.4). From chapter 18: AS numbers, sessions, `birdc show protocols`, *Established* and the messages (18.1, 18.2). From chapter 19: a file for each neighbour, such as `/etc/bird/r2.conf`, and that a router keeps the second way (19.2).

Chapters 12 to 16 and 20 are not needed.

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 21.1 The link goes off while the pc pings | Yes, 3 choices | With a second way nothing is lost, or the pings go on along the old way | One router has a typed route over the link that is off, and it wins over BIRD's |
| 21.2 Both ends of the link stay up | Yes, 3 choices | A router notices every failure at once, or never notices this one | The routers wait 90 seconds before they give each other up |
| 21.3 Five packets a second | Yes, 3 choices | The hold time still decides, or a fast watcher loses nothing | Only one of the two routers uses BFD |
| 21.4 One gateway address, two routers | Yes, 3 choices | The gateway is one router, and gone with it, or both routers answer all the time | The two routers are in different groups, so both hold the address |
| Chapter 21 task | No (checked task) | — | A typed route, BFD off on one router and slow on the other, and a second way that is not ready |

Commands this chapter teaches, in order: `ping -i SECONDS` (21.1), `birdc show protocols NAME` (21.1), `birdc show bfd sessions` (21.3), `keepalived` (21.4).
New words: **convergence** (21.1), **hold time** and *keepalive* (21.2), **BFD** (21.3), **VRRP** and **virtual router ID** (21.4). In the files for BIRD: `hold time` (21.2), `bfd on`, `interval` and `multiplier` (21.3). In the file for keepalived: `vrrp_instance`, `interface`, `virtual_router_id`, `priority`, `advert_int` and `virtual_ipaddress` (21.4).
New messages: *BGP Error: Hold timer expired* (21.2) and *Error: BFD session down* (21.3). In tcpdump: `VRRPv2, Advertisement`, `vrid`, `prio`, `authtype none` and `intvl` (21.4). In `ip addr`: `secondary` (21.4). The option of the task's manual question is `-O` of ping.

Each lesson's idea in one sentence:

- **21.1** A router that sees its own link go off changes to its next best way in a fraction of a second.
- **21.2** When a link looks fine and nothing gets through, only a timer notices, and packets are lost until it runs out.
- **21.3** With BFD, two routers listen for each other many times a second, so they notice in less than a second.
- **21.4** With VRRP, two routers share one gateway address: one holds it, and the other takes it over when it hears nothing more from the first one.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

---

## 21.1 The link goes off while the pc pings

### The example network (scenario `fail-link-off`, no fault)

```text
pc ───── r1 ───────────────── r2 ───── server
10.0.1.10  \ 10.0.12.1 10.0.12.2 /    10.0.2.10
            \                   /
             └────── r3 ───────┘
               10.0.13.3  10.0.23.3
```

Picture: yes. The learner sees both ways.

Text before the choices:

> From the pc to the server there are two ways: a short one over the link between r1 and r2, and a longer one through r3. The three routers speak BGP. All their sessions are *Established*, and the packets take the short way.
>
> The pc sends 500 pings, fifty in a second. Three seconds after the first one, somebody turns the link between r1 and r2 off: first at r1, and 0.2 seconds later at r2.
>
> With `-i` and 0.02, ping waits only 0.02 seconds between two pings. The option `-q` leaves out the line for each reply.

The command, on the pc:

```sh
ping -q -i 0.02 -c 500 10.0.2.10
```

### Prediction

**How many of the 500 pings get no reply?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | None of them | "There is a second way, so nothing gets lost." |
| B (answer) | Some, but fewer than 50 | — |
| C | About 350, all after the link goes off | "The pings go on along the way that they have." |

Feedback after the run:

- **A:** Not right. The second way is ready. But each router first has to notice that the link is off, and change its routes. The pings and replies that are on the way in this short time are lost.
- **B:** Right. Each router notices at once when its own end is off, and changes to the way through r3. Only the pings and replies that are on the way in this short time are lost.
- **C:** Not right. Each router notices at once when its own end is off, and changes to the way through r3 while the pings go on. Only the pings and replies that are on the way in this short time are lost.
- **No guess:** Answer: B. Each router notices at once when its own end is off, and changes to the way through r3. Only the pings and replies that are on the way in this short time are lost.

### What happened

Output (verified; the number of lost pings changes):

```text
PING 10.0.2.10 (10.0.2.10) 56(84) bytes of data.

--- 10.0.2.10 ping statistics ---
500 packets transmitted, 492 received, 1.6% packet loss, time 10679ms
rtt min/avg/max/mdev = 1.299/2.385/22.800/1.811 ms
```

> The numbers in your output are a little different. Each lost ping stands for 0.02 seconds. Take the number of *received* pings away from 500, and multiply by 0.02. In the run above, 8 pings are missing. That is 0.16 seconds, so about 0.2 seconds without a connection.
>
> On a slow computer, two more words can stand in the output. *+1 errors* means that a router sent an error message in place of a reply. *pipe 2* means that two pings were on the way at the same time.
>
> **What the routers did in this time:**
>
> 1. r1's end of the link went off first. Linux on r1 told BIRD so. BIRD ended the session with r2, and threw away every route that it had from r2.
> 2. For the network of the server, BIRD on r1 had a second route all the time: the one from r3. It gave this one to Linux. From now on, the pings got to the server again.
> 3. For about 0.2 seconds more, r2's end was up. r2 had not noticed anything, and sent the replies over the dead link. They were lost.
> 4. Then r2's end went off, and r2 changed over in the same way.
>
> So for a short time the two routers did not agree. The time until all routers have ways again that fit together is called **convergence**. When it is over, the network has *converged*.
>
> **In this lab,** a small program turns the link off when the pc sends pings as fast as this. It turns the link on again after 25 seconds. So count to forty before you run the command again. While the link is off, no ping gets lost: the packets take the other way already.
>
> Watch for: the second way has to be ready before the first one fails. While all is well, nobody notices that it is not.
>
> Remember: when a router sees its own link go off, it changes to its next best way in a fraction of a second.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Ping again from the pc. Within ten seconds after that, ask r1 for its session with r2. With a name at the end, BIRD shows only this one:
>
>    ```sh
>    ping -q -i 0.02 -c 500 10.0.2.10
>    ```
>
>    ```sh
>    birdc show protocols r2
>    ```
>
>    While the link is off, the state is *Idle*, and the message is *Error: Neighbor lost*.
>
> 2. Right after step 1, trace the way from the pc. Trace it once more half a minute later:
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.0.2.10
>    ```
>
> 3. Ping only ten times a second. How many pings does the same failure cost now?
>
>    ```sh
>    ping -q -i 0.1 -c 100 10.0.2.10
>    ```
>
>    The failure is as long as before, but each lost ping stands for 0.1 seconds. So it is only a few pings. The number of lost pings says nothing without the time between them.

For the reviewer: in 2 the way goes through 10.0.13.3 and 10.0.23.2, and later through 10.0.12.2 again.

### Fix the network and check it (scenario `fail-typed-route`, fault `typed-route`)

```text
pc ───── r1 ─ ✕ ───────────── r2 ───── server
10.7.1.10  \ 10.7.12.1 10.7.12.2 /    10.7.2.10
            \                   /
             └────── r3 ───────┘
               10.7.13.3  10.7.23.3
```

> Somebody is working on r1, and has turned off eth1, its link to r2. It stays off until tonight. That should be no problem: the way through r3 works, and BIRD on every router knows it. But the pc gets no reply from the server.
>
> **Should work:** the pc gets a reply from 10.7.2.10 while the link is off, and the routers use the ways that BIRD has found.
>
> 1. On the pc, ping the server:
>
>    ```sh
>    ping -c 3 -W 1 10.7.2.10
>    ```
>
> 2. A ping needs a way there and a way back. On r1 and on r2, look for the route to the network at the other side:
>
>    ```sh
>    ip route
>    ```
>
> 3. One router has two routes to the same network. Which one did BIRD put there, and which one did a person type? Delete the one that is wrong:
>
>    ```text
>    ip route del NETWORK via ADDRESS
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `pc-reaches-server`, `r2-has-no-typed-route` | pass |
| `r2-has-the-route-of-bird`, `link12-is-off`, `nobody-typed-a-route-on-r1` | pass (they were right) |
| `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `link12-is-off` fails | The link between r1 and r2 is on. Somebody is working on it, so it has to stay off until tonight. On r1, turn eth1 off again, and look at the routes. |
| `r1-runs-bird`, `r2-runs-bird` or `r3-runs-bird` fails | BIRD does not run on every router any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. Then count to ten, and choose **Check** again. |
| `nobody-typed-a-route-on-r1` fails | r1 has a route that somebody typed, and at first it had none. Choose **Reset network**, and look for the wrong route on the other routers. |
| `r2-has-the-route-of-bird` fails | r2 does not have BIRD's route to the network of the pc any more, and this one was right. Choose **Reset network**, and delete the other one. |
| `r2-has-no-typed-route` passes | r2 uses only BIRD's routes now. The routers may need a moment. Choose **Check** again. If that does not help, choose **Reset network**. |
| `pc-reaches-server` passes | The pc gets a reply now. But r2 still has a route that somebody typed, and it stays when the network changes the next time. Delete it: BIRD has a route of its own. |
| Any other result, first or second wrong check | r1 sends to r3, so the pings get to the server. Look at the way back. The replies come to r2 first. Which route does r2 take for 10.7.1.0/24? A route without a *metric* wins over one with a metric. |
| Any other result, later wrong checks | On r2, one route for 10.7.1.0/24 leads to 10.7.12.1, over the link that is off. It does not say *proto bird*, so a person typed it. |

Done: "Lesson 21.1 done. r2 uses the route from BIRD, and the replies come back through r3."

Answer (shown after three wrong checks):

> r2 has a typed route over the link that is off, and it wins over the one from BIRD. On r2:
>
> ```sh
> ip route del 10.7.1.0/24 via 10.7.12.1
> ```

Why this fix step is not the example: in the example every route comes from BIRD, and none of its commands changes one.

### Decisions for 21.1

1. **The title** says what happens to the link, and not how long it takes. The plan's "Cutting a link" said the same, but not that packets are on the way.
2. **BGP, and not OSPF.** BIRD works out the routes of OSPF only once a second, so the measurement would be about BIRD's clock. A BGP router keeps the second route in its list, and changes at once.
3. **Three routers in a triangle.** Each side has its second way ready, and there is nothing else to look at. All lessons with BIRD in this chapter use it.
4. **A program of the scenario turns the link off,** because the terminal runs one command at a time. It counts from the first ping, so the example can run again. A few single pings start nothing. A network to fix can be pinged with `ping -c 3` without a surprise.
5. **The two ends go off 0.2 seconds apart.** When both went off together, the routers were so quick that only one to three of 500 pings were lost, and a run with none would make choice A right. Two people at two routers are not faster, and the lesson can show what it means that one router has changed over and the other one has not.
6. **The plan's fix step, "Predict the path afterwards",** is step 2 of Try it. The fix step is the other half of the idea: a typed route does not change over.
7. **r2 does not see that the link is off,** because every link of a scenario is a small switch of its own. So the typed route stays, as it would with a real switch between the routers.

---

## 21.2 Both ends of the link stay up

### The example network (scenario `fail-silent-link`, no fault)

```text
pc ───── r1 ───── switch ───── r2 ───── server
10.0.1.10  \ 10.0.12.1  10.0.12.2 /    10.0.2.10
            \                    /
             └─────── r3 ───────┘
                10.0.13.3  10.0.23.3
```

Picture: yes. The switch is the new thing in it.

Text before the choices:

> The network is the one of 21.1, but there is a **switch** between r1 and r2 now. The way through r3 is ready, as before.
>
> The pc sends 150 pings, ten in a second. Three seconds after the first one, the switch breaks: it passes nothing on any more. But it does not lose its power. So eth1 of r1 and eth1 of r2 stay up all the time.

The command, on the pc:

```sh
ping -q -i 0.1 -c 150 10.0.2.10
```

### Prediction

**How many of the 150 pings get no reply?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | Fewer than 10 | "The routers notice at once, as in 21.1." |
| B (answer) | Between 40 and 100 | — |
| C | About 120, all after the switch breaks | "The interfaces are up, so the routers never notice." |

Feedback after the run:

- **A:** Not right. No interface goes off, so nothing tells the routers at once. Each one only hears nothing more from the other, and waits some seconds before it gives the other one up.
- **B:** Right. No interface goes off, so nothing tells the routers at once. Each one only hears nothing more from the other, and waits some seconds before it gives the other one up.
- **C:** Not right. The interfaces stay up, but the routers do notice: each one hears nothing more from the other. After nine seconds at most it gives the other one up, and changes to the way through r3.
- **No guess:** Answer: B. No interface goes off, so nothing tells the routers at once. Each one only hears nothing more from the other, and waits some seconds before it gives the other one up.

### What happened

Output (verified; the number of lost pings changes):

```text
PING 10.0.2.10 (10.0.2.10) 56(84) bytes of data.

--- 10.0.2.10 ping statistics ---
150 packets transmitted, 78 received, 48% packet loss, time 15345ms
rtt min/avg/max/mdev = 1.250/3.306/13.901/2.699 ms
```

> Each lost ping stands for 0.1 seconds. Here 72 are missing, so this failure took 7.2 seconds, and the one in 21.1 took a fraction of a second.
>
> **How the routers noticed.** Two routers with a BGP session send each other a short message every few seconds, even when there is no news: a *keepalive*. Each router has a clock that runs down, and every message sets it back to the start. This time is the **hold time**. When the clock runs out, the router ends the session, and all routes from this neighbour are gone.
>
> On r1, the hold time is the fourth line of the file about r2:
>
> ```sh
> cat /etc/bird/r2.conf
> ```
>
> ```text
> local as 65001;
> neighbor 10.0.12.2 as 65002;
> ipv4 { import all; export all; };
> hold time 9;
> ```
>
> A keepalive goes out about three times in each hold time, so here about every three seconds. When the switch broke, the last one was up to three seconds old. BIRD also makes each wait a little shorter, by chance, so that not all routers send at the same moment. So each clock ran out four to nine seconds later. The pings got through again when both routers had noticed.
>
> OSPF does the same with other names: the *hello* and the *dead time* of 17.2 and 17.4.
>
> **After the failure,** r1 says why the session ended:
>
> ```sh
> birdc show protocols r2
> ```
>
> ```text
> BIRD 2.0.12 ready.
> Name       Proto      Table      State  Since         Info
> r2         BGP        ---        start  09:21:53.563  Connect       BGP Error: Hold timer expired
> ```
>
> The word after the time can also be *Active* or *Idle*, because r1 tries again and again.
>
> **Two rules about the hold time.** The shortest one that BGP allows is 3 seconds. And when two neighbours have different ones, both use the shorter one.
>
> Watch for: nine seconds is short. Without this line in the file, BIRD waits up to four minutes, and many routers wait for one and a half or three minutes.
>
> Remember: when a link looks fine and nothing gets through, only a clock notices, and packets are lost until it runs out.

### Try it (optional)

> The lesson is done when you mend the network in the last step. In this lab the switch works again 25 seconds after it broke. So count to forty before you ping again.
>
> 1. Ping again from the pc. Within ten seconds after that, look at the session on r1:
>
>    ```sh
>    ping -q -i 0.1 -c 150 10.0.2.10
>    ```
>
>    ```sh
>    birdc show protocols r2
>    ```
>
> 2. Stay on r1. What does Linux say about eth1 while the switch is still broken?
>
>    ```sh
>    ip addr show dev eth1
>    ```
>
> 3. Count to forty. On r1, is the session back?
>
>    ```sh
>    birdc show protocols r2
>    ```

For the reviewer: in 2 the state is UP, as always. In 3 the session is *Established* again.

### Fix the network and check it (scenario `fail-long-timer`, fault `long-timer`)

```text
pc ───── r1 ───── switch ───── r2 ───── server
10.7.1.10  \ 10.7.12.1  10.7.12.2 /    10.7.2.10
            \                    /
             └─────── r3 ───────┘
                10.7.13.3  10.7.23.3
```

> The switch between r1 and r2 is old. Last week it broke for a minute, and in all this time the pc got no reply from the server. The way through r3 was there, but r1 and r2 did not use it. Until the new switch comes, they should notice sooner.
>
> **Should work:** r1 and r2 give each other up after nine seconds without a message, or sooner.
>
> 1. On r1 and on r2, read the file about the other one:
>
>    ```sh
>    cat /etc/bird/r2.conf
>    ```
>
>    ```sh
>    cat /etc/bird/r1.conf
>    ```
>
> 2. Change the time that is too long, and let BIRD read the file again. NAME is the neighbour:
>
>    ```text
>    sed -i s/OLD/NEW/ /etc/bird/NAME.conf
>    birdc configure
>    ```
>
>    BIRD ends the session, and starts it again with the new time. Count to five.
>
> 3. Test it. The switch breaks in this network too, three seconds after the pc begins to ping like this:
>
>    ```sh
>    ping -q -i 0.1 -c 150 10.7.2.10
>    ```
>
>    The switch works again 25 seconds after it broke. Until then, the session may be down.
>
> Then choose **Check**. If the switch has just broken, the check waits until it works again.

The terminal starts on r1.

| Check | Must |
|---|---|
| `r1-gives-up-in-time`, `pc-reaches-server` | pass |
| `r1-knows-two-ways`, `nobody-typed-a-route-on-r1`, `nobody-typed-a-route-on-r2` | pass (they were right) |
| `r1-file-has-a-short-time`, `r2-file-has-a-short-time`, `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-bird`, `r2-runs-bird` or `r3-runs-bird` fails | BIRD does not run on every router any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints an error with the name of a file, there is a mistake in this file, so choose **Reset network**. |
| `nobody-typed-a-route-on-r1` or `nobody-typed-a-route-on-r2` fails | A router has a route that somebody typed. It would stay when the switch breaks. Choose **Reset network**, and change only a time. |
| `r1-gives-up-in-time` passes | The hold time is short enough now. But a session of r1 is not up yet, or another line of a file has changed. Count to ten, and choose **Check** again. If that does not help, choose **Reset network**, and change only the time. |
| `r1-file-has-a-short-time` or `r2-file-has-a-short-time` passes | A file has a short time now. But BIRD reads it only when you tell it to. On the router with the changed file, run this: `birdc configure`. If you have done that, count to ten and choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result, first or second wrong check | How long does r1 wait before it gives r2 up? It stands in the last line of the file about r2. It should be 9 or less, and BGP does not allow less than 3. |
| Any other result, later wrong checks | Both files had a hold time of 90 seconds at the start. The two routers use the shorter one of their times, so a 9 in one of the files is enough. |

Done: "Lesson 21.2 done. When the switch breaks, r1 and r2 notice after nine seconds at most, and not after ninety."

Answer (shown after three wrong checks):

> r1 and r2 wait 90 seconds. On r1:
>
> ```sh
> sed -i s/90/9/ /etc/bird/r2.conf
> birdc configure
> ```
>
> The routers use the shorter one of their two times. So this is enough. It is still a good idea to change the file on r2 too, so that both say the same.

Why this fix step is not the example: the example's file has the right time already, and none of its commands changes a file.

### Decisions for 21.2

1. **The title.** The plan's "A silent failure" says that nobody is told, which is half of the answer. The new one says what the learner can see.
2. **A real switch in the picture.** The learner knows switches from chapter 4. A rule on a router that drops packets would do the same, but the picture would hide it.
3. **The right choice is a wide range,** because the number depends on when the last keepalive came, on the part that BIRD takes off each wait by chance, and on the speed of the computer. It can be from about 40 to about 90 pings.
4. **One of the two files is enough.** It follows from the rule about the shorter time, and the check asks BIRD which time is in use.
5. **`birdc show protocols all NAME`** shows how much of the hold time is left. It prints about forty lines, with many words that no lesson needs, so the page does not use it. The check does.
6. **Shorter than 9 is right as well,** down to 3. BIRD refuses less.

---

## 21.3 Five packets a second

### The example network (scenario `fail-bfd`, no fault)

```text
pc ───── r1 ───── switch ───── r2 ───── server
10.0.1.10  \ 10.0.12.1  10.0.12.2 /    10.0.2.10
            \                    /
             └─────── r3 ───────┘
                10.0.13.3  10.0.23.3
```

Picture: yes. It is that of 21.2, with the word *BFD* at the short way.

Text before the choices:

> This is the network of 21.2, with the same switch between r1 and r2. BGP has the same hold time of nine seconds.
>
> But r1 and r2 also speak **BFD** now. With it, they do only one thing: each sends the other one a tiny packet, five times a second, to say that it is still there.
>
> The pc sends 150 pings, ten in a second. Three seconds after the first one, the switch breaks again. The interfaces stay up.

The command, on the pc:

```sh
ping -q -i 0.1 -c 150 10.0.2.10
```

### Prediction

**How many of the 150 pings get no reply?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | None of them | "With so many packets, the routers notice before a ping is lost." |
| B (answer) | Some, but fewer than 30 | — |
| C | Between 40 and 100, as in 21.2 | "The routes come from BGP, so its hold time decides." |

Feedback after the run:

- **A:** Not right. BFD is quick, but it cannot know at once. It waits until three packets in a row are missing, and in this time pings are lost too.
- **B:** Right. When three packets in a row are missing, BFD tells BGP, and BGP ends the session at once. It does not wait for the hold time.
- **C:** Not right. BGP does not wait for its hold time here. When three packets in a row are missing, BFD tells BGP, and BGP ends the session at once.
- **No guess:** Answer: B. When three packets in a row are missing, BFD tells BGP, and BGP ends the session at once. It does not wait for the hold time.

### What happened

Output (verified; the number of lost pings changes):

```text
PING 10.0.2.10 (10.0.2.10) 56(84) bytes of data.

--- 10.0.2.10 ping statistics ---
150 packets transmitted, 146 received, 2.66667% packet loss, time 15175ms
rtt min/avg/max/mdev = 1.150/3.349/21.000/3.539 ms
```

> This time 4 pings are missing, so the failure took about 0.4 seconds. The switch is the same, and the hold time too.
>
> **BFD is short for** *bidirectional forwarding detection*: it finds out whether packets get through in both directions. It knows no routes. It only tells the program that asked for it, here BGP: this neighbour is gone.
>
> **To see it,** ask BIRD on r1:
>
> ```sh
> birdc show bfd sessions
> ```
>
> ```text
> BIRD 2.0.12 ready.
> bfd1:
> IP address                Interface  State      Since         Interval  Timeout
> 10.0.12.2                 eth1       Up         09:33:45.001    0.200    0.600
> ```
>
> The table is wide, so on a phone the terminal breaks its lines. The values still come in the order of the columns.
>
> | Column | Meaning |
> |---|---|
> | `IP address`, `Interface` | The neighbour, and where it is. |
> | `State` | *Up*: each one hears the other. *Down*: it hears nothing. *Init*: it hears the other one, and is not sure yet that the other one hears it too. |
> | `Since` | The time of the last change. |
> | `Interval` | The time between two packets, in seconds. |
> | `Timeout` | After this time without a packet, the neighbour is gone. |
>
> While a session is *Down*, a router sends only one packet a second, and the timeout is 0.000. That is normal, and nobody has to change it. In the second line, *bfd1* is BIRD's name for its BFD part.
>
> **Two files make this work.** The times are in a file for BFD, on both routers:
>
> ```sh
> cat /etc/bird/bfd.conf
> ```
>
> ```text
> interface "eth1" { interval 200 ms; multiplier 3; };
> ```
>
> | Words | Meaning |
> |---|---|
> | `interval 200 ms` | Send a packet every 200 milliseconds, which is 0.2 seconds. |
> | `multiplier 3` | Three missing packets in a row are too many. So the timeout is 0.6 seconds. |
>
> The timeout counts from the last packet that came. That was up to 0.2 seconds before the switch broke. So the routers noticed 0.4 to 0.6 seconds after it broke, and in the run above 4 pings were lost.
>
> The file about r2 has a new last line, *bfd on;*. With it, the BGP session asks BFD to watch this neighbour. r2 has the same line in its file about r1.
>
> **After the failure,** r1 has another message for its session with r2 than in 21.2. It is *Error: BFD session down*.
>
> Watch for: shorter is not always better. With 50 milliseconds, the timeout is 0.15 seconds. A busy router can be late by so much, and then its neighbour gives up a link that is fine.
>
> Remember: BFD sends many small packets a second, so two routers notice in less than a second that a link is silent.

### Try it (optional)

> The lesson is done when you mend the network in the last step. In this lab the switch works again 25 seconds after it broke. So count to forty before you ping again.
>
> 1. On r1, watch four packets of BFD. The word `udp` leaves out packets of other kinds. Compare their times:
>
>    ```sh
>    tcpdump -n -i eth1 -c 4 udp
>    ```
>
>    *BFDv1, Control* is the name of these packets, and *State Up* says that the sender hears the other one. You can pass over the rest.
>
> 2. Ping from the pc again. Within ten seconds after that, look at both on r1:
>
>    ```sh
>    ping -q -i 0.1 -c 150 10.0.2.10
>    ```
>
>    ```sh
>    birdc show bfd sessions
>    ```
>
>    ```sh
>    birdc show protocols r2
>    ```
>
> 3. Count to forty. On r1, is BFD *Up* again?
>
>    ```sh
>    birdc show bfd sessions
>    ```

For the reviewer: in 1 each router sends a packet about every 0.2 seconds, so four packets come in less than half a second. BFD varies the time a little on purpose. In 2 the state is *Down*, with a timeout of 0.000. In 3 it is *Up*.

### Fix the network and check it (scenario `fail-bfd-unheard`, fault `one-side`)

```text
pc ───── r1 ───── switch ───── r2 ───── server
10.7.1.10  \ 10.7.12.1  10.7.12.2 /    10.7.2.10
            \                    /
             └─────── r3 ───────┘
                10.7.13.3  10.7.23.3
```

> Since yesterday, BFD should watch the way between r1 and r2. BIRD has the settings for it on both routers. But today the switch broke again, and it took several seconds until the pc got replies again.
>
> **Should work:** r1 and r2 hear each other over BFD, and notice within a second when the switch breaks. All times stay as they are.
>
> 1. On both routers, look at BFD. Who hears whom?
>
>    ```sh
>    birdc show bfd sessions
>    ```
>
> 2. On both, read the file about the other one, and compare the two:
>
>    ```sh
>    cat /etc/bird/r2.conf
>    ```
>
>    ```sh
>    cat /etc/bird/r1.conf
>    ```
>
> 3. Change the word that is wrong, and let BIRD read the file again. NAME is the neighbour:
>
>    ```text
>    sed -i s/OLD/NEW/ /etc/bird/NAME.conf
>    birdc configure
>    ```
>
> 4. Count to five, and test it. The switch breaks in this network too:
>
>    ```sh
>    ping -q -i 0.1 -c 150 10.7.2.10
>    ```
>
>    The switch works again 25 seconds after it broke. Until then, both routers say *Down*.
>
> Then choose **Check**. If the switch has just broken, the check waits until it works again.

The terminal starts on r1.

| Check | Must |
|---|---|
| `r1-hears-its-neighbour`, `r2-hears-its-neighbour`, `pc-reaches-server` | pass |
| `r1-keeps-its-times`, `r2-keeps-its-times`, `nobody-typed-a-route-on-r1`, `nobody-typed-a-route-on-r2` | pass (they were right) |
| `r1-asks-for-bfd`, `r2-asks-for-bfd`, `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-bird`, `r2-runs-bird` or `r3-runs-bird` fails | BIRD does not run on every router any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints an error with the name of a file, there is a mistake in this file, so choose **Reset network**. |
| `nobody-typed-a-route-on-r1` or `nobody-typed-a-route-on-r2` fails | A router has a route that somebody typed. It would stay when the switch breaks. Choose **Reset network**, and change only what BIRD does. |
| `r1-keeps-its-times` or `r2-keeps-its-times` fails | A time has changed, and all of them were right. A shorter hold time helps a little, but BGP allows no less than 3 seconds. Choose **Reset network**, and look for a word that is not the same on both routers. |
| `r1-asks-for-bfd` fails | On r1, BFD is off for the session with r2, and it was on before. Both routers need it. Choose **Reset network**, and change only the file on the other router. |
| `r2-asks-for-bfd` passes | Both files say *bfd on* now. But BIRD reads a file only when you tell it to. On r2, run this: `birdc configure`. If you have done that, count to ten and choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result, first or second wrong check | r1 sends BFD packets to r2, and hears nothing. r2 has no BFD session at all. Who should ask for it on r2? Compare the last line of the two files. |
| Any other result, later wrong checks | At the start, the file about r1 on r2 said *bfd off*. The session on r2 does not ask for BFD, so r2 does not answer the packets of r1. |

Done: "Lesson 21.3 done. r1 and r2 hear each other five times a second, and notice within a second when the switch breaks."

Answer (shown after three wrong checks):

> BFD is off on r2 for the session with r1. On r2:
>
> ```sh
> sed -i s/off/on/ /etc/bird/r1.conf
> birdc configure
> ```

Why this fix step is not the example: in the example both files say *bfd on*, and none of its commands changes a file.

### Decisions for 21.3

1. **The title.** The plan's "Faster detection" is the answer.
2. **200 milliseconds.** That was the shortest interval that stayed up in the browser at a quarter of its speed: see "What I verified". It is also a value that people use on real links.
3. **BFD for BGP only.** It works for OSPF in the same way, and the fix step would be the same.
4. **What a session does when only one side uses BFD:** nothing. The BGP session stays up, and nobody is warned. So the fault is one that people find on the day of the failure.
5. **The three missing packets** are not in the text before the choices, because they are the reason for the answer.

---

## 21.4 One gateway address, two routers

### The example network (scenario `gateway-shared`, no fault)

```text
             ┌── r1  10.0.1.2 ──┐
pc ── office ┤                  ├── internet ── server
10.0.1.10    └── r2  10.0.1.3 ──┘              10.0.2.10
gateway 10.0.1.1
```

Picture: yes. The learner sees that no router has the gateway's address as its own.

Text before the choices:

> The pc has one gateway: 10.0.1.1. Two routers in the office can lead to the internet: r1 with the address 10.0.1.2, and r2 with 10.0.1.3. A program called `keepalived` runs on both. r1 also has the address 10.0.1.1, and the packets of the pc go through r1.
>
> The pc sends 100 pings to a server on the internet, ten in a second. Three seconds after the first one, somebody switches r1 off. Nobody changes anything on the pc.

The command, on the pc:

```sh
ping -q -i 0.1 -c 100 10.0.2.10
```

### Prediction

**How many of the 100 pings get no reply?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | None of them | "Both routers are there all the time, so the other one just goes on." |
| B (answer) | Between 25 and 50 | — |
| C | About 70, all after r1 is off | "The pc has one gateway, and this gateway is gone." |

Feedback after the run:

- **A:** Not right. Only one router has the address 10.0.1.1 at a time. r2 waits for more than three seconds before it is sure that r1 is gone. Then it takes the address.
- **B:** Right. r2 hears nothing more from r1. After a little more than three seconds it takes the address 10.0.1.1 itself, and the packets of the pc go through r2.
- **C:** Not right. The gateway of the pc is an address, and not a router. r2 hears nothing more from r1. After a little more than three seconds it takes the address 10.0.1.1 itself.
- **No guess:** Answer: B. r2 hears nothing more from r1. After a little more than three seconds it takes the address 10.0.1.1 itself, and the packets of the pc go through r2.

### What happened

Output (verified; the number of lost pings changes):

```text
PING 10.0.2.10 (10.0.2.10) 56(84) bytes of data.

--- 10.0.2.10 ping statistics ---
100 packets transmitted, 66 received, 34% packet loss, time 10144ms
rtt min/avg/max/mdev = 1.151/3.039/13.950/2.505 ms
```

> Here 34 pings are missing, so it took 3.4 seconds. r1 is off, and the pc still sends to 10.0.1.1. But this address is on r2 now. While r1 is off, eth0 of r2 has two addresses:
>
> ```sh
> ip addr show dev eth0
> ```
>
> ```text
>     inet 10.0.1.3/24 scope global eth0
>        valid_lft forever preferred_lft forever
>     inet 10.0.1.1/24 scope global secondary eth0
>        valid_lft forever preferred_lft forever
> ```
>
> The word *secondary* means that it is not the first address in this network on this interface.
>
> **How the two routers agree.** They speak **VRRP**, short for *virtual router redundancy protocol*:
>
> 1. The router that has the address says so once a second. It sends this to a group, 224.0.0.18, and the other router listens.
> 2. When the other router hears nothing for a little more than three seconds, it puts the address on its own interface.
> 3. Then it tells the whole network, with an ARP message that nobody asked for: 10.0.1.1 is at my hardware address now. So the pc sends its next packets to r2.
>
> **The program keepalived** speaks VRRP on Linux. This is its file on r1:
>
> ```sh
> cat /etc/keepalived/keepalived.conf
> ```
>
> ```text
> vrrp_instance office {
>   interface eth0
>   virtual_router_id 1
>   priority 200
>   advert_int 1
>   virtual_ipaddress {
>     10.0.1.1/24
>   }
> }
> ```
>
> | Words | Meaning |
> |---|---|
> | `vrrp_instance office` | Here begins one shared address. The name *office* is only for people. |
> | `interface eth0` | Where the routers hear each other. |
> | `virtual_router_id 1` | The number of the group of routers that share this address. It has to be the same on all of them. |
> | `priority 200` | The router with the highest number gets the address. r2 has 100. |
> | `advert_int 1` | Say every second who has the address. |
> | `virtual_ipaddress` | The address that they share. |
>
> **When r1 comes back,** it has the higher priority, so it takes the address again, and r2 removes it. This costs no ping, or only a few.
>
> **In this lab,** a small program turns off both links of r1, and turns them on again after 25 seconds. So you can still type on r1. Each router translates addresses, as in 9.1. So the server always answers the router that sent the packet.
>
> Watch for: the number of the group, the **virtual router ID**, has nothing to do with the router ID of OSPF. Two pairs of routers on one network need two different numbers.
>
> Remember: a gateway is an address, and with VRRP a second router takes it over when it hears nothing more from the first one.

### Try it (optional)

> The lesson is done when you mend the network in the last step. In this lab r1 is on again 25 seconds after somebody switched it off. So count to forty before you ping again.
>
> 1. On the pc, listen to the group. With `host` and an address, tcpdump shows only packets from this address or to it. Who speaks, and how often?
>
>    ```sh
>    tcpdump -n -c 3 host 224.0.0.18
>    ```
>
> 2. Which hardware address does the pc have for 10.0.1.1? Look at it, ping, and look again:
>
>    ```sh
>    ip neigh
>    ```
>
>    ```sh
>    ping -q -i 0.1 -c 100 10.0.2.10
>    ```
>
>    ```sh
>    ip neigh
>    ```
>
> 3. Count to forty. Then stop the program on r1. It tells the group that it stops, so r2 does not have to wait. Look at the addresses of r2:
>
>    ```sh
>    pkill keepalived
>    ```
>
>    ```sh
>    ip addr show dev eth0
>    ```
>
> 4. On r1, start it again. After five seconds, who has 10.0.1.1?
>
>    ```sh
>    keepalived
>    ```

Under step 1, on the page:

> A line looks like this: `IP 10.0.1.2 > 224.0.0.18: VRRPv2, Advertisement, vrid 1, prio 200, authtype none, intvl 1s, length 20`
>
> | Words | Meaning |
> |---|---|
> | `VRRPv2, Advertisement` | The message "I have the address", in version 2 of VRRP. |
> | `vrid 1` | The virtual router ID. |
> | `prio 200` | The priority. |
> | `authtype none` | No password. |
> | `intvl 1s` | The next one comes in a second. |

For the reviewer: in 1 only 10.0.1.2 speaks, once a second. In 2 the line for 10.0.1.1 has the hardware address of r2 after the ping. In 3 r2 has 10.0.1.1 within a second, and in 4 r1 has it again.

### Fix the network and check it (scenario `gateway-twice`, fault `two-groups`)

```text
             ┌── r1  10.7.1.2 ──┐
pc ── office ┤                  ├── internet ── server
10.7.1.10    └── r2  10.7.1.3 ──┘              10.7.2.10
gateway 10.7.1.1
```

> In this office, r1 and r2 should share the gateway address 10.7.1.1 with VRRP. r1 has the higher priority, so it should have the address, and r2 should wait. But both have it at the same time. The pc uses the one that it heard last.
>
> **Should work:** r1 has 10.7.1.1, r2 does not have it, and keepalived runs on both.
>
> 1. On both routers, look at the addresses:
>
>    ```sh
>    ip addr show dev eth0
>    ```
>
> 2. On the pc, listen to the group. Who speaks? What is different in the lines, apart from the priority?
>
>    ```sh
>    tcpdump -n -c 4 host 224.0.0.18
>    ```
>
> 3. On both routers, read the file:
>
>    ```sh
>    cat /etc/keepalived/keepalived.conf
>    ```
>
> 4. Change what is wrong on one router. Then stop the program there, count to three, and start it again:
>
>    ```text
>    sed -i s/OLD/NEW/ /etc/keepalived/keepalived.conf
>    pkill keepalived
>    keepalived
>    ```
>
> Then choose **Check**.

The terminal starts on r1.

| Check | Must |
|---|---|
| `one-router-has-the-address`, `one-group` | pass |
| `r1-has-the-address`, `pc-reaches-server`, `r1-keeps-its-priority`, `r2-keeps-its-priority`, `r1-runs-keepalived`, `r2-runs-keepalived` | pass (they were right) |
| `r1-file-has-5`, `r1-file-has-15`, `r2-file-has-5`, `r2-file-has-15` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-keepalived` or `r2-runs-keepalived` fails | keepalived does not run on both routers. This prints nothing where it is missing: `pgrep -a keepalived`. Start it there: type `keepalived`. It needs a second or two to stop, and as long as the old one runs, a new one does not start. |
| `r1-keeps-its-priority` or `r2-keeps-its-priority` fails | A priority has changed, and both were right: 200 on r1, and 100 on r2. Choose **Reset network**, and look for another number that should be the same on both routers. |
| both files have 5, or both have 15 | Both files have the same number now. But keepalived reads its file only when it starts. On the router with the changed file, run this: `pkill keepalived`. Count to three, and type `keepalived`. If you have done that, choose **Check** again. If that does not help, choose **Reset network**. |
| `one-router-has-the-address` and `one-group` pass | Only one router speaks now, but the pc does not reach the server through r1 yet. Choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result, first or second wrong check | Each router says on the network that it has the address, and neither listens to the other. In the lines of tcpdump, compare the number after *vrid*. Then look for this number in the files. If the two files have the same number already, stop keepalived on the router that you changed, count to three, and start it again. |
| Any other result, later wrong checks | At the start, the number after *virtual_router_id* was 5 on r1 and 15 on r2. Two routers that share an address need the same one. If the two files have the same number already, stop keepalived on the router that you changed, count to three, and start it again. |

Done: "Lesson 21.4 done. r1 and r2 are in one group: r1 has the address, and r2 waits until it is needed."

Answer (shown after three wrong checks):

> r1 is in group 5, and r2 is in group 15. On r2:
>
> ```sh
> sed -i s/15/5/ /etc/keepalived/keepalived.conf
> pkill keepalived
> ```
>
> Count to three, and start it again:
>
> ```sh
> keepalived
> ```

Why this fix step is not the example: in the example both routers have the number 1, and none of its commands changes a file.

### Decisions for 21.4

1. **keepalived, and not another program.** It is the one that people use on Linux, and its words are those of VRRP. Debian's binary needs 28 MB of libraries. The guest has one that is built from Debian's source without the parts for SNMP and load balancing, and it needs less than 0.5 MB.
2. **The two routers translate addresses.** Otherwise the server would need a way back that changes too, and the lesson would be about that. The learner knows it from chapter 9.
3. **The address is an ordinary second address on eth0.** VRRP can also give the shared address a hardware address of its own, so that no host has to learn a new one. keepalived does it only when asked, and `ip neigh` shows more without it.
4. **What goes wrong in the fix step.** With two groups, the network seems to work, because the pc takes the last answer that it heard. The steps begin with the addresses, and not with a ping that fails.
5. **The number is 5 and 15,** so that `sed` finds it only in its own line. The address has a 7 in it.
6. **keepalived has no command to ask it something.** What it does stands in `ip addr` and in tcpdump.

---

## Chapter 21 task: Back within a second

### The network (scenario `fail-task`, fault `as-found`)

```text
pc ───── r1 ───── switch ───── r2 ───── server
10.7.1.10  \ 10.7.12.1  10.7.12.2 /    10.7.2.10
 AS 65010   \                    /   AS 65020
             └─────── r3 ───────┘
              10.7.13.3  10.7.23.3
                   AS 65030
```

Picture: yes. It has the AS numbers and the addresses.

> The switch between r1 and r2 is old. Everybody agreed on a plan: when it breaks, the way through r3 takes over, and the pc has its replies again within a second. Then the switch broke, and the pc got no reply until somebody had put in another switch.
>
> This is the plan. Something is wrong on each of the three routers:
>
> - The AS numbers and the addresses are those in the picture. Each router has a session with both of the others.
> - r1 and r2 watch each other with BFD. A packet goes out every 200 milliseconds, and three missing ones are too many.
> - Nobody types a route. All of them come from BIRD.

The terminal starts on r1. The task has two parts.

**Part 1: make the network ready for a failure**

> **Done when:** r1 and r2 each know two ways to the network at the other side, and hear each other over BFD with the times of the plan. No route is typed.
>
> To test it, ping from the pc. In this network too, the switch breaks three seconds after pings like these begin, and works again 25 seconds later:
>
> ```sh
> ping -q -i 0.1 -c 150 10.7.2.10
> ```
>
> When all is right, fewer than ten pings are lost. In a slow browser it can be a few more. Then count to forty before you go on, so that the switch works again.
>
> Where to look: typed routes are in 21.1, BFD and its files are in 21.3, and sessions and their messages are in 18.1. If you want to begin again, choose **Reset network**.

| Check | Must |
|---|---|
| `r1-hears-its-neighbour`, `r2-hears-its-neighbour`, `r1-knows-two-ways`, `r2-knows-two-ways`, `nobody-typed-a-route-on-r2`, `r3-names-r2`, `r2-has-the-planned-interval` | pass |
| `nobody-typed-a-route-on-r1`, `r1-has-the-planned-interval` | pass (they were right) |
| `r1-asks-for-bfd`, `r2-asks-for-bfd`, `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-bird`, `r2-runs-bird` or `r3-runs-bird` fails | BIRD does not run on every router any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints an error with the name of a file, there is a mistake in this file, so choose **Reset network**. |
| `nobody-typed-a-route-on-r1` fails | r1 has a route that somebody typed, and at first it had none. Choose **Reset network**, and begin again. |
| `r3-names-r2` fails | The way through r3 is not ready, or it uses a number that is not in the picture. Look at the sessions of r3, and compare its file about r2 with the picture. If you have changed a number on r2, choose **Reset network**. |
| `r1-knows-two-ways` or `r2-knows-two-ways` fails | The number that r3 has for r2 is right now. But BIRD reads a file only when you tell it to. On r3, run this: `birdc configure`. If you have done that, count to ten and choose **Check** again. If that does not help, choose **Reset network**. |
| `nobody-typed-a-route-on-r2` fails | Look at all routes of r2. One of them does not come from BIRD, and it stays when the switch breaks. |
| `r2-asks-for-bfd` or `r1-has-the-planned-interval` fails | Something about BFD has changed that was right: a time on r1, or the last line of the file about r1 on r2. Choose **Reset network**, and begin again. |
| `r1-asks-for-bfd` fails | r1 and r2 do not hear each other over BFD. Both have to ask for it, each in its file about the other one. |
| `r2-has-the-planned-interval` fails | The times of BFD on r2 are not those of the plan. Read its file for BFD, and compare. |
| Any other result | All files are as planned now. But BIRD reads a file only when you tell it to. On each router whose file you changed, run this: `birdc configure`. Then count to ten, and choose **Check** again. If that does not help, choose **Reset network**. |

Passed: "Right. When the switch breaks, the way through r3 takes over within a second."

Answer (shown after three wrong checks):

> On r3, the AS number of r2 is wrong:
>
> ```sh
> sed -i s/65002/65020/ /etc/bird/r2.conf
> birdc configure
> ```
>
> On r2, there is a typed route, and BFD is too slow:
>
> ```sh
> ip route del 10.7.1.0/24 via 10.7.12.1
> sed -i s/2000/200/ /etc/bird/bfd.conf
> birdc configure
> ```
>
> On r1, BFD is off for the session with r2:
>
> ```sh
> sed -i s/off/on/ /etc/bird/r2.conf
> birdc configure
> ```
>
> If you have changed something else before, choose **Reset network** first.

**Part 2: find an option in the manual**

> The next time the switch breaks, you want to watch it live. But ping prints a line only when a reply comes. While the replies are missing, it says nothing at all.
>
> **Which option makes ping say that a reply is still missing, each time before it sends the next ping?** Type it as the manual writes it.
>
> The answer is in the manual page of ping, under `OPTIONS`:
>
> ```sh
> man ping
> ```

The learner types the option. Capitals count. The page takes `-O`, also in quotation marks and in a whole command with `ping`.

| Typed | Reply |
|---|---|
| `O`, `- O` | Almost. An option begins with a dash, and no space follows it. |
| `-o` | Not this one. Capitals matter here. Look at how the manual writes it. |
| `-f` | Not this one. It prints a point for each ping and takes it away for each reply, but it also sends the pings as fast as it can. |
| `-v`, `-D` | Not this one. It prints more about the replies that come, or about the time. Look for the option that is about a missing reply. |
| `-W`, `-w`, `-i`, `-c` | Not this one. It says how long ping waits, or how many pings it sends. Look for the option that prints something. |
| Any other option that begins with a dash | Not this one. Look for an option that reports a reply which is *outstanding*. That is another word for missing. |
| Anything else | Not this one. In the section `OPTIONS`, look for an option that reports something before it sends the next packet. |

Right: "**Right: `-O`.** Try it on the pc:", with `ping -O -i 0.2 -c 30 10.7.2.10` in a block. "When the switch breaks, ping prints *no answer yet* with the number of each ping that has no reply so far. If you have just pinged, count to forty first."

Answer (shown after three wrong tries): "The option is `-O`."

Done: "Chapter 21 done. You have made a network that goes on within a second when a part of it breaks, and you can measure how long a failure takes."

### Decisions for the task

1. **One or two mistakes on each router,** and the page says that each router has one. The second way that is not ready comes from chapter 18. It is the reason why the network did not come back at all.
2. **The check looks at what makes the change quick,** and not at the clock: two ways on each side, BFD up with its times, and no typed route. So a slow phone does not refuse a right answer. The learner measures with ping. The scenario has a check that measures too, `back-within-a-second`, and the steps file uses it to prove that these conditions are enough.
3. **A failed Check does not break the switch.** A check that measures would, and the learner would then look at a broken network.
4. **VRRP is not in the task.** It would need a fourth router, and the plan's sentence is about a link.
5. **The manual question** is about ping, the ruler of this chapter.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `ping -q -i 0.1 -c 150 ADDRESS` | Sends 150 pings, ten in a second, and prints only the summary. | `man ping` | [ping(8)](https://manpages.debian.org/bookworm/iputils-ping/ping.8.en.html) |
| `birdc` | Talks to BIRD while BIRD runs. | `man bird` | [bird(8)](https://manpages.debian.org/bookworm/bird2/bird.8.en.html) |
| `ip route`, `ip route del` | Shows the routes of this host, or deletes one. | `man ip-route` | [ip-route(8)](https://manpages.debian.org/bookworm/iproute2/ip-route.8.en.html) |
| `keepalived` | Shares an address between routers. | `man keepalived` | [keepalived(8)](https://manpages.debian.org/bookworm/keepalived/keepalived.8.en.html) |
| `tcpdump -n -c 3 host 224.0.0.18` | Shows three packets to or from this address. | `man tcpdump` | [tcpdump(8)](https://manpages.debian.org/bookworm/tcpdump/tcpdump.8.en.html) |

The page of keepalived is new. It is Debian's, and describes parts that the program in the guest does not have, such as load balancing. The file of keepalived has a page of its own, keepalived.conf(5), which is very long. The course does not have it, so the lesson explains every word of the file. Before the guess, no note says how long a failure takes. In the task, no note names the option.

---

## In the guest

- **One new program,** keepalived 2.2.7 (GNU GPL version 2 or later). `build-min.sh` builds it from Debian's source, without the parts for load balancing, SNMP, systemd and the firewall. It needs only libc, and about 0.5 MB in the compressed image. `packages.txt` names the options.
- **A program of the scenario makes each failure,** because the page runs one command at a time. It watches for pings with less than half a second between them, and acts when they have gone on for three seconds. So `ping -c 3` starts nothing. After 25 seconds it mends what it broke.
- **The switch is a host,** as in chapter 4. When its bridge is off, it passes nothing on, and the interfaces of the routers stay up.
- **The times are short,** as in chapters 18 and 19: BIRD tries again after one or two seconds, so a session is back a few seconds after the switch works again.
- **The checks wait while the switch is broken,** so a learner can test and then choose **Check** at once. On a network that nobody has touched, they fail within a few seconds.
- **BFD in BIRD** listens for both routers at UDP port 3784.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), on the site's own machine. This runs every command and compares the result:

```sh
node bench/first-network.mjs --steps ./convergence-steps.mjs 21.1 21.1-fix 21.1-more
```

- **Every section of the steps file gave what it expects,** three at a time: 18 sections. They have the outputs, each fix, wrong answers that a hint names, other right answers, and the commands of each example on the network to fix, which do not mend it.
- **How many pings are lost,** in guests at full speed with two others beside them: 8, 9 and 11 of 500 in 21.1; 61, 67 and 73 of 150 in 21.2, and 72 and 89 in an earlier run; 4 and 5 of 150 in 21.3; 30 and 34 of 100 in 21.4. With 90 seconds, all pings after the third second were lost.
- **At a quarter of the speed** (Chromium's own CPU throttling, rate 4): 10 and 11 of 500 in 21.1, before the two ends went off one after the other; 79, 69 and 82 of 150 in 21.2; 5, 6 and 5 of 150 in 21.3.
- **The shortest interval of BFD.** At a quarter of the speed, with birdc and traceroute running beside it, sessions with 200 and with 300 milliseconds stayed up from start to end. With 100 and with 50 milliseconds they went down and came up again.
- **Two neighbours use the shorter hold time:** with 9 on one side and 90 on the other, BIRD says 9 on both.
- **Task:** with the four mistakes mended, the pc was back within the limit of the scenario's check. With any one of them left, it was not.
- **BIRD's timers:** that BIRD shortens each wait by up to a quarter, by chance, is from its source (`proto/bgp/bgp.c`).

**Not verified**

- That many routers wait for 90 or 180 seconds is common knowledge, and not a measurement.
- Nothing was run on a real phone. No learner has tried the text.

---

## What I left out

- **How BGP goes on without a break when only the program stops** (*graceful restart*). It is a rule of its own, and not a failure of a link.
- **BFD for OSPF, and VRRP with BFD.** Both exist, and work in the same way.
- **VRRP for IPv6,** and more than two routers in a group.
- **keepalived.conf(5)** in the course's manuals: the page is very long, and describes mostly what this program does not have.
