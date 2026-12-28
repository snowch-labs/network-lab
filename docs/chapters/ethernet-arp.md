# Chapter 2: Ethernet and ARP

Written in the shared lesson form (read and guess, run
it, what happened, fix one fault and check it), like [chapter 1](first-network.md). The networks are
scenarios in the shared format, in `scenarios/frames-*`, and the examples of 2.1 to 2.4 use chapter 1's
`first-loopback`. Every command and output below was run in a real guest: see "What I verified".

**Relies on:** addresses, `ip addr` and `ip addr add` (1.1), ping and its output, with the words echo request
and echo reply (1.2), turning an interface on and off (1.3), and `ip link` (1.4).

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 2.1 Find an answer in the manual | Yes, 3 choices | Reading only the first words of an entry; or guessing from an option's name that it changes little | The printer still has its old address beside the right one |
| 2.2 Frames carry hardware addresses | Yes, 3 choices | IP addresses are all that a network uses; or on one network the hardware address takes the place of the IP address | One of three hosts pings the laptop from an address that no host has |
| 2.3 ARP asks who has an address | Yes, 3 choices | A host knows the other hosts' hardware addresses from the start; or it leaves the field empty when it does not | The laptop has an entry, written by hand, with the hardware address of the printer's old network card |
| 2.4 Watching a ping in tcpdump | Yes, 3 choices | The ping goes out first, and ARP comes after; or both hosts have to ask before they can talk | The printer sends its replies to the camera |
| 2.5 Two hosts with one address | Yes, 3 choices | Only the right host answers; or the network does not let two hosts have one address | The scanner has the printer's address |
| Chapter 2 task | No (checked task) | — | Nothing is broken: save one whole ping in a file, and name its frames |

Commands this chapter teaches, in order: `man` (2.1), `ip addr del` (found in the manual in 2.1), `tcpdump`
with `-e`, `-n`, `-c` and the words `icmp` (2.2) and `arp` (2.3), `ip neigh` and `ip neigh del` (2.3).

Each lesson's idea in one sentence:

- **2.1** You search a manual page for the part you need.
- **2.2** A frame says from which hardware address it comes and to which it goes.
- **2.3** A host asks the whole network for a hardware address that it does not know.
- **2.4** The first ping to a host is four frames.
- **2.5** Every host that has an address answers for it.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines,
a command stands inside the sentence to save space; on the page, a command with arguments gets a block of its
own, as the shared guide asks. Hints are tried from the top, and the first one that fits is shown.

**A ping that repeats.** The learner has one terminal, which runs one command at a time, so nobody can type ping
while tcpdump runs. In 2.2 to 2.5 and the task, a host of the network therefore pings all the time. In the
examples, pc-a empties its list of hardware addresses before each ping, so that every round is the same four
frames. The lessons say both.

---

## 2.1 Find an answer in the manual

### The example network (scenario `first-loopback`)

```text
pc-a ──── net1 ──── pc-b
10.0.1.10       10.0.1.20
```

Picture: yes, the same small one as in chapter 1, so that the learner sees which host is pinged.

Text before the choices:

> Every command has a **manual page** that lists all it can do. It is long, and you do not read it from start to
> end: you look up what you need. This is what ping's page says about an option that you have not used yet:
>
> ```text
> -q   Quiet output. Nothing is displayed except the summary lines at startup time and when finished.
> ```

The command, on pc-a:

```sh
ping -q -c 3 10.0.1.20
```

### Prediction

**What does this command print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | (nothing) | "Quiet output. Nothing is displayed." The learner stops reading in the middle of the entry. |
| B (answer) | `PING 10.0.1.20 …` and `3 packets transmitted, 3 received, …` | — |
| C | `PING 10.0.1.20 …`, three lines `64 bytes from 10.0.1.20: …` and `3 packets transmitted, 3 received, …` | "ping always prints its replies." The learner passes over the entry and answers from habit. |

Feedback after the run:

- **A:** Not right. The entry goes on after *Nothing is displayed*: except the summary lines, at the start and at the end.
- **B:** Right. The entry says which lines are left: the ones at the start and at the end.
- **C:** Not right. The option `-q` leaves out the line for each reply. The entry says that only the summary lines are left.
- **No guess:** Answer: B. The entry says which lines are left: the ones at the start and at the end.

### What happened

Output (verified):

```text
PING 10.0.1.20 (10.0.1.20) 56(84) bytes of data.

--- 10.0.1.20 ping statistics ---
3 packets transmitted, 3 received, 0% packet loss, time 2009ms
rtt min/avg/max/mdev = 0.450/3.195/8.601/3.822 ms
```

> Three replies came back, and ping counted them without a line for each. Two lines of the manual told you that.
>
> **The parts of a manual page.** Almost every page has the same parts, in the same order:
>
> - **NAME** says in one line what the command is for. Read it first: is this the right page?
> - **SYNOPSIS** shows how to write the command.
> - **DESCRIPTION** and **OPTIONS** say what each part does. Search here, and read the whole entry that you find.
> - **EXAMPLES**, near the end, has commands to copy. Not every page has it.
>
> **How to read SYNOPSIS.** This is a piece of ping's:
>
> ```text
> ping [-aAbBdCDefhLnOqrRUvV46] [-c count] [-i interval] {destination}
> ```
>
> | In the manual | It means |
> |---|---|
> | `[ ]` | You may leave this out. The first pair here holds the options that need nothing after them, `-q` too. |
> | `count` | A word that stands for something of your own. You type a number, such as 3. |
> | `{ }` | You must give this. |
> | `{ add \| del }` | Choose one of these. |
> | `IFNAME` | On the pages of `ip`, the words to replace are in capitals. This one is the interface's name. |
>
> You do not type the brackets.
>
> **How to search.** Type a word in **Find in this page**, and choose **Next** to go from one place to the next.
> The manual may use another word than you do. When you find nothing, or too much, try another one: for
> *how long*, try `seconds`. When you do not know which page to open, **Search all manual pages** looks in every
> page of this course.
>
> In an ordinary terminal, `man` shows the page there. To search, type `/` and the word, then press Enter. The
> key `n` goes to the next place, and `q` leaves the page.
>
> Remember: search for a word, read the whole entry, and leave the rest.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Open ping's page, and find the entry for `-q` under OPTIONS:
>
>    ```sh
>    man ping
>    ```
>
> 2. On the same page, find the option that ends ping after a number of seconds, however many replies came. Search
>    for `seconds`. Then let pc-a ping pc-b for three seconds.

For the reviewer: the option is `-w`, "Specify a timeout, in seconds, before ping exits regardless of how many
packets have been sent or received". The word is on the page four times.

### Fix the network and check it (scenario `frames-old-address`, fault `printer-keeps-old-address`)

```text
laptop ──── net6 ──── printer
10.0.6.10         10.0.6.20
```

> The printer got a new address, 10.0.6.20, but nobody took its old one away: 10.0.6.77 is still there too.
>
> **Should work:** on the printer, `ip addr` shows `10.0.6.20/24` under `eth0`, and no longer 10.0.6.77.
>
> This lesson does not say which command takes an address away. The manual does. Its page for `ip addr` is called
> `ip-address`:
>
> ```sh
> man ip-address
> ```
>
> 1. In **Find in this page**, search for a word that says what you want to do.
> 2. Look in SYNOPSIS for how to write that command.
> 3. Choose the tab **printer**, and run it there.
>
> Then choose **Check**.

The terminal starts on the laptop.

| Check | Must |
|---|---|
| `printer-old-address-gone` | pass: 10.0.6.77 is not on `eth0` |
| `printer-keeps-right-address` | pass: `10.0.6.20/24` is |
| `laptop-address-unchanged` | pass |
| `laptop-reaches-printer` | pass |

Hints:

| Result | Hint |
|---|---|
| `laptop-address-unchanged` fails | The laptop's address changed, and it was right. Choose **Reset network**, then choose the tab **printer** before you run the command. |
| `printer-keeps-right-address` fails | The printer has lost 10.0.6.20, the address that it should keep. Choose **Reset network**, and take away only 10.0.6.77. |
| `printer-old-address-gone` fails, first or second wrong check | The printer still has 10.0.6.77. The manual does not use the words *take away*. Search the page for `delete`, and look for a line that begins with *ip address*. |
| `printer-old-address-gone` fails, later wrong checks | The printer still has 10.0.6.77. SYNOPSIS has a line with `del` in it. In place of `IFADDR`, write the address with its `/24`, and in place of `IFNAME` the interface, `eth0`. |
| Any other result | The printer has the right address, but the laptop gets no reply from it. Something else changed. Choose **Reset network**, and take away only 10.0.6.77. |

Done: "Lesson 2.1 done. The printer has one address, and you found the command yourself. The manual has the rest of
`ip addr` too."

Answer (shown after three wrong checks):

> SYNOPSIS has this line:
>
> ```text
> ip address del IFADDR dev IFNAME [ mngtmpaddr ]
> ```
>
> The part in brackets can go. On the printer:
>
> ```sh
> ip addr del 10.0.6.77/24 dev eth0
> ```

Why this fix step is not the example: the example reads an entry about ping, which the page quotes. Here the
learner has to find the entry, on another page. Running ping or `ip addr` changes nothing.

### Owner decisions for 2.1

1. **The entry is quoted before the guess.** The learner reads one entry, and searches for the first time after
   the run. Sending them into the manual before the first action would put a long page before the lesson.
2. **The command to find is `ip addr del`.** The answer of 1.2 shows it to a learner who looks there. Lesson
   2.5 needs it again.

---

## 2.2 Frames carry hardware addresses

### The example network (scenario `first-loopback`, with `pc-a-pings`)

```text
pc-a ──── net1 ──── pc-b
10.0.1.10       10.0.1.20
```

Picture: yes. The question is about the addresses of two hosts. The caption says that pc-a pings pc-b all the
time. It says nothing about hardware addresses.

Text before the choices:

> An interface such as `eth0` has two addresses. The **IP address** is the one that you give it. The **hardware
> address**, also called MAC address, comes with the network card.
>
> pc-a pings pc-b every few seconds. The command `tcpdump` prints one line for each packet that a host sends or
> gets. Here it stops after two: a request and its reply. The option `-e` is about which addresses it shows.

The command, on pc-a:

```sh
tcpdump -e -n -c 2 icmp
```

### Prediction

**pc-a sends a request to pc-b. Which addresses does its line show?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | The two IP addresses | "IP addresses are all that a network uses." The learner takes the hardware address for a serial number. |
| B | The two hardware addresses | "On one network, hosts use the hardware address in place of the IP address." |
| C (answer) | The two hardware addresses, and then the two IP addresses | — |

Feedback after the run:

- **A:** Not right. The two IP addresses are there, but the line begins with two others: the hardware addresses of pc-a and pc-b.
- **B:** Not right. The hardware addresses come first, but the IP addresses are there too, before the words *ICMP echo request*.
- **C:** Right. What travels here has two labels: one with hardware addresses, and inside it one with IP addresses.
- **No guess:** Answer: C. What travels here has two labels: one with hardware addresses, and inside it one with IP addresses.

### What happened

Output (verified):

```text
tcpdump: verbose output suppressed, use -v[v]... for full protocol decode
listening on eth0, link-type EN10MB (Ethernet), snapshot length 262144 bytes
04:35:44.449000 6a:98:80:fe:3f:1e > 7a:c3:20:49:52:2d, ethertype IPv4 (0x0800), length 98: 10.0.1.10 > 10.0.1.20: ICMP echo request, id 27, seq 1, length 64
04:35:44.462500 7a:c3:20:49:52:2d > 6a:98:80:fe:3f:1e, ethertype IPv4 (0x0800), length 98: 10.0.1.20 > 10.0.1.10: ICMP echo reply, id 27, seq 1, length 64
2 packets captured
2 packets received by filter
0 packets dropped by kernel
```

> On an Ethernet network, a packet travels inside a **frame**. Think of a letter in an envelope: the frame is the
> envelope, and it has its own two addresses, the hardware addresses. The packet inside has the IP addresses.
>
> **Read the third line from left to right.** Your hardware addresses and times will be different.
>
> - `04:35:44.449000` is the time.
> - `6a:98:80:fe:3f:1e > 7a:c3:20:49:52:2d` is the frame's label: from pc-a's hardware address, to pc-b's.
> - `ethertype IPv4 (0x0800)` says what is inside: an IP packet.
> - `length 98` is the size of the whole frame: 14 bytes for its label, and the 84 bytes that ping speaks of in
>   its first line.
> - `10.0.1.10 > 10.0.1.20` is the packet's label: from pc-a's IP address, to pc-b's.
> - `ICMP echo request` is ping's question. The number after `id` is the same for a request and its reply, and
>   `seq` is the number that ping prints as `icmp_seq`. This `length` is only ping's part, 64 bytes.
>
> The fourth line is the reply. Both pairs of addresses have changed places.
>
> **The other lines.** The first says that tcpdump can print more. The second names the interface that it
> listens on. The last three count: 2 packets shown, 2 seen, none missed.
>
> **The words of the command.**
>
> | Word | It says |
> |---|---|
> | `-e` | Show the frame's label too. Without it, a line begins with the IP addresses. |
> | `-n` | Show numbers, not names. |
> | `-c 2` | Stop after two packets. Without it, tcpdump goes on until you stop it. |
> | `icmp` | Show only ICMP, and ping's packets are ICMP. |
>
> A hardware address is six pairs of digits, where the letters a to f count as digits too. The command `ip link`
> shows it, after the words `link/ether`.
>
> Watch for: a hardware address is for one network only. When a router passes a packet on to the next network, it
> puts it in a new frame (chapter 5).
>
> Remember: the frame's label has the hardware addresses, and the packet inside has the IP addresses.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On pc-a, and then on pc-b, find the hardware address after `link/ether`. Which of the two stands first in the
>    line of the request?
>
>    ```sh
>    ip link
>    ```
>
> 2. Leave out `-e`. What is gone from the lines?
>
>    ```sh
>    tcpdump -n -c 2 icmp
>    ```

### Fix the network and check it (scenario `frames-unknown-sender`, fault `scanner-hides`)

```text
laptop ─────┬───┬───── printer
10.0.7.10   │   │      10.0.7.20
       camera   scanner
    10.0.7.30   10.0.7.40
```

The picture has the name net7 on the line that joins the four hosts.

> One of the other three hosts pings the laptop every two seconds. It does not use its own address: the pings come
> from 10.0.7.99, and no host in the picture has that.
>
> **Should work:** the host that sends the pings has its `eth0` off, and the other hosts have theirs on.
>
> 1. On the laptop, look at the frames. Which hardware address do they come from?
>
>    ```sh
>    tcpdump -e -n -c 2 icmp
>    ```
>
> 2. On the other hosts, one after the other, look for that hardware address:
>
>    ```sh
>    ip link
>    ```
>
> 3. On the host that has it, turn the interface off:
>
>    ```text
>    ip link set INTERFACE down
>    ```
>
> Then choose **Check**.

The terminal starts on the laptop.

| Check | Must |
|---|---|
| `scanner-eth0-off` | pass |
| `laptop-eth0-on`, `printer-eth0-on`, `camera-eth0-on` | pass |

Hints:

| Result | Hint |
|---|---|
| `laptop-eth0-on` fails | The laptop's `eth0` is off now, and the laptop only gets the pings. Choose **Reset network**, and look for the host that sends them. |
| `scanner-eth0-off` passes, another check fails | The pings have stopped. But a host that did not send them is off too. Turn its `eth0` on again: `ip link set eth0 up`. |
| `printer-eth0-on` or `camera-eth0-on` fails | The host that you turned off did not send the pings. Turn its `eth0` on again: `ip link set eth0 up`. Then compare the hardware addresses once more. |
| Any other result | On the laptop, run `tcpdump -e -n -c 2 icmp`. In each line, the first hardware address is the sender's. Which host shows the same one after `link/ether`? |

Done: "Lesson 2.2 done. The scanner sent the pings. It wrote a false IP address into its packets, but its frames
still had the scanner's hardware address."

Answer (shown after three wrong checks):

> The scanner sends them. Its `ip link` shows the hardware address that the frames come from. On the scanner:
>
> ```sh
> ip link set eth0 down
> ```

Why this fix step is not the example: tcpdump and `ip link` only look. In the example, the two hosts are known, and
the learner reads their addresses. Here the address leads to the host.

### Owner decisions for 2.2

1. **"Read which host sent a frame" became a fault.** The plan's row asks a question about a frame. A check needs
   something to look at, so the learner now turns the sender off.
2. **The false address.** With an ordinary ping, the IP address would name the sender, and nobody would need the
   frame. The done text says "still had the scanner's hardware address". A sender can write a false hardware address too;
   the lesson does not go into that.

---

## 2.3 ARP asks who has an address

### The example network (scenario `first-loopback`, with `pc-a-pings`)

```text
pc-a ──── net1 ──── pc-b
10.0.1.10       10.0.1.20
```

Picture: yes, the same one. The caption says that pc-a forgets the hardware address and pings, every few seconds.

Text before the choices:

> pc-a wants to ping 10.0.1.20. The frame needs pc-b's hardware address on its label, and pc-a does not know it. So
> pc-a first sends a question: *who has 10.0.1.20?* The question is called **ARP**, short for Address Resolution
> Protocol.
>
> pc-a does this every few seconds here, because it forgets the answer each time. The command shows one question,
> as it arrives at pc-b.

The command, on pc-b:

```sh
tcpdump -e -n -c 1 arp
```

### Prediction

**The question travels in a frame too. To which hardware address does pc-a send it?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | pc-b's hardware address | "The question is for pc-b, so it goes to pc-b." But that is the address that pc-a asks for. |
| B | `00:00:00:00:00:00` | "It does not know, so it leaves the address empty." |
| C (answer) | `ff:ff:ff:ff:ff:ff` | — |

Feedback after the run:

- **A:** Not right. pc-a does not know pc-b's hardware address yet: that is what it asks for. It sends the question to `ff:ff:ff:ff:ff:ff`, which means every host on the network.
- **B:** Not right. A frame always has an address to go to. pc-a uses `ff:ff:ff:ff:ff:ff`, which means every host on the network.
- **C:** Right. This address means every host on the network, because pc-a does not know yet which one has 10.0.1.20.
- **No guess:** Answer: C. This address means every host on the network, because pc-a does not know yet which one has 10.0.1.20.

### What happened

Output (verified), without the lines that tcpdump prints at the start and the end:

```text
04:47:05.280199 4e:0e:08:78:10:3e > ff:ff:ff:ff:ff:ff, ethertype ARP (0x0806), length 42: Request who-has 10.0.1.20 tell 10.0.1.10, length 28
```

> Read it as a sentence: *who has 10.0.1.20? Tell 10.0.1.10.* A frame to `ff:ff:ff:ff:ff:ff` is a **broadcast**:
> every host on the network gets it. (`ip addr` shows the word `BROADCAST` for an interface that can send one.) The hosts that do not have the address stay silent. pc-b answers:
>
> ```text
> 04:47:05.280400 c2:2f:cd:f2:fa:23 > 4e:0e:08:78:10:3e, ethertype ARP (0x0806), length 42: Reply 10.0.1.20 is-at c2:2f:cd:f2:fa:23, length 28
> ```
>
> The answer goes to pc-a only. It says that 10.0.1.20 *is at* pc-b's hardware address.
>
> **pc-a writes the answer down.** So it does not have to ask before every packet. The command `ip neigh`, short for
> *neighbour*, shows the list:
>
> ```text
> 10.0.1.20 dev eth0 lladdr c2:2f:cd:f2:fa:23 REACHABLE
> ```
>
> After `lladdr` stands the hardware address. The last word says how sure the host is:
>
> | Word | It means |
> |---|---|
> | `REACHABLE` | The host answered a short time ago. |
> | `STALE` | The entry is older. The host still uses it, and then checks it. |
> | `DELAY` | The host has just used an older entry, and will check it soon. |
> | `FAILED` | Nobody answered. |
> | `PERMANENT` | Somebody wrote this entry by hand. The host never asks and never checks. |
>
> **When nobody answers,** the packet cannot leave, because its frame has no address. That is what ping's message
> `Destination Host Unreachable` means here.
>
> Watch for: here pc-a forgets the address before each ping, so that you can see the question. A host usually keeps
> an entry for minutes, so you see far fewer questions.
>
> Remember: to send to an address on its own network, a host first asks every host there who has it.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Look at the list on pc-a, and then on pc-b. When pc-a has just forgotten, its list is empty for a moment: then
>    run this again:
>
>    ```sh
>    ip neigh
>    ```
>
> 2. On pc-b, catch the question and the answer. To which hardware address does the answer go?
>
>    ```sh
>    tcpdump -e -n -c 2 arp
>    ```
>
> 3. Open the manual page, and search for `stale`. What does it say about such an entry?
>
>    ```sh
>    man ip-neighbour
>    ```

For the reviewer: the page says "the neighbour entry is valid but suspicious". pc-b never asked, and has an entry for
pc-a: it took it from pc-a's question. Lesson 2.4 explains this.

### Fix the network and check it (scenario `frames-old-card`, fault `laptop-old-entry`)

```text
laptop ──── net8 ──── printer
10.0.8.10         10.0.8.20
```

> The printer got a new network card, and a new card has a new hardware address. Since then the laptop gets no
> reply from the printer. Both IP addresses are right, and both links work.
>
> **Should work:** on the laptop, `ping -c 1 10.0.8.20` gets a reply.
>
> 1. On the laptop, look at the entry for 10.0.8.20:
>
>    ```sh
>    ip neigh
>    ```
>
> 2. Compare it with the printer's own hardware address:
>
>    ```sh
>    ip link
>    ```
>
> 3. This command takes an entry away. The next time, the host asks again:
>
>    ```text
>    ip neigh del ADDRESS dev INTERFACE
>    ```
>
> Then choose **Check**.

The terminal starts on the laptop.

| Check | Must |
|---|---|
| `laptop-reaches-printer` | pass |
| `laptop-address-unchanged`, `printer-address-unchanged` | pass |
| `laptop-old-entry-there` | not needed to pass; it only chooses a hint |

Hints:

| Result | Hint |
|---|---|
| `laptop-address-unchanged` or `printer-address-unchanged` fails | An IP address changed, and both were right. Choose **Reset network**. The fault is in a hardware address. |
| `laptop-old-entry-there` passes | The laptop still has the old entry. On the laptop, `ip neigh` shows a line that ends in `PERMANENT`. Which IP address is it for? That is the one to delete, on the laptop. |
| Any other result | The old entry is gone, but there is still no reply. Something else changed. Choose **Reset network**, and take away only that entry. |

Done: "Lesson 2.3 done. The laptop has the new card's hardware address now, so its pings reach the printer. An
entry that somebody wrote by hand never changes by itself."

Answer (shown after three wrong checks):

> The laptop has an entry with the old card's address, written by hand. On the laptop:
>
> ```sh
> ip neigh del 10.0.8.20 dev eth0
> ```

Why this fix step is not the example: in the example pc-a asks, and gets a right answer. Here the laptop does not ask.
Looking with tcpdump or `ip neigh`, and pinging, change nothing.

### Owner decisions for 2.3

1. **A reason for the fault.** A changed network card is a real way to get an entry that is out of date. Entries
   that a host learned are checked again, so the lesson makes this one permanent.

---

## 2.4 Watching a ping in tcpdump

### The example network (scenario `first-loopback`, with `pc-a-pings`)

```text
pc-a ──── net1 ──── pc-b
10.0.1.10       10.0.1.20
```

Picture: yes, the same one, with the same caption as in 2.3.

Text before the choices:

> Every few seconds pc-a forgets pc-b's hardware address, and then pings pc-b once. The command shows the first
> four frames of a round. They are ARP's question and answer, and ping's request and reply, or some of these.

The command, on pc-a:

```sh
tcpdump -n -c 4 arp or icmp
```

### Prediction

**In which order do the four lines come?** (Each choice shows the words that matter.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A (answer) | `ARP, Request` / `ARP, Reply` / `ICMP echo request` / `ICMP echo reply` | — |
| B | `ICMP echo request` / `ARP, Request` / `ARP, Reply` / `ICMP echo reply` | "The ping goes out first, and pc-b then asks where to send its reply." |
| C | `ARP, Request` / `ARP, Reply` / `ARP, Request` / `ARP, Reply` | "Both hosts have to ask before they can talk." |

Feedback after the run:

- **A:** Right. pc-a cannot send the ping before it knows the hardware address, and pc-b does not have to ask for pc-a's.
- **B:** Not right. The ping needs a frame, and the frame needs pc-b's hardware address. So the question comes first.
- **C:** Not right. Only pc-a asks. pc-b learned pc-a's hardware address from that question, so it can reply at once.
- **No guess:** Answer: A. pc-a cannot send the ping before it knows the hardware address, and pc-b does not have to ask for pc-a's.

### What happened

Output (verified), without the lines at the start and the end:

```text
04:35:50.618800 ARP, Request who-has 10.0.1.20 tell 10.0.1.10, length 28
04:35:50.619800 ARP, Reply 10.0.1.20 is-at 7a:c3:20:49:52:2d, length 28
04:35:50.620200 IP 10.0.1.10 > 10.0.1.20: ICMP echo request, id 35, seq 1, length 64
04:35:50.623800 IP 10.0.1.20 > 10.0.1.10: ICMP echo reply, id 35, seq 1, length 64
```

> The words `arp or icmp` choose two kinds of packets. Without `-e`, a line says `ARP` or `IP` where the hardware
> addresses stood.
>
> 1. **ARP request.** pc-a asks every host who has 10.0.1.20.
> 2. **ARP reply.** pc-b answers with its hardware address.
> 3. **Echo request.** Now pc-a can send its ping, in a frame to pc-b.
> 4. **Echo reply.** pc-b replies at once. The question came from pc-a, so pc-b already has pc-a's hardware address.
>
> With the next ping, you usually see only the last two, because pc-a still knows the address. This is why the
> first ping often takes longest.
>
> **When a ping fails, look which frame is missing.** Then run tcpdump on the other host too:
>
> | What you see where the ping starts | What to look at next |
> |---|---|
> | ARP requests, and no ARP reply | Nobody there has the address, or the host or its link is off. |
> | An echo request, and no echo reply | Look on the other host. Does the request arrive there? Does a reply leave? |
> | All four | The network did its part. |
>
> Watch for: on a network in use you see more ARP than this. A host checks its entries now and then, and then it
> asks the one host that it knows, not everyone.
>
> Remember: ARP request, ARP reply, echo request, echo reply. When a ping fails, look for the question that got no
> answer. Seeing no ARP at all is normal: then the host knows the address already.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Run it on pc-b. Are the four lines the same there?
>
>    ```sh
>    tcpdump -n -c 4 arp or icmp
>    ```
>
> 2. Show the frames' own addresses as well. Which of the four goes to every host?
>
>    ```sh
>    tcpdump -e -n -c 4 arp or icmp
>    ```

### Fix the network and check it (scenario `frames-lost-replies`, fault `printer-wrong-entry`)

```text
laptop ────┬──── printer
10.0.9.10  │     10.0.9.20
         camera
         10.0.9.30
```

The picture has the name net9 on the line that joins the three hosts.

> The laptop pings the printer every two seconds, and no reply comes. All three addresses are right, and all links
> work.
>
> **Should work:** on the laptop, `ping -c 1 10.0.9.20` gets a reply.
>
> 1. On the laptop, see which frames are there and which one is missing:
>
>    ```sh
>    tcpdump -n -c 4 icmp
>    ```
>
> 2. Run the same on the printer. Do the requests arrive? Does the printer reply?
> 3. Where do the replies go? Add `-e` to see, and compare with what `ip link` shows on the laptop.
>
> You know a command that mends this. Then choose **Check**.

The terminal starts on the laptop. On the printer (verified):

```text
04:35:48.172600 16:7b:34:55:c6:69 > 12:f7:b8:4c:35:eb, ethertype IPv4 (0x0800), length 98: 10.0.9.10 > 10.0.9.20: ICMP echo request, id 18, seq 8, length 64
04:35:48.172800 12:f7:b8:4c:35:eb > 9e:42:5e:25:46:d4, ethertype IPv4 (0x0800), length 98: 10.0.9.20 > 10.0.9.10: ICMP echo reply, id 18, seq 8, length 64
```

The request came from `16:7b:…`, the laptop. The reply goes to `9e:42:…`, the camera.

| Check | Must |
|---|---|
| `laptop-reaches-printer` | pass |
| `laptop-address-unchanged`, `printer-address-unchanged`, `camera-address-unchanged` | pass |
| `printer-entry-by-hand` | not needed to pass; it only chooses a hint |

Hints:

| Result | Hint |
|---|---|
| One of the `-address-unchanged` checks fails | An IP address changed, and all three were right. Choose **Reset network**. The fault is in a hardware address. |
| `printer-entry-by-hand` passes, first or second wrong check | On the printer, run `tcpdump -e -n -c 2 icmp`. The request comes from one hardware address. Does the reply go back to the same one? |
| `printer-entry-by-hand` passes, later wrong checks | The printer sends its replies to a hardware address that is not the laptop's. So look at the printer's list, with `ip neigh`. Which entry has the wrong hardware address? Lesson 2.3 has the command that takes an entry away. |
| Any other result | The printer's entry has changed, but there is still no reply. Choose **Reset network**, and take away only the entry that is wrong. |

Done: "Lesson 2.4 done. The printer had the camera's hardware address for the laptop, so the camera got the
replies. tcpdump on both hosts showed where they went."

Answer (shown after three wrong checks):

> The requests arrive, and the printer replies, but to the camera's hardware address. The printer has a wrong entry
> for 10.0.9.10. On the printer:
>
> ```sh
> ip neigh del 10.0.9.10 dev eth0
> ```

Why this fix step is not the example: the example only shows frames. The fault is one that 2.3 taught to mend, but at
the other end: on the laptop, where the ping fails, every entry is right. Taking away the laptop's entry changes
nothing.

### Owner decisions for 2.4

1. **The mend is 2.3's command.** This lesson adds no command. What is new is to find the end where the fault is.

---

## 2.5 Two hosts with one address

### The example network (scenario `frames-two-owners`, fault `pc-c-same-address`)

```text
pc-a ────┬──── pc-b
10.0.1.10 │    10.0.1.20
         pc-c
         10.0.1.20
```

The picture has the name net1 on the line that joins the three hosts.

Picture: yes. The learner has to see that two hosts have the same address.

Text before the choices:

> Somebody made a mistake: pc-b and pc-c both have the address 10.0.1.20.
>
> Every few seconds pc-a forgets what it knows, asks who has 10.0.1.20, and pings it. The command shows three lines
> of ARP.

The command, on pc-a:

```sh
tcpdump -n -c 3 arp
```

### Prediction

**Which three lines does it print?** (Each choice shows the words that matter.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `Request` / `Reply` / `Request` | "One host answers, the right one." The third line is then the next round's question. |
| B (answer) | `Request` / `Reply` / `Reply` | — |
| C | `Request` / `Request` / `Request` | "The network notices, and neither host can use the address." |

Feedback after the run:

- **A:** Not right. Both hosts have the address, so both answer. Neither of them knows about the other.
- **B:** Right. Both hosts have the address, so both answer.
- **C:** Not right. Nothing on the network checks who may have an address. Both hosts have it, so both answer.
- **No guess:** Answer: B. Both hosts have the address, so both answer.

### What happened

Output (verified), without the lines at the start and the end:

```text
04:41:01.566699 ARP, Request who-has 10.0.1.20 tell 10.0.1.10, length 28
04:41:01.567099 ARP, Reply 10.0.1.20 is-at 62:a4:96:4c:f2:a6, length 28
04:41:01.567199 ARP, Reply 10.0.1.20 is-at d6:e0:18:d0:a1:7d, length 28
```

> One question, and two answers with different hardware addresses. pc-a can use only one of them. Linux keeps the
> first, and does not let another answer replace it within a second. So the host that answers faster gets all that pc-a sends to
> 10.0.1.20, and the other one gets nothing.
>
> pc-a does not say that anything is wrong. ping even gets its replies. They may just come from the wrong host.
>
> **Why this is hard to find.** Which host is faster can change from one time to the next. Another host on the network
> can keep the other answer. In an office, a printer with this fault may work from one desk and not from
> the next, and tomorrow it is the other way round.
>
> **How to see it.** Look for two ARP replies with different hardware addresses after one question. Then look for each
> of the two addresses with `ip link` on the hosts.
>
> Watch for: after you mend it, a host can keep the wrong hardware address for some time. `ip neigh del` makes it ask
> again at once.
>
> Remember: every host that has an address answers for it. Two answers to one question mean two hosts with one address.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On pc-a, see which of the two answers it kept. Then find the host, with `ip link` on pc-b and pc-c.
>    When pc-a has just forgotten, its list is empty for a moment: then run this again:
>
>    ```sh
>    ip neigh
>    ```
>
> 2. Watch a whole round. Which line comes from which host?
>
>    ```sh
>    tcpdump -e -n -c 5 arp or icmp
>    ```

### Fix the network and check it (scenario `frames-shared-address`, fault `scanner-has-printer-address`)

```text
laptop ─────┬───┬───── printer
10.0.10.10  │   │      10.0.10.20
       camera   scanner
   10.0.10.30   10.0.10.40
```

The picture has the name net10 on the line that joins the four hosts.

> The picture shows the address that each host should have. One host has the printer's address in place of its own.
> The laptop pings 10.0.10.20 every few seconds, and it cannot tell which of the two replies.
>
> **Should work:** only the printer has 10.0.10.20, and the laptop gets a reply from every address in the picture.
>
> 1. On the laptop, look at the answers to the ARP question:
>
>    ```sh
>    tcpdump -n -c 3 arp
>    ```
>
> 2. One of the two hardware addresses is the printer's. Which host has the other one?
> 3. On that host, take the printer's address away, and add the one in the picture.
>
> Then choose **Check**.

The terminal starts on the laptop.

| Check | Must |
|---|---|
| `scanner-not-the-printer` | pass: 10.0.10.20 is not on the scanner |
| `scanner-has-address` | pass: `10.0.10.40/24` is |
| `laptop-reaches-printer`, `laptop-reaches-scanner` | pass |
| `laptop-address-unchanged`, `printer-address-unchanged`, `camera-address-unchanged` | pass |
| `scanner-address-has-no-24`, `scanner-eth0-on` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| One of the `-address-unchanged` checks fails | A host that was right has a different address now. Choose **Reset network**. The printer keeps its address: look for the other host that has it. |
| `scanner-eth0-on` fails | The scanner's `eth0` is off, and it has to be on. Turn it on again: `ip link set eth0 up`. Then compare its addresses with the picture. |
| `scanner-has-address` fails and `scanner-address-has-no-24` passes | The scanner has the address, but without `/24`: it shows `10.0.10.40/32`. Add it again with `/24` straight after the address. |
| `scanner-not-the-printer` passes, `scanner-has-address` fails | The printer has its address for itself now. The scanner still needs its own, the one in the picture. |
| `scanner-has-address` passes, `scanner-not-the-printer` fails | The scanner has its own address now, but it still has the printer's too. Take 10.0.10.20 away from it: lesson 2.1 found the command. |
| Any other result, `scanner-not-the-printer` fails | The printer and another host both have 10.0.10.20, so two hardware addresses can answer for it. On the printer, `ip link` shows one of them. Run `ip link` on the camera and on the scanner. Which one has the other? |
| Any other result | Every address is right now, but the laptop does not get every reply. Something else changed. Choose **Reset network**, and change only the host that has the printer's address. |

Done: "Lesson 2.5 done. One question, one answer: only the printer has 10.0.10.20 now, and the scanner has its own
address."

Answer (shown after three wrong checks):

> The scanner has the printer's address. On the scanner:
>
> ```sh
> ip addr del 10.0.10.20/24 dev eth0
> ip addr add 10.0.10.40/24 dev eth0
> ```

Why this fix step is not the example: the example only looks at the answers. Here the learner follows one of them to a
host, and changes that host's address.

### Owner decisions for 2.5

1. **The first answer, not the last.** The plan said that replies go to whoever answered ARP last. In the guest,
   the first answer stayed every time. The manual page arp(7) says why, under `locktime`: Linux keeps an entry for
   at least a second before another answer can replace it. The plan's row is corrected.

---

## Chapter 2 task: Capture a ping and name each frame

### The network (scenario `frames-task`, with `till-pings`)

```text
till ──── shop ──── scales
192.168.8.10     192.168.8.20
```

Picture: yes. The learner needs both hosts' addresses to read the file.

> In a shop, the till asks the scales for a reply every few seconds. Each time, it first forgets the scales' hardware
> address. Nothing is broken here. You make a record of one round, as you would for somebody who helps you with a
> network.

The terminal starts on the till. The task has two parts.

**Part 1: save the frames in a file**

> On the till, save the frames of one whole ping, ARP included, in this file:
>
> ```text
> /tmp/ping.pcap
> ```
>
> The chapter did not say how tcpdump saves to a file. Its manual does. Open the page and search for `file` or `save`:
>
> ```sh
> man tcpdump
> ```
>
> **Done when:** the file holds the ARP request, the ARP reply, the echo request and the echo reply.
>
> Where to look: choosing what tcpdump shows is in 2.4, and searching a manual page is in 2.1.

| Check | Must |
|---|---|
| `has-arp-request`, `has-arp-reply`, `has-echo-request`, `has-echo-reply` | pass: tcpdump reads each of them from the file on the till |
| `file-is-there`, `file-is-a-capture`, `file-is-on-the-scales` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `file-is-there` fails, `file-is-on-the-scales` passes | The file is on the scales. Make it on the till: choose the tab **till** first. |
| `file-is-there` fails | The till has no file `/tmp/ping.pcap` yet. In the manual of tcpdump, look under OPTIONS for the option that writes the packets to a file. The file's name comes after it. |
| `file-is-a-capture` fails | There is a file, but tcpdump cannot read it. It may hold the text that tcpdump prints. Let tcpdump write the packets itself, with the option from the manual. |
| None of the four frames is in the file | The file holds no ARP and no ping. Let tcpdump run for at least five seconds, or until it has four packets. |
| Neither ARP frame is in the file | The ping is there, but ARP is not. Which word goes with `icmp`, so that tcpdump takes ARP too? |
| Neither echo frame is in the file | ARP is there, but the ping is not. Either tcpdump stopped too soon, or it took only ARP. It needs at least four packets, of both kinds. Lesson 2.4 has a command that chooses them. |
| Any other result | Part of the round is there. Run tcpdump again, and let it take at least four packets. |

Passed: "Part 1 is done. The till's file holds the whole ping."

Answer (shown after three wrong checks):

> The option is `-w`. On the till:
>
> ```sh
> tcpdump -c 4 -w /tmp/ping.pcap arp or icmp
> ```

**Part 2: name each frame**

> Read the file on the till. The manual says, next to the option that writes a file, which option reads one.
>
> Below are five sentences. Four of them are the four frames of the ping, in the wrong order. One did not happen.
>
> - **A** The scales reply to the ping.
> - **B** The till asks every host: who has 192.168.8.20?
> - **C** The scales ask every host: who has 192.168.8.10?
> - **D** The till sends its ping.
> - **E** The scales answer with their hardware address.
>
> **Which four letters, in the order of the frames?** Type them together, first frame first.

The answer is BEDA. Capitals, small letters, spaces and commas all count as right. Replies to other answers:

| Typed | Reply |
|---|---|
| Has C in it | C did not happen. The scales learn the till's hardware address from the till's own question, so they need not ask. |
| Not four letters from A to E, each once | Type four different letters, from A to E. |
| Begins with D | The ping cannot be first. Before it, the till needs the scales' hardware address. |
| Anything else | Not in this order. In the file, `Request` and `Reply` are ARP's question and answer, and `echo request` and `echo reply` are the ping. |

Right: "**Right: B, E, D, A.** An ARP request, an ARP reply, an echo request and an echo reply."

Answer (shown after three wrong tries):

> The option is `-r`. On the till:
>
> ```sh
> tcpdump -n -r /tmp/ping.pcap
> ```
>
> The four frames are B, E, D, A.

A file made without `arp or icmp` can also have lines that begin with `IP6`. The page says that they belong to chapter
11, and that the learner can leave them out.

Done: "Chapter 2 done. You saved a ping in a file, and named every frame in it."

### Owner decisions for the task

1. **The real file is what counts.** The check reads the learner's file with tcpdump. The task is also the
   chapter's question for the manual, as the shared guide asks: the lessons never name `-w` or `-r`.
2. **Naming the frames is one typed word.** Four letters need no new control on the page. The sentence that did not
   happen is the mistake that 2.4 names.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `ping -q` | Shows only the first line and the summary. | `man ping` | [ping(8)](https://manpages.debian.org/bookworm/iputils-ping/ping.8.en.html) |
| `ip addr del ADDRESS/24 dev INTERFACE` | Takes an address away. | `man ip-address` | [ip-address(8)](https://manpages.debian.org/bookworm/iproute2/ip-address.8.en.html) |
| `ip link` | Shows each interface, with its hardware address after `link/ether`. | `man ip-link` | [ip-link(8)](https://manpages.debian.org/bookworm/iproute2/ip-link.8.en.html) |
| `tcpdump -e -n -c 2 icmp` | Prints a line for each packet; with `-e`, the frame's hardware addresses too. | `man tcpdump` | [tcpdump(8)](https://manpages.debian.org/bookworm/tcpdump/tcpdump.8.en.html) |
| `ip neigh` | Shows the hardware addresses that this host knows. | `man ip-neighbour` | [ip-neighbour(8)](https://manpages.debian.org/bookworm/iproute2/ip-neighbour.8.en.html) |
| `ip neigh del ADDRESS dev INTERFACE` | Takes an entry away, so that the host asks again. | `man ip-neighbour` | the same page |

The course has all these pages already. In 2.1 the panel does not name `ip addr del`, because that is what the learner
looks for; in the task it does not name `-w` and `-r`.

---

## The pages

`site/lessons/2-1/` to `2-5/` and `2-task/`, with `site/chapters/ethernet-arp/`. They follow the text above. Commands
with spaces stand in blocks, as the shared guide asks, so some sentences say "this command". Tables are lists of terms.
2.1 to 2.4 open with the course's one saved machine, and 2.5 and the task build their network first.

`tests/chapter2-browser.cjs` does each lesson from the guess to the done mark in Chromium, with the real hosts. On each
network to fix it first runs commands of the example, and the first Check still fails. It also types right and wrong
letters in the task, and tries the searches in the manual.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), built with
`spike/v86/guest/build-min.sh` from this branch and with the scenarios compiled by
`course-and-lab-shared/platform/scenario`. This runs every command below and compares the result:

```sh
node bench/first-network.mjs --steps ./ethernet-arp-steps.mjs
```

Of 156 steps, 129 say what they expect, and each of those gave it. Each section had a guest of its own. The outputs
quoted in the lessons come from this run or an earlier one of the same commands in the same guest. Hardware
addresses, times and `id` numbers change from run to run.

**The example is not the answer (issue #20).** For each fix step, the steps file runs the example's command and the
Try it commands on every host of the network to fix, and then the checks. They still failed each time.

- **2.1** With `-q`: the first line, an empty line and the summary, as quoted. Right answers accepted: `ip addr del` and
  `ip address delete` with `/24`; without `/24`, which prints a warning and works; `ip addr flush dev eth0` and then
  the right address again. Refused: the right address deleted; both deleted. Slips that `ip` reports itself:
  `remove` is not a command, no `dev`, and the command on the laptop.
- **2.2** Both lines as quoted, and without `-e` a line begins with `IP`. In the fix network every frame says
  10.0.7.99, which `ip addr` shows on no host. After `eth0` is off on the scanner, nothing arrives. Refused: the
  camera's `eth0` off, with the scanner's still on.
- **2.3** The question goes to `ff:ff:ff:ff:ff:ff` and the answer to pc-a. pc-a's entry is `REACHABLE`, and pc-b has one
  for pc-a (`STALE` or `DELAY`). Accepted: `ip neigh del`; the right hardware address written by hand; `eth0` off
  and on again. `ip neigh flush all` leaves a permanent entry where it is, on either host.
- **2.4** The four lines in the order quoted, on pc-a and on pc-b, and eight runs begun at different moments all
  started with the question. In the fix network the laptop sees requests only, the printer sees both, and the reply
  goes to the camera's hardware address. Refused: taking away the laptop's entry.
- **2.5** One question and two answers. In four rounds, pc-a kept the first answer each time. In this guest pc-c
  was always the faster one. Accepted: delete and add in either order. Refused: both addresses on the scanner; no
  address; no `/24`; the printer's address deleted.
- **Task** Accepted: `-w` with `-c 4` and `arp or icmp`, and `-w` alone, ended with Stop. Refused: nothing saved; only `icmp`; only two packets;
  the file on the scales; tcpdump's text sent to the file with `>`. Read with `-r`, the file shows the four lines.

**In the guest.** No package was added, and `packages.txt` lists the same versions as before. The seven new networks and
`pc-a-pings` are in `scenarios/`. Chapter 1's steps still give what they gave.

**A detail that the lessons leave out.** In the examples, `delay_first_probe_time` is an hour on the hosts that
answer. Otherwise pc-b would check pc-a's entry five seconds after a reply, and that question would now and then
stand among the four frames. 2.4 says that a network in use has more ARP.

**The manual pages.** Read in the course's own set: the entries for `-q` and `-w` in ping(8), `ip address del` in
SYNOPSIS of ip-address(8), `stale` in ip-neighbour(8), `-w` and `-r` in tcpdump(8), and `locktime` in arp(7).

**Not verified**

- Other systems than Linux, which may keep the last ARP answer.
- The links to manpages.debian.org: this session's network does not allow that host.
- Nothing was run on a real phone. No learner has tried the text.
