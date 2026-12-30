# Chapter 14: Loss and retransmission

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 13](tcp-connections.md). The networks are scenarios in the shared format, in `scenarios/loss-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** ping, its statistics and `-q` (1.2, 2.1), reading a manual page (2.1), tcpdump, its options `-n` and `-c`, and the time at the front of its lines (2.2, 2.4), `ip route replace default via ADDRESS` (5.2), `sysctl` (5.4), `cat` (8.2), `echo LINE > FILE` (8.3), address translation (9.1),
tcpdump's filter word `host` (12.4), a connection and its flags (13.1), `tcpdump -n -r FILE`, `seq`, `ack` and "which byte it expects next" (13.2), and `ss -tno` (13.5).

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 14.1 200 requests over a bad link | Yes, 3 choices | ping shows the loss of one direction | One of two routers loses packets towards the pc |
| 14.2 The second of six packets | Yes, 3 choices | After a loss, TCP begins again from there, or from the start | One of three cables loses many packets |
| 14.3 A message without an answer | Yes, 3 choices | TCP tries again at a steady pace | A radio that is on for only one second, and the next try has to come in it |
| Chapter 14 task | No (checked task) | — | The office uses the worst of its three lines |

Commands this chapter teaches, in order: `ping -i SECONDS`, `tc qdisc show`, `tc qdisc del dev INTERFACE root` and `tc qdisc replace dev INTERFACE root netem loss PERCENT` (14.1), and `tcpdump -ttttt` (14.3).
New words: **netem** (14.1), **retransmission** (14.2), **retransmission timeout** (14.3). In the output of tc: *qdisc*, *noqueue*, *netem*, *root*, *refcnt*, *limit*, *loss*, each in a closed list (14.1). In ss: `timer:(on,…)` in full (14.3). New message: `Error: Cannot delete qdisc with handle of zero.` (14.1). The word of the task's manual question is `tcp_retries2`.

Each lesson's idea in one sentence:

- **14.1** ping counts a loss in either direction, and only many requests show how much gets lost.
- **14.2** The other end says again and again which byte it expects, and TCP then sends only the packet that is missing.
- **14.3** Without any answer TCP waits before it tries again, and each wait is twice as long as the one before.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

**Loss is chance, and a lesson must not be.** Where the learner counts with ping, netem loses packets at random, and 200 requests make the answer safe. Where the learner reads single packets, a firewall rule in the network drops the same packets each time.

**Short lines.** Time stamps, selective acknowledgement and the window scale are off in the networks with TCP, as in chapter 13. 14.2 says in its closed list what selective acknowledgement would add.

---

## 14.1 200 requests over a bad link

### The example network (scenario `loss-both-ends`, fault `both-lose-half`)

```text
pc ──── link ──── server
10.0.1.10         10.0.1.80
```

Picture: yes.

Text before the choices:

> The link between the pc and the server is bad: each end loses half of the packets that it sends. Chance decides which ones.
>
> The pc sends 200 requests. With `-i 0.02`, ping does not wait a whole second between two of them, but only 0.02 seconds. With `-q`, it prints only the statistics.

The command, on the pc:

```sh
ping -q -c 200 -i 0.02 10.0.1.80
```

### Prediction

**About how much packet loss does ping print?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | About 50 % | "Half gets lost, so half comes back." |
| B (answer) | About 75 % | — |
| C | About 100 % | "Half on the way there and half on the way back: nothing is left." |

Feedback after the run:

- **A:** Not right. About half of the requests reach the server. Then half of the replies get lost too. So about a quarter comes back, and ping counts the rest as lost.
- **B:** Right. About half of the requests reach the server. Then half of the replies get lost too. So about a quarter comes back.
- **C:** Not right. The halves do not add up like that. About half of the requests reach the server, and half of those replies come back. That is a quarter.
- **No guess:** Answer: B. About half of the requests reach the server. Then half of the replies get lost too. So about a quarter comes back.

### What happened

Output (verified):

```text
PING 10.0.1.80 (10.0.1.80) 56(84) bytes of data.

--- 10.0.1.80 ping statistics ---
200 packets transmitted, 54 received, 73% packet loss, time 4805ms
rtt min/avg/max/mdev = 0.500/0.684/3.600/0.414 ms
```

> **Your numbers differ from these, and from run to run.** Each packet is lost or not by chance. With 200 requests, the loss is nearly always between 65 % and 85 %.
>
> **ping counts the way there and the way back.** A request that gets lost and a reply that gets lost look the same to it: no reply. So ping says *that* packets get lost, and not in which direction.
>
> **How does a host lose packets on purpose?** Linux has a part called **netem**, short for *network emulator*. It makes a good link behave like a bad one, so that people can try out their programs. This command shows it, on the pc:
>
> ```sh
> tc qdisc show dev eth0
> ```
>
> ```text
> qdisc netem 8001: root refcnt 2 limit 1000 loss 50%
> ```
>
> netem works on the packets that **leave** an interface. So whoever looks for it has to look at both ends of a link.
>
> **Few requests say little.** Suppose that a link loses 10 % of the packets. When you send five requests, all five come back more than half of the time, and the link looks good. Send 200, and you see the loss.
>
> **Where does loss come from in real life?** From a weak radio signal, a damaged cable or plug, and routers that get more packets than they can pass on. Chapter 15 comes back to the last one.
>
> Watch for: some loss does not stop a network. Pages still load, only slowly. So people say *the internet is slow today*, and not *packets get lost*.
>
> Remember: ping counts a loss in either direction, and only many requests show how much gets lost.

> **What do the words in the line of tc mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `tc` | The command. Its name is short for *traffic control*. Chapter 25 is about it. |
> | `qdisc` | What the kernel does with the packets that wait to leave an interface. |
> | `netem` | Here netem does it. On an interface without anything special stands *noqueue*: the packets leave at once. |
> | `8001:` | The number of this entry. |
> | `root` | It is for all packets of the interface. |
> | `refcnt 2` | A count that the kernel keeps for itself. |
> | `limit 1000` | At most 1000 packets can wait here. |
> | `loss 50%` | How many packets netem loses. |
>
> Without *dev* and a name, tc shows every interface, and *dev eth0* then stands in the line.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the server, take netem away:
>
>    ```sh
>    tc qdisc del dev eth0 root
>    ```
>
>    A second time, tc prints *Cannot delete qdisc with handle of zero*. That means that nothing is there to take away.
>
> 2. Now only the pc loses packets. On the pc, ask again. How much gets lost?
>
>    ```sh
>    ping -q -c 200 -i 0.02 10.0.1.80
>    ```
>
> 3. On the pc, let netem lose only 10 %. Then send five requests, a few times. How often do you see the loss?
>
>    ```sh
>    tc qdisc replace dev eth0 root netem loss 10%
>    ```
>
>    ```sh
>    ping -q -c 5 -i 0.02 10.0.1.80
>    ```

For the reviewer: 2 prints about 50 %. In 3, about six of ten runs print *0% packet loss*. A second run of the example then offers to put the network back.

### Fix the network and check it (scenario `loss-on-the-way`, fault `forgotten-test`)

```text
pc ──── office ──── r1 ──── line ──── r2 ──── hall ──── server
10.7.1.10     10.7.1.1  10.7.2.1  10.7.2.2  10.7.3.1    10.7.3.80
                    │
              test  10.7.9.1 ──── bench 10.7.9.10
```

> The pc works with the server in the hall, and since yesterday everything is slow. Yesterday somebody tried netem on the routers, and forgot to take one setting away.
>
> r1 has a setting of netem that has to stay: the line to the test bench loses packets on purpose.
>
> **Should work:** no packet gets lost between the pc and the server. The line to the test bench still loses packets.
>
> 1. On the pc, ask one host after the other on the way to the server: 10.7.1.1, 10.7.2.2 and 10.7.3.80. From which one on do packets get lost?
>
>    ```text
>    ping -q -c 200 -i 0.02 ADDRESS
>    ```
>
> 2. The loss begins on the link just before this address. Look at both of its ends:
>
>    ```sh
>    tc qdisc show
>    ```
>
> 3. Take the forgotten setting away. If tc prints *Cannot delete qdisc with handle of zero*, nothing was set there:
>
>    ```text
>    tc qdisc del dev INTERFACE root
>    ```
>
> Then choose **Check**.

The terminal starts on the pc. Its other tabs are r1, r2 and the server.

| Check | Must |
|---|---|
| `nothing-gets-lost` | pass |
| `r2-is-clean` | pass |
| `test-line-still-loses`, `r1-is-clean` | pass (they were right) |

Hints:

| Result | Hint |
|---|---|
| `test-line-still-loses` fails | The line from r1 to the test bench loses nothing any more, or not as much as before. It was right. Choose **Reset network**, and look for the other setting. |
| `r1-is-clean` fails | r1 loses packets towards the pc or r2 now, and at first it did not. Choose **Reset network**, and only take one setting away. |
| `r2-is-clean` fails, first or second wrong check | r2 still loses packets on purpose. At first, ping to r1 lost nothing, and ping to r2 did. So the loss was on the line between them. A reply can get lost as well as a request. Have you looked at both ends? |
| The same, later wrong checks | On r2, look for the line with *netem* and *loss*. After *dev* stands the name of its interface. Take the setting away there. |
| Any other result | The routers lose nothing on purpose any more, but the pc still misses replies. Is there a line with *loss* on the pc or on the server? If you do not find out why, choose **Reset network**. |

Done: "Lesson 14.1 done. Every request of the pc gets its reply."

Answer (shown after three wrong checks):

> r2 loses a quarter of what it sends to r1. On r2:
>
> ```sh
> tc qdisc del dev eth1 root
> ```

Why this fix step is not the example: in the example both ends lose packets, and you are told so. Here only one end does, and it is not the one that sends the requests.

### Decisions for 14.1

1. **The title and the question.** The plan's title, "Losing packets on purpose", would do. But the surprise is how two halves come together, so the lesson counts.
2. **Half on each side.** 50 %, 75 % and 100 % are so far apart that chance cannot mix them up with 200 requests: the result was between 65 % and 85 % in all runs, and the chance to be nearer to 50 % than to 75 % is less than one in ten thousand.
3. **As little of tc as possible.** Chapter 25 teaches it. Here are the three commands that show, set and take away one loss, and the words of one line.
4. **The hosts keep each other's hardware address,** because a lost ARP question would stop ping for a second or more. `ip neigh` shows them as *PERMANENT*.
5. **The loss is on the way back.** Whoever thinks that ping measures the way there looks at r1, finds the setting for the test bench, and takes away the wrong one.
6. **The forgotten setting is not at eth0.** The learner has typed the command with eth0 in Try it, and the example must not mend the network.

---

## 14.2 The second of six packets

### The example network (scenario `loss-one-of-six`, no fault)

```text
pc ──── lan ──── r1 ──── shore ──── station
10.0.1.10   10.0.1.1  10.0.2.1      10.0.2.80
                                    log listens at TCP port 5001
```

Picture: yes. It has the port.

Text before the choices:

> The pc sends 600 bytes to the program *log* on the station, over one connection. They go out in six packets of 100 bytes, one right after the other.
>
> r1 loses the second packet. The other five reach the station. tcpdump on the pc has recorded everything.

The command, on the pc:

```sh
tcpdump -n -r /srv/pc.pcap
```

### Prediction

**What does the pc send again?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A (answer) | Only the second packet | — |
| B | The second packet and all after it | "TCP keeps the order, so it goes on from the gap." |
| C | All six packets | "Something is missing, so the whole text goes again." |

Feedback after the run:

- **A:** Right. The station keeps the packets that came after the gap. It only needs the bytes 101 to 200.
- **B:** Not right. The station keeps the packets that came after the gap, although they came too early. It only needs the bytes 101 to 200.
- **C:** Not right. The station has said that it has the first packet, and it keeps those after the gap too. It only needs the bytes 101 to 200.
- **No guess:** Answer: A. The station keeps the packets that came after the gap. It only needs the bytes 101 to 200.

### What happened

Output (verified), without the three packets that open the connection, and with the times left out:

```text
IP 10.0.1.10.34178 > 10.0.2.80.5001: Flags [P.], seq 1:101, ack 1, win 64240, length 100
IP 10.0.1.10.34178 > 10.0.2.80.5001: Flags [P.], seq 101:201, ack 1, win 64240, length 100
IP 10.0.1.10.34178 > 10.0.2.80.5001: Flags [P.], seq 201:301, ack 1, win 64240, length 100
IP 10.0.1.10.34178 > 10.0.2.80.5001: Flags [P.], seq 301:401, ack 1, win 64240, length 100
IP 10.0.1.10.34178 > 10.0.2.80.5001: Flags [P.], seq 401:501, ack 1, win 64240, length 100
IP 10.0.1.10.34178 > 10.0.2.80.5001: Flags [P.], seq 501:601, ack 1, win 64240, length 100
IP 10.0.2.80.5001 > 10.0.1.10.34178: Flags [.], ack 101, win 65400, length 0
IP 10.0.2.80.5001 > 10.0.1.10.34178: Flags [.], ack 101, win 65400, length 0
IP 10.0.2.80.5001 > 10.0.1.10.34178: Flags [.], ack 101, win 65400, length 0
IP 10.0.2.80.5001 > 10.0.1.10.34178: Flags [.], ack 101, win 65400, length 0
IP 10.0.1.10.34178 > 10.0.2.80.5001: Flags [P.], seq 101:201, ack 1, win 64240, length 100
IP 10.0.2.80.5001 > 10.0.1.10.34178: Flags [.], ack 101, win 65400, length 0
IP 10.0.2.80.5001 > 10.0.1.10.34178: Flags [.], ack 601, win 64900, length 0
```

> **The station says the same thing again and again.** The number after *ack* is the byte that it expects next (13.2). The first packet brings the bytes 1 to 100, so the station says *ack 101*. Then the third packet comes, and byte 101 is still missing. So it says *ack 101* once more. It does so for every packet that comes after the gap.
>
> **Three repeats, and the pc sends the packet again.** The first *ack 101* answers the first packet. The next three are the repeats. Sending the same bytes again is a **retransmission**. You find it in tcpdump by its numbers: *seq 101:201* stands there twice. The pc did not have to wait for that. The packets after the gap made the station speak. One more *ack 101* can stand behind the packet that was sent again. It answers the sixth packet, and was already on its way.
>
> **Why not at the first repeat?** Packets can take different ways and overtake each other. Then a number is repeated too, although nothing is lost. After three repeats, a loss is much more likely.
>
> **One answer for everything.** When the second packet comes at last, the gap is closed. The station has all the others already, so it says *ack 601*.
>
> **The program notices nothing.** *log* gets the bytes in the right order, and none twice. But it gets the bytes after the gap only when the gap is closed. So a loss looks like a short pause.
>
> Watch for: a recording shows what passes the host on which it was made. On the pc the second packet stands there twice, and on the station once: so it was lost on the way there. If the station had it twice, its answer would have been lost on the way back, or been too slow.
>
> Remember: the other end says again and again which byte it expects, and TCP then sends only the packet that is missing.

> **What is different on your own computer?** (closed on the page)
>
> | In the lines | Meaning |
> |---|---|
> | `mss 100` in the packet with `[S.]` | This station takes at most 100 bytes in one packet, so that the text needs six. Most hosts take 1460 (13.1). |
> | `sack 1 {201:601}` | Your computer adds something like this to a repeated *ack*. With it a host also says which bytes it has after the gap. The *1* says that one such piece follows. When several packets are missing, the sender then knows which ones. These hosts have it turned off, so that the lines are short. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the station, read the recording that was made there. Where does *seq 101:201* stand now?
>
>    ```sh
>    tcpdump -n -r /srv/station.pcap
>    ```
>
> 2. On the station, see what the program *log* has written down. Is the order right?
>
>    ```sh
>    cat /srv/log.txt
>    ```

For the reviewer: 1 has *seq 101:201* once, behind *seq 501:601*. 2 has the lines of the packets 1 to 6 in this order.

### Fix the network and check it (scenario `loss-three-cables`, fault `bad-cable`)

```text
north  10.7.1.20 ──┐
east   10.7.1.30 ──┼── shops ──── server 10.7.1.80
south  10.7.1.40 ──┘
       till listens at TCP port 6001
```

> The server sends five prices to each of three shops, one price every 0.7 seconds. In one shop the prices come late again and again: its cable is damaged. The shops do not answer ping, and you have a terminal only on the server.
>
> A technician waits with a new cable. The name of the shop has to stand in the file `/etc/prices/new-cable`.
>
> **Should work:** the shop with the damaged cable gets a new one. The server then sends each price to this shop only once.
>
> 1. On the server, read the recording of the packets to and from each shop: 10.7.1.20, 10.7.1.30 and 10.7.1.40. How often does the server send the same bytes again?
>
>    ```text
>    tcpdump -n -r /srv/prices.pcap host ADDRESS
>    ```
>
>    One packet now and then gets lost on many lines. A damaged cable loses more.
>
> 2. Write the name of the shop into the file. The technician puts in the new cable, and the server sends its prices again:
>
>    ```text
>    echo NAME > /etc/prices/new-cable
>    ```
>
> Then choose **Check**. It waits for the new prices, so it can take ten seconds.

The terminal starts on the server, and it is the only one.

| Check | Must |
|---|---|
| `bad-cable-is-new` | pass |
| `file-says-south`, `file-says-east`, `file-says-north` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `file-says-north` passes | north has a new cable now, and did not need one: the server had sent it nothing twice. Compare the other two shops. |
| `file-says-east` passes | east has a new cable now. But only one packet to east had been sent again. Another shop had more of them. |
| `file-says-south` passes | The file is right, but the new recording is not there yet. Wait a few seconds, and choose **Check** again. If it stays so, choose **Reset network**. |
| Any other result, first or second wrong check | The first line of the file has to be the name of a shop, and nothing else. In each recording, look for lines of the server with the same numbers after *seq*. Which shop has the most of them? |
| Any other result, later wrong checks | In the first recording, the server sent north nothing again, and east one packet. Read the recording of 10.7.1.40, and count there. |

Done: "Lesson 14.2 done. The server sends each price only once to this shop."

Answer (shown after three wrong checks):

> To south the server sent three of its five prices again: *seq 1:12*, *seq 22:32* and *seq 32:43* stand there twice. On the server:
>
> ```sh
> echo south > /etc/prices/new-cable
> ```

> **Why did the server not wait for three repeats here?** (closed on the page, below the steps)
>
> There are no repeats to wait for. The next price comes only 0.7 seconds later, so nothing makes the shop speak. The server sends the price again after a short time without an answer. The next lesson is about this time.

Why this fix step is not the example: in the example one packet is lost, and it is known which one. Here the learner counts retransmissions, and one of them alone is no fault.

### Decisions for 14.2

1. **No `ss -ti`.** The plan named it. The guest had no kernel module for it (`tcp_diag`) when the chapter was written. It has one now, and *retrans:0/1* stands in the line, among about thirty other words that would all need an explanation here. tcpdump shows each retransmission itself, and people send each other recordings.
2. **Four packets behind the gap,** so that three repeats come. The answers take 150 ms, so that all six packets are out before the first answer comes.
3. **The station takes 100 bytes in one packet** (`advmss` in its route). Without that, Linux puts several small packets into one when it sends again, and the packet that comes again is *seq 101:501*. With full packets, as in a download, it sends only the missing one, and this is what the lesson shows.
4. **The name "fast retransmit"** is not in the text. The idea is there, and chapter 15 can name it if it needs to.
5. **A count that matters.** One shop has no loss, one has one, and one has three. So the learner has to compare.
6. **Any of the three names can be tried.** The hints say what the recording showed at first, because a new cable changes it.

---

## 14.3 A message without an answer

### The example network (scenario `loss-cable-out`, no fault)

```text
pc ──── lan ──── station
10.0.1.10        10.0.1.80
                 log listens at TCP port 5001
```

Picture: yes.

Text before the choices:

> The pc has opened a connection to the station. Right after that a cable came out, and nobody has noticed. Now the pc sends one short message.
>
> No answer comes, and nothing else goes over this connection. After 0.2 seconds, the pc sends the message again. Still no answer.
>
> With `-ttttt`, tcpdump begins each line with the time since the first packet: hours, minutes and seconds.

The command, on the pc:

```sh
tcpdump -n -ttttt -c 8 -r /srv/pc.pcap
```

### Prediction

**How long are the next three waits of the pc?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | 0.2, 0.2 and 0.2 seconds | "It tries at a steady pace." |
| B | 0.4, 0.6 and 0.8 seconds | "Each wait is a little longer, by the same step." |
| C (answer) | 0.4, 0.8 and 1.6 seconds | — |

Feedback after the run:

- **A:** Not right. The pc waits longer each time: about 0.4, 0.8 and 1.6 seconds. Each wait is twice as long as the one before.
- **B:** Not right. The waits grow faster than that: about 0.4, 0.8 and 1.6 seconds. Each one is twice as long as the one before.
- **C:** Right. Each wait is twice as long as the one before.
- **No guess:** Answer: C. The waits are about 0.4, 0.8 and 1.6 seconds. Each one is twice as long as the one before.

### What happened

Output (verified):

```text
 00:00:00.000000 IP 10.0.1.10.36670 > 10.0.1.80.5001: Flags [S], seq 817183945, win 64240, options [mss 1460], length 0
 00:00:00.000700 IP 10.0.1.80.5001 > 10.0.1.10.36670: Flags [S.], seq 3517495838, ack 817183946, win 64240, options [mss 1460], length 0
 00:00:00.001100 IP 10.0.1.10.36670 > 10.0.1.80.5001: Flags [.], ack 1, win 64240, length 0
 00:00:00.009100 IP 10.0.1.10.36670 > 10.0.1.80.5001: Flags [P.], seq 1:7, ack 1, win 64240, length 6
 00:00:00.215900 IP 10.0.1.10.36670 > 10.0.1.80.5001: Flags [P.], seq 1:7, ack 1, win 64240, length 6
 00:00:00.626600 IP 10.0.1.10.36670 > 10.0.1.80.5001: Flags [P.], seq 1:7, ack 1, win 64240, length 6
 00:00:01.458600 IP 10.0.1.10.36670 > 10.0.1.80.5001: Flags [P.], seq 1:7, ack 1, win 64240, length 6
 00:00:03.122600 IP 10.0.1.10.36670 > 10.0.1.80.5001: Flags [P.], seq 1:7, ack 1, win 64240, length 6
```

> **Take one time from the next, and you have the wait:**
>
> | Try | Seconds since the first packet | Wait before it |
> |---|---|---|
> | 1 | 0.01 | — |
> | 2 | 0.22 | 0.21 |
> | 3 | 0.63 | 0.41 |
> | 4 | 1.46 | 0.83 |
> | 5 | 3.12 | 1.66 |
>
> Your numbers can differ a little. The first wait is a bit more than 0.2 seconds, so the others are a bit more too, and Linux rounds long waits up.
>
> **No answer at all, so only the clock helps.** In 14.2 the station spoke again and again, and the pc knew soon that something was missing. Here it hears nothing. So it waits for a time, the **retransmission timeout**, and then sends the bytes again. How long the first wait is depends on how fast the other end answers as a rule. Linux waits at least 0.2 seconds.
>
> **Why twice as long each time?** Perhaps a cable is out. But perhaps a router on the way has too much to do, and throws packets away for that reason. If then all hosts sent again and again at a fast pace, it would never recover. So each one gives it more time.
>
> **Does it ever stop?** The waits grow up to two minutes. After 15 retransmissions Linux gives up, and tells the program that the connection has timed out. This takes a quarter of an hour or more.
>
> **Opening a connection works the same way.** The first `[S]` is sent again after one second, then after two, four and so on. Until a program says *timed out*, the first packet has often gone out several times.
>
> Watch for: when the cable is in again, nothing happens at first. The pc sends its message only when its wait is over, and that can take up to two minutes. Whoever does not want to wait stops the program and starts it again: a new connection begins with short waits.
>
> Remember: without any answer TCP waits before it tries again, and each wait is twice as long as the one before.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. The pc is still trying, and tcpdump still records. Read the whole recording, without *-c 8*. How many tries are there now?
>
>    ```sh
>    tcpdump -n -ttttt -r /srv/pc.pcap
>    ```
>
> 2. On the pc, look at the clock of the connection, twice, a few seconds apart:
>
>    ```sh
>    ss -tno
>    ```

The page has a closed list under step 2:

> | In the line of ss | Meaning |
> |---|---|
> | `6` under *Send-Q* | Six bytes have no answer yet. |
> | `on` in `timer:(on,5.600ms,5)` | The clock for sending again is running. |
> | `5.600ms` | The time until the next try: here 5.6 seconds. With a point in the number, ss means seconds, although it writes *ms* (13.5). Without a point, *640ms* is 0.64 seconds. Longer times look like *12sec* or *1min35sec*. |
> | `5` | How many times the bytes have been sent again. |

For the reviewer: 1 has more lines the later it is read: a try at about 6.5, 13.2 and 26.5 seconds. 2 counts down to the next try.

### Fix the network and check it (scenario `loss-radio-hour`, fault `radio-off`)

```text
hut ──── radio ──── valley
10.7.1.10           10.7.1.80
                    log listens at TCP port 6001
```

> A hut in the mountains sends a message to the valley. To save power, the radio in the valley stays on just long enough to open the connection, and then goes off. So the last message did not get through: the hut has recorded the first try and four more.
>
> The hut can send the message again, and it can turn the radio in the valley on once more, for **one second**. The file `/etc/hut/radio-on` says when: a whole number of seconds after the first try. With 8, the radio is on from second 8 to second 9. It needs some time to warm up, so a number below 4 does nothing. A number above 20 does nothing either.
>
> **Should work:** one try of the hut comes while the radio is on.
>
> 1. On the hut, read the recording. How long are the waits, and when would the next try come?
>
>    ```sh
>    tcpdump -n -ttttt -r /srv/hut.pcap
>    ```
>
> 2. In which second does the next try come? Write this number into the file, and leave out what stands behind the point. A moment later the hut begins:
>
>    ```text
>    echo NUMBER > /etc/hut/radio-on
>    ```
>
> Then choose **Check**. It waits until the radio is off again, so it can take a quarter of a minute.

The terminal starts on the hut, and it is the only one.

| Check | Must |
|---|---|
| `message-arrives` | pass |
| `file-has-a-number`, `too-early`, `too-late` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `file-has-a-number` fails | The file needs a whole number from 4 to 20. In the recording, look at the lines with `[P.]`, and at the waits between them. How long is the next one? |
| `too-early` passes | The radio was off again before the next try came, or it could not go on so early. The last try in the recording was at about 3.1, and the last wait was about 1.7 seconds. The next wait is longer. |
| `too-late` passes, first or second wrong check | The next try came before the radio was on. Add the next wait to the time of the last try, and leave out what stands behind the point. |
| The same, later wrong checks | The last wait was about 1.7 seconds, so the next one is about 3.4. The last try was at about 3.1. The two together are 6.5. |
| Any other result | The number is right, but the message has not come yet. Wait a quarter of a minute, and choose **Check** again. If it stays so, choose **Reset network**, and write the same number once more. |

Done: "Lesson 14.3 done. The message came while the radio was on."

Answer (shown after three wrong checks):

> The last try was at about 3.1 seconds, after a wait of 1.7. The next wait is twice as long, so the next try comes at about 6.5 seconds. On the hut:
>
> ```sh
> echo 6 > /etc/hut/radio-on
> ```

Below the steps, closed, "How did it go?":

> When the Check has passed, read the recording of the last round. Behind the try that got through stands the answer of the valley, with *ack 14*:
>
> ```sh
> tcpdump -n -ttttt -r /srv/last.pcap
> ```

Why this fix step is not the example: the example shows how the waits grow. Here the learner has to work out a time that no recording shows, and a real connection proves it.

### Decisions for 14.3

1. **The title.** "Waiting longer each time" is the answer.
2. **`-ttttt`** gives the time since the first packet. The learner needs this for the fix step, and the waits are easy to see. `-ttt` would give the waits, and leave the adding up to the learner.
3. **`-c 8`,** because the pc goes on trying, and the recording grows.
4. **Short waits.** The recordings are made while the network is built. The fix step needs one try that comes after 6.5 seconds, and a Check takes up to about ten seconds with a number near the right one.
5. **One second of radio, and whole numbers.** The next try came between 6.4 and 6.7 seconds in all runs, so 6 is safe. The radio opens 0.2 seconds early and closes on time, so that a slow computer has it open by then. A learner who types 6.5 also gets the radio at 6.
   On a slow device every try comes later, because the first wait has the time of the handshake in it: with a handshake of 27 ms the next try would come at about 7.5, and 6 was refused (issue #97). So the valley measures when the fourth new try comes, and moves the radio's second by as much. 6 is right on every device, and so is the second that the learner's own recording leads to.
6. **Not below 4.** With 0, 1 or 3 the radio would catch one of the tries that the recording shows, and nothing would have to be worked out.
7. **A later try counts too.** The one after the next comes at about 13.2, and a number that catches it passes, because the message has come.

---

## Chapter 14 task: Three lines for one office

### The network (scenario `loss-three-lines`, fault `each-loses`)

```text
                      ┌── line-a  10.7.2.0/24 ──┐
pc ──── office ──── r1 ── line-b  10.7.3.0/24 ── r2 ──── server
10.7.1.10     10.7.1.1└── line-c  10.7.4.0/24 ──┘        10.7.8.80
```

Picture: yes. r1 has .1 on each line, and r2 has .2.

> An office has three lines to its provider. Since this morning everything is slow. The people say that packets get lost.
>
> No line is perfect: each of the three loses some packets. r1 is your router, and it sends everything over line-a. The router r2 at the other end belongs to the provider, and you have no terminal there.

The terminal starts on r1. Its other tab is the pc. The task has two parts.

**Part 1: choose the line**

> - Measure the loss of each line. r2 answers ping on all three: at 10.7.2.2, 10.7.3.2 and 10.7.4.2.
> - Send enough packets. Numbers that come from a few packets are mostly luck.
> - Then let r1 send what goes to the internet over the line that loses least. r1 has one default route, and it decides.
>
> **Done when:** the packets of the office go over the best of the three lines.
>
> Where to look: loss and ping in 14.1, the default route in 5.2. If you want to begin again, choose **Reset network**.

| Check | Must |
|---|---|
| `office-uses-line-c` | pass |
| `office-has-the-server` | pass (it was right) |
| `office-uses-line-a`, `office-uses-line-b` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `office-uses-line-a` passes | r1 still sends over line-a. Measure all three lines, and then give r1 a default route over another one. |
| `office-uses-line-b` passes | line-b loses fewer packets than line-a. But is it the best of the three? Send at least 200 packets over each, and compare again. |
| `office-uses-line-c` passes | r1 uses the right line, but the pc gets no answers from the server. Choose **Reset network**, and change only the default route of r1. |
| Any other result | r1 does not send over any of the three lines now. After *via* has to stand an address of r2: 10.7.2.2, 10.7.3.2 or 10.7.4.2. |

Passed: "Right. Part 1 is done. The office uses its best line. In this lab line-a loses 30 %, line-b 12 % and line-c 2 %. With 200 packets, your numbers are mostly not more than 6 away from these."

Answer (shown after three wrong checks):

> line-c loses least: about 2 %. On r1:
>
> ```sh
> ip route replace default via 10.7.4.2
> ```

**Part 2: find a setting in the manual**

> TCP does not try for ever. How often Linux sends the same bytes again before it gives up an open connection is a setting of the kernel.
>
> **What is the setting called?** Type its name as the manual writes it.
>
> The answer is in the manual page for TCP. The settings are in the part */proc interfaces*, in the order of the alphabet:
>
> ```sh
> man tcp
> ```

The learner types the name. The page takes `tcp_retries2`, also in capitals, in quotation marks, with `net.ipv4.` in front, with a value behind it, in a whole command of sysctl, and with other words around it, unless one of its neighbours is there too.

| Typed | Reply |
|---|---|
| `tcp_retries1` | Not this one. After so many tries TCP only asks for another route. It does not give up yet. |
| `tcp_syn_retries` | Not this one. It is about a connection that is not open yet: how often the first packet is sent again. |
| `tcp_synack_retries` | Not this one. It is about the second packet of a connection that somebody else opens. |
| `tcp_orphan_retries` | Not this one. It is about a connection that this end has closed already. |
| `tcp_keepalive_…` | Not this one. It is about the questions of keepalive (13.5), and not about bytes that got no answer. |
| `tcp retries2`, `tcp-retries2`, `retries2`, `tcp_retries_2` | Almost. The manual writes it as one word, with *tcp* in front, one sign `_`, and the number right behind. |
| `tcp_retries`, `retries` | Not quite. Two settings begin like this, and they have a number at the end. You need the one after which TCP gives up. |
| Anything else | Not this one. In the manual, look for the word *retries*. Several settings of the kernel have it in their names. |

Right: "**Right: `tcp_retries2`.** Read it on any host:", with `sysctl net.ipv4.tcp_retries2` in a block. "It prints 15. The waits double each time, up to two minutes, so 15 tries take about a quarter of an hour, or longer on a slow way."

Answer (shown after three wrong tries): "The setting is `tcp_retries2`."

Done: "Chapter 14 done. You can measure how much a line loses, and you know how TCP mends it."

### Decisions for the task

1. **The check looks at the route, and not at a number that the learner measured.** So chance cannot fail a right answer. 200 packets show 2 % and 12 % so far apart that they are mixed up less than once in ten thousand times. Ten packets can mix them up, and the text and a hint say so.
2. **netem is on r2,** and r2 has no terminal. Otherwise `tc qdisc show` would give the numbers without a measurement.
3. **r1 changes the sender's address** of what goes out over a line (9.1), as an office router does. So the answers come back over the same line, and the one route on r1 decides.
4. **The true numbers come with the passed Check,** and not before. Then the learner can compare them with the measured ones.
5. **The setting is not named in 14.3,** only what it does. Four neighbours in the manual have replies of their own.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `ping -q -i SECONDS` | Sends requests at a pace that you choose, and prints only the statistics. | `man ping` | [ping(8)](https://manpages.debian.org/bookworm/iputils-ping/ping.8.en.html) |
| `tc qdisc` | Shows and sets what happens to the packets that leave an interface. | `man tc` | [tc(8)](https://manpages.debian.org/bookworm/iproute2/tc.8.en.html) |
| netem | Makes a good link behave like a bad one. | `man tc-netem` | [tc-netem(8)](https://manpages.debian.org/bookworm/iproute2/tc-netem.8.en.html) |
| `tcpdump -ttttt` | Shows the time since the first packet. | `man tcpdump` | [tcpdump(8)](https://manpages.debian.org/bookworm/tcpdump/tcpdump.8.en.html) |
| `ss -tno` | Shows the clock of a connection. | `man ss` | [ss(8)](https://manpages.debian.org/bookworm/iproute2/ss.8.en.html) |
| `ip route replace` | Puts a route in the place of another. | `man ip-route` | [ip-route(8)](https://manpages.debian.org/bookworm/iproute2/ip-route.8.en.html) |
| TCP on Linux | Settings and options. | `man tcp` | [tcp(7)](https://manpages.debian.org/bookworm/manpages/tcp.7.en.html) |

No page is new. The notes in the panel do not answer the question of their lesson: in 14.1 not that ping counts both directions, in 14.2 not what is sent again, and in 14.3 not how the waits grow. In the task they do not name the setting.

---

## In the guest

- **Nothing new.** netem is in the kernel's modules since chapter 1, and socat came with chapter 12.
- **A packet that is lost the same way each time:** `ct original packets N drop` in a rule of nft, with `net.netfilter.nf_conntrack_acct` at 1. The kernel counts the packets of each connection, and the packet that comes again has a higher number, so it gets through.
- **netem and ARP:** netem loses ARP too. After one good ping, `ip neigh change ADDRESS dev INTERFACE nud permanent` keeps the hardware address.
- **`ss -ti`** shows *retrans:0/1* for the connection of 14.2: nothing is on its way again now, and one packet has been sent again so far. In 14.3, after four more tries, it shows *backoff:4* and *retrans:1/4*. No lesson here uses it.
- **A socat that starts a program for a UDP packet** ends it after half a second. The program has to start a session of its own (`setsid`).

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), with the programs of chapter 12, and again on the machine that has the kernel module `tcp_diag`. This runs every
command below and compares the result:

```sh
node bench/first-network.mjs --steps ./tcp-loss-steps.mjs
```

Each of its steps says what it expects, and each gave it. Each section had a guest of its own, and four of them ran side by side, which makes the guest slow. The outputs quoted in the lessons come from these runs or an earlier
one of the same commands in the same guest. The page leaves out some of the times at the front of tcpdump's lines. A sender's own port, long sequence numbers, times and measured losses change from run to run.

**The example is not the answer (issue #20).** For 14.1 to 14.3, the steps file runs the example's commands and the Try it commands on
the hosts of the network to fix, and then the checks. The network was still broken each time.

- **14.1** 200 requests lost between 65 % and 85 %, and about 50 % after one end was mended. In the network to fix, ping to r1 lost nothing, and to r2 and the server about 25 %. Accepted: the setting taken away on r2; `loss 0%` there. Refused: the setting for the test bench taken away; a loss set on r1 or left on the pc.
- **14.2** The pc sent only *seq 101:201* again, after three repeats of *ack 101*, less than 0.22 seconds after the last packet, in all of five builds of the network. In the network to fix, nothing was sent again to north, one packet to east and three to south. Accepted: *south*, also with a capital. Refused: *north*, *east*, a word that is no shop.
- **14.3** Waits of 0.21, 0.42, 0.83, 1.66, 3.4 and 6.7 seconds, and a clock in ss that counts down. In the network to fix, the next try came 6.4 to 6.7 seconds after the first in every run. Accepted: 6 and 6.5, and 6 in 16 new builds with four guests side by side. With 40 ms more for each packet, as on a slow device, the next try came at 7.9 seconds, and 6 and 7 were accepted, and 5, 8 and 9 refused; before issue #97 was mended, 6 was refused there. Refused: 0, 1, 3, 4, 5, 7, 10 and 60, and a word.
- **Task** The three lines lost about 30 %, 12 % and 2 %. Accepted: a default route over line-c, and one for the server's network alone. Refused: line-a, line-b, no default route, one over the pc, and address translation taken away.

**The manual page.** tcp(7) says of `tcp_retries2`: "The maximum number of times a TCP packet is retransmitted in established state before giving up." It says 13 to 30 minutes, and the kernel's own text says at least 924.6 seconds.

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org: this session's network does not allow that host.
- That Linux gives up after 15 retransmissions, and that waits stop growing at two minutes: these come from the manual and the kernel's documentation, because a quarter of an hour is too long for a run.
- How ss writes a clock of more than a minute (*1min35sec*): this is from its source, not from a run.
- That a sender with selective acknowledgement learns which later bytes have come was not run here.
- Nothing was run on a real phone. No learner has tried the text.
