# Chapter 25: Traffic control

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 11](ipv6.md). The networks are scenarios in the shared format, in `scenarios/tc-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** ping, its lines and its statistics (1.2), ARP (2.3), reading a manual page (2.1), routers and which interface leads where (5.1, 5.2), a full-size packet (7.3), ports (12.2), and from chapter 14 `ping -i SECONDS`, `tc qdisc show`, `tc qdisc del dev INTERFACE root`, `tc qdisc replace dev INTERFACE root netem loss PERCENT` and
the words of the line that tc prints (14.1), and sending again (14.2). iperf3 comes from chapter 15, and 25.2 says again in two sentences what its last line means. It relies on nothing of chapters 16 to 24.

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 25.1 A ping beside a large file | Yes, 3 choices | A small packet always finds room, or a full line lets nothing else through | A long queue on one of two routers makes everything late |
| 25.2 Limiting a rate | Yes, 3 choices | A limit on an interface holds for everything that passes there | The limit for downloads stands at the interface where uploads leave |
| 25.3 Delay, jitter and loss | Yes, 3 choices | Jitter only adds, or a delay counts on the way there and back | The shortest and the longest time were typed as delay and jitter |
| Chapter 25 task | No (checked task) | — | The link is too good: make it a mobile network, each way with its own rate |

Commands this chapter teaches, in order: `tc -s qdisc show`, `netem` with `rate RATE` and `limit PACKETS` (25.1), `tc qdisc replace dev INTERFACE root tbf rate RATE burst SIZE latency TIME` (25.2), `netem` with `delay TIME JITTER`, and several of its settings in one command (25.3).
New words: queue (25.1), token bucket filter (25.2), jitter (25.3). In the output of tc: `rate`, `Sent`, `dropped`, `overlimits`, `requeues`, `backlog` (25.1), `tbf`, `burst`, `lat` (25.2), `delay` with one or two times (25.3). The word of the task's manual question is `slot`.

Each lesson's idea in one sentence:

- **25.1** Packets wait in front of the slowest place on their way, and a small one waits behind the large ones.
- **25.2** A limit works on what leaves an interface, so it has to stand where the packets leave.
- **25.3** Delay is the middle of the times, and jitter is how far they go to both sides.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

**The numbers do not depend on the phone.** Every rate in this chapter is 4 Mbit per second or less, and every delay is tens of milliseconds or more. The emulated machine keeps those also when the browser has a quarter of its speed. What a machine does without a limit is different on each one, and the text says so where it shows such a number. The checks read the
settings with tc, and what they measure as well has wide bounds.

---

## 25.1 A ping beside a large file

### The example network (scenario `tc-shared-line`, no fault)

```text
pc      10.0.1.10 ──┐
                    ├── home ── router ── slow line ── server
laptop  10.0.1.20 ──┘                                  10.0.2.10
```

Picture: yes. It marks the line between the router and the server as slow, with *1 Mbit per second*.

Text before the choices:

> The router sends everything that goes to the server over one slow line. It carries 1 megabit (1 Mbit) per second. When nobody else sends, a ping from the pc takes a few milliseconds.
>
> Now the laptop sends a large file to the server, as fast as it can, and goes on and on. Meanwhile the pc sends five small pings.

The command, on the pc:

```sh
ping -c 5 10.0.2.10
```

### Prediction

**What does the pc get?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | Replies after a few milliseconds, as before | "A ping is so small that there is always room for it." |
| B (answer) | Replies after about half a second | — |
| C | No replies | "The file takes the whole line, so nothing else gets through." |

Feedback after the run:

- **A:** Not right. A ping is small, but it does not pass the packets of the file. It waits behind them, for about half a second.
- **B:** Right. The ping waits on the router, behind the packets of the file that came before it.
- **C:** Not right. The line is full, but it takes one packet after the other, whoever sent it. So the pings get their turn, about half a second later.
- **No guess:** Answer: B. The ping waits on the router, behind the packets of the file that came before it.

### What happened

Output (verified):

```text
PING 10.0.2.10 (10.0.2.10) 56(84) bytes of data.
64 bytes from 10.0.2.10: icmp_seq=1 ttl=63 time=486 ms
64 bytes from 10.0.2.10: icmp_seq=2 ttl=63 time=532 ms
64 bytes from 10.0.2.10: icmp_seq=3 ttl=63 time=528 ms
64 bytes from 10.0.2.10: icmp_seq=4 ttl=63 time=530 ms
64 bytes from 10.0.2.10: icmp_seq=5 ttl=63 time=524 ms

--- 10.0.2.10 ping statistics ---
5 packets transmitted, 5 received, 0% packet loss, time 4009ms
rtt min/avg/max/mdev = 486.300/520.048/532.275/17.091 ms
```

> **Where was the ping for half a second?** On the router. Packets come from the laptop faster than the line can take them. The router keeps them in a **queue** and sends them in the order in which they came. A ping goes to the end of it.
>
> **You can see the queue.** With `-s`, tc also prints numbers from the interface. This is `eth1` of the router, the one with the line:
>
> ```sh
> tc -s qdisc show dev eth1
> ```
>
> ```text
> qdisc netem 8001: root refcnt 2 limit 1000 rate 1Mbit
>  Sent 1113812 bytes 764 pkt (dropped 0, overlimits 0 requeues 0)
>  backlog 64Kb 44p requeues 0
> ```
>
> - The words `rate 1Mbit` make the line slow. In chapter 14 netem lost packets, and here it sends at most 1,000,000 bits per second.
> - The words `limit 1000` say how many packets may wait.
> - *Sent* counts what has left since the setting was made, and *dropped* what was thrown away.
> - *backlog* is the queue at this moment: 44 packets wait, with 64 KB together.
>
> **So half a second can be calculated.** A full packet has 1500 bytes, and 14 more for the Ethernet header. That makes 1514 bytes, or 12,112 bits. The line needs about 12 milliseconds for it. For 44 of them, that is 528 milliseconds.
>
> **A longer queue does not make the line faster.** The file arrives at 1 Mbit per second, whether 5 packets wait or 500. The other packets on the line only come later. This is why a video call at home can break up while somebody sends photos. The usual name for it is *bufferbloat*.
>
> **And `noqueue`?** Most interfaces in this course say that. They pass each packet on at once, so nothing waits there.
>
> Watch for: nothing is lost here, and no command reports a fault. A long queue shows only in the time that packets take.
>
> Remember: packets wait in front of the slowest place on their way. A new packet waits for all that came before it.

> **What do the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `pkt` | Short for *packets*. |
> | `64Kb`, `44p` | Bytes and packets. In this line of tc, a *b* stands for bytes and *Kb* for 1024 of them. In a rate, *bit* is written out. |
> | `overlimits` | How often a packet had to wait because of a limit. netem does not count this and leaves it at 0. The limit in 25.2 counts it. |
> | `requeues` | How often a packet had to go back into the queue because the hardware could not take it. It stays 0 here. |
> | `8001:`, `root`, `refcnt 2` | As in 14.1: a number that Linux gives to the setting, its place at the interface, and a number for the kernel only. |
> | `Sent 0 bytes` | Beside `noqueue`, all numbers are 0. Nobody counts there, also when packets pass. |
>
> A real network card has a queue as well. On many Linux systems it is of the kind `fq_codel`, which lets the senders take turns and throws packets away early, before the queue gets long. Then a ping hardly waits for a file.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the router, look at the queue twice. Which numbers grow, and which stay about the same?
>
>    ```sh
>    tc -s qdisc show dev eth1
>    ```
>
> 2. Let only 10 packets wait. The command names the rate as well, because the line has to stay what it is:
>
>    ```sh
>    tc qdisc replace dev eth1 root netem rate 1mbit limit 10
>    ```
>
> 3. On the pc, ping again. Then look at *dropped* on the router:
>
>    ```sh
>    ping -c 10 10.0.2.10
>    ```
>
>    The replies come after about 0.1 seconds. But the short queue is often full, and what comes then is dropped. That can be a ping too. The laptop notices the loss, sends the packet again and goes slower (chapters 14 and 15).

For the reviewer: *Sent* grows by about 125,000 bytes per second, and *backlog* stays near 64 KB. With 10 packets, pings take 75 to 110 ms, and about one in five gets lost.

### Fix the network and check it (scenario `tc-full-queue`, fault `long-queues`)

```text
desk    10.7.1.10 ──┐
                    ├── shop ── r1 ── slow line ── r2 ── server
tablet  10.7.1.20 ──┘                                   10.7.3.10
```

Picture: yes. It has the names of the interfaces at both ends of the line: `eth1` on r1 and `eth0` on r2.

> In a shop, the tablet loads a large file from the server all day long. The line between r1 and r2 carries 2 Mbit per second in each direction. While the file loads, the desk waits half a second for each reply of the server.
>
> **Should work:** at most 10 packets wait at the place where they pile up. A ping from the desk takes clearly less than 0.3 seconds, and the line is as fast as before.
>
> 1. On the desk, ping the server:
>
>    ```sh
>    ping -c 5 10.7.3.10
>    ```
>
> 2. r1 and r2 each have an interface to the line. Look at both. Where do packets wait?
>
>    ```text
>    tc -s qdisc show dev INTERFACE
>    ```
>
> 3. There, let at most 10 packets wait. Keep the rate of the line:
>
>    ```text
>    tc qdisc replace dev INTERFACE root netem rate 2mbit limit 10
>    ```
>
> Then choose **Check**. A ping may get lost now and then: that is the price of a short queue.

The tabs are desk, tablet, r1, r2 and server.

| Check | Must |
|---|---|
| `full-queue-is-short`, `desk-waits-little` | pass. The first one takes 2 to 10 packets. For the second one, the fastest of ten pings counts, while the file loads |
| `line-down-is-as-fast`, `line-up-is-as-fast` | pass (they were right) |
| `empty-queue-is-short`, `full-queue-is-too-short`, `full-queue-was-changed` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `line-down-is-as-fast` fails | On r2, `eth0` does not say *rate 2Mbit* any more. The line itself carries 2 Mbit per second, so this has to stay. Set it again, together with the limit, or choose **Reset network**. |
| `line-up-is-as-fast` fails | The same for r1 and `eth1`. |
| `full-queue-is-too-short` passes | On r2, there is almost no room left at `eth0`: a packet that has to wait is dropped. Let 10 packets wait. |
| `full-queue-was-changed` passes | This is the right queue, and it is shorter now. But more than 10 packets can still wait at `eth0` of r2. |
| `full-queue-is-short` fails, `empty-queue-is-short` passes, first or second wrong check | You have changed the queue on r1. Was anything waiting in it? The file comes from the server. Which router sends it over the line? |
| `full-queue-is-short` fails, first or second wrong check | Compare *backlog* at the two ends of the line: `eth1` on r1, and `eth0` on r2. At one of them, hardly anything waits. |
| `full-queue-is-short` fails, later wrong checks | The file goes from the server over r2 to the shop. So its packets wait on r2, at `eth0`. Set the limit there to 10. |
| Any other result | The queue is short now, but the pings are still late or get lost. Wait a few seconds and choose **Check** again. If that does not help, choose **Reset network**. |

Done: "Lesson 25.1 done. The file still loads at the speed of the line, and the desk hardly waits."

Answer (shown after three wrong checks):

> The file comes from the server, so its packets wait on r2, in front of the line. On r2:
>
> ```sh
> tc qdisc replace dev eth0 root netem rate 2mbit limit 10
> ```

Why this fix step is not the example: in the example the file goes out, and the queue is at the only router. Here it comes in, there are two routers with the same setting, and only the direction of the file says where the queue is. The command of Try it sets the wrong rate, and at `eth1`.

### Decisions for 25.1

1. **The title.** "Every interface has a queue" says half of the answer, and in this course it is not true: most interfaces say `noqueue`. The new title says what the learner sees.
2. **A queue that has something in it.** The plan asks only to read it. A queue is worth reading when it explains something, so the lesson begins with a ping that is late.
3. **The queue has the same length on every device.** The laptop never has more than 64 KB under way. That is 44 packets, whatever the speed of the browser. The sending host cuts its data into single packets itself, so that one packet in the queue is one packet of 1514 bytes.
4. **The slow line is netem with a rate,** and not the filter of 25.2, because chapter 14 has explained this line of tc.
5. **The short queue loses pings,** and the text says so. The check takes the fastest of ten.

---

## 25.2 Limiting a rate

### The example network (scenario `tc-one-limit`, no fault)

```text
pc ──── office ──── server
10.0.3.10           10.0.3.20
```

Picture: yes. It marks `eth0` of the pc with *limit: 0.5 Mbit per second*.

Text before the choices:

> Somebody has set a limit of 0.5 Mbit per second at `eth0` of the pc, with this command. The word `tbf` is explained after the run:
>
> ```sh
> tc qdisc replace dev eth0 root tbf rate 500kbit burst 10kb latency 100ms
> ```
>
> Now iperf3 measures for 3 seconds how fast data comes from the server to the pc. After `-c` stands the host to measure with, where a second iperf3 waits. With `-R`, that host is the one that sends.

The command, on the pc:

```sh
iperf3 -c 10.0.3.20 -t 3 -R
```

### Prediction

**How fast does the data come to the pc?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | About 0.25 Mbit per second | "Sending and receiving share the limit." |
| B | About 0.5 Mbit per second | "The limit is on `eth0`, and everything passes there." |
| C (answer) | Many times faster than 0.5 Mbit per second | — |

Feedback after the run:

- **A:** Not right. Nothing is shared here. The limit holds only for what the pc sends, and this data comes from the server.
- **B:** Not right. The data passes `eth0` of the pc, but it arrives there. The limit holds only for what leaves.
- **C:** Right. The limit holds for what leaves the pc. This data leaves the server, and there is no limit there.
- **No guess:** Answer: C. The limit holds for what leaves the pc. This data leaves the server, and there is no limit there.

### What happened

Output (verified):

```text
Connecting to host 10.0.3.20, port 5201
Reverse mode, remote host 10.0.3.20 is sending
[  5] local 10.0.3.10 port 49522 connected to 10.0.3.20 port 5201
[ ID] Interval           Transfer     Bitrate
[  5]   0.00-1.00   sec  2.50 MBytes  21.0 Mbits/sec
[  5]   1.00-2.00   sec  3.75 MBytes  31.5 Mbits/sec
[  5]   2.00-3.01   sec  3.42 MBytes  28.5 Mbits/sec
- - - - - - - - - - - - - - - - - - - - - - - - -
[ ID] Interval           Transfer     Bitrate         Retr
[  5]   0.00-3.32   sec  10.6 MBytes  26.9 Mbits/sec    0             sender
[  5]   0.00-3.01   sec  9.67 MBytes  27.0 Mbits/sec                  receiver

iperf Done.
```

> **The line that ends in *receiver* has the answer.** It was measured at the end where the data arrives. Look at *Bitrate*, in bits per second. Your number is a different one. It shows how fast your device is, and on a slow phone it can be ten times smaller.
>
> **A qdisc works on packets that leave.** It is the queue in front of an interface, and what arrives has no queue there. That was so for the loss in chapter 14 too. To limit what the pc *loads*, somebody has to set the limit where these packets leave: on the server, or on a router on the way.
>
> **What the command says:**
>
> - The word `tbf` is short for *token bucket filter*. Think of a bucket into which tokens fall at a steady rate, one for each byte. A packet may leave when there are enough tokens for its size.
> - The part `rate 500kbit` is how fast the tokens come: 500,000 bits per second.
> - The part `burst 10kb` is the size of the bucket. After a pause it is full, and then 10 KB may leave at once. A packet that is larger than the bucket never leaves, so it should hold a few packets.
> - The part `latency 100ms` is how long a packet may wait for its tokens. Those that would have to wait longer are dropped. So the queue stays short, unlike the one in 25.1.
>
> **Why not netem, as in 25.1?** It has a rate too, but it is made to play a bad line. For a limit that somebody really wants, people take *tbf* or one of its relatives.
>
> Watch for: in tc, `mbit` means megabits, but `mbps` means mega*bytes* per second. That is eight times as much.
>
> Remember: a limit holds for the packets that leave an interface. Set it at the interface where those packets leave.

> **What do the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `Reverse mode` | Because of `-R`: the server sends. |
> | `[  5]`, `[ ID]` | A number for the connection. |
> | `local … port … connected to …` | The two ends of the connection, with their ports (12.2). |
> | `Interval`, `Transfer` | From which second to which, and how much came in this time. The lines above the dashes are for one second each, and those below them for the whole time. |
> | `Retr`, `sender` | What the sending end counted. *Retr* is how many packets it had to send again (14.2). |
> | `Cwnd` | Only when the pc sends, as in Try it: how much it lets be under way at once (chapter 15). |
> | `lat 100ms`, `burst 10Kb`, `500Kbit` | So tc prints what you typed as *latency*, *burst* and *rate*. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Now let the pc send. Without `-R`, iperf3 measures that:
>
>    ```sh
>    iperf3 -c 10.0.3.20 -t 3
>    ```
>
> 2. Look at the limit on the pc. The number *overlimits* says how often a packet had to wait for its tokens:
>
>    ```sh
>    tc -s qdisc show dev eth0
>    ```
>
> 3. On the server, set the same limit. Then load once more on the pc:
>
>    ```sh
>    tc qdisc replace dev eth0 root tbf rate 500kbit burst 10kb latency 100ms
>    ```
>
>    ```sh
>    iperf3 -c 10.0.3.20 -t 3 -R
>    ```

For the reviewer: in 1 and in 3 the receiver's line says about 0.5 Mbit per second (as *Kbits/sec*).

### Fix the network and check it (scenario `tc-wrong-side`, fault `limit-on-eth1`)

```text
guest ──── cafe ──── r1 ──── net ──── server
10.7.4.10       eth0    eth1          10.7.5.10
```

Picture: yes, with the names of both interfaces of r1. It does not mark the limit.

> In a café, somebody has set a limit on r1, so that the guests together leave room on the line for others. It does not work: a guest who loads a film still loads as fast as before.
>
> **Should work:** the guest loads at most 2 Mbit per second, and there is no limit on what the guest sends.
>
> 1. On the guest, measure both directions, first loading and then sending:
>
>    ```sh
>    iperf3 -c 10.7.5.10 -t 3 -R
>    ```
>
>    ```sh
>    iperf3 -c 10.7.5.10 -t 3
>    ```
>
> 2. On r1, look for the limit:
>
>    ```sh
>    tc qdisc show
>    ```
>
> 3. On r1, take it away where it is wrong, and set it where it belongs:
>
>    ```text
>    tc qdisc del dev INTERFACE root
>    ```
>
>    ```text
>    tc qdisc replace dev INTERFACE root tbf rate 2mbit burst 10kb latency 100ms
>    ```
>
> Then choose **Check**.

The tabs are guest, r1 and server.

| Check | Must |
|---|---|
| `downloads-are-limited`, `uploads-are-free`, `download-is-measured` | pass. The first two read the settings on r1, and the third one loads for two seconds and takes 0.5 to 3 Mbit per second |
| `guest-reaches-server`, `hosts-are-free`, `server-is-free` | pass (they were right) |
| `eth0-has-another-rate` | not needed to pass; it only chooses a hint |

Hints:

| Result | Hint |
|---|---|
| `hosts-are-free` or `server-is-free` fails | The guest (the server) has a setting of tc now, and at first it had none. Take it away there. The limit belongs on r1, for all guests together. |
| `downloads-are-limited` fails, `eth0-has-another-rate` passes | On r1, `eth0` has a limit now, but not one of 2 Mbit per second. Look at *rate* in the line that tc prints. In tc, `mbit` means megabits, and `mbps` is eight times as much. |
| `downloads-are-limited` and `uploads-are-free` fail, first or second wrong check | On r1, the limit is at `eth1`. Which packets leave r1 there: those that the guest loads, or those that the guest sends? |
| `downloads-are-limited` fails, `uploads-are-free` passes, first or second wrong check | There is no limit at `eth1` any more, so the guest sends freely. What the guest loads has no limit yet. At which interface does it leave r1? |
| `downloads-are-limited` fails, later wrong checks | What the guest loads leaves r1 at `eth0`. Set the limit of 2 Mbit there. If there is still one at `eth1`, take it away. |
| `uploads-are-free` fails | The guest loads with a limit now. But the old limit is still at `eth1`, and holds back what the guest sends. Take it away. |
| `guest-reaches-server` fails | The limit is in the right place, but large packets do not get through. Look at *burst* in the line that tc prints. A packet can have 1514 bytes, and the bucket has to be larger than that. |
| Any other result | The settings look right, but the measurement did not. Choose **Check** once more. If that does not help, choose **Reset network**. |

Done: "Lesson 25.2 done. The guest loads at most 2 Mbit per second, and sends without a limit."

Answer (shown after three wrong checks):

> What the guest loads leaves r1 at `eth0`. On r1:
>
> ```sh
> tc qdisc del dev eth1 root
> tc qdisc replace dev eth0 root tbf rate 2mbit burst 10kb latency 100ms
> ```
>
> If the first command says *Cannot delete qdisc with handle of zero*, the limit is gone from there already.

Why this fix step is not the example: the example has no router. There the learner sees that a limit misses what arrives. Here they have to find out at which of two interfaces the packets leave.

### Decisions for 25.2

1. **The rate is 0.5 Mbit,** so that the limit and the speed without a limit are far apart also on a slow phone. With a quarter of the speed, and other machines running beside it, the emulated hosts still reached 3 Mbit per second.
2. **Nobody has to believe the number.** The question asks only for "many times faster", because each device has its own.
3. **The check does not measure what the guest sends.** Without a limit, that is the speed of the phone. So it reads the setting there.
4. **netem with a rate passes as well.** It does what the task asks, and 25.1 has taught it.
5. **Limits for what arrives** exist in Linux (*ingress*, *ifb*). They only drop packets that have used the line already, or need a second interface. The lesson leaves them out.

---

## 25.3 Delay, jitter and loss

### The example network (scenario `tc-far-away`, no fault)

```text
pc ──── lab ──── server
10.0.4.10        10.0.4.20
```

Picture: yes. It marks `eth0` of the pc with *delay 300ms 100ms*.

Text before the choices:

> A line can be slow in two ways: it carries little, or everything on it comes late. netem plays the second kind too. This was run on the pc, and the server has no such setting:
>
> ```sh
> tc qdisc replace dev eth0 root netem delay 300ms 100ms
> ```
>
> The first time is the delay. The second one is the **jitter**: the delay is not the same for each packet, but changes by chance. The pc sends 15 pings.

The command, on the pc:

```sh
ping -c 15 -i 0.3 10.0.4.20
```

### Prediction

**Between which two times are the replies?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A (answer) | About 200 and 400 ms | — |
| B | About 300 and 400 ms | "Jitter comes on top of the delay." |
| C | About 400 and 800 ms | "The delay counts twice, on the way there and on the way back." |

Feedback after the run:

- **A:** Right. The delay is the middle, and the jitter goes to both sides of it.
- **B:** Not right. The jitter goes to both sides of the delay. So some packets leave earlier than 300 ms, and others later.
- **C:** Not right. Each ping waits once, when it leaves the pc. The reply leaves the server, and there nothing holds it back.
- **No guess:** Answer: A. The delay is the middle, and the jitter goes to both sides of it.

### What happened

Output (verified):

```text
PING 10.0.4.20 (10.0.4.20) 56(84) bytes of data.
64 bytes from 10.0.4.20: icmp_seq=1 ttl=64 time=360 ms
64 bytes from 10.0.4.20: icmp_seq=2 ttl=64 time=362 ms
64 bytes from 10.0.4.20: icmp_seq=3 ttl=64 time=274 ms
64 bytes from 10.0.4.20: icmp_seq=4 ttl=64 time=296 ms
64 bytes from 10.0.4.20: icmp_seq=5 ttl=64 time=381 ms
64 bytes from 10.0.4.20: icmp_seq=6 ttl=64 time=331 ms
64 bytes from 10.0.4.20: icmp_seq=7 ttl=64 time=348 ms
64 bytes from 10.0.4.20: icmp_seq=8 ttl=64 time=278 ms
64 bytes from 10.0.4.20: icmp_seq=9 ttl=64 time=221 ms
64 bytes from 10.0.4.20: icmp_seq=10 ttl=64 time=358 ms
64 bytes from 10.0.4.20: icmp_seq=11 ttl=64 time=223 ms
64 bytes from 10.0.4.20: icmp_seq=12 ttl=64 time=400 ms
64 bytes from 10.0.4.20: icmp_seq=13 ttl=64 time=321 ms
64 bytes from 10.0.4.20: icmp_seq=14 ttl=64 time=345 ms
64 bytes from 10.0.4.20: icmp_seq=15 ttl=64 time=297 ms

--- 10.0.4.20 ping statistics ---
15 packets transmitted, 15 received, 0% packet loss, time 4240ms
rtt min/avg/max/mdev = 220.801/319.511/399.800/52.063 ms, pipe 2
```

> **Your times are different.** Chance decides them. They lie between 200 and 400 ms, and each time in between is as likely as the next one. On a slow phone, a few milliseconds come on top.
>
> **Delay and jitter in one line.** The times go from 300 − 100 to 300 + 100 ms. If the jitter is larger than the delay, the lowest would be below 0: such a packet leaves at once. The manual page says something else about two things here: that times in the middle come more often, and that a number without a unit is in ms. What you see is what Linux does.
>
> **Only once.** netem holds the ping when it leaves the pc. The reply leaves the server at once. For a line that is slow both ways, both ends need a setting, as with the loss in 14.1.
>
> **One command can hold it all.** Delay, loss and rate can stand in any order. Only the jitter has to come straight after the delay:
>
> ```sh
> tc qdisc replace dev eth0 root netem delay 300ms 100ms loss 20%
> ```
>
> The word `rate` from 25.1 can stand there too. When you set netem again, name everything that you want. A delay or a loss that you leave out is gone. A rate stays until you take the setting away with `tc qdisc del`.
>
> **Who needs this?** Everybody who writes programs for bad lines. On a good line, nobody notices that a program cannot cope with waiting.
>
> Watch for: a number without *ms*. Then tc takes it as millionths of a second, and you notice no delay at all. It prints *us* for them.
>
> Remember: delay is the middle, and jitter is how far the times go to both sides.

> **What do the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `mdev` | How far the times are from their average, on average (1.2). This number grows with the jitter. |
> | `pipe 2` | So many pings were under way at the same time, because the next one left before the reply came. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Send the pings faster. Look at `icmp_seq`: in which order do the replies come?
>
>    ```sh
>    ping -c 15 -i 0.02 10.0.4.20
>    ```
>
>    A packet with a short wait passes one with a long wait.
>
> 2. Take the jitter away, and ping again:
>
>    ```sh
>    tc qdisc replace dev eth0 root netem delay 300ms
>    ```
>
>    ```sh
>    ping -c 5 10.0.4.20
>    ```
>
> 3. Now delay, jitter and loss together. Read the setting, and count the replies:
>
>    ```sh
>    tc qdisc replace dev eth0 root netem delay 300ms 100ms loss 20%
>    ```
>
>    ```sh
>    tc qdisc show dev eth0
>    ```
>
>    ```sh
>    ping -c 15 -i 0.3 10.0.4.20
>    ```

For the reviewer: in 1 the numbers come out of order, because a packet with a short wait passes one with a long wait. In 2 all times are a little over 300 ms. In 3 about 3 of 15 get lost, but chance decides.

### Fix the network and check it (scenario `tc-test-line`, fault `shortest-and-longest`)

```text
tester ──── desk ──── r1 ──── rack ──── server
10.7.6.10        eth0    eth1           10.7.7.10
```

Picture: yes, with the names of both interfaces of r1.

> A studio tries out its new game on a bad line. r1 plays this line with netem. The tester has asked for ping times between 100 and 200 ms. But some replies come at once, and others take almost 300 ms.
>
> **Should work:** each ping from the tester takes between 100 and 200 ms, and nothing gets lost.
>
> 1. On the tester, look at the shortest and the longest time:
>
>    ```sh
>    ping -c 15 -i 0.3 10.7.7.10
>    ```
>
> 2. On r1, read the setting. Which times does it make?
>
>    ```sh
>    tc qdisc show
>    ```
>
> 3. Which delay and which jitter make 100 to 200 ms? On r1, set them:
>
>    ```text
>    tc qdisc replace dev INTERFACE root netem delay DELAY JITTER
>    ```
>
> Then choose **Check**.

The tabs are tester, r1 and server.

| Check | Must |
|---|---|
| `delay-is-right`, `jitter-is-right`, `no-ping-is-too-fast` | pass. The first two add up what stands at both interfaces of r1, so a half at each is right as well. The third one sends ten pings, and none may be back in less than 95 ms |
| `nothing-is-lost`, `hosts-are-as-before`, `server-is-as-before` | pass (they were right) |
| `delay-is-tiny`, `there-is-a-delay`, `both-sides-have-a-delay` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `hosts-are-as-before` or `server-is-as-before` fails | The tester (the server) has a setting of tc now, and at first it had none. Take it away there. Only r1 plays the bad line. |
| `nothing-is-lost` fails | r1 does more now than hold packets back: tc also shows a loss, a rate or another setting there. Take the setting away, and set only the delay and the jitter. |
| `there-is-a-delay` fails | r1 holds nothing back any more, so every ping is fast. Set a delay and a jitter at one of its interfaces. |
| `delay-is-tiny` passes | On r1, tc prints *us* in the line with the delay. These are millionths of a second. Write *ms* straight after both numbers. |
| `both-sides-have-a-delay` passes, and the delay or the jitter is wrong | Both interfaces of r1 have a setting now. Each ping passes both, on the way there and back, so their times add up. Take one of the two away. |
| `delay-is-right` fails, `jitter-is-right` passes | The jitter is right: 50 ms to each side. But the delay is not. Which time is in the middle between 100 and 200? |
| `delay-is-right` passes, `jitter-is-right` fails | The delay is right: 150 ms is the middle. But the jitter is not. How far is it from there to 100, and to 200? |
| Both fail, first or second wrong check | The first number is not the shortest time, and the second one is not the longest. The first is the middle of all times. The second says how far they go from there to each side. |
| Both fail, later wrong checks | The middle between 100 and 200 ms is 150 ms. From there it is 50 ms to each side. Set these two at `eth1`. |
| Any other result | The setting is right, but the pings did not show it. Choose **Check** once more. If that does not help, choose **Reset network**. |

Done: "Lesson 25.3 done. Every ping takes between 100 and 200 ms now."

Answer (shown after three wrong checks):

> The setting said 100 ms, give or take 200 ms. The middle between 100 and 200 ms is 150 ms, and from there it is 50 ms to each side. On r1:
>
> ```sh
> tc qdisc replace dev eth1 root netem delay 150ms 50ms
> ```

Why this fix step is not the example: the example goes from a setting to the times. Here the learner has the times and needs the setting. No command of the example has the right numbers.

### Decisions for 25.3

1. **"Predict ping times" is in both steps.** The question asks for the times that a setting makes, and the fix step for the setting that makes given times.
2. **The fault is a mistake that people make:** they type the shortest and the longest time. The result is wrong in both directions, and tc does not complain.
3. **No upper bound in the check.** On a slow phone, a ping can take longer than netem holds it. It can never take less, so only the lower bound is measured. The upper one follows from the setting.
4. **ARP does not get in the way.** The first question for a hardware address would wait at `eth0` as well, and make the first ping twice as late. So the pc asks before the delay is set.

---

## Chapter 25 task: Make one link behave like a mobile network

### The network (scenario `tc-mobile`, fault `good-cable`)

```text
phone ──── radio ──── mast ──── net ──── server
172.20.1.10      eth0      eth1          172.20.2.10
```

Picture: yes, with the names of the interfaces. It marks the link radio.

> The mast is the router that the phone talks to by radio. So far this link is as good as a cable. You make it as bad as a mobile network on a bad day.

The terminal has the tabs phone, mast and server. The task has two parts.

**Part 1: the link**

> Make the link between the phone and the mast behave like this:
>
> | | phone to mast | mast to phone |
> |---|---|---|
> | Speed | at most 1 Mbit per second | at most 4 Mbit per second |
> | Each packet takes | 30 to 50 ms | 30 to 50 ms |
> | Lost | 1 % | 1 % |
>
> The link between the mast and the server stays as good as it is.
>
> **Done when:** both ends of the radio link have this setting, and a ping from the phone to 172.20.2.10 takes about 60 to 100 ms.
>
> One command for each end is enough. **Check** tells you what is missing next.
>
> Where to look: the speed is in 25.1, the right interface in 25.2, and the rest in 25.3. If you want to begin again, choose **Reset network**.

| Check | Must |
|---|---|
| `phone-has-netem`, `phone-rate`, `phone-delay`, `phone-jitter`, `phone-loss`, `phone-nothing-extra`, and the same six for the mast | pass |
| `other-side-is-free`, `server-is-free` | pass (they were right) |
| `ping-times-fit` | pass: of ten pings some come back, and none in less than 58 ms |
| `phone-delay-is-tiny`, `phone-has-tbf`, `mast-delay-is-tiny`, `mast-has-tbf` | not needed to pass; they only choose a hint |

Hints. The rows with HOST go through the phone first, all of them, and then through the mast:

| Result | Hint |
|---|---|
| `server-is-free` fails | The server has a setting of tc now. Take it away: only the radio link should be bad. |
| `other-side-is-free` fails | The mast has a setting at `eth1`. That is the link to the server, and it should stay good. Take the setting away. At which interface do the packets for the phone leave? |
| `phone-has-netem` and `mast-has-netem` fail, and no tbf is there | netem is at neither end of the radio link yet. Begin with the phone: what it sends leaves at `eth0`. |
| `HOST-has-tbf` passes | At `eth0` of HOST, tc shows *tbf*. It only limits the rate, and an interface has one such setting at a time. netem can do the rate too, in the same command as the delay and the loss. |
| `HOST-has-netem` fails | There is no netem at `eth0` of HOST yet. So what HOST sends over the radio link goes as over a cable. |
| `HOST-nothing-extra` fails | At `eth0` of HOST, tc shows a setting that the table does not ask for. A new command does not always remove it. Take the whole setting away, and set it again. |
| `HOST-delay-is-tiny` passes | At `eth0` of HOST, tc prints *us*. These are millionths of a second. Write *ms* straight after both numbers. |
| `HOST-delay` fails | The delay of HOST is not right yet. Which time is in the middle between 30 and 50 ms? |
| `HOST-jitter` fails | The delay of HOST is right. The jitter is not: how far is it from the middle to 30, and to 50 ms? |
| `HOST-loss` fails | HOST does not lose 1 % yet. Name the loss in the same command as the delay. |
| `HOST-rate` fails | HOST should send at most 1 Mbit (4 Mbit) per second. Does the line that tc prints for `eth0` have a *rate*, and is it the right one? In tc, `mbit` means megabits. |
| Any other result | Both settings are right, but the pings did not show it. Choose **Check** once more. If that does not help, choose **Reset network**. |

Passed: "Right. Part 1 is done. The link is slow, late and loses packets, in both directions."

Answer (shown after three wrong checks):

> On the phone:
>
> ```sh
> tc qdisc replace dev eth0 root netem delay 40ms 10ms loss 1% rate 1mbit
> ```
>
> On the mast:
>
> ```sh
> tc qdisc replace dev eth0 root netem delay 40ms 10ms loss 1% rate 4mbit
> ```
>
> If something is set at `eth1` of the mast or on the server, choose **Reset network** first.

**Part 2: find a word in the manual**

> A real mast has many phones, and each one gets its turn. While your phone has to wait, its packets pile up. When its turn comes, they all go out together.
>
> netem can do this as well. **Which word comes after netem for that?** Type it as the manual writes it.
>
> The answer is in the manual page for netem, under `netem OPTIONS`:
>
> ```sh
> man tc-netem
> ```

The learner types the word. The page takes `slot`, also in quotation marks, in capitals, with a time after it, and in a whole command.

| Typed | Reply |
|---|---|
| `slots` | Almost. The manual writes it without the last letter. |
| `slot` among other words | Almost. The right word is in there. Type it alone. |
| `delay`, `jitter` | Not this one. It holds each packet for a time of its own. Look for the one that lets packets gather, and then go together. |
| `distribution` | Not this one. It says which delays come more often than others. |
| `rate` | Not this one. It sends one packet after the other at a steady pace. |
| `limit` | Not this one. It says how many packets may wait, and not when they go. |
| `loss`, `duplicate`, `corrupt`, `reorder`, `ecn` and `gap` | Not this one. It changes what happens to single packets, and not when a group of them goes. |
| Anything else | Not this one. Look for the option whose text speaks of packets that have *accumulated*, which means: gathered. It names WiFi and LTE. |

Right: "**Right: `slot`.** A slot is a short time that belongs to you. Try it on the phone:", with `tc qdisc replace dev eth0 root netem slot 500ms` and `ping -c 20 -i 0.1 172.20.2.10` in blocks. "Now the replies come in groups. In each group, the first ping has waited longest, and every later one about 100 ms less. To go back to the good link, choose **Reset network**."

Answer (shown after three wrong tries): "The word is `slot`."

Done: "Chapter 25 done. You can make a good link slow, late and unreliable, and put a limit where it works."

### Decisions for the task

1. **One command for each end.** netem can do all of it, so nobody has to join two settings at one interface. That needs classes, which the course does not teach.
2. **Two rates.** With one command for both ends, the learner would not have to think about which way each end sends. Mobile networks do give more in one direction.
3. **The table has the times, and not the setting.** That is the step from 25.3 once more.
4. **The checks read the settings.** With a loss of 1 % a measurement is a matter of luck. The ping has only the lower bound, as in 25.3.
5. **The question is about something that this task leaves out.** Turns are what makes a mobile network different from a slow cable, and the manual names LTE there. The word cannot be guessed easily.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `tc qdisc` | Shows and sets what happens to the packets that leave an interface. With `-s` it prints numbers too. | `man tc` | [tc(8)](https://manpages.debian.org/bookworm/iproute2/tc.8.en.html) |
| netem | Makes a good link behave like a bad one. | `man tc-netem` | [tc-netem(8)](https://manpages.debian.org/bookworm/iproute2/tc-netem.8.en.html) |
| tbf | Limits a rate. | `man tc-tbf` | [tc-tbf(8)](https://manpages.debian.org/bookworm/iproute2/tc-tbf.8.en.html) |
| `iperf3` | Measures how fast data gets from one host to another. | `man iperf3` | [iperf3(1)](https://manpages.debian.org/bookworm/iperf3/iperf3.1.en.html) |

The course has these pages already. In 25.1 the panel does not say that packets wait, in 25.2 not which direction a limit holds for, and in 25.3 not how the jitter counts. In the task it does not name the word.

---

## In the guest

**No new program, and no new machine.** tc, iperf3, `sch_netem` and `sch_tbf` are in the machine already.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), on the site's own machine, with the scenarios compiled by
`course-and-lab-shared/platform/scenario`. This runs every command below and compares the result:

```sh
node bench/first-network.mjs --steps ./traffic-control-steps.mjs
```

Each step that says what it expects gave it. Each section had a guest of its own. The outputs quoted in the lessons come from these runs or an earlier one of the same commands in the same guest. Times, rates, counts and the numbers after *netem* and *tbf* change from run to run.

**The example is not the answer (issue #20).** For 25.1 to 25.3, the steps file runs the example's commands and the Try it commands on the network to fix, and then the checks. The network was still broken each time.

- **25.1** The pings take half a second, and a few milliseconds when the laptop stops. The queue on the router stays at 43 to 45 packets. Accepted: a limit of 10, also without naming the rate, which stays. Refused: a limit of 20; the short queue on r1 only; the setting taken away, which takes the rate with it; a limit of 1; the command of Try it, which changes the rate.
- **25.2** The pc loads many times faster than its limit and sends at about 0.5 Mbit per second. With a limit on the server, it loads at that rate too. `mbps` gives eight times as much, and with a bucket of 1 KB small pings pass and large ones do not. Accepted: the two commands of the answer; netem with the rate. Refused: only one of them; the limit at both interfaces; another rate; the limit on the server or on the guest.
- **25.3** The times are between 200 and 400 ms, pings that are sent quickly come back in another order, and a setting without *ms* counts in millionths of a second. A new setting without a delay or a loss drops the old one, and keeps the old rate. Accepted: the answer; the same at `eth0` of r1; half of it at each interface. Refused: the answer at one interface with the old setting left at the other; only the delay or only the jitter right; numbers without *ms*; no setting at all.
- **Task** Accepted: the commands of the answer, with their parts in another order. Refused: one end only; the mast's setting at `eth1`; numbers without *ms*; tbf in place of netem; the right command while the `slot` of part 2 is still set, because it stays. With `slot 500ms` the replies come in groups.

**On a slow device.** With the browser at a quarter of its speed (Chromium's CPU throttling) and other guests running beside it, the pings of 25.1 took 477 to 533 ms and those of 25.3 were between 200 and 420 ms. In 25.2 the limited direction measured 0.45 Mbit per second, and the other one 12, or 3 with more guests beside it. At that speed a network needs a minute or more to be built, as those of the other chapters do.

**The manual page.** tc-netem(8) says of `slot`: "defer delivering accumulated packets to within a slot", and that it "can provide a crude approximation of bursty MACs such as DOCSIS, WiFi, and LTE".

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org: this session's network does not allow that host.
- What a real network card does, and what a video call at home does during an upload, are common knowledge, and were not run here. The guest's own default for a new interface is `fq_codel`.
- Nothing was run on a real phone. No learner has tried the text.
