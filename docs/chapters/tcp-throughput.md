# Chapter 15: Throughput and congestion control

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 14](tcp-loss.md). The networks are scenarios in the shared format. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** ping and its times (1.2), reading a manual page (2.1), the MTU (7.3), `sysctl` and `sysctl -w` (5.4, 7.2), `cat`, `sed -i` and `pkill` (8.2), `echo LINE > FILE` (8.3), a port and the program behind it (12.1, 12.2), a connection, its flags, `win` and `mss` (13.1), `tcpdump -r`, `seq` and `ack` (13.2), `ss -tan` and `ss -tanp` (13.3),
`tc qdisc show` and `tc qdisc del dev INTERFACE root` (14.1), retransmission (14.2), and the retransmission timeout and `-ttttt` (14.3).

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 15.1 Three links to the server | Yes, 3 choices | The first link decides, or the speeds even out | A router holds back what it sends to the server |
| 15.2 A printer without paper | Yes, 3 choices | When the other end has no room, TCP tries again or gives up | One of three programs hangs, and the network gets the blame |
| 15.3 A near server and a far one | Yes, 3 choices | Delay does not change the speed, or divides it | A program has a window that is too small for a long way |
| 15.4 Three of a hundred packets | Yes, 3 choices | A few losses cost only a few packets | The sending host uses CUBIC over a radio that loses packets |
| Chapter 15 task | No (checked task) | — | A limit on a router, and behind it a small window |

Commands this chapter teaches, in order: `iperf3 -c ADDRESS -t SECONDS` (15.1), `iperf3 … -w SIZE` and `ss -ti` (15.3), `iperf3 … -C NAME`, `sysctl net.ipv4.tcp_congestion_control` and the same with `-w` (15.4).
New words: **Mbit/s**, **throughput** (15.1), **window** (15.2), **round trip** (15.3), **congestion**, **congestion window**, **slow start**, **congestion control**, **CUBIC**, **BBR** (15.4). In the output of iperf3: *Interval*, *Transfer*, *Bitrate*, *Retr*, *Cwnd*, *sender* and *receiver* (15.1). In tc: *tbf*, *rate*, *burst* and *lat*, in a sentence or a closed list (15.1), for chapter 25. In tcpdump: `win` in full, and *wscale* in a closed list (15.2). In ss: *Recv-Q* at a connection (15.2), and every word of `ss -ti` in the lesson or a closed list (15.3). The answer of the task's manual question is `-R`, or `--reverse`, of iperf3.

Each lesson's idea in one sentence:

- **15.1** Throughput is what arrives per second, and the slowest link on the way decides it.
- **15.2** The receiver says how much more it has room for, and at 0 the sender waits.
- **15.3** At most one window goes over in each round trip, so a long way makes a connection slow.
- **15.4** CUBIC takes a loss for a full link and slows down, and BBR measures how much the link carries.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

**The link decides, and not the processor.** The emulated hosts carry some 370 Mbit/s on a computer. Every way in this chapter has a limit of 20 Mbit/s or less, so the numbers also hold on a slow phone, if somewhat lower. The choices are far apart, and a Check looks at a setting or at the kernel's own notes. One Check measures (15.1), and its limit is far from both sides.

**The page runs one command at a time.** So iperf3 waits on the other hosts as a service of the scenario, and the copies and the maps of the fix steps run by themselves and write their speed into a file.

---

## 15.1 Three links to the server

### The example network (scenario `speed-three-links`, no fault)

```text
pc ─── 20 Mbit/s ─── r1 ─── 5 Mbit/s ─── r2 ─── 10 Mbit/s ─── server
10.0.1.10       10.0.1.1  10.0.2.1  10.0.2.2  10.0.3.1       10.0.3.80
```

Picture: yes. It has the speed of each link.

Text before the choices:

> A link carries only so many bits per second. **Mbit/s** means a million bits per second, and eight bits make one byte.
>
> The program *iperf3* measures a path: for three seconds it sends as much as it can over one TCP connection, and counts what arrives. On the server, another iperf3 waits for it.

The command, on the pc:

```sh
iperf3 -c 10.0.3.80 -t 3
```

### Prediction

**About how much does iperf3 measure from the pc to the server?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | About 20 Mbit/s | "The pc sends at the speed of its own link." |
| B | About 12 Mbit/s | "The three speeds even out." |
| C (answer) | About 5 Mbit/s | — |

Feedback after the run:

- **A:** Not right. The pc could send 20, but r1 passes on only 5. What does not fit into the slowest link has to wait, and TCP slows down.
- **B:** Not right. Fast links do not make up for a slow one. Everything has to go through each of the three, so the slowest decides: a bit less than 5.
- **C:** Right. Everything has to go through each of the three links, so the slowest one decides.
- **No guess:** Answer: C. Everything has to go through each of the three links, so the slowest one decides.

### What happened

Output (verified):

```text
Connecting to host 10.0.3.80, port 5201
[  5] local 10.0.1.10 port 54070 connected to 10.0.3.80 port 5201
[ ID] Interval           Transfer     Bitrate         Retr  Cwnd
[  5]   0.00-1.00   sec   802 KBytes  6.56 Mbits/sec    5   46.7 KBytes
[  5]   1.00-2.01   sec   457 KBytes  3.72 Mbits/sec    0   60.8 KBytes
[  5]   2.01-3.00   sec   642 KBytes  5.28 Mbits/sec    1   50.9 KBytes
- - - - - - - - - - - - - - - - - - - - - - - - -
[ ID] Interval           Transfer     Bitrate         Retr
[  5]   0.00-3.00   sec  1.86 MBytes  5.19 Mbits/sec    6             sender
[  5]   0.00-3.09   sec  1.66 MBytes  4.51 Mbits/sec                  receiver

iperf Done.
```

> **The last line counts.** The line with *receiver* says what has arrived at the server. In this run it was 1.66 MBytes in 3.09 seconds, and that makes 4.51 Mbit/s. This number is the **throughput**: what arrives, divided by the time.
>
> **The line with *sender* is a little higher.** It counts what the pc has given to its kernel. Some of that was still on the way at the end. For the same reason the first second looks faster than the others.
>
> **The slowest link decides.** The pc could send four times as fast. But r1 can pass on only 5 Mbit/s, and the packets that come too fast wait there in a queue. When the queue is full, r1 throws packets away. The pc notices this and slows down (15.4).
>
> **Why less than 5?** The link also carries the headers of Ethernet, IP and TCP, and iperf3 does not count them. They take about 5 of 100 bytes. Then there are the packets that r1 threw away, and that went out again.
>
> **Bits or bytes?** Providers sell bits per second. A browser that loads a file shows bytes per second. So on a line with 80 Mbit/s, a download shows at most 10 megabytes per second, and nothing is wrong.
>
> **Your numbers differ a little.** On a computer the last line has 4.5 to 4.8, and on a slow phone it can have 3 to 4. The hosts of this lab run in your browser. Their links are slow on purpose, so that the link decides and not your device.
>
> Watch for: a measurement tells you about the whole path. It does not say which link is the slow one.
>
> Remember: throughput is what arrives per second, and the slowest link on the way decides it.

> **What do the other words in the output mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `-c`, `-t` | The address of the server, and for how many seconds to send. |
> | *port 5201* | The port where iperf3 waits, if nobody says otherwise. |
> | `[  5]` | The number that iperf3 gives to the connection. |
> | *Interval* | From which second to which second. The first lines are for one second each, the last two for the whole run. |
> | *Transfer* | How much text went over in this time. A KByte is 1024 bytes here, and a MByte 1024 of these. |
> | *Bitrate* | The same per second, in bits. *Kbits/sec* are thousands, and *Mbits/sec* millions. |
> | *Retr* | How many packets TCP has sent again (14.2). |
> | *Cwnd* | How much the sender lets be on its way at one time. 15.4 comes back to it. |
> | *iperf Done.* | The run is over, and nothing went wrong. |

### Try it (optional)

> The lesson is done when you mend the network in the last step. All of it goes on the pc.
>
> 1. Measure only the way to r2. Which links are on it?
>
>    ```sh
>    iperf3 -c 10.0.2.2 -t 3
>    ```
>
> 2. Measure only the first link:
>
>    ```sh
>    iperf3 -c 10.0.1.1 -t 3
>    ```

For the reviewer: 1 shows a bit less than 5 again, and 2 about 19. On a slow phone 2 can show less.

### Fix the network and check it (scenario `speed-old-limit`, fault `forgotten-limit`)

```text
pc ─── office ─── r1 ─── line ─── r2 ─── hall ─── server
10.7.1.10   10.7.1.1  10.7.2.1  10.7.2.2  10.7.3.1   10.7.3.80
     20 Mbit/s         10 Mbit/s
```

> The office pays for a line with 10 Mbit/s. But since last week, copies from the pc to the server crawl. The provider has measured the line, and says that it is fine.
>
> Linux can hold back what leaves an interface. r1 and r2 use this for the line, because more than 10 Mbit/s would not fit into it. Somebody has tried out something else too, and forgot it.
>
> **Should work:** the pc gets more than 8 Mbit/s to the server. On a slow phone the first run can show only 3. The line keeps its limit of 10 Mbit/s in both directions.
>
> 1. On the pc, measure the way to r1, to r2 and to the server: 10.7.1.1, 10.7.2.2 and 10.7.3.80. After which host does it get slow?
>
>    ```text
>    iperf3 -c ADDRESS -t 3
>    ```
>
> 2. Look at the router that sends into the slow part. *tbf* is the part of Linux that holds packets back, and behind *rate* stands how much gets through:
>
>    ```sh
>    tc qdisc show
>    ```
>
> 3. Take the forgotten limit away:
>
>    ```text
>    tc qdisc del dev INTERFACE root
>    ```
>
> Then choose **Check**. It measures, so it takes a few seconds.

The terminal starts on the pc. Its other tabs are r1, r2 and the server.

> **What do the other words in the line mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `qdisc`, `root`, *refcnt* | You know them from 14.1. |
> | *tbf* | Short for *token bucket filter*. Chapter 25 is about it. |
> | *burst 10Kb* | How many bytes may leave at once. |
> | *lat 100ms* | How long a packet may wait. If it would take longer, the packet is thrown away. |

| Check | Must |
|---|---|
| `path-is-fast`, `hall-has-no-limit` | pass |
| `line-keeps-its-speed-out`, `line-keeps-its-speed-back` | pass (right from the beginning) |

Hints:

| Result | Hint |
|---|---|
| `line-keeps-its-speed-out` or `line-keeps-its-speed-back` fails | The line has lost a limit that was right. In each direction it carries 10 Mbit/s, and not more. Choose **Reset network**, and look for a limit that is not at the line. |
| `hall-has-no-limit` fails, first or second wrong check | Compare the three measurements. At first the way to r1 had about 19 Mbit/s, the way to r2 about 9, and the way to the server less than 1. So which link is slow, and which router sends into it? |
| The same, later wrong checks | r2 sends into the hall, and something there lets only 1 Mbit/s through. On r2, look for the line with *rate 1Mbit*. After *dev* stands the interface. |
| Any other result | r2 does not hold anything back towards the hall any more, but the pc still does not get through fast. Measure once more on the pc. If you do not find out why, choose **Reset network**. |

Done: "Lesson 15.1 done. The pc uses the whole line again."

Answer (shown after three wrong checks):

> r2 has a limit of 1 Mbit/s towards the hall. Its other limit belongs to the line. On r2:
>
> ```sh
> tc qdisc del dev eth1 root
> ```

Why this fix step is not the example: in the example the picture gives every speed. Here one link is slower than it should be, and only measurements show which one.

### Decisions for 15.1

1. **The title and the question.** The plan has "Measuring with iperf3". The number of a measurement can only be guessed when there is something to work out, so three links stand in a row, and the question is which one counts.
2. **5, 12 and 20** are so far apart that a slow phone does not mix them up. Unshaped, the guest carries some 370 Mbit/s on a computer.
3. **Three seconds** are enough. Shorter runs show too much of the start, because a connection begins with a burst.
4. **tc shows a limit that is right and one that is wrong.** Otherwise the learner would take away the first one they see. As little of *tbf* as possible: chapter 25 teaches it.
5. **The page accepts more than 1.2 Mbit/s,** measured from the pc. With the fault it is less than 1, and without it more than 9 on a computer, and with the browser slowed to a quarter 3 to 8. So a slow phone does not fail.

---

## 15.2 A printer without paper

### The example network (scenario `window-printer`, no fault)

```text
pc ──── lan ──── printer
10.0.1.10        10.0.1.90
                 paper listens at TCP port 9100
```

Picture: yes. It has the port.

Text before the choices:

> The pc sends a long document to the printer, over one connection. But the printer has no paper. Its program is there and keeps the connection open, and it reads nothing.
>
> What arrives has to wait in the kernel of the printer, and there is room for only 2920 bytes. No packet gets lost. tcpdump on the pc has recorded the first seconds.

The command, on the pc:

```sh
tcpdump -n -ttttt -r /srv/pc.pcap
```

### Prediction

**What does the pc do when the room is full?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | It sends the next bytes again and again, until the printer takes them | "No room is like a loss: TCP tries again." |
| B | It closes the connection | "The other end does not work, so TCP gives up." |
| C (answer) | It sends no more text, and asks now and then | — |

Feedback after the run:

- **A:** Not right. After 2920 bytes the pc sends no more text: every later packet has *length 0*. The printer has said that it has no room, so the pc only asks now and then.
- **B:** Not right. There is no `F` and no `R` in the recording. The printer still answers, and says that it has no room. So the pc waits, and asks now and then.
- **C:** Right. The printer says how much room it has. At 0 the pc waits, and asks now and then with an empty packet.
- **No guess:** Answer: C. The printer says how much room it has. At 0 the pc waits, and asks now and then with an empty packet.

### What happened

Output (verified), without the line about the recording:

```text
 00:00:00.000000 IP 10.0.1.10.51202 > 10.0.1.90.9100: Flags [S], seq 956316458, win 64240, options [mss 1460], length 0
 00:00:00.000500 IP 10.0.1.90.9100 > 10.0.1.10.51202: Flags [S.], seq 1150473683, ack 956316459, win 2920, options [mss 1460], length 0
 00:00:00.000800 IP 10.0.1.10.51202 > 10.0.1.90.9100: Flags [.], ack 1, win 64240, length 0
 00:00:00.012099 IP 10.0.1.10.51202 > 10.0.1.90.9100: Flags [.], seq 1:1461, ack 1, win 64240, length 1460
 00:00:00.012400 IP 10.0.1.90.9100 > 10.0.1.10.51202: Flags [.], ack 1461, win 1460, length 0
 00:00:00.012599 IP 10.0.1.10.51202 > 10.0.1.90.9100: Flags [P.], seq 1461:2921, ack 1, win 64240, length 1460
 00:00:00.053500 IP 10.0.1.90.9100 > 10.0.1.10.51202: Flags [.], ack 2921, win 0, length 0
 00:00:00.264400 IP 10.0.1.10.51202 > 10.0.1.90.9100: Flags [.], ack 1, win 64240, length 0
 00:00:00.264900 IP 10.0.1.90.9100 > 10.0.1.10.51202: Flags [.], ack 2921, win 0, length 0
 00:00:00.696000 IP 10.0.1.10.51202 > 10.0.1.90.9100: Flags [.], ack 1, win 64240, length 0
 00:00:01.559900 IP 10.0.1.10.51202 > 10.0.1.90.9100: Flags [.], ack 1, win 64240, length 0
 00:00:01.560300 IP 10.0.1.90.9100 > 10.0.1.10.51202: Flags [.], ack 2921, win 0, length 0
```

> **The printer says how much room it has.** You know the number after *win* from 13.1. It is the **window**: how many more bytes this end has room for. Look at the packets that come from the printer:
>
> | In the line | The printer says |
> |---|---|
> | *win 2920* | I have room for 2920 bytes. |
> | *ack 1461, win 1460* | I have the first 1460 bytes, and room for 1460 more. |
> | *ack 2921, win 0* | I have 2920 bytes, and no more room. |
>
> **At 0 the sender waits.** The pc has more text, and it may not send it. Without the window it would send on, and the printer would have to throw the bytes away.
>
> **Then the pc asks now and then.** Its packets with *length 0* are questions: is there room now? Each wait is twice as long as the one before, as in 14.3. The printer answers with *win 0*, but not every time. When the program reads again, the printer says so by itself, with a new number after *win*.
>
> **The network is fine.** Every packet arrives, and the answers come at once. Still nothing moves. The reason is a program that does not read: it hangs, it waits for a disk, or it has too much to do.
>
> **You can also see it with ss.** Bytes that wait in the kernel until the program reads them stand under *Recv-Q*, at the receiving end. This is the printer:
>
> ```text
> State Recv-Q Send-Q Local Address:Port   Peer Address:Port Process
> ESTAB 2920   0          10.0.1.90:9100     10.0.1.10:51202 users:(("paper",pid=37,fd=11))
> ```
>
> At the sending end, the bytes that have to wait stand under *Send-Q*.
>
> Watch for: a short *win 0* now and then is no fault. The program had something else to do. Look for one that stays.
>
> Remember: the receiver says how much more it has room for, and at 0 the sender waits.

> **What is different on your own computer?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | *win* is smaller than the room | The number has two bytes in the header, so it can be at most 65 535. For more, both ends agree on a factor in the packets with `S`: the window scale, *wscale* in tcpdump. After that, tcpdump shows the number without the factor. 0 is always 0. In this network the factor is turned off. |
> | The room is larger | Linux gives a fast connection more room by itself, up to some megabytes. This printer has little, so that the recording is short. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. See how much waits on each side. On the pc, and then on the printer:
>
>    ```sh
>    ss -tn
>    ```
>
>    ```sh
>    ss -tnp
>    ```
>
> 2. Put paper into the printer. Its program looks into this file every second. On the printer:
>
>    ```sh
>    echo yes > /srv/paper.txt
>    ```
>
> 3. Wait a few seconds, and read the recording again. What does the printer say first, and what does the pc do then?
>
>    ```sh
>    tcpdump -n -ttttt -r /srv/pc.pcap
>    ```

For the reviewer: 1 shows bytes under *Send-Q* on the pc, and 2920 under *Recv-Q* on the printer. In 3 the printer sends *win 2920* by itself, or answers the next question with it, and the rest of the text follows. A second run of the example then offers to put the network back.

### Fix the network and check it (scenario `window-studio`, fault `films-hangs`)

```text
studio ──── house ──── r1 ──── cellar ──── store
10.7.1.10       10.7.1.1  10.7.2.1       10.7.2.80
                          photos, music and films listen at 6001, 6002 and 6003
```

> A studio sends its work to a store in the cellar, all day long. The store has a program for each kind: *photos*, *music* and *films*. Since this morning one of them gets nothing any more.
>
> People say that the network is slow, and that the router r1 has to be changed. You have a terminal on the studio and on the store.
>
> **Should work:** all three programs get their pieces. The two that work go on without a break, so do not stop the wrong one.
>
> 1. On the studio, watch the connections. Which port of the store has no more room? It takes about ten seconds.
>
>    ```sh
>    tcpdump -n -c 20 tcp
>    ```
>
> 2. On the store, see which program does not read what has arrived:
>
>    ```sh
>    ss -tanp
>    ```
>
> 3. Stop this program. It starts again by itself after a second, and then it reads:
>
>    ```text
>    pkill PROGRAM
>    ```
>
> Then choose **Check**. It waits for a new piece, so it can take about ten seconds.

The terminal starts on the studio. Its other tab is the store.

| Check | Must |
|---|---|
| `films-arrive` | pass |
| `photos-was-left-alone`, `music-was-left-alone` | pass (right from the beginning) |

Hints:

| Result | Hint |
|---|---|
| `photos-was-left-alone` or `music-was-left-alone` fails | You have stopped a program that worked, and its connection broke off. Choose **Reset network**, and look for *win 0* before you stop one. |
| Any other result, first or second wrong check | One port of the store answers with *win 0* each time. On the store, one connection has bytes under *Recv-Q*, and they stay there. Which program stands at the end of this line? |
| Any other result, later wrong checks | Port 6003 has no room. It belongs to the program *films*. Stop it with `pkill films`. If that does not help, choose **Reset network**. |

Done: "Lesson 15.2 done. The program *films* reads again, and r1 can stay."

Answer (shown after three wrong checks):

> The packets from port 6003 have *win 0*, and *films* has bytes under *Recv-Q* that it does not read. On the store:
>
> ```sh
> pkill films
> ```

Why this fix step is not the example: in the example you are told which program does not read. Here three programs look the same, and everybody blames the network.

### Decisions for 15.2

1. **The title** says who has the trouble, and not what TCP does. The plan's "A receiver that says stop" is the answer.
2. **The window scale is off here,** as in chapters 13 and 14, so that *win* is a number of bytes and goes down before the eyes of the learner. Every other network of this chapter has it on.
3. **2920 bytes of room,** so that the whole story has a dozen lines.
4. **The studio opens a stuck connection again after 4 seconds.** Otherwise its questions would come up to two minutes apart, and twenty packets could show nothing of them. On the store the process of a given-up connection ends after 10 seconds, so that they do not pile up.
5. **The program hangs for good.** The learner stops it, as in 13.3. There a program does not close, and here it does not read: ss shows both, in two different columns.

---

## 15.3 A near server and a far one

### The example network (scenario `delay-two-servers`, no fault)

```text
                 ┌── town ── near  10.0.2.80    20 ms there and back
pc ── lan ── r1 ─┤
10.0.1.10        └── sea ─── far   10.0.3.80   200 ms there and back
   10 Mbit/s
```

Picture: yes. It has the speed and both times.

Text before the choices:

> The pc has a line with 10 Mbit/s, and nothing else on the way is slower. To the near server, iperf3 shows about 9 Mbit/s.
>
> The far server is on the other side of the sea. A packet and its answer take 200 ms, ten times as long. Both servers have room for 50 000 bytes: this is the most that their window says (15.2).

The command, on the pc:

```sh
iperf3 -c 10.0.3.80 -t 4
```

### Prediction

**About how much does iperf3 measure to the far server?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | About 9 Mbit/s, as to the near one | "The line is the same, so the speed is the same. The first bytes only come later." |
| B (answer) | About 2 Mbit/s | — |
| C | About 0.9 Mbit/s | "Ten times the delay, a tenth of the speed." |

Feedback after the run:

- **A:** Not right. After 50 000 bytes the pc has to wait for an answer, and that takes 0.2 seconds. So only five windows go over in each second: 250 000 bytes, or 2 Mbit/s.
- **B:** Right. After 50 000 bytes the pc has to wait for an answer, and that takes 0.2 seconds. So five windows go over in each second: 250 000 bytes, or 2 Mbit/s.
- **C:** Not right. To the near server the line was the limit, and not the delay. To the far one, 50 000 bytes go over in each round trip of 0.2 seconds. That makes 2 Mbit/s.
- **No guess:** Answer: B. After 50 000 bytes the pc has to wait for an answer, and that takes 0.2 seconds. So five windows go over in each second: 250 000 bytes, or 2 Mbit/s.

### What happened

Output (verified), without the first two lines:

```text
[ ID] Interval           Transfer     Bitrate         Retr  Cwnd
[  5]   0.00-1.00   sec   424 KBytes  3.47 Mbits/sec    0   97.6 KBytes
[  5]   1.00-2.00   sec   120 KBytes   984 Kbits/sec    0   97.6 KBytes
[  5]   2.00-3.00   sec   240 KBytes  1.97 Mbits/sec    0   97.6 KBytes
[  5]   3.00-4.01   sec   240 KBytes  1.96 Mbits/sec    0   97.6 KBytes
- - - - - - - - - - - - - - - - - - - - - - - - -
[ ID] Interval           Transfer     Bitrate         Retr
[  5]   0.00-4.01   sec  1.00 MBytes  2.10 Mbits/sec    0             sender
[  5]   0.00-4.21   sec   889 KBytes  1.73 Mbits/sec                  receiver
```

> **One window for each round trip.** The pc may send as much as the window says. Then it has to wait until an answer comes back. A packet and its answer make one **round trip**, and ping prints its time (1.2).
>
> | Server | Round trips per second | The window allows |
> |---|---|---|
> | near | 50 | 20 Mbit/s |
> | far | 5 | 2 Mbit/s |
>
> To the near server the window allows 20 Mbit/s, but the line carries only 10. So there the line is the limit. To the far one it is the window, and the line is idle most of the time.
>
> **The rule:** speed = window ÷ round-trip time. For the far server that is 50 000 bytes × 8 bits ÷ 0.2 s = 2 000 000 bits per second. iperf3 shows a little less, because the connection has to begin first.
>
> **Turn the rule around, and you know the window that you need:** window = speed × round-trip time. To fill 10 Mbit/s over 0.2 seconds takes 2 000 000 bits on their way, and that is 250 000 bytes.
>
> **A faster line does not help here.** With 100 Mbit/s the far server would still get 2. Only a larger window or a shorter way helps. This is one reason why large sites have servers in many countries.
>
> **ss tells you what holds a connection back.** With the letter `i`, for *information*, `ss -ti` prints a long line about each connection. Four of its words are about this lesson. They come from a run to the far server:
>
> | In the line | Meaning |
> |---|---|
> | *rtt* | *207.279/10.988*: the round trip takes 207 ms, and it varies by 11. |
> | *snd_wnd* | *48552*: the other end has room for this many bytes. |
> | *cwnd* | *68*: how many packets this end lets be on their way. This is a limit too: 15.4. |
> | *rwnd_limited* | *544ms(46.3%)*: for so long this end had to wait for room at the other end. It grows with the run. |
>
> A large number in *rwnd_limited* says: the window of the receiver is the limit, and not the line.
>
> Watch for: Linux makes its window larger by itself when a connection is fast. But a program can choose a fixed one, and then this does not happen.
>
> Remember: at most one window goes over in each round trip, so a long way makes a connection slow.

> **What do the other words of ss -ti mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | *cubic* | The rule for the sender's own limit (15.4). |
> | *wscale:2,4* | The factors for *win* in both directions (15.2). They are the number of times to double it. |
> | *rto:476* | The retransmission timeout in milliseconds (14.3). |
> | *mss*, *advmss*, *rcvmss*, *pmtu* | The most text in one packet (13.1), and the largest packet on this way (7.3). |
> | *bytes_sent*, *bytes_acked*, *bytes_received* | How many bytes went out, have an answer, and came in. |
> | *segs_out*, *segs_in*, *data_segs_out*, *data_segs_in*, *delivered* | The same, counted in packets. A packet of TCP is also called a segment. |
> | *unacked:34* | Packets without an answer yet. |
> | *notsent* | Bytes that still wait on this host. |
> | *send*, *pacing_rate*, *delivery_rate* | Speeds that the kernel works out for itself. *delivery_rate* is the one that it has measured last. |
> | *lastsnd*, *lastrcv*, *lastack* | Milliseconds since the last packet went out, brought text, or brought an answer. |
> | *busy* | For how long this end had something to send. |
> | *minrtt* | The shortest round trip so far. |
> | *rcv_space*, *rcv_ssthresh*, *rcv_rtt* | Room at this end, and the round trip as a receiver measures it. |
> | *ssthresh* | The window, in packets, at which the first fast growth ended (15.4). |
> | *sndbuf_limited* | For how long this end had no room of its own for more text. |
> | *bytes_retrans*, *retrans*, *lost*, *sacked*, *dsack_dups*, *reordering*, *reord_seen* | These show only after a loss, or when packets came in another order. *retrans:0/4* means: now none, and four since the beginning. |
> | *app_limited*, *ato* | The program had nothing to send for a while, and the time that this end waits before it answers. |

### Try it (optional)

> The lesson is done when you mend the network in the last step. All of it goes on the pc.
>
> 1. Measure the near server, and then ask both with ping. Do the times fit the picture?
>
>    ```sh
>    iperf3 -c 10.0.2.80 -t 4
>    ```
>
>    ```sh
>    ping -c 3 10.0.2.80
>    ```
>
>    ```sh
>    ping -c 3 10.0.3.80
>    ```
>
> 2. With `-w` iperf3 asks for a window of its own at both ends. *100K* is about twice as much as before. What do you expect?
>
>    ```sh
>    iperf3 -c 10.0.3.80 -t 4 -w 100K
>    ```

For the reviewer: 1 shows about 9 Mbit/s. On a slow phone it can be half of that, most of all in the first run. In the first line of ping, the time can be twice as long, because of the ARP question. 2 shows 3 to 4 Mbit/s.

### Fix the network and check it (scenario `delay-small-window`, fault `small-window`)

```text
shop ──── town ──── r1 ──── sea ──── store
10.7.1.10      10.7.1.1  10.7.2.1    10.7.2.80
   8 Mbit/s                          keep listens at 7001
```

> A shop copies its files to a store on the other side of the sea. On the shop the program *copy* sends all the time, and on the store the program *keep* takes what comes.
>
> The line carries 8 Mbit/s, and no packet gets lost. Still the copy has only about 1 Mbit/s. The shop wants to buy a faster line.
>
> **Should work:** the copy runs at about 5 Mbit/s or more, over the old line.
>
> 1. On the shop, see how fast the copy is. The program writes a new number into this file every two seconds, and after a new start of *keep* the first one takes a bit longer:
>
>    ```sh
>    cat /srv/speed.txt
>    ```
>
> 2. See what holds the connection back, and how long a round trip takes. The words stand in the tables of *What happened*:
>
>    ```sh
>    ss -ti
>    ```
>
>    ```sh
>    ping -c 4 10.7.2.80
>    ```
>
> 3. Work out the window for 5 Mbit/s, which is 5 000 000 bits per second. The window is in bytes, and *ping* prints milliseconds.
>
> 4. On the store, *keep* has its window in `/etc/keep/keep.conf`. It takes at most 200 000, and it reads the file only when it starts. When you stop it, it starts again by itself after a second:
>
>    ```text
>    cat /etc/keep/keep.conf
>    ```
>
>    ```text
>    sed -i s/OLD/NEW/ /etc/keep/keep.conf
>    pkill keep
>    ```
>
> Then choose **Check**. It waits for a new connection, so it can take a few seconds.

The terminal starts on the shop. Its other tab is the store.

| Check | Must |
|---|---|
| `window-is-large-enough` | pass |
| `copy-arrives` | pass (right from the beginning) |
| `file-has-a-number`, `file-is-large-enough`, `file-is-as-at-first` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `file-has-a-number` fails | The program *keep* cannot use its file. It needs one line with *window=* and a number of at least 3000, without spaces or points. If the file is lost, choose **Reset network**. |
| `file-is-as-at-first` passes, first or second wrong check | In the line of `ss -ti`, *rwnd_limited* has nearly the whole time. So the shop waits for room at the store. How large must the window be, so that 5 Mbit/s go over in round trips of this length? |
| `file-is-large-enough` fails, first or second wrong check | This window is still too small for 5 Mbit/s. Window = speed × round-trip time. Take the time in seconds: 150 ms are 0.15. And divide by 8, because the window is in bytes. |
| `file-is-large-enough` fails, later wrong checks | 5 000 000 bits per second × 0.15 seconds are 750 000 bits. Divided by 8 that makes 93 750 bytes. Write this number or a larger one into the file. |
| `window-is-large-enough` fails | The number in the file is large enough, but the connection still has the old window. Stop the program with `pkill keep`. It starts again by itself. |
| Any other result | The window is right, but the copy is not running yet. Wait a few seconds, and choose **Check** again. If it stays so, choose **Reset network**. |

Done: "Lesson 15.3 done. The copy runs several times as fast, over the same line." Behind it: "On the shop, look at the speed again. With 93750 it is a bit less than 5, because a round trip takes a little more than 150 ms. On a slow phone it can be lower."

Answer (shown after three wrong checks):

> A round trip takes 0.15 seconds. 5 000 000 × 0.15 ÷ 8 = 93 750 bytes. With 150 000 there is some room to spare. If you have changed the file already, choose **Reset network** first. On the store:
>
> ```sh
> sed -i s/20000/150000/ /etc/keep/keep.conf
> pkill keep
> ```

Why this fix step is not the example: the example gives the window and asks for the speed. Here the speed is given, and the learner has to measure the time and work out the window.

### Decisions for 15.3

1. **The title.** "Delay limits speed" is the answer.
2. **The window is in the text,** and so is the speed to the near server. The question needs only a division, and both wrong numbers come from a common belief.
3. **A window of 50 000 bytes** comes from the size of the servers' receive memory (`tcp_rmem`, 100 000), of which Linux offers half. The window scale is on.
4. **`ss -ti` has some thirty words.** Four are in the lesson. All the others that these networks print stand in a closed list, each with one line or with the lesson that explains it.
5. **The page checks the window and not the speed.** The kernel of the store says how much room it has given to the connection. So a slow phone passes, and a number that only looks large in the file does not.
6. **93 000 bytes are enough for the Check,** so that somebody who rounds 93 750 down is not refused.
7. **The plan wanted a predicted speed in the fix step.** That is the question of the example now, and the fix step uses the rule the other way round, because a page can check it on the network.

---

## 15.4 Three of a hundred packets

### The example network (scenario `radio-loses-packets`, no fault)

```text
pc ──── lan ──── r1 ~~~~ radio ~~~~ server
10.0.1.10   10.0.1.1  10.0.2.1      10.0.2.80
   8 Mbit/s       3 of 100 packets get lost
```

Picture: yes. It has the speed, the time and the loss.

Text before the choices:

> The way from the pc to the server carries 8 Mbit/s, and a round trip takes 0.1 seconds. The server has more than enough room.
>
> But the radio is not perfect: of every 100 packets to the server, about 3 get lost. TCP sends them again (14.2).

The command, on the pc:

```sh
iperf3 -c 10.0.2.80 -t 4
```

### Prediction

**About how much does iperf3 measure?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | More than 7 Mbit/s | "Only 3 of 100 packets have to go again, so only a little gets lost." |
| B | About 4 Mbit/s | "A loss costs time, so perhaps half is left." |
| C (answer) | About 1 Mbit/s, or less | — |

Feedback after the run:

- **A:** Not right. Sending 3 of 100 packets again would cost little. But the pc also slows down after each loss, because it takes a loss for a sign that the link is full.
- **B:** Not right. It is even less. The pc slows down after each loss, because it takes a loss for a sign that the link is full. And before it is fast again, the next packet gets lost.
- **C:** Right. The pc slows down after each loss, because it takes a loss for a sign that the link is full. And before it is fast again, the next packet gets lost.
- **No guess:** Answer: C. The pc slows down after each loss, because it takes a loss for a sign that the link is full. And before it is fast again, the next packet gets lost.

### What happened

Output (verified), without the first two lines:

```text
[ ID] Interval           Transfer     Bitrate         Retr  Cwnd
[  5]   0.00-1.00   sec   230 KBytes  1.89 Mbits/sec    3   11.3 KBytes
[  5]   1.00-2.00   sec  82.0 KBytes   672 Kbits/sec    2   8.48 KBytes
[  5]   2.00-3.00   sec  76.4 KBytes   626 Kbits/sec    2   7.07 KBytes
[  5]   3.00-4.03   sec  79.2 KBytes   632 Kbits/sec    1   8.48 KBytes
- - - - - - - - - - - - - - - - - - - - - - - - -
[ ID] Interval           Transfer     Bitrate         Retr
[  5]   0.00-4.03   sec   468 KBytes   952 Kbits/sec    8             sender
[  5]   0.00-4.13   sec   368 KBytes   729 Kbits/sec                  receiver
```

> **The sender has a limit of its own.** Nobody tells the pc how much the way can carry. So it keeps a second window, the **congestion window**: how much it lets be on its way without an answer. It is the column *Cwnd*. The smaller of the two windows counts, the receiver's or this one.
>
> **It has to find out how large.** It begins with ten packets. When the answers come, it doubles the window in each round trip. This is called **slow start**. It goes on until a packet gets lost.
>
> **Why does a loss make it stop?** A router that gets more than it can pass on puts the packets into a queue. When the queue is full, it throws packets away (15.1). That is **congestion**. So on most networks a loss means: too fast. If nobody slowed down then, hardly anything would get through for anybody.
>
> **The rule for this is called congestion control.** Most systems use **CUBIC**. After a loss it makes its window 30 % smaller, and then lets it grow again.
>
> **On the radio this goes wrong.** Its packets get lost although the link is nearly empty. CUBIC cannot know that. It gets smaller with each loss, and stays at 5 to 8 packets, about 8 KBytes. With one window for each round trip of 0.1 seconds (15.3), that makes about 0.7 Mbit/s.
>
> **BBR looks at something else.** It measures how many bytes per second arrive at the other end, and how long the shortest round trip takes. From these it works out how fast to send. A single loss does not make it slower. You choose it with `-C`:
>
> ```sh
> iperf3 -c 10.0.2.80 -t 4 -C bbr
> ```
>
> ```text
> [ ID] Interval           Transfer     Bitrate         Retr
> [  5]   0.00-4.00   sec  2.53 MBytes  5.31 Mbits/sec   50             sender
> [  5]   0.00-4.11   sec  2.17 MBytes  4.44 Mbits/sec                  receiver
> ```
>
> This is six times as much. BBR varies from run to run: on a computer it shows 4 to 6 Mbit/s here. On a slow phone it shows 2 to 4, and less when the phone has other work to do. Then run it again. CUBIC stays at 1 or less.
>
> **Why does not everybody use BBR?** Where packets get lost only when a link is full, CUBIC fills it just as well. BBR sends more packets again, and it can push other connections aside. It is the better choice for a link that loses packets by itself, such as a radio, or for a long way.
>
> **The sending end decides.** Only the host that sends the text has a congestion window for it. In Linux this setting says which rule new connections use:
>
> ```sh
> sysctl net.ipv4.tcp_congestion_control
> ```
>
> Watch for: a slow connection with a few losses does not need a faster line. Look first at where the packets get lost.
>
> Remember: CUBIC takes a loss for a full link and slows down, and BBR measures how much the link carries.

### Try it (optional)

> The lesson is done when you mend the network in the last step. All of it goes on the pc.
>
> 1. Use BBR, and look at the last line. Do it twice:
>
>    ```sh
>    iperf3 -c 10.0.2.80 -t 4 -C bbr
>    ```
>
> 2. See which rule the pc uses when nobody says anything:
>
>    ```sh
>    sysctl net.ipv4.tcp_congestion_control
>    ```

For the reviewer: 1 shows 4 to 6 Mbit/s on a computer, and 2 to 4 on a slow phone, or less when it has other work. 2 prints *cubic*.

### Fix the network and check it (scenario `radio-ship`, fault `shore-uses-cubic`)

```text
ship ~~~~ radio ~~~~ r1 ──── coast ──── shore
10.7.1.10       10.7.1.1  10.7.2.1      10.7.2.80
                                        maps listens at 7001
```

> A ship loads its maps from the shore, over a radio that loses a few packets. For each map it opens a new connection. The radio carries 8 Mbit/s, and still the maps come at less than 1.
>
> iperf3 waits for tests on the ship and on the shore. You have no terminal on r1, and nobody can mend the radio at sea.
>
> **Should work:** the maps come to the ship with the congestion control that suits this radio.
>
> 1. On the ship, see how fast the last map came:
>
>    ```sh
>    cat /srv/speed.txt
>    ```
>
> 2. Compare *cubic* and *bbr* over this radio. Measure in the direction in which the maps go:
>
>    ```text
>    iperf3 -c ADDRESS -t 4 -C NAME
>    ```
>
> 3. Set the better one for new connections, on the host where it counts:
>
>    ```text
>    sysctl -w net.ipv4.tcp_congestion_control=NAME
>    ```
>
> Then choose **Check**. It waits for the next map, so it can take ten seconds.

The terminal starts on the ship. Its other tab is the shore.

| Check | Must |
|---|---|
| `maps-come-with-bbr` | pass |
| `shore-has-bbr`, `ship-has-bbr`, `shore-has-cubic` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `shore-has-bbr` passes | The setting is right now, but no new map has come with it yet. Wait a few seconds, and choose **Check** again. If it stays so, choose **Reset network**. |
| `ship-has-bbr` passes | The ship uses BBR now, but the maps are not faster. The ship only receives them. Which host sends the text, and so has the congestion window? |
| `shore-has-cubic` passes, first or second wrong check | The maps still come with CUBIC. Which host sends them? Measure from there with both, and compare the lines with *receiver*. In the other direction no text gets lost, so there you see hardly any difference. |
| `shore-has-cubic` passes, later wrong checks | The shore sends the maps, and it still uses CUBIC. Its measurements show that BBR gets several times as much through. Set *bbr* on the shore. |
| Any other result | The shore uses neither CUBIC nor BBR now. *reno* is older than both, and slows down after each loss too. Set *bbr* on the shore. |

Done: "Lesson 15.4 done. The maps come with BBR now, and a lost packet does not slow them down." Behind it: "On the ship, wait for the next map, and look at its speed again."

Answer (shown after three wrong checks):

> The shore sends the maps, so its congestion control counts. BBR is several times as fast as CUBIC over this radio. On the shore:
>
> ```sh
> sysctl -w net.ipv4.tcp_congestion_control=bbr
> ```

Why this fix step is not the example: in the example the pc sends, and measures at the same end. Here the ship notices the fault, and the other end has to be changed.

### Decisions for 15.4

1. **The title** has the number and not the reason.
2. **The same packets get lost each time.** With chance (`netem loss`), CUBIC had between 0.5 and 4 Mbit/s in runs of four seconds, and BBR between 2.5 and 7: sometimes hardly a difference. Now r1 drops one packet of 32, by the last bits of the number that IP gives to each packet. CUBIC then had less than 1 in every run, and BBR several times as much. With the browser slowed to a quarter, BBR's first run was hardly faster than CUBIC, because the emulator still translated its code, and the runs after it had 3 and more. So the network runs BBR once while it is built, and Try it asks for two runs. The choices leave some room: *about 1, or less*.
3. **The question asks for one number,** and BBR comes in the explanation. A question "CUBIC or BBR?" would need words that no lesson has explained.
4. **Slow start, the congestion window and congestion** come here, in one place, because CUBIC cannot be understood without them.
5. **The setting has to be changed at the far end.** Most people change the host that complains.
6. **The page checks which rule the connection of a map uses,** and not its speed.

---

## Chapter 15 task: The copy of the night

### The network (scenario `speed-task`, fault `slow-copy`)

```text
office ─ house ─ r1 ─ line of the provider ─ r2 ─ cellar ─ store
10.7.1.10  10.7.1.1        8 Mbit/s     10.7.3.2      10.7.4.80
                                                      keep listens at 7001
```

Picture: yes. It has every address of the four hosts, and the speed of the line.

> Every night an office copies its files to a store. On the office the program *copy* sends, and on the store the program *keep* takes what comes. The line of the provider carries 8 Mbit/s. But the copy has about half of 1 Mbit/s, and in the morning it is not finished.
>
> You have a terminal on every host but those of the provider.

The terminal starts on the office. Its other tabs are r1, r2 and the store. The task has two parts.

**Part 1: find what holds the copy back**

> - The program *copy* writes its speed into `/srv/speed.txt` every two seconds, on the office. After a new start of *keep* the first number takes a bit longer.
> - More than one thing can hold a copy back. Mend one, and measure again.
> - iperf3 waits for tests on r1, r2 and the store. The copy runs all the time, so a test has to share the way with it.
> - The program *keep* reads its file, `/etc/keep/keep.conf`, only when it starts. When you stop it, it starts again by itself after a second. It takes a window of at most 200 000 bytes.
>
> **Done when:** nothing holds the copy below 5 Mbit/s any more.
>
> Where to look: a path in pieces in 15.1, what a connection waits for in 15.3, and the congestion window in 15.4. If you want to begin again, choose **Reset network**.

| Check | Must |
|---|---|
| `cellar-has-no-limit`, `window-is-large-enough` | pass |
| `copy-arrives` | pass (right from the beginning) |
| `file-has-a-number`, `file-is-large-enough`, `file-is-as-at-first` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `file-has-a-number` fails | The program *keep* cannot use its file. It needs one line with *window=* and a number of at least 3000, without spaces or points. If the file is lost, choose **Reset network**. |
| `cellar-has-no-limit` fails | Part of the way is much slower than the line. Measure from the office to r1 (10.7.1.1), to r2 (10.7.3.2) and to the store (10.7.4.80). After which host does it get slow, and what does this host do with the packets that it sends? |
| `file-is-as-at-first` passes | Good: the way to the store is fast now. iperf3 shows that. But the copy still has only about 1.5 Mbit/s. On the office, look at the line of `ss -ti`. What does the connection wait for? |
| `file-is-large-enough` fails | The way is fast now, but this window is too small for 5 Mbit/s. Window = speed × round-trip time. Measure the time with ping, take it in seconds, and divide by 8 to get bytes. |
| `window-is-large-enough` fails | The number in the file is large enough, but the connection still has the old window. On the store, stop the program with `pkill keep`. It starts again by itself. |
| Any other result | Nothing holds the copy back any more, but it is not running yet. Wait a few seconds, and choose **Check** again. If it stays so, choose **Reset network**. |

Passed: "Right. Part 1 is done. The copy uses most of the line. First r2 let only 1 Mbit/s into the cellar. When that was gone, the store had room for only 20 000 bytes in each round trip of 0.1 seconds, and that makes 1.6 Mbit/s."

Answer (shown after three wrong checks):

> r2 has a limit of 1 Mbit/s towards the cellar. On r2:
>
> ```sh
> tc qdisc del dev eth1 root
> ```
>
> The window of the store is too small. A round trip takes 0.1 seconds, so 5 Mbit/s need 5 000 000 × 0.1 ÷ 8 = 62 500 bytes. With 150 000 there is some room to spare. If you have changed the file already, write *window=150000* over your own number. On the store:
>
> ```sh
> sed -i s/20000/150000/ /etc/keep/keep.conf
> pkill keep
> ```

**Part 2: find an option in the manual**

> iperf3 sends from the client to the server, so it measures one direction. For the other one you would have to start an iperf3 that waits on the office, and measure from the store.
>
> There is an easier way: with one more option, the server sends and the client receives.
>
> **Which option is it?** Type it as the manual writes it.
>
> The answer is in the manual page, under the options for the client:
>
> ```sh
> man iperf3
> ```

The learner types the option. The page takes `-R` and `--reverse`, also in quotation marks, both together as in the manual, and in a whole command. The form of the page gives every word in small letters, so `-r` counts too, and the reply says that the letter is a large one.

| Typed | Reply |
|---|---|
| `--bidir` | **Not this one.** It measures both directions at the same time. You need the one that only turns the direction around. |
| `R`, `-reverse`, `reverse`, `--R` | **Almost.** The long name has two dashes in front, and the single letter has one. |
| `-s`, `-S`, `--server` | **Not this one.** With a small letter it starts an iperf3 that waits, and with a large one it sets a field in the header of the packets. |
| Anything else | **Not this one.** In the manual, look at the options for the client. The text of the right one says that the server sends to the client. |

Right:

> **Right: `-R`, or `--reverse`.** The short one is a large letter. Run this on the office:
>
> ```sh
> iperf3 -c 10.7.4.80 -t 3 -R
> ```
>
> Now the store sends. The line *Reverse mode, remote host 10.7.4.80 is sending* says so. The way back has no limit here, so the number is larger. How much larger depends on your device.

Answer (shown after three wrong tries): "The option is `-R`. Its long name is `--reverse`."

Done: "Chapter 15 done. You can find out what holds a connection back: a link, a window, or a loss."

### Decisions for the task

1. **Two things in a row.** The limit on r2 hides the window: with it, the copy has about 0.5 Mbit/s, and `ss -ti` shows a wait for room in both cases. When the limit is gone, iperf3 is fast and the copy is not. That is the difference between a path and one connection.
2. **A loss is not among them.** 15.4 stands under "Where to look", so that the learner has to rule it out: *Retr* and `ss -ti` show no loss that matters once the limit is gone.
3. **The page tells what held the copy back only after the Check has passed.** A page cannot check a sentence, and the plan's title was "Explain the throughput of a path".
4. **5 Mbit/s of 8.** The sum gives 62 500 bytes. The Check takes 62 000 and more, and looks at the kernel's note and not at the speed.
5. **The option turns up in no lesson.** `--bidir`, its neighbour in the manual, has a reply of its own.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `iperf3 -c ADDRESS` | Measures how fast a path is. | `man iperf3` | [iperf3(1)](https://manpages.debian.org/bookworm/iperf3/iperf3.1.en.html) |
| `ss -ti` | Shows what the kernel knows about a connection. | `man ss` | [ss(8)](https://manpages.debian.org/bookworm/iproute2/ss.8.en.html) |
| `tc qdisc` | Shows and changes what happens to the packets that leave an interface. | `man tc` | [tc(8)](https://manpages.debian.org/bookworm/iproute2/tc.8.en.html) |
| tbf | Holds packets back. | `man tc-tbf` | [tc-tbf(8)](https://manpages.debian.org/bookworm/iproute2/tc-tbf.8.en.html) |
| `sysctl -w NAME=VALUE` | Changes a setting of the kernel. | `man sysctl` | [sysctl(8)](https://manpages.debian.org/bookworm/procps/sysctl.8.en.html) |

No page is new. The notes in the panel do not answer the question of their lesson: in 15.1 not that the slowest link counts, in 15.2 not that the sender waits, in 15.3 not that a window goes over in each round trip, and in 15.4 not that a loss makes TCP slower. In the task they name neither what holds the copy back nor the option.

---

## In the guest

- **`inet_diag` and `tcp_diag`:** without these two kernel modules `ss -ti` prints only *rto*, *cwnd*, *ssthresh* and *reordering*. They came into the machine for this chapter. iperf3, `tcp_bbr`, `sch_tbf` and `sch_netem` were there.
- **The same loss each time:** `ip id and 0x1f == 5 drop` in a rule of nft drops one packet of 32. The sending host has *tso* and *gso* off (ethtool), so that each packet has a number of its own.
- **A run must not know of the one before:** Linux keeps notes about each destination, and a new connection begins with them. `net.ipv4.tcp_no_metrics_save` is 1 in these networks, so BBR after CUBIC is as fast as BBR alone.
- **A program that does not read:** socat with `nofork` gives the connection to a small shell script under the program's name, and the script reads nothing. ss then shows one program with the right name.
- **A window of a fixed size:** `rcvbuf=N` of socat. Linux doubles the number, and offers half of it as the window. The most is `net.core.rmem_max`, 212 992 bytes, for all hosts of the lab together.
- **The size of the window that a connection has:** `rb` in `ss -tm` is twice the window. The Checks read this.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), with the programs of chapter 12 and the two modules above. This runs every
command below and compares the result:

```sh
node bench/first-network.mjs --steps ./tcp-throughput-steps.mjs
```

Each of its steps says what it expects, and each gave it. Each section had a guest of its own, and four of them ran side by side, which makes the guest slow. The outputs quoted in the lessons come from these runs or an earlier
one of the same commands in the same guest. Speeds, ports, long numbers and times change from run to run.

**The example is not the answer (issue #20).** For each lesson and the task, the steps file runs the example's commands and the Try it commands on
the hosts of the network to fix, and then the checks. The network was still broken each time.

**The numbers, with the browser at full speed and slowed to a quarter:**

| Measured, Mbit/s | Full speed | A quarter |
|---|---|---|
| 15.1, the whole way | 4.5 to 4.8 | 2.9 to 4.1 |
| 15.1, only the first link | 18 to 19 | 9 |
| 15.1, the mended network | 9.1 | 3.0 to 8.0 |
| 15.3, the near server | 9.1 to 9.5 | 3.5 to 7.8 |
| 15.3, the far server | 1.7 | 1.6 to 1.7 |
| 15.3, the far server with `-w 100K` | 3.4 to 3.9 | 3.2 to 3.3 |
| 15.4, CUBIC | 0.6 to 0.9 | 0.6 to 0.9 |
| 15.4, BBR | 4.3 to 6.5 | 1.2 to 4.5 |

The first run after the network is built is the slowest, because the emulator still has to translate the code that sends. For the quarter, two or three guests ran side by side. The row of BBR is from before the network ran it once while it is built. With that, and four guests at a quarter of the speed on four processors, the first run of BBR had 0.9 to 2.4, the second 2.3 to 4.6, and CUBIC 0.6 to 0.9.

- **15.1** Accepted: the limit taken away on r2; a limit of 20 Mbit/s in its place. Refused: the limit of the line taken away, on r1 or on r2.
- **15.2** After *win 0* the pc sent no text, in every build. In the network to fix, only port 6003 answered with *win 0*, also after the studio had opened the connection again. Accepted: *films* stopped. Refused: *music* or *photos* stopped.
- **15.3** Every word that `ss -ti` printed in these networks is in the lesson's tables. Accepted: a window of 93 000, 93 750, 150 000 and 1 000 000 bytes, the last cut to 200 000 by the program. Refused: 20 000 and 50 000; *93.750* and a word; the file changed without stopping the program.
- **15.4** CUBIC and BBR one after the other, in all runs with the same result. Accepted: *bbr* on the shore, also with *bbr* on the ship. Refused: *bbr* on the ship alone; *reno* on the shore.
- **Task** Accepted: both faults mended, in either order; a window of 62 500. Refused: one of the two alone; a window of 30 000.

**The manual page.** iperf3(1) says of `-R`: "reverse the direction of a test, so that the server sends data to the client".

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org: this session's network does not allow that host.
- That CUBIC makes its window 30 % smaller, that BBR can push other connections aside, and that most systems use CUBIC: these are common knowledge and not measurements.
- That a browser shows bytes and a provider sells bits, and that large sites have servers in many countries.
- Nothing was run on a real phone. No learner has tried the text.
