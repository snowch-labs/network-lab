# Chapter 18: BGP sessions

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 11](ipv6.md). The networks are scenarios in the shared format, in `scenarios/bgp-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** ping and its output (1.2), turning an interface on and off (1.3), reading a manual page (2.1), `ip route` and its parts (5.1), a route through a router (5.2), a route back, with `ping -c 3 -W 1` (5.5), *Destination Net Unreachable* (6.1, 7.1),
`cat FILE`, `sed -i s/OLD/NEW/ FILE` and `pkill PROGRAM` (8.2), a program that waits at a port (12.2), and from chapter 17: BIRD, `pgrep -a bird` and `bird` (17.1), `birdc`, `birdc configure`, *Reconfigured* and *syntax error*, `proto bird` and `metric 32` in `ip route` (17.2), and `Table master4`, `unicast` and `*` in BIRD's list of routes (17.3).

Chapters 13 to 16 are not needed. The lessons say in a sentence what they need of TCP.

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 18.1 Three firms at one exchange | Yes, 3 choices | Routers that speak the same language on one network come together by themselves, or one side is enough | One router expects another AS number than its neighbour has |
| 18.2 The session is Active | Yes, 3 choices | *Active* means that the session works | One router looks for its neighbour at an address that nobody has |
| 18.3 Only one router announces | Yes, 3 choices | A session that is up, or an announcement of one side, is enough for both directions | The router of the pc announces nothing, and the pc gets no reply |
| Chapter 18 task | No (checked task) | — | An empty form on one router, and the number of another customer on the other |

Commands this chapter teaches, in order: `birdc show protocols` (18.1), `birdc show route export NAME` and `birdc show route protocol NAME` (18.3).
New words: **autonomous system** or **AS**, **AS number**, **BGP**, **session** and *peer* (18.1), **state** of a session, with *Idle*, *Connect*, *Active*, *OpenSent*, *OpenConfirm* and *Established* (18.1, 18.2), to **announce** a network (18.3). In the file for BIRD: `local as`, `neighbor` (18.1), `ipv4`, `import`, `export`, `all` and `none` (18.3).
New messages: *Reconfiguration in progress*, *BGP Error: Bad peer AS*, *Received: Bad peer AS*, *Socket: Connection closed* and *Socket: Connection reset by peer* (18.1), *Socket: Connection refused*, *Socket: No route to host* and *Error: Neighbor lost* (18.2). The option of the task's manual question is `-p` of `bird`.

Each lesson's idea in one sentence:

- **18.1** Two routers have a BGP session only when each one names the other, with its address and its AS number.
- **18.2** Only a session in the state *Established* brings routes, and every other state says how far the router got.
- **18.3** A router sends its neighbour only the networks that its file lets it announce, and the packets then come the other way.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

---

## 18.1 Three firms at one exchange

### The example network (scenario `bgp-three-firms`, no fault)

```text
r1  AS 65001  10.0.9.1 ──┐
names r2                 │
r2  AS 65002  10.0.9.2 ──┼── exchange
names r1                 │
r3  AS 65003  10.0.9.3 ──┘
names r1
```

Picture: yes. It says which router names which.

Text before the choices:

> Three firms have put a router each on one network, an exchange, where firms join their networks. BIRD speaks **BGP** on all three. In this language, routers of different owners tell each other about their networks.
>
> All the networks that one owner runs count as one, and have one number: the **AS number**. The file of each router names one neighbour: r1 names r2, r2 names r1, and r3 names r1. The command asks r1 what its BIRD is doing.

The command, on r1:

```sh
birdc show protocols
```

### Prediction

**Which routers tell r1 about their networks?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | r2 and r3 | "They are on one network and speak the same language, so they find each other." Or: "r3 names r1, and one side is enough." |
| B (answer) | Only r2 | — |
| C | Neither of them | "They have different AS numbers, so they do not belong together." |

Feedback after the run:

- **A:** Not right. The list has no line for r3. r3 names r1, but r1 does not name r3, and cuts it off.
- **B:** Right. r1 names r2, and r2 names r1. r3 names r1, but r1 does not name r3, so there is no line for it.
- **C:** Not right. BGP is made for networks with different numbers. r1 and r2 name each other, and the line for r2 says *Established*.
- **No guess:** Answer: B. r1 names r2, and r2 names r1. r3 names r1, but r1 does not name r3, so there is no line for it.

### What happened

Output (verified):

```text
BIRD 2.0.12 ready.
Name       Proto      Table      State  Since         Info
device1    Device     ---        up     05:12:54.631
direct1    Direct     ---        up     05:12:54.631
kernel1    Kernel     master4    up     05:12:54.631
r2         BGP        ---        up     05:12:55.616  Established
```

> The last line is the one to read. r1 has a BGP **session** with r2: the two are connected, and tell each other about their networks. *Established* means that the session is up. The table is wide, so on a phone the terminal breaks its lines. The values still come in the order of the columns.
>
> **An autonomous system,** AS for short, is all the networks that one owner runs together: a firm, a university, an internet provider. The internet is made of many thousands of these systems. Each has a number that nobody else has. The numbers in this course, from 64512 to 65534, are for private use and for labs.
>
> **Why BGP does not look for neighbours.** Inside its own network, an owner is glad when routers find each other. Between owners it is different: who joins whom is a decision, and often a contract. So a person writes the neighbour into the file. On r1:
>
> ```sh
> cat /etc/bird/bgp.conf
> ```
>
> ```text
> local as 65001;
> neighbor 10.0.9.2 as 65002;
> ```
>
> The first line is r1's own number. The second says where the neighbour is, and which number it has. The other settings are in BIRD's main file, which takes in this one.
>
> **How a session starts:**
>
> 1. Each router calls the address of its neighbour. A BGP session runs over TCP, which connects two programs, and BIRD waits for calls at port 179. A call from an address that is not in the file is cut off.
> 2. Each says its own AS number. The other one compares it with its file.
> 3. When both are content, the session is up.
>
> When the number is not the one in the file, that router ends the session, and says *BGP Error: Bad peer AS*. *Peer* is another word for a neighbour in BGP. The router at the other end gets this as a message, and says *Received: Bad peer AS*.
>
> Watch for: *Bad peer AS* does not say which file is wrong. Compare both with the plan.
>
> Remember: two routers have a BGP session only when each one names the other, with the right address and the right number.

> **What do the other words mean?** (closed on the page)
>
> | Words | Meaning |
> |---|---|
> | `Name` | What the main file calls this part of BIRD. In this course, a session has the name of the neighbour. |
> | `Proto` | The kind of part. |
> | `device1` | Watches the interfaces of the router. |
> | `direct1` | Knows the network behind eth0 of this router, which it announces. |
> | `kernel1` | Gives routes to Linux. |
> | `Table` | The list of routes that this part works with. *master4* is BIRD's list for IPv4. For the others, this column says nothing. |
> | `State` | *up* means that it works, and *start* that it is not ready yet. |
> | `Since` | The time of the last change. |
> | `Info` | For BGP, how far the session is, and the last message about it. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. r1 has learned the network of r2. Is there a route to 10.0.3.0/24, the network of r3?
>
>    ```sh
>    ip route
>    ```
>
> 2. What does r3 say about its session with r1?
>
>    ```sh
>    birdc show protocols
>    ```
>
> 3. From r3, ping r1. Is it the link?
>
>    ```sh
>    ping -c 1 10.0.9.1
>    ```

For the reviewer: in 1 there is `10.0.2.0/24 via 10.0.9.2 dev eth1 proto bird metric 32`, and nothing for 10.0.3.0/24. In 2 the line is `r1  BGP  ---  start  TIME  Active  Socket: Connection closed`, or now and then *Socket: Connection reset by peer*. The page says under the step: "r3 calls r1 again and again, and r1 cuts it off, because its file does not name r3. BIRD calls this *Connection closed* or *Connection reset by peer*. The word *Active* is explained in 18.2." In 3 the reply comes: the link works.

### Fix the network and check it (scenario `bgp-wrong-number`, fault `wrong-number`)

```text
pc ───────── r1 ───────────────── r2 ───────── server
10.7.1.10    AS 65010             AS 65020     10.7.2.10
             10.7.12.1            10.7.12.2
```

> The pc gets no reply from the server. The link between the two routers works, and BIRD runs on both. But there is no session.
>
> **Should work:** r1 and r2 have a session, with the numbers in the picture, and the pc gets a reply from 10.7.2.10.
>
> 1. On both routers, look at the session. What does each one say?
>
>    ```sh
>    birdc show protocols
>    ```
>
> 2. On both, read the file, and compare it with the picture:
>
>    ```sh
>    cat /etc/bird/bgp.conf
>    ```
>
> 3. Change the number that is wrong, and let BIRD read the file again:
>
>    ```text
>    sed -i s/OLD/NEW/ /etc/bird/bgp.conf
>    birdc configure
>    ```
>
>    BIRD says *Reconfiguration in progress*. It ends the session, and starts it again with the new number.
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `session-is-up`, `pc-reaches-server` | pass |
| `r1-keeps-its-file`, `r2-keeps-its-number`, `nobody-typed-a-route-on-r1`, `nobody-typed-a-route-on-r2` | pass (they were right) |
| `r2-names-r1`, `r1-runs-bird`, `r2-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-bird` or `r2-runs-bird` fails | BIRD does not run on both routers any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in the file, so choose **Reset network**. |
| `nobody-typed-a-route-on-r1` or `nobody-typed-a-route-on-r2` fails | A router has a route that somebody typed. It should come from the neighbour, over the session. Choose **Reset network**, and change only the file. |
| `r1-keeps-its-file` or `r2-keeps-its-number` fails | A line that was right has changed. In the picture, r1 is AS 65010 at 10.7.12.1, and r2 is AS 65020 at 10.7.12.2. It is not enough that two numbers are the same: they have to be the real ones. Choose **Reset network**, and compare both files with the picture. |
| `r2-names-r1` passes | Both files are right now. But BIRD reads a file only when you tell it to. On every router whose file you changed, run this: `birdc configure`. If you have done that, count to five and choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result, first or second wrong check | Both routers have a line for their neighbour: its address, and its AS number. Compare the line on r1 with r2 in the picture, and the line on r2 with r1. |
| Any other result, later wrong checks | r1 is AS 65010. At the start, the file on r2 said that AS 65001 is at the address of r1. |

Done: "Lesson 18.1 done. Each router names the other with its right number, and the session is up."

Answer (shown after three wrong checks):

> r2 expects AS 65001 at the address of r1, and r1 is AS 65010. On r2:
>
> ```sh
> sed -i s/65001/65010/ /etc/bird/bgp.conf
> birdc configure
> ```

Why this fix step is not the example: nothing in the example is wrong with a number, and none of its commands changes a file.

### Decisions for 18.1

1. **The title.** The plan's "Two networks agree to talk" says that both have to agree, and that is the answer.
2. **Three routers on one network.** Chapter 17 has just shown routers that find each other. Only a third router on the same network shows that BGP does not do this, and that being named by one side is not enough.
3. **The two lines about the neighbour are in a file of their own,** as in chapter 17. In both lessons 18.1 and 18.2, every word of the file is explained.
4. **What must be right is the picture,** and not only that the session comes up. If r1 says 65001 as well, the session is up, and r1 pretends to be another network.
5. **The number of the wrong AS is not in the output.** BIRD writes it only into its log. The files have it, so the lesson does not need the log.
6. **TCP in one sentence.** Chapter 13 teaches connections. Nothing here needs more than "it connects two programs".

---

## 18.2 The session is Active

### The example network (scenario `bgp-active`, fault `r2-is-silent`)

```text
pc ───────── r1 ───────────────── r2 ───────── server
10.0.1.10    AS 65001             AS 65002     10.0.2.10
             10.0.12.1            10.0.12.2
```

Picture: yes. The learner looks for the router that answers.

Text before the choices:

> r1 and r2 belong to two owners. They should tell each other about their networks over a BGP session. Nobody has typed a route.
>
> On r1, BIRD gives the state of this session in one word: **Active**. The pc sends one ping to the server.

The command, on the pc:

```sh
ping -c 1 10.0.2.10
```

### Prediction

**What does ping print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `64 bytes from 10.0.2.10: icmp_seq=1 ttl=62` | "Active means that the session is working." |
| B (answer) | `From 10.0.1.1 icmp_seq=1 Destination Net Unreachable` | — |
| C | Only `1 packets transmitted, 0 received` | "The session is half up: r1 has the route already, and r2 has no route back yet." |

Feedback after the run:

- **A:** Not right. *Active* sounds good, but it means that r1 is still trying. There is no session, so r1 has no route to the server's network, and says so.
- **B:** Right. *Active* means that r1 is still trying. There is no session, so r1 has no route to the server's network, and says so.
- **C:** Not right. No session is half up. Before it is up, no route goes either way. So r1 has no route to the server's network, and says so.
- **No guess:** Answer: B. *Active* means that r1 is still trying. There is no session, so r1 has no route to the server's network, and says so.

### What happened

Output (verified):

```text
PING 10.0.2.10 (10.0.2.10) 56(84) bytes of data.
From 10.0.1.1 icmp_seq=1 Destination Net Unreachable

--- 10.0.2.10 ping statistics ---
1 packets transmitted, 0 received, +1 errors, 100% packet loss, time 0ms
```

> The answer comes from 10.0.1.1, which is r1. It has no route to 10.0.2.0/24, because it could learn it only from r2.
>
> This is the session on r1:
>
> ```sh
> birdc show protocols
> ```
>
> ```text
> r2         BGP        ---        start  05:12:59.822  Active        Socket: Connection refused
> ```
>
> The page leaves out the lines above it. In the column *State*, *start* means: not up yet. The next word says how far r1 has got:
>
> | Word | What the router is doing |
> |---|---|
> | *Idle* | It does not call. Its own link is off, or it waits a little after an error. When *Idle* stays and there is no message, look at the address in the file: it is this router's own, or on none of its networks. |
> | *Connect* | It has called the neighbour, and waits for an answer. |
> | *Active* | It is between two calls. It will call again soon, and it takes a call from the neighbour. |
> | *OpenSent*, *OpenConfirm* | They are connected, and compare their numbers. This is over so fast that you rarely see it. |
> | *Established* | The session is up. Only now do they tell each other about their networks. |
>
> A session that does not come up goes round between the first three words. In this lab, BIRD calls every second or two. Without these settings it can wait for some minutes.
>
> **The message says why there is no session:**
>
> | Message | What it means |
> |---|---|
> | *Socket: Connection refused* | A host has this address, but no program there waits for BGP. |
> | *Socket: No route to host* | Nobody on the link answers for this address. |
> | *Socket: Connection closed* or *Connection reset by peer* | A program answered and hung up. Does the neighbour's file have the address of this router? |
> | *Error: Neighbor lost* | The router's own link is off. |
> | *BGP Error:* and more words | This router ended the session, and this is its reason. |
> | *Received:* and more words | The neighbour ended the session, and this is its reason. |
>
> Here r1 says *Connection refused*. r2 is there, but BIRD does not run on it.
>
> Watch for: the message stays until the next one comes, so it can be some seconds old.
>
> Remember: *Active* is not up. Only *Established* brings routes.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On r2, ask BIRD about the session:
>
>    ```sh
>    birdc show protocols
>    ```
>
> 2. On r1, turn the link to r2 off, look at the session, and turn the link on again. Which word does r1 say while the link is off?
>
>    ```sh
>    ip link set eth1 down
>    ```
>
>    ```sh
>    birdc show protocols
>    ```
>
>    ```sh
>    ip link set eth1 up
>    ```
>
> 3. On r2, start BIRD. Count to five, and look at r1 once more. Does the ping from the pc get through now?
>
>    ```sh
>    bird
>    ```

For the reviewer: in 1 birdc prints *Unable to connect to server control socket (/run/bird/bird.ctl): No such file or directory*, and the page says under the step: "birdc finds no BIRD to talk to, so BIRD does not run on r2." In 2 the word is *Idle*, with *Error: Neighbor lost*. In 3 it is *Established*, and the ping gets a reply. The example is then mended, and the page offers to put the network back before another run.

### Fix the network and check it (scenario `bgp-wrong-address`, fault `wrong-address`)

```text
pc ───────── r1 ───────────────── r2 ───────── server
10.7.1.10    AS 65010             AS 65020     10.7.2.10
             10.7.12.1            10.7.12.2
```

> The pc gets no reply from the server. BIRD runs on both routers this time, and the link works, but the session does not come up.
>
> **Should work:** r1 and r2 have a session, with the addresses in the picture, and the pc gets a reply from 10.7.2.10.
>
> 1. On both routers, look at the session. The two messages are not the same. Compare them with the list in step 3 of this lesson:
>
>    ```sh
>    birdc show protocols
>    ```
>
> 2. Read the file on the router that you suspect:
>
>    ```sh
>    cat /etc/bird/bgp.conf
>    ```
>
> 3. Mend it, and let BIRD read the file again:
>
>    ```text
>    sed -i s/OLD/NEW/ /etc/bird/bgp.conf
>    birdc configure
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `session-is-up`, `pc-reaches-server`, `r1-names-r2` | pass |
| `r1-keeps-its-number`, `r2-keeps-its-address`, `r2-keeps-its-file`, `nobody-typed-a-route-on-r1`, `nobody-typed-a-route-on-r2` | pass (they were right) |
| `r1-runs-bird`, `r2-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-bird` or `r2-runs-bird` fails | BIRD does not run on both routers any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in the file, so choose **Reset network**. |
| `nobody-typed-a-route-on-r1` or `nobody-typed-a-route-on-r2` fails | A router has a route that somebody typed. It should come from the neighbour, over the session. Choose **Reset network**, and change only the file. |
| `r2-keeps-its-address` fails | r2 has not just the address in the picture on its link to r1. It was right before. Choose **Reset network**, and change only the file that is wrong. |
| `r2-keeps-its-file` fails | The file on r2 was right, and it has changed. Choose **Reset network**, and look at the messages on both routers again. |
| `r1-keeps-its-number` fails | The first line of the file on r1 was right, and it has changed. r1 is AS 65010. Choose **Reset network**, and change only what is wrong. |
| `r1-names-r2` passes | Both files are right now. But BIRD reads a file only when you tell it to. On r1, run this: `birdc configure`. If you have done that, count to five and choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result, first or second wrong check | At the start, one router said *No route to host*: it calls an address, and nobody answers there. Which address is in its file, and which one is in the picture? |
| Any other result, later wrong checks | In the picture, r2 is at 10.7.12.2. At the start, the file on r1 looked for it at 10.7.12.20. |

Done: "Lesson 18.2 done. r1 calls the right address, and the state is *Established*."

Answer (shown after three wrong checks):

> r1 looks for r2 at 10.7.12.20, and r2 is at 10.7.12.2. On r1:
>
> ```sh
> sed -i s/12.20/12.2/ /etc/bird/bgp.conf
> birdc configure
> ```

Why this fix step is not the example: in the example BIRD does not run on r2, and `bird` mends it. Here it runs on both, and the message is another one.

### Decisions for 18.2

1. **The title.** It gives the word that the question is about, as birdc prints it, and not what it means.
2. **A ping, and not the list of the session.** Who has met the word knows that *Active* is not up. Who has not should see what it means for a packet.
3. **The states are in one table.** A lesson for each would be about TCP. What helps is to know the one good word, and to read the message beside the others.
4. **The other router says something else.** r2 is right, and its message is *Connection closed*, because r1 cuts off a neighbour that it does not know. So the fix step is about reading two messages, and not one.
5. **How long a router waits before it calls again,** and how it notices that a neighbour has gone, is chapter 21. The page says only that the times here are short.

---

## 18.3 Only one router announces

### The example network (scenario `bgp-one-side`, no fault)

```text
pc ───────── r1 ───────────────── r2 ───────── server
10.0.1.10    AS 65001             AS 65002     10.0.2.10
             announces            announces
             10.0.1.0/24          nothing
```

Picture: yes. It says what each router announces.

Text before the choices:

> r1 and r2 have a BGP session, and it is up. r1 **announces** its network to r2: "You can reach 10.0.1.0/24 through me." r2 announces nothing. Nobody has typed a route.
>
> The server, behind r2, pings the pc. The option `-W` with 1 waits at most one second for a reply.

The command, on the server:

```sh
ping -c 3 -W 1 10.0.1.10
```

### Prediction

**What does ping print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `3 packets transmitted, 3 received, 0% packet loss` | "The session is up, so both sides know both networks." |
| B | `From 10.0.2.1 icmp_seq=1 Destination Net Unreachable` | "r2 announces nothing, so r2 cannot send to the other side." |
| C (answer) | `3 packets transmitted, 0 received, 100% packet loss` | — |

Feedback after the run:

- **A:** Not right. The pings get to the pc, because r1 has announced its network to r2. But r2 has not announced the server's network, so r1 has no route for the replies.
- **B:** Not right. r2 does have a route to the pc, because r1 has announced this network. What is missing is the way back: r2 has not announced the server's network, so r1 has no route for the replies.
- **C:** Right. The pings get to the pc, because r1 has announced its network to r2. But r2 has not announced the server's network, so r1 has no route for the replies.
- **No guess:** Answer: C. The pings get to the pc, because r1 has announced its network to r2. But r2 has not announced the server's network, so r1 has no route for the replies.

### What happened

Output (verified):

```text
PING 10.0.1.10 (10.0.1.10) 56(84) bytes of data.

--- 10.0.1.10 ping statistics ---
3 packets transmitted, 0 received, 100% packet loss, time 2037ms
```

> **A session is only the line between two routers.** What they say on it is another matter. r1 announces its network, and r2 says nothing. So r2 has a route to the pc, and r1 has none to the server.
>
> **The announcement and the packets go in opposite directions.** r1 announces 10.0.1.0/24 to r2, and then packets for this network come from r2 to r1. Whoever wants to get packets has to announce.
>
> **What a router may announce is in its file.** On r2:
>
> ```sh
> cat /etc/bird/bgp.conf
> ```
>
> ```text
> local as 65002;
> neighbor 10.0.12.1 as 65001;
> ipv4 { import all; export none; };
> ```
>
> | Words | Meaning |
> |---|---|
> | `ipv4` | The settings between the braces are for IPv4 routes. |
> | `import all` | Take every route that the neighbour announces. |
> | `export none` | Announce nothing to the neighbour. |
>
> On r1, the last line says `export all`: announce every route that BIRD has. BIRD on r1 has one of its own, for the network of eth0. In both words, look from BIRD: *import* is what comes in, and *export* is what goes out.
>
> **To see what a router announces,** ask it for the routes that it exports. The name at the end is that of the session. On r1:
>
> ```sh
> birdc show route export r2
> ```
>
> ```text
> BIRD 2.0.12 ready.
> Table master4:
> 10.0.1.0/24          unicast [direct1 05:12:39.858] * (240)
> 	dev eth0
> ```
>
> **To see what a router has got** from a neighbour, put `protocol` in place of `export`. On r2:
>
> ```sh
> birdc show route protocol r1
> ```
>
> ```text
> BIRD 2.0.12 ready.
> Table master4:
> 10.0.1.0/24          unicast [r1 05:12:43.105] * (100) [AS65001i]
> 	via 10.0.12.1 on eth1
> ```
>
> When there is nothing to show, only the greeting comes: *BIRD 2.0.12 ready.*
>
> Watch for: `export all` is fine while a router has one neighbour. With more, it also passes on what others have announced. Chapter 20 is about saying exactly what goes out.
>
> Remember: a session brings only the routes that somebody announces, and each side announces for itself.

> **What do the other words mean?** (closed on the page)
>
> | Words | Meaning |
> |---|---|
> | `Table master4` | BIRD's own list of routes for IPv4. |
> | `unicast` | An ordinary route, to a next router or a link. |
> | `direct1`, and a time | BIRD has this route from the router's own interface, since this time. |
> | `r1`, and a time | BIRD has it from the session with r1, since this time. |
> | `*` | The best route for this network. |
> | `240`, `100` | How much BIRD prefers routes of this kind. The higher number wins when a network has routes of both kinds. |
> | `AS65001` | The AS that the route comes from. Chapter 19 begins with this. |
> | `i` | The owner of that AS has put the route into BGP. You can pass over it. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. From the pc, ping the server. Why does the pc get an answer, and from whom?
>
>    ```sh
>    ping -c 3 -W 1 10.0.2.10
>    ```
>
> 2. On r2, look at what it announces:
>
>    ```sh
>    birdc show route export r1
>    ```
>
> 3. On r2, let it announce its network, and let BIRD read the file:
>
>    ```sh
>    sed -i s/none/all/ /etc/bird/bgp.conf
>    ```
>
>    ```sh
>    birdc configure
>    ```
>
> 4. Count to three, and ping the pc from the server again. On r1, which route is new?
>
>    ```sh
>    ip route
>    ```

For the reviewer: in 1 r1 prints *From 10.0.1.1 icmp_seq=1 Destination Net Unreachable*, because the first router on the way already has no route. In 2 only the greeting comes. In 3 BIRD says *Reconfigured*, and the session stays up. In 4 the ping gets replies.

### Fix the network and check it (scenario `bgp-no-way-back`, fault `says-nothing`)

```text
pc ───────── r1 ───────────────── r2 ───────── server
10.7.1.10    AS 65010             AS 65020     10.7.2.10
             10.7.12.1            10.7.12.2
```

> The pc sends pings to the server, and nothing comes back. On both routers, the session is *Established*.
>
> **Should work:** each router announces its network to the other, and the pc gets a reply from 10.7.2.10.
>
> 1. On the pc, ping the server:
>
>    ```sh
>    ping -c 3 -W 1 10.7.2.10
>    ```
>
> 2. On both routers, look at the routes. Which one does not know the other side's network?
>
>    ```sh
>    ip route
>    ```
>
> 3. Which router should have announced this network? Read its file, and mend it:
>
>    ```sh
>    cat /etc/bird/bgp.conf
>    ```
>
>    ```text
>    sed -i s/OLD/NEW/ /etc/bird/bgp.conf
>    birdc configure
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `r1-announces-its-network`, `r2-has-the-route-back`, `pc-reaches-server` | pass |
| `session-is-up`, `r2-still-announces`, `r1-still-takes`, `nobody-typed-a-route-on-r1`, `nobody-typed-a-route-on-r2` | pass (they were right) |
| `r1-may-announce`, `r1-runs-bird`, `r2-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-bird` or `r2-runs-bird` fails | BIRD does not run on both routers any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in the file, so choose **Reset network**. |
| `nobody-typed-a-route-on-r1` or `nobody-typed-a-route-on-r2` fails | A router has a route that somebody typed. The neighbour should announce it. Choose **Reset network**, and change only the file. |
| `r2-still-announces` or `r1-still-takes` fails | A word that was right has changed. The last line should say `import all` on both routers, and r2 already had `export all`. Choose **Reset network**, and change only the word that is wrong. |
| `session-is-up` fails | The session is not up, and at first it was. If you have just started BIRD again, count to five and choose **Check** again. If that does not help, choose **Reset network**. |
| `r1-may-announce` passes | The file on r1 lets it announce now. But BIRD reads the file only when you tell it to. On r1, run this: `birdc configure`. If you have done that, count to five and choose **Check** again. If that does not help, choose **Reset network**. |
| Any other result, first or second wrong check | r1 has a route to the server, so the pings get there. The replies have to pass r2. Does r2 have a route to 10.7.1.0/24, the network of the pc? Who can announce this network to r2? |
| Any other result, later wrong checks | Only r1 can announce the network of the pc. At the start, the last line of its file said `export none`. |

On the page, `import all` and the others in the hints are in italics, because inline code has no spaces.

Done: "Lesson 18.3 done. Each router announces its own network, so the replies find their way back."

Answer (shown after three wrong checks):

> r1 announces nothing, so r2 has no route back to the pc. On r1:
>
> ```sh
> sed -i s/none/all/ /etc/bird/bgp.conf
> birdc configure
> ```

Why this fix step is not the example: the silent router is the other one. The example's commands change the file on r2, and here that changes nothing.

### Decisions for 18.3

1. **The title.** It says what is given. The plan's "Announcing a network" is the idea.
2. **The server pings, and not the pc.** So the question is about both directions, and choice B is the mistake of taking the direction of the announcement for that of the packets.
3. **`export all` and `export none`** are enough here. Every router has one neighbour, and BIRD knows only the network of eth0 of its own. Which routes may go out, and which may come in, is chapter 20.
4. **Only the network of eth0 is announced.** The network of the link stays out, so `ip route` has one line for each announcement.

---

## Chapter 18 task: A firm and its provider

### The network (scenario `bgp-task`, fault `not-joined-yet`)

```text
pc ───────── r1 ───────────────── r2 ───────── server
10.7.1.10    the firm             the provider 10.7.2.10
```

Picture: yes. The numbers are in the table.

> A firm gets a new line to its provider. r1 is the firm's router, and r2 is the provider's. The two should have a BGP session, and each should announce its own network to the other.
>
> On r1, the file is still an empty form, and BIRD does not run. Put the right values in the place of the words in capitals. On r2, BIRD runs, and somebody at the provider has already filled in its file.
>
> | | The firm, r1 | The provider, r2 |
> |---|---|---|
> | AS number | 65010 | 65020 |
> | Address on the link | 10.7.12.1 | 10.7.12.2 |
> | Network to announce | 10.7.1.0/24 | 10.7.2.0/24 |

The terminal starts on r1. The task has two parts. This is the form on r1:

```text
local as MY-AS;
neighbor THEIR-ADDRESS as THEIR-AS;
ipv4 { import all; export none; };
```

**Part 1: join the two networks**

> **Done when:** the session is up, with the numbers and addresses of the plan. Each router has one route from the other, and the pc gets a reply from 10.7.2.10.
>
> Where to look: the file and its numbers are in 18.1, the words and messages of a session are in 18.2, and what a router announces is in 18.3. If you want to begin again, choose **Reset network**.

| Check | Must |
|---|---|
| `session-is-up`, `r1-has-the-route`, `r2-has-the-route`, `pc-reaches-server`, `r1-is-as-planned`, `r2-is-as-planned` | pass |
| `nobody-typed-a-route-on-r1`, `nobody-typed-a-route-on-r2` | pass (they were right) |
| `r1-form-is-filled`, `r1-file-has-no-mistake`, `r1-may-announce`, `r2-may-announce`, `r2-keeps-its-number`, `r1-uses-its-file`, `r1-runs-bird`, `r2-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `nobody-typed-a-route-on-r1` or `nobody-typed-a-route-on-r2` fails | A router has a route that somebody typed. Each router should get it from the other one, over the session. Choose **Reset network**, and begin again. |
| `r2-runs-bird` fails | BIRD does not run on r2 any more, and at first it did. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in the file, so choose **Reset network**. |
| `r2-keeps-its-number` or `r2-may-announce` fails | On r2, something has changed that was right: its own number, the address of r1, or the last line. Choose **Reset network**, and begin again. |
| `r1-form-is-filled` fails | In the form on r1, there is still a word in capitals. The table has what belongs in its place. |
| `r1-file-has-no-mistake` fails | BIRD cannot read the file on r1. When you start BIRD, or let it read the file again, its message names the line and the place. Read this line. If you do not find it, choose **Reset network**. |
| `r1-is-as-planned` fails | In the file on r1, the first line has the number of r1 itself. The second line has the address and the number of r2. Compare them with the table. |
| `r1-runs-bird` fails | The form on r1 is filled in. But no BIRD runs there to read it. Start it on r1: type `bird`. |
| `r1-uses-its-file` fails | The first two lines on r1 are right now. But BIRD there still uses what it read before. Let it read the file again: `birdc configure` |
| `r2-is-as-planned` fails | r1 is right, but there is no session yet. Look at the session on both routers. Which one says *BGP Error*? Compare its file with the table. If neither does, choose **Reset network**, and begin again. |
| `session-is-up` fails | Both files have the numbers of the plan. But BIRD on r2 has to read its file again: `birdc configure`. If you have done that, count to five and choose **Check** again. If that does not help, choose **Reset network**. |
| `r1-may-announce` fails | The session is up. But a session brings only what somebody announces. The last line on r1 should let it take what r2 announces, and announce its own network. Does it? |
| Any other result | Everything in the files is right. But BIRD reads a file only when you tell it to. On r1, run this: `birdc configure`. Then count to five, and choose **Check** again. If that does not help, choose **Reset network**. |

Passed: "Right. Part 1 is done. The two networks have a session, and each knows the way to the other."

Answer (shown after three wrong checks):

> On r1, fill in the form, let it announce, and start BIRD:
>
> ```sh
> sed -i s/MY-AS/65010/ /etc/bird/bgp.conf
> sed -i s/THEIR-ADDRESS/10.7.12.2/ /etc/bird/bgp.conf
> sed -i s/THEIR-AS/65020/ /etc/bird/bgp.conf
> sed -i s/none/all/ /etc/bird/bgp.conf
> bird
> ```
>
> On r2, the number of the firm is wrong:
>
> ```sh
> sed -i s/65001/65010/ /etc/bird/bgp.conf
> birdc configure
> ```
>
> If BIRD runs on r1 already, use this there in place of the last line: `birdc configure`. If you have changed something else before, choose **Reset network** first.

**Part 2: find an option in the manual**

> The firm gets a second router next week, with a new file. Before anybody starts BIRD there, you want to know whether BIRD can read the file. BIRD should only look at the file, and not start.
>
> **Which option do you give bird for this?** Type it as the manual writes it.
>
> The answer is in the manual page of BIRD, under `OPTIONS`:
>
> ```sh
> man bird
> ```

The learner types the option. The page takes `-p`, also in quotation marks and in a whole command with `bird`, and with `-c` and a file.

| Typed | Reply |
|---|---|
| `p`, `bird p` | Almost. An option begins with a dash. |
| `birdc -p`, `- p`, `-f -p`, `bird -p FILE` | Almost. The option is in there. Type only the option, as the manual writes it. |
| `-P` | Not this one. Capitals matter here: this option writes a number into a file, and BIRD starts. |
| `-c` | Not this one. It says which file BIRD reads. But BIRD then starts. Look for the option that does not start it. |
| `-d`, `-D`, `-f` | Not this one. It is about where BIRD writes its messages, or whether it stays in the foreground. BIRD starts all the same. |
| `-r`, `-v` | Not this one. It is an option for `birdc`, which talks to a BIRD that runs already. Look in the first list, for `bird`. |
| `parse`, `configure`, `check` | Almost. That is what the option does. Type the option itself. |
| Any other option that begins with a dash | Not this one. With it, BIRD starts or prints something about itself. Look for the option that reads the file, and then ends. |
| Anything else | Not this one. In the section `OPTIONS`, the first list is for `bird`. Look there for an option that reads the file, and then ends. |

Right: "**Right: `-p`.** Run this on r1:", with `bird -p` in a block. "It prints nothing, so BIRD can read the file. With a mistake in it, you see the line and the place. Whether the numbers are those of your neighbour, BIRD cannot know."

Answer (shown after three wrong tries): "The option is `-p`."

Done: "Chapter 18 done. You have joined two networks with BGP, and you can read why a session does not come up."

### Decisions for the task

1. **A form in place of an empty file.** The learner's terminal has no editor. A provider does send its customers something like this, and every value in it is typed by the learner.
2. **One mistake on the other router.** Whoever joins two networks sees only one of them. Here the learner has both, and has to find out which side is wrong.
3. **The form says `export none`.** So the session comes up first, and brings only one of the two routes. This is what 18.3 was about.
4. **Two networks, as the plan says.** A third one would need words of chapter 19.
5. **The manual question** follows from the form: whoever fills one in wants to know whether it is right before anything starts. Chapter 17 asks for an option of `birdc` in the same page, and this one is in the other list.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `birdc` | Talks to BIRD while BIRD runs. | `man bird` | [bird(8)](https://manpages.debian.org/bookworm/bird2/bird.8.en.html) |
| `ping -c 1 ADDRESS`, `ping -c 3 -W 1 ADDRESS` | Sends one or three pings. | `man ping` | [ping(8)](https://manpages.debian.org/bookworm/iputils-ping/ping.8.en.html) |
| `ip route` | Shows the routes of this host. | `man ip-route` | [ip-route(8)](https://manpages.debian.org/bookworm/iproute2/ip-route.8.en.html) |

The course has these pages already. The page of BIRD names no command of `birdc` such as `show protocols`, and sends the reader to the website of BIRD. So the lessons explain them in full. Before the guess, no note says who has a session (18.1), what *Active* means (18.2), or which way an announcement works (18.3). In the task, no note names the option.

---

## In the guest

- **No new program and no new module.** BIRD is in the guest since the beginning.
- **BIRD's own file** `/etc/bird/bird.conf` is in each scenario, and no lesson shows it. It announces the network of eth0 (`protocol direct`), and passes on to Linux only routes with a next router. In 18.1 and 18.2 it also has the line with `import all` and `export all`, so that the short file has two lines.
- **The times are short:** one second before the first call, two between calls, one or two after an error, and a neighbour that has gone silent is given up after nine seconds. So a session is up within about six seconds after `birdc configure`.
- **Linux limits how often a router says that it cannot pass a packet on.** After the pings of a check, the next ping would show no *Destination Net Unreachable*. The routers have `net.ipv4.icmp_ratelimit` set to 0.
- **The first check waits,** and only when the file of its router is right. So a check of an untouched network is quick.
- **A session can stay up for a moment after a change of the file,** because BIRD has not read it yet. So the checks read the files as well.

---

## What I verified

- Every quoted command ran in the real guest, on the site's own machine, with `spike/v86/bench/bgp-sessions-steps.mjs`: the outputs, each fix, each wrong answer that a hint names, and other right answers.
- The commands of each example and of its Try it ran on the hosts of the network to fix, and did not mend it. The one exception is `sed -i s/none/all/` on r1 in 18.3: it is the fix itself. On r2, where Try it uses it, it changes nothing.
- The states and messages were read thirty times in a row in the networks of 18.1 and 18.2, because the state changes all the time. In 18.1, r1 always said *Received: Bad peer AS* and r2 *BGP Error: Bad peer AS*, with *Idle* or *Active*. Only in the first seconds after a start of BIRD, one of them can say *Socket: Connection closed*. In 18.2, r1 said *No route to host*, with *Connect* or *Active*, and r2 *Active*.
- *OpenSent* and *OpenConfirm*, and that BIRD without these settings can wait some minutes between calls, are from BIRD's documentation. No output here shows them.

---

## What I left out

- `birdc show protocols all NAME` prints about forty lines, with many words that no lesson here needs.
- BGP inside one AS. It is not in the plan of Part 4.
- The words *filter*, *path* and *hold time*: they are in chapters 19 to 21.
- A password for a session, and a limit on how many routes a neighbour may announce. The course has no lesson on them.
