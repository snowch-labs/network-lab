# Chapter 1: Your first network

Online since 2026-12-27. Written in the shared lesson form (read and guess, run it, what
happened, fix one fault and check it), like lesson 5.4 in [routers.md](routers.md). The networks are
scenarios in the shared format, in `scenarios/first-*`. Every command and output below was run in a
real guest: see "What I verified".

The learner needs no networking knowledge. They can type a command and press Enter.

**Relies on:** nothing earlier. This is the first chapter.

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 1.1 A host and its addresses | Yes, 3 choices | A host has only the address on its network cable; or `ip addr` lists every host on the network | The printer has no address on `eth0` |
| 1.2 Ask for a reply with ping | Yes, 3 choices | Each line that ping prints is a packet it sent, not a reply that came back | One of three hosts has a different address from the picture |
| 1.3 Loopback stays inside the host | Yes, 2 choices | Pinging `127.0.0.1` tests the cable or the network | Loopback is off on the server |
| 1.4 A link that is down | Yes, 3 choices | A host with an address is connected; without a cable, the address or the interface goes away | `eth0` is off at one of the two ends |
| Chapter 1 task | No (checked task) | — | Two hosts with no addresses, and one interface off |

Commands this chapter teaches, in order: `ip addr` and `ip addr add` (1.1), `ping` (1.2),
`ip link set` (1.3), `ip link` (1.4).

Each lesson's idea in one sentence:

- **1.1** A host has an address on each of its interfaces.
- **1.2** Ping prints one line for each reply that comes back.
- **1.3** `127.0.0.1` is always the host itself.
- **1.4** An address on an interface does not mean that its link works.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the
"Should work" lines, a command stands inside the sentence to save space; on the page, a command with
arguments gets a block of its own, as the shared guide asks. Hints are tried from the top, and the first one that fits is shown.

---

## 1.1 A host and its addresses

### The example network (scenario `first-addresses`)

```text
pc-a ──── net1 ──── pc-b
10.0.1.10       10.0.1.20
```

Picture: yes. The question is about which addresses belong to pc-a, so the learner needs to see that
there are two hosts, and which address is whose. The caption says nothing about a second address on
pc-a, because that is the answer.

Text before the choices:

> A **host** is a computer on a network. Here are two, pc-a and pc-b, joined by a network called
> net1. Each has an **IP address**, the number that other hosts use to reach it.
>
> The command `ip` shows a host's network settings, and changes them. The word `addr`, short for
> *address*, asks for addresses. **Run** runs it on pc-a.

The command, on pc-a:

```sh
ip addr
```

### Prediction

**Which addresses does this command show on pc-a?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | `10.0.1.10` | "One network, so one address." The learner expects only what the picture shows. |
| B (answer) | `127.0.0.1` and `10.0.1.10` | — |
| C | `10.0.1.10` and `10.0.1.20` | "It lists the hosts on the network." The learner takes `ip addr` for a scan of net1. |

Feedback after the run:

- **A:** Not right. The list has `10.0.1.10`, and also `127.0.0.1`. The picture shows only the address that other hosts use. The other one is for pc-a itself.
- **B:** Right. pc-a's address on net1 is `10.0.1.10`, and every host has `127.0.0.1` for itself.
- **C:** Not right. The address `10.0.1.20` belongs to pc-b. The command shows the addresses of the host it runs on, and does not look at other hosts.
- **No guess:** Answer: B. pc-a's address on net1 is `10.0.1.10`, and every host has `127.0.0.1` for itself.

### What happened

Output (verified in the guest; a record for authors, not lesson content). The page shows the learner's own output from step 2 and picks out
each interface's first line and its address, lines 1, 3, 7 and 9 here. Before a run on this visit it says "Run the command in step 2 to
see your output here."

```text
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000
    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00
    inet 127.0.0.1/8 scope host lo
       valid_lft forever preferred_lft forever
    inet6 ::1/128 scope host 
       valid_lft forever preferred_lft forever
2: eth0@if3: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP group default qlen 1000
    link/ether 86:fc:cc:cb:78:9b brd ff:ff:ff:ff:ff:ff link-netnsid 0
    inet 10.0.1.10/24 scope global eth0
       valid_lft forever preferred_lft forever
    inet6 fe80::84fc:ccff:fecb:789b/64 scope link 
       valid_lft forever preferred_lft forever
```

> There is a lot here. Read only the four marked lines for now.
>
> An **interface** is a place where a host sends and receives. pc-a has two, and each begins with a
> number and a name:
>
> - `lo`, short for *loopback*, is the host itself. Every host has it, with the same address,
>   `127.0.0.1`.
> - `eth0` is the host's link to the network. *Eth* is short for Ethernet, the kind of link, and 0
>   means the first one.
>
> The line that starts with `inet` holds the interface's address.
>
> **What is the /24?** It says how much of the address names the network. Chapter 3 teaches it. Until
> then, write it as the lesson gives it.
>
> **What comes after the @?** The part after `eth0@` says where the lab's cable goes. Its number can differ from run to run. Your own computer
> usually shows a plain name, and it may be another one, such as `enp3s0` for a cable or `wlan0` for
> Wi-Fi.
>
> **The rest can wait.** Some of the words between `<` and `>` say whether the interface works, and lesson 1.4
> reads them. The line `link/ether` is the hardware address (chapter 2), and `inet6` is a newer kind
> of address (chapter 11). You can do this chapter without the other words.
>
> **What do all the other words mean?** (closed on the page, so that nobody has to read it now)
>
> | Word | Meaning |
> |---|---|
> | `LOOPBACK`, `BROADCAST`, `MULTICAST` | What kind of interface it is. Lesson 1.4. |
> | `mtu` | The size of the biggest packet that it sends in one piece, in bytes. Chapter 7. |
> | `qdisc` | How packets wait their turn before they are sent. `noqueue` means that they do not wait. Chapter 25. |
> | `state` | Whether the interface works, in one word. `UNKNOWN` is normal for `lo`. Lesson 1.3. |
> | `group` | Interfaces can be put in groups, to change several at once. `default` means that nobody did. |
> | `qlen` | How many packets can wait to be sent, where they do wait. |
> | `brd` | On the line `link/ether`: the hardware address that means every host. Lesson 2.3. |
> | `scope` | Where the address can be used: `host` is inside this host only, `link` is on this network only, and `global` is on other networks too. |
> | `valid_lft`, `preferred_lft` | How long the address stays. An address that you give by hand stays `forever`. Chapter 8 has one that runs out. |
> | `link-netnsid` | The other end of the cable is in another part of this lab. Chapter 22. |
>
> Remember: `ip addr` shows the addresses of one host, the host it runs on, for each of its
> interfaces.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Each tab above the terminal is one host, with its own output. Choose the tab **pc-b** and run `ip addr`. Which
>    address is the same as on pc-a, and which is different?
> 2. Show one interface only. The word `dev`, short for *device*, comes before its name:
>
>    ```sh
>    ip addr show dev eth0
>    ```
>
> 3. Linux tools come with a manual, in the terminal. The page for `ip addr` is called
>    `ip-address`:
>
>    ```sh
>    man ip-address
>    ```
>
>    It opens in **Manuals**. It is long, and you do not need to read it. In **Find in this page**, type
>    `new protocol address`. Which command adds an address?

For the reviewer: the search leads to `ip address add`, "add new protocol address". The fix step uses this
command.

### Fix the network and check it (scenario `first-no-address`, fault `printer-no-address`)

```text
laptop ──── net2 ──── printer
10.0.2.10         10.0.2.20
```

> The printer is new on this network. It should have the address 10.0.2.20, but its `eth0` has no
> address yet.
>
> **Should work:** on the printer, `ip addr` shows `10.0.2.20/24` under `eth0`.
>
> This command gives an interface an address. Write the printer's address and the interface in place
> of the words in capitals:
>
> ```text
> ip addr add ADDRESS/24 dev INTERFACE
> ```
>
> Choose the tab **printer** first, because a command runs on the host whose tab is chosen. The
> command prints nothing when it works. Then choose **Check**.

The terminal starts on the laptop. The learner can change tabs and run any command.

The check runs these scenario checks:

| Check | Must |
|---|---|
| `printer-has-address` | pass: `eth0` on the printer has `10.0.2.20/24` |
| `laptop-address-unchanged` | pass: the laptop still has its one address |
| `laptop-reaches-printer` | pass: the laptop gets a reply from the printer |
| `printer-address-has-no-24` | not needed to pass; it only chooses a hint |

Hints, chosen by which checks pass:

| Result | Hint |
|---|---|
| `laptop-address-unchanged` fails | The laptop's address changed, and it was right before. Choose **Reset network**, then choose the tab **printer** before you run the command. |
| `printer-has-address` fails and `printer-address-has-no-24` passes | The address is there, but without `/24`: `ip addr` on the printer shows `10.0.2.20/32`. Run your command again with `/24` straight after the address, with no space. |
| Any other result | On the printer, run `ip addr` and look under `eth0`. The `inet` line there should show `10.0.2.20/24`. If it does not, compare each part of your command with the one above. |

The last row is also what the learner gets when nothing has changed yet. It is true for that result too.

Done: "Lesson 1.1 done. The printer has its address, so the laptop can reach it. An address added
this way lasts until the host restarts."

Answer (shown after three wrong checks):

> On the printer:
>
> ```sh
> ip addr add 10.0.2.20/24 dev eth0
> ```

Why this fix step is not the example: the example only shows addresses. Running `ip addr` on both
hosts here changes nothing.

### Owner decisions for 1.1

1. **Full output or short output.** `ip addr` prints 12 lines, and a beginner needs four. This draft
   keeps the real command and marks the lines to read. The alternative is `ip -br addr`, which prints
   one short line for each interface, but the learner meets the long form everywhere else.
2. **Host tabs start here.** Lesson 5.4 said that 5.1 is the first lesson that needs them. This fix step
   needs them already, because the fault is on the second host. That note in 5.4 is corrected.

---

## 1.2 Ask for a reply with ping

### The example network (scenario `first-ping`)

```text
pc-a ──── net1 ──── pc-b
10.0.1.10       10.0.1.20
```

Picture: yes. The question is whose address stands in each line, so both addresses must be in view.

Text before the choices:

> The command `ping` asks another host for a reply. It sends a **packet**, a small message with an address on it,
> and waits for the other host to send one back.
>
> The option `-c 3` (*count*) says to ask three times. **Run** runs this on pc-a.

The command, on pc-a:

```sh
ping -c 3 10.0.1.20
```

### Prediction

**After its first line, ping prints three lines that look alike. How does each of them begin?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `64 bytes from 10.0.1.10` | "pc-a sends the ping, so the line names pc-a." The learner reads the line as a record of what pc-a sent. |
| B (answer) | `64 bytes from 10.0.1.20` | — |
| C | `64 bytes to 10.0.1.20` | "It prints a line each time it sends one." The learner would then expect lines even when nobody replies. |

Feedback after the run:

- **A:** Not right. Each line is about a reply, and the replies come from pc-b, `10.0.1.20`.
- **B:** Right. ping prints a line when a reply comes back, and the replies come from pc-b.
- **C:** Not right. ping prints nothing when it sends. It prints a line when a reply comes back, so the line says *from*.
- **No guess:** Answer: B. ping prints a line when a reply comes back, and the replies come from pc-b.

### What happened

Output (verified in the guest; a record for authors, not lesson content). The page shows the learner's own output from step 2,
picks out the statistics line, and fills a sentence with the times of that run. Before the run, pc-a forgets pc-b's hardware address
(`ip neigh flush all`), so that the first reply waits for it, as the text says. On the emulator the first reply was the longest in
13 of 16 runs; when it is not, the sentence says so.

```text
PING 10.0.1.20 (10.0.1.20) 56(84) bytes of data.
64 bytes from 10.0.1.20: icmp_seq=1 ttl=64 time=10.9 ms
64 bytes from 10.0.1.20: icmp_seq=2 ttl=64 time=0.751 ms
64 bytes from 10.0.1.20: icmp_seq=3 ttl=64 time=0.601 ms

--- 10.0.1.20 ping statistics ---
3 packets transmitted, 3 received, 0% packet loss, time 2016ms
rtt min/avg/max/mdev = 0.601/4.084/10.900/4.820 ms
```

> The times are your own: ping measures them as it runs.
>
> **The first line** says what ping is about to do.
>
> - `10.0.1.20 (10.0.1.20)` is what you typed, and then its address. They differ when you type a name.
> - `56(84) bytes of data` is the size of each request: 56 bytes of data, and 84 with the headers. A
>   *header* is the label at the front of a packet that says what it is and where it goes.
>
> **Then one line for each reply.**
>
> - `64 bytes from 10.0.1.20` says who replied. The 64 bytes are the 56 bytes of data and ping's own
>   header of 8.
> - `icmp_seq` is the number of the request that this reply answers. If a number is missing, that
>   request got no reply.
> - `ttl` is a limit on how many routers a packet may pass. A *router* passes packets from one network
>   to the next (chapter 5). Each router takes one off, and a packet that gets to 0 is dropped. Linux
>   starts at 64. This reply still has 64, so it passed no router.
> - `time` is how long the round trip took, there and back, in thousandths of a second (ms). The first
>   one is often the longest, because pc-a first has to find pc-b on the network (chapter 2).
>
> **The last lines** add it up.
>
> - `3 packets transmitted, 3 received, 0% packet loss` means three requests sent, three replies back
>   and none missing. This is the line to read first. The `time` in it is for the whole run: about two
>   seconds, because ping waits one second between requests.
> - `rtt min/avg/max/mdev` sums up the round-trip times: the shortest, the average, the longest, and
>   how much they vary.
>
> Ping's request is called an **echo request** and the reply an **echo reply**. Both belong to ICMP,
> the messages that hosts and routers use to check on the network (chapter 7).
>
> **When no reply comes,** the lines that begin with `64 bytes from` are missing. This command pings an
> address that no host has. The page shows it as a chip: it runs on pc-a, and only when the learner taps it.
> The output below was verified in the guest:

```text
PING 10.0.1.99 (10.0.1.99) 56(84) bytes of data.
From 10.0.1.10 icmp_seq=1 Destination Host Unreachable

--- 10.0.1.99 ping statistics ---
1 packets transmitted, 0 received, +1 errors, 100% packet loss, time 17ms
```

> Watch for: the line that begins with `From` is not a reply. The address in it, `10.0.1.10`, is pc-a's own:
> pc-a itself is saying that nobody at 10.0.1.99 answered. The last line agrees: `0 received`. Its
> `+1 errors` counts the line that begins with `From`.
>
> Remember: one line for each reply that comes back, and the statistics line counts them.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Run ping without `-c 3`. It goes on until you choose **Stop**. In an ordinary terminal, that is
>    Ctrl+C.
>
>    ```sh
>    ping 10.0.1.20
>    ```
>
> 2. Open ping's manual page and find `-c` under OPTIONS. Then find the option that sets how long
>    ping waits between two requests. (It is in the manual, and not in this lesson.)
>
>    ```sh
>    man ping
>    ```

For the reviewer: the option is `-i`, "Wait interval seconds between sending each packet".

### Fix the network and check it (scenario `first-wrong-address`, fault `camera-wrong-address`)

```text
laptop ────┬──── printer
10.0.3.10  │     10.0.3.20
           │
         camera
         10.0.3.30
```

The picture has the name net3 on the line that joins the three hosts.

> The picture shows the address that each host should have. One host was given a different one, so it
> does not reply.
>
> **Should work:** on the laptop, every address in the picture replies to ping.
>
> 1. On the laptop, ping the other two addresses. To ask once, use `-c 1`.
> 2. On the host that does not reply, look at its address with `ip addr`.
> 3. Give that host the address in the picture:
>
>    ```text
>    ip addr add ADDRESS/24 dev INTERFACE
>    ```
>
> Then choose **Check**.

The terminal starts on the laptop.

| Check | Must |
|---|---|
| `laptop-reaches-printer` | pass |
| `laptop-reaches-camera` | pass |
| `camera-has-address` | pass: `10.0.3.30` is on the camera, and not on another host |
| `laptop-address-unchanged` | pass |
| `printer-address-unchanged` | pass |
| `camera-address-has-no-24` | not needed to pass; it only chooses a hint |

The camera may keep its old address as well. A host can have several addresses on one interface, and
the goal is met.

Hints:

| Result | Hint |
|---|---|
| `laptop-address-unchanged` or `printer-address-unchanged` fails | A host that was right has a different address now. Choose **Reset network**. Then change only the host that does not reply. |
| `laptop-reaches-camera` fails and `camera-address-has-no-24` passes | The camera has the address, but without `/24`: `ip addr` there shows `10.0.3.30/32`. Run your command again with `/24` straight after the address. |
| `laptop-reaches-camera` and `camera-has-address` fail, `laptop-reaches-printer` passes | On the laptop, run `ping -c 1 10.0.3.20` and then `ping -c 1 10.0.3.30`. Which one prints no line that begins with `64 bytes from`? Compare that host's `ip addr` with the picture. |
| Any other result | Two things must be true: each host has the address in the picture, and each address replies to the laptop. Check them in that order. **Reset network** brings back the start. |

Done: "Lesson 1.2 done. The camera has the address in the picture, so it replies. It had 10.0.3.3: the
last digit was missing."

Answer (shown after three wrong checks):

> The camera does not reply. It has 10.0.3.3 and should have 10.0.3.30. On the camera:
>
> ```sh
> ip addr add 10.0.3.30/24 dev eth0
> ```
>
> The old address can stay. To take it away:
>
> ```sh
> ip addr del 10.0.3.3/24 dev eth0
> ```

Why this fix step is not the example: in the example every host replies. Here one does not, and
nothing in the example changes an address.

### Owner decisions for 1.2

1. **A different fault from the plan.** The plan had ping point at an address that no host has, and the
   learner find the right one in the picture. That changes only what the learner types, so there is
   nothing in the network for a check to look at. Here the learner finds the host that does not reply,
   and gives it the right address.
2. **The longest "What happened" in the chapter.** The course plan asks for ping's output line by line in
   this lesson. It could be shorter if `mdev` or the byte counts moved to chapter 7.

---

## 1.3 Loopback stays inside the host

### The example network (scenario `first-loopback`, fault `cable-out`)

```text
pc-a ──✕─ net1 ──── pc-b
10.0.1.10       10.0.1.20
```

Picture: yes. It shows where the cable is out, between pc-a and the network. The caption does not say
where `127.0.0.1` is, because that is the answer.

Text before the choices:

> The cable between pc-a and net1 is out (✕), so pc-a cannot reach pc-b.
>
> pc-a has one more address, `127.0.0.1`, on the interface `lo`. The command `ping` asks an
> address for a reply, here three times. **Run** runs this on pc-a.

The command, on pc-a:

```sh
ping -c 3 127.0.0.1
```

### Prediction

**What does ping count at the end?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `3 packets transmitted, 0 received` | "The cable is out, so nothing can reply." The learner thinks that every ping goes out through the cable. |
| B (answer) | `3 packets transmitted, 3 received` | — |

Feedback after the run:

- **A:** Not right. The address `127.0.0.1` is pc-a itself. The packets stay inside pc-a, so the cable makes no difference.
- **B:** Right. The address `127.0.0.1` is pc-a itself, so the packets never go near the cable.
- **No guess:** Answer: B. The address `127.0.0.1` is pc-a itself, so the packets never go near the cable.

### What happened

Output (verified):

```text
PING 127.0.0.1 (127.0.0.1) 56(84) bytes of data.
64 bytes from 127.0.0.1: icmp_seq=1 ttl=64 time=0.700 ms
64 bytes from 127.0.0.1: icmp_seq=2 ttl=64 time=0.400 ms
64 bytes from 127.0.0.1: icmp_seq=3 ttl=64 time=0.400 ms

--- 127.0.0.1 ping statistics ---
3 packets transmitted, 3 received, 0% packet loss, time 2003ms
rtt min/avg/max/mdev = 0.400/0.500/0.700/0.141 ms
```

> The address `127.0.0.1` always means *this host*. What a host sends there goes into the interface `lo` and comes
> straight back in. That is why it is called loopback. It never reaches `eth0` or the cable.
>
> On pc-b, the same address means pc-b. So no host can reach another one at `127.0.0.1`. The name
> `localhost` stands for this address.
>
> Programs use it to talk to other programs on the same host.
>
> Watch for: a reply from `127.0.0.1` says nothing about the cable, the network or any other host. The
> same goes for the host's own address on `eth0`: with the cable out, pc-a still gets replies from
> 10.0.1.10. To test the network, ping another host.
>
> Remember: the address `127.0.0.1` is the host itself, and works without a network.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On pc-a, ping pc-b. The cable is out, so you get no reply:
>
>    ```sh
>    ping -c 1 10.0.1.20
>    ```
>
> 2. On pc-a, ping pc-a's own address on `eth0`. Does the cable matter?
>
>    ```sh
>    ping -c 1 10.0.1.10
>    ```

### Fix the network and check it (scenario `first-loopback-off`, fault `server-loopback-off`)

```text
laptop ──── net4 ──── server
10.0.4.10         10.0.4.20
```

> The laptop gets replies from the server, so the network works. But the server gets no reply from
> itself: programs on it cannot talk to each other at `127.0.0.1`.
>
> **Should work:** on the server, `ping -c 1 127.0.0.1` gets a reply. (Until it is mended, ping waits
> about ten seconds before it gives up.)
>
> An interface can be on or off. When it is on, `ip addr` shows the word `UP` between `<` and `>` on
> the interface's first line. One that is off has no `UP` there, and later on the same line it has `DOWN`
> after the word *state*. Go by the words between `<` and `>`: for an interface that is on, the word after
> *state* is not always `UP`.
>
> Find the interface that is off on the server, and turn it on:
>
> ```text
> ip link set INTERFACE up
> ```
>
> Then choose **Check**.

The terminal starts on the laptop. Before the fix, `ip addr` on the server shows (verified, first lines
only):

```text
1: lo: <LOOPBACK> mtu 65536 qdisc noqueue state DOWN group default qlen 1000
2: eth0@if4: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP group default qlen 1000
```

| Check | Must |
|---|---|
| `server-reaches-itself` | pass: the server gets a reply from `127.0.0.1` |
| `server-loopback-on` | pass: `lo` is on |
| `laptop-reaches-server` | pass (still works) |

Hints:

| Result | Hint |
|---|---|
| `laptop-reaches-server` fails | The laptop reached the server before, and now it does not. Choose **Reset network**, and turn on only the interface that is off. |
| `server-loopback-on` fails, `laptop-reaches-server` passes | On the server, run `ip addr` and read the first line of `lo` and of `eth0`. Which one has no `UP` between `<` and `>`? |
| Any other result | The address 127.0.0.1 belongs on the interface `lo`, on the server. Run `ip addr` there and look at `lo`. **Reset network** brings back the start. |

Done: "Lesson 1.3 done. The server can reach itself again. Its `lo` now says `state UNKNOWN`, which is
normal: loopback has no cable to watch."

Answer (shown after three wrong checks):

> On the server, `lo` has no `UP`, so it is off. Turn it on:
>
> ```sh
> ip link set lo up
> ```

Why this fix step is not the example: in the example loopback works and the network does not. Here it
is the other way round. A learner who thinks that `127.0.0.1` goes through the cable looks at `eth0`,
which has no fault.

### Owner decisions for 1.3

1. **Which interface is down.** The plan said "the interface is down". This draft makes it `lo`. That
   tests this lesson's idea, and leaves `eth0` for 1.4. Lesson 22.1 plans the same fault (a new
   namespace starts with loopback off). There the learner can meet it again and learn why.
2. **Two choices.** I found only one mistake that real beginners make here, so there is one wrong
   choice.
3. **`ip link set` comes before `ip link`.** The fix step explains the one new command it needs, as the
   guide allows for something small. Lesson 1.4 then uses `ip link` to look.

---

## 1.4 A link that is down

### The example network (scenario `first-link-down`, fault `cable-out`)

```text
pc-a ──✕─ net1 ──── pc-b
10.0.1.10       10.0.1.20
```

Picture: yes. The same picture as in 1.3: the learner must see which end the cable is out at. The
address beside pc-a is the one it was given. The caption says that, so that the picture does not give
the answer away.

Text before the choices:

> The cable between pc-a and net1 is out (✕). Before that, pc-a was given the address 10.0.1.10 on
> its interface `eth0`.
>
> The command `ip addr` lists a host's interfaces and their addresses. **Run** runs it on pc-a.

The command, on pc-a:

```sh
ip addr
```

### Prediction

**What does it show for `eth0` now?** (Every choice leaves out the lines that the question is not about.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `1: lo` and nothing after it | "No cable, so no interface." The learner takes the interface for the connection. |
| B | `2: eth0` with no `inet` line | "The network gives the address, so it goes when the cable goes." |
| C (answer) | `2: eth0` with `inet 10.0.1.10/24` | — |

Feedback after the run:

- **A:** Not right. The interface `eth0` is part of pc-a, with or without a cable, so it is still in the list.
- **B:** Not right. The address was given to `eth0` on pc-a, and it stays there when the cable is out.
- **C:** Right. The address is a setting on pc-a, and it stays when the cable is out.
- **No guess:** Answer: C. The address is a setting on pc-a, and it stays when the cable is out.

### What happened

Output for `eth0` (verified in the guest; a record for authors). The page shows these lines from the learner's own output, up to
the address, and marks `NO-CARRIER`:

```text
2: eth0@if3: <NO-CARRIER,BROADCAST,MULTICAST,UP> mtu 1500 qdisc noqueue state LOWERLAYERDOWN group default qlen 1000
    link/ether e2:e8:48:fc:2c:93 brd ff:ff:ff:ff:ff:ff link-netnsid 0
    inet 10.0.1.10/24 scope global eth0
       valid_lft forever preferred_lft forever
    inet6 fe80::e0e8:48ff:fefc:2c93/64 scope link 
       valid_lft forever preferred_lft forever
```

> The address is there, but nothing that pc-a sends gets out. An address does not show that a link
> works. The words between `<` and `>` do:
>
> | Between `<` and `>` | It means |
> |---|---|
> | `UP` and `LOWER_UP` | The interface is on, and gets a signal through its cable. |
> | `NO-CARRIER` and `UP` | The interface is on, but gets no signal. The cable is out, or the other end is off. |
> | no `UP` | The interface is turned off on this host. |
> | `BROADCAST`, `MULTICAST`, `LOOPBACK` | What kind of interface it is. These words stay the same when the link breaks, so you can skip them when you look for a fault. |
>
> The command `ip link` prints the same first lines without the addresses, so they are easier to
> compare:
>
> ```sh
> ip link
> ```
>
> **Look at each host.** pc-b's line still says `UP` and `LOWER_UP`. Its own cable is fine: net1 is a
> *switch*, a box that every host's cable goes into (chapter 4). A host sees only its own cable.
>
> **What ping says.** When pc-a pings pc-b with the cable out, it prints `Destination Host
> Unreachable`: nobody answered. That is all pc-a knows. It cannot tell a cable that is out from a
> host that is off, or from an address that no host has. When a host's only network interface is
> turned off, ping prints `Network is unreachable` and stops: it has no way to send at all.
>
> Watch for: on your own laptop or phone, the address may well go when the network goes. There a
> program watches the link and takes the address away. Linux by itself leaves it. Your computer
> may also say `state DOWN` where this one says `LOWERLAYERDOWN`, because the lab's cables are
> virtual. So read the words between `<` and `>`.
>
> Remember: an address says who the host is. The words `UP` and `LOWER_UP` say that its link works.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Run `ip link` on pc-a and then on pc-b. Which word on pc-a is not on pc-b?
> 2. The manual page for `ip link` is `man ip-link`. It is very long, and nobody reads
>    it from start to end. In **Find in this page**, type
>    `change the state` to see what the words up and down do.

For the reviewer: the page says "change the state of the device to UP or DOWN".

### Fix the network and check it (scenario `first-link-off`, fault `printer-eth0-off`)

```text
laptop ──── net5 ──── printer
10.0.5.10         10.0.5.20
```

> The laptop gets no reply from the printer. Both hosts have the right address, and both cables are
> in. At one end, `eth0` is turned off.
>
> **Should work:** on the laptop, `ping -c 1 10.0.5.20` gets a reply.
>
> Find the end that is off, and turn its interface on:
>
> ```text
> ip link set INTERFACE up
> ```
>
> Then choose **Check**.

The terminal starts on the laptop.

| Check | Must |
|---|---|
| `laptop-reaches-printer` | pass |
| `printer-eth0-on` | pass |
| `laptop-eth0-on` | pass (still on) |
| `laptop-address-unchanged` | pass |
| `printer-address-unchanged` | pass |

Hints:

| Result | Hint |
|---|---|
| `laptop-address-unchanged` or `printer-address-unchanged` fails | An address changed, and both were right. Choose **Reset network**. The fault is in the words between `<` and `>`. |
| `laptop-eth0-on` fails | The laptop's `eth0` is off now, and it was on at the start. On the laptop, run `ip link set eth0 up`. Then look at the printer with `ip link`. |
| `printer-eth0-on` fails, and all the others except `laptop-reaches-printer` pass | Run `ip link` on the laptop, and then on the printer. At which end does `eth0` have no `UP` between `<` and `>`? |
| Any other result | On each host, `eth0` needs `UP` between `<` and `>`, and the address in the picture. Look at both ends with `ip addr`. **Reset network** brings back the start. |

Done: "Lesson 1.4 done. The printer had its address all along. Now its `eth0` is on, so it can use it."

Answer (shown after three wrong checks):

> On the printer, `ip link` shows `eth0` without `UP`. Turn it on there:
>
> ```sh
> ip link set eth0 up
> ```

Why this fix step is not the example: in the example the cable is out and the interface is on, so
turning `eth0` on changes nothing there. Here the fault is an interface that is off, and on the other
host. Turning `eth0` on at the laptop changes nothing, because it is on already.

### Owner decisions for 1.4

1. **Two ways to be down.** The plan's row put them together: "an interface that is down ...
   (`NO-CARRIER`)". Linux shows them differently. `NO-CARRIER` means on, but with no signal; an
   interface that is turned off has no `UP`. The example shows the first and the fix step the second.
2. **`LOWERLAYERDOWN`.** This word comes from the lab's virtual cables; a real network card says `DOWN`.
   The lesson says so in one sentence.
3. **The switch.** With one cable straight between two hosts, both ends would show `NO-CARRIER`. In our
   labs a switch stands between them, so only one end does. The lesson needs one sentence about the
   switch, three chapters before it is taught.

---

## Chapter 1 task: Set up two hosts

### The network (scenario `first-task`, fault `not-set-up`)

```text
studio ──── home ──── office
192.168.7.10      192.168.7.20
```

Picture: yes. It is the plan that the learner carries out: which address goes on which host.

> Two new hosts, studio and office, are on a network called home. Neither is set up yet.
>
> Give each host the address in the picture, on `eth0`, with `/24` after it. One of the two hosts
> needs something more before it can send.
>
> **Done when:** the studio gets a reply from the office, and the office gets a reply from the studio.
>
> Where to look: adding an address is in 1.1, reading ping is in 1.2, and an interface that does not
> work is in 1.4.

The terminal starts on the studio. The task has no prediction and no example. The learner chooses the
commands and their order.

| Check | Must |
|---|---|
| `studio-has-address`, `office-has-address` | pass |
| `studio-eth0-on`, `office-eth0-on` | pass |
| `studio-reaches-office`, `office-reaches-studio` | pass |
| `studio-address-has-no-24`, `office-address-has-no-24`, `studio-has-the-office-address` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `studio-has-the-office-address` passes | The studio has 192.168.7.20, which belongs to the office. Choose **Reset network**, and look at the chosen tab before you add each address. |
| `studio-has-address` fails and `studio-address-has-no-24` passes, or the same for the office | An address was added without `/24`, so `ip addr` shows `/32` after it. Add it again with `/24`. |
| `studio-has-address` or `office-has-address` fails | Run `ip addr` on each host. Under `eth0`, each needs an `inet` line with its address from the picture and `/24`. At least one is not there yet. |
| Both addresses pass, `office-eth0-on` fails, `studio-eth0-on` passes | Both addresses are right. On the office, ping says `Network is unreachable`. Run `ip link` there and read the words between `<` and `>`. |
| Any other result | Look at three things on each host, in this order: the address under `eth0`, the word `UP` between `<` and `>`, and then ping. **Reset network** brings back the start. |

Done: "Chapter 1 done. You set up two hosts from nothing: an address on each, a link that is up, and a
reply each way."

Answer (shown after three wrong checks):

> On the studio:
>
> ```sh
> ip addr add 192.168.7.10/24 dev eth0
> ```
>
> On the office:
>
> ```sh
> ip addr add 192.168.7.20/24 dev eth0
> ip link set eth0 up
> ```

---

## Manuals panel for this chapter

First step of the guide's manual rule: a short reference in plain words. Each entry names the manual
page in the terminal and the official page.

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `ip addr` | Shows each interface of this host, with its addresses. | `man ip-address` | [ip-address(8)](https://manpages.debian.org/bookworm/iproute2/ip-address.8.en.html) |
| `ip addr add ADDRESS/24 dev INTERFACE` | Gives an interface an address, until the host restarts. With `del` in place of `add`, it takes the address away. | `man ip-address` | the same page |
| `ip link` | Shows each interface, and whether its link works, without addresses. | `man ip-link` | [ip-link(8)](https://manpages.debian.org/bookworm/iproute2/ip-link.8.en.html) |
| `ip link set INTERFACE up` | Turns an interface on. With `down` in place of `up`, it turns it off. | `man ip-link` | the same page |
| `ping -c 3 ADDRESS` | Asks an address for a reply, three times. Without `-c`, it goes on until you stop it. | `man ping` | [ping(8)](https://manpages.debian.org/bookworm/iputils-ping/ping.8.en.html) |

The guest has iproute2 6.1.0-3 and iputils-ping 3:20221126-1+deb12u1. The guest has no
`man`: typed in a lesson's terminal, it opens the page in the course's Manuals reader.

## Owner decisions for the chapter

The decisions about one lesson stand at the end of that lesson.

1. **Where the lesson on reading a manual page goes.** The guide asks for one short lesson, at the point
   where a manual is first needed. Decided on 2026-12-27: it is lesson 2.1, before
   `tcpdump`, whose manual is hard to use without help. This chapter says that the manual is there, and
   asks three small optional questions of it (1.1, 1.2 and 1.4).
2. **A change to the guest.** Without it, removing an address also removed the other addresses in the same
   subnet, so a learner in 1.2 who added the right address and then deleted the wrong one lost both. A
   Debian machine with systemd keeps the others (`promote_secondaries`), and now the guest does too.

---

## The pages

`site/lessons/1-1/` to `1-4/` and `1-task/`, with `site/chapters/first-network/`. Where the pages differ
from the text above:

- **One saved machine for the chapter.** The examples of 1.1 to 1.4 have the same hosts and addresses, so
  every page opens with the network `first-loopback` already up, and the browser downloads it once (about
  38 MB since chapter 24). 1.3 and 1.4 then take out the cable. The networks to fix are built when they are needed.
- **No commands with spaces inside a sentence.** They stand in blocks, as the shared guide asks, so some
  sentences say "this command" where the text above names it.
- **net1 is drawn as a small box** between the hosts, because 1.4 says that every host's cable goes into it.
- Lesson 5.4's note on reading ping's output is gone, as planned: 1.2 teaches it.

`tests/chapter1-browser.cjs` does each lesson from the guess to the done mark in Chromium, with the real
hosts: a wrong guess, the run, a command in the terminal, the first hint, a wrong answer and its hint, the
fix, and a reload. It also covers a tab chosen while a network is built, a ping that nobody stopped and a
failed download, and tries the searches in the manual that 1.1, 1.2 and 1.4 ask for.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), built
with `spike/v86/guest/build-min.sh` from this branch and with the scenarios compiled by
`course-and-lab-shared/platform/scenario`. `spike/v86/bench/first-network.mjs` runs every command below
and compares the result; all 140 steps were as expected. Each lesson had a guest of its own.

All nine scenarios validate with no errors. The outputs quoted in the lessons come from this run or an
earlier one of the same commands in the same guest. Hardware addresses, `@if` numbers and times change from run to run.

**1.1**

- `first-addresses`: `ip addr` on pc-a prints the 12 lines quoted, and nowhere `10.0.1.20`. On pc-b it
  shows `127.0.0.1/8` and `10.0.1.20/24`.
- `first-no-address` with the fault: `eth0` on the printer has no `inet` line. After the answer,
  `ip addr show dev eth0` has `inet 10.0.2.20/24 scope global eth0` and all needed checks pass.
- Right answers accepted: the command above; `ip address add` in full; `ip addr replace` with the mask
  `/255.255.255.0`; first without `/24`, and then with it.
- Wrong answers refused: no `/24` (`ip` makes it `/32`); the address on the laptop; on `lo`;
  `10.0.2.2/24`; only looking with `ip addr`.
- Slips that `ip` reports itself: no `dev` gives `Not enough information: "dev" argument is required.`;
  a wrong interface name gives `Cannot find device "eht0"`; the same command twice gives
  `RTNETLINK answers: File exists`.

**1.2**

- `first-ping`: both outputs quoted. Without `-c`, ping went on until Ctrl+C, and then printed its
  statistics (5 sent, 5 received).
- `first-wrong-address` with the fault: `10.0.3.20` replies; `10.0.3.30` gives `From 10.0.3.10
  icmp_seq=1 Destination Host Unreachable`; the camera shows `inet 10.0.3.3/24`.
- Right answers accepted: add the right address and keep the old one; add it and then delete the old
  one; delete the old one first. Without `/24` it is accepted while the old address is still there,
  because the camera then does reply.
- Wrong answers refused: old address deleted and the new one added without `/24`; the camera's address
  put on the printer; only deleting the old address; only pinging 10.0.3.3.

**1.3**

- `first-loopback` with the cable out: 3 of 3 replies from `127.0.0.1`, a reply from pc-a's own
  `10.0.1.10`, and `Destination Host Unreachable` for `10.0.1.20`. pc-b gets replies from its own
  `127.0.0.1`. `ping -c 1 localhost` goes to `127.0.0.1`.
- `first-loopback-off` with the fault: ping to `127.0.0.1` prints only its first line and the
  statistics (`1 packets transmitted, 0 received, 100% packet loss`), after 11 s. The laptop still gets
  a reply from the server. After the answer, `lo` shows `<LOOPBACK,UP,LOWER_UP>` and `state UNKNOWN`.
- Right answers accepted: `ip link set lo up`, `ip link set dev lo up`, `ip link set up lo`.
- Wrong answers refused: `eth0` up on the server and `lo` up on the laptop; `eth0` turned off on the
  server, with `lo` on or off.

**1.4**

- `first-link-down` with the cable out: pc-a's `eth0` as quoted, with its address. `ip link` prints no
  `inet` lines, and on pc-b it shows `UP,LOWER_UP`. `ip link set eth0 up` on pc-a changes nothing.
- `first-link-off` with the fault: the laptop's `eth0` shows `UP,LOWER_UP`, and the printer's shows
  `<BROADCAST,MULTICAST>` and `state DOWN` with its address still there. Ping from the laptop gives
  `Destination Host Unreachable`; from the printer, `ping: connect: Network is unreachable`.
- Right answers accepted: `ip link set eth0 up`, `ip link set dev eth0 up`, `ip link set up eth0`, on the
  printer.
- Wrong answers refused: turning `eth0` on at the laptop and `lo` on at the printer; turning the
  laptop's `eth0` off, with the printer's on or off.

**Task**

- `first-task` with the fault: ping from the studio gives `Network is unreachable`. With both
  addresses added, the office still gets that message, and the studio gets `Destination Host
  Unreachable`. After `ip link set eth0 up` on the office, both get a reply and all needed checks pass.
- Right answers accepted: addresses first or the interface first, in three orders.
- Wrong answers refused: only the interface turned on; the two addresses swapped; both without `/24`.
- The guest used 45 of 95 MB with the task's network up.

**Changed in the guest** (`init-min`): `promote_secondaries` is on. No package was added.

**The manual pages: checked outside the guest.** The guest has no `man`. The pages were read in a
Debian 12 container, from the same package versions as in the guest:

- `ip-address(8)`: NAME is "ip-address - protocol address management", and `ip address add` is "add new
  protocol address".
- `ip-link(8)`: `up and down` is "change the state of the device to UP or DOWN".
- `ping(8)`: `-c count` is "Stop after sending count ECHO_REQUEST packets", and `-i interval` is "Wait
  interval seconds between sending each packet". It also gives the sizes that 1.2 explains (56 bytes of
  data, 8 of ICMP header, 20 of IP header), and says that `mdev` is a standard deviation.

**Not verified**

- The `DOWN` that a real network card shows with its cable out, and that some systems remove the address when
  the link goes. No real hardware was used.
- The links to manpages.debian.org: this session's network does not allow that host.
- Nothing was run on a real phone. No learner has tried the text.
