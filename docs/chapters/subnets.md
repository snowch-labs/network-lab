# Chapter 3: Addresses and subnets

Written in the shared lesson form (read and guess, run
it, what happened, fix one fault and check it), like [chapter 2](ethernet-arp.md). The networks are
scenarios in the shared format, in `scenarios/subnets-*`. The examples of 3.1 and 3.3 use chapter 1's
`first-loopback`, and the example of 3.4 uses chapter 5's `two-lans`. Every command and output below was run in a
real guest: see "What I verified".

**Relies on:** addresses, `ip addr` and `ip addr add` (1.1), ping and its output, including `ttl` (1.2),
`ip link` (1.4), reading a manual page and `ip addr del` (2.1), frames and `tcpdump` (2.2), and ARP (2.3).

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 3.1 The prefix says who is local | Yes, 3 choices | Hosts on one cable can always reach each other; or the host asks for any address with ARP | One of three hosts has the prefix `/24`, and the network has `/16` |
| 3.2 Smaller subnets | Yes, 3 choices | The same first three numbers always mean one network; or `/26` means 26 addresses | One host has an address in the other half of a `/25` |
| 3.3 Network and broadcast addresses | Yes, 3 choices | Only an address that ends in 255 is special; or the last address is outside the network | A host has the broadcast address of a `/27` |
| 3.4 Same subnet, or through a router? | Yes, 3 choices | The host asks for the far host's hardware address; or for the router's address on the far side | The laptop has `/16`, so a server behind the router looks local |
| Chapter 3 task | No (checked task) | — | Nothing is broken: choose the size of three networks, and give each its last host address |

Commands this chapter teaches: none. It uses `ip addr`, `ping`, `tcpdump` and `ip link`, and reads the number
after the slash, which chapter 1 left for later.

Each lesson's idea in one sentence:

- **3.1** The prefix says which addresses are on a host's own network.
- **3.2** A longer prefix makes a smaller network.
- **3.3** The first and the last address of a network are not for hosts.
- **3.4** A host sends everything that is not local to a router.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines,
a command stands inside the sentence to save space; on the page, a command with arguments gets a block of its
own, as the shared guide asks. Hints are tried from the top, and the first one that fits is shown.

**No `ip route` in this chapter.** Lesson 5.1 teaches it. The plan had this chapter read its output, but nothing
here needs it: `ip addr` shows the prefix, and ping and tcpdump show what the host does with it.

---

## 3.1 The prefix says who is local

### The example network (scenario `first-loopback`, with `pc-b-other-network`)

```text
pc-a ──── net1 ──── pc-b
10.0.1.10/24    10.0.2.20/24
```

Picture: yes. The learner has to see that one cable joins the two hosts, and compare the two addresses.

Text before the choices:

> One cable joins pc-a and pc-b. Each address ends in `/24`, and this number is called the **prefix**.
>
> An address has 32 bits, eight for each of its four numbers. The prefix `/24` says that the first 24 bits, the
> first three numbers, name the network.

The command, on pc-a:

```sh
ping -c 1 10.0.2.20
```

### Prediction

**What does this command print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `64 bytes from 10.0.2.20: icmp_seq=1 …` | "They are on one cable, so they reach each other." |
| B | `From 10.0.1.10 icmp_seq=1 Destination Host Unreachable` | "pc-a asks who has the address, as always, and pc-b does not answer a stranger." |
| C (answer) | `ping: connect: Network is unreachable` | — |

Feedback after the run:

- **A:** Not right. The cable joins them, but by their prefixes they are on two networks. pc-a sends straight only to addresses on its own network.
- **B:** Not right. That message comes when a host has asked who has an address and nobody answered. Here pc-a does not even ask, because 10.0.2.20 is not on its network.
- **C:** Right. The first three numbers are different, so for pc-a this is another network. It knows no way there, and sends nothing.
- **No guess:** Answer: C. The first three numbers are different, so for pc-a this is another network. It knows no way there, and sends nothing.

### What happened

Output (verified):

```text
ping: connect: Network is unreachable
```

> pc-a compared the address with its own. The prefix says how much of it to compare:
>
> ```text
>          network   host
> pc-a     10.0.1    .10
> pc-b     10.0.2    .20
> ```
>
> - **The network parts are the same:** the other host is **local**. The host asks for its hardware address, and
>   sends straight to it.
> - **They are different:** the other host is on another network, and only a router leads there (lesson 3.4). pc-a
>   knows no router, so ping stops at once.
>
> The bits that the prefix leaves over are the **host bits**. They tell the hosts of one network apart.
>
> **Other prefixes.** Where the prefix ends, the network part ends:
>
> | Prefix | These numbers name the network | The network of 10.0.1.10 |
> |---|---|---|
> | `/8` | the first | `10.0.0.0/8` |
> | `/16` | the first two | `10.0.0.0/16` |
> | `/24` | the first three | `10.0.1.0/24` |
>
> The last column is how you write a network: its host bits are 0, and its prefix comes after the slash.
>
> **Two messages that look alike.**
>
> | ping prints | It means here |
> |---|---|
> | `Network is unreachable` | The address is not local, and the host knows no router for it. Nothing was sent. |
> | `Destination Host Unreachable` | The address looks local. The host asked who has it, and nobody answered. |
>
> Watch for: each host decides with its own prefix, and asks nobody else. So one host can treat another as
> local while the other does not. Then a ping arrives, and no reply comes back.
>
> Remember: a host compares as many bits as its prefix says. The same network part means local.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Ask from the other side, on pc-b. Is the message the same?
>
>    ```sh
>    ping -c 1 10.0.1.10
>    ```
>
> 2. Give pc-a a second address, on pc-b's network, and ping again. The cable has not changed. Why does a reply
>    come now?
>
>    ```sh
>    ip addr add 10.0.2.10/24 dev eth0
>    ping -c 1 10.0.2.20
>    ```
>
> 3. Reload this page to put the example back.

### Fix the network and check it (scenario `subnets-short-prefix`, fault `camera-prefix-24`)

```text
laptop ────┬──── printer
10.2.1.10  │     10.2.5.20
         camera
         10.2.9.30
```

The picture has the name net11 on the line that joins the three hosts, and the caption says that the network is
10.2.0.0/16.

> All three hosts are on the network 10.2.0.0/16, so the first two numbers name it. The addresses in the picture are
> right, but one host has another prefix. The laptop pings the camera, and no reply comes.
>
> **Should work:** each host has its address from the picture with the prefix `/16`, and on the laptop,
> `ping -c 1 10.2.9.30` gets a reply.
>
> 1. On each host, look at the number after the slash:
>
>    ```sh
>    ip addr
>    ```
>
> 2. On the host with the other prefix, take its address away, and add it again with the right prefix:
>
>    ```text
>    ip addr del ADDRESS/PREFIX dev INTERFACE
>    ip addr add ADDRESS/PREFIX dev INTERFACE
>    ```
>
> Then choose **Check**.

The terminal starts on the laptop. Before the fix, its ping prints no line between the first one and the statistics:
the request arrives, and the camera cannot reply.

| Check | Must |
|---|---|
| `camera-has-prefix` | pass: `10.2.9.30/16` is on the camera's `eth0` |
| `laptop-reaches-camera`, `camera-reaches-printer` | pass |
| `laptop-address-unchanged`, `printer-address-unchanged` | pass |
| `camera-still-24` | not needed to pass; it only chooses a hint |

The camera may keep the `/24` address as well. With both, every ping works, and the goal is met.

Hints:

| Result | Hint |
|---|---|
| `laptop-address-unchanged` or `printer-address-unchanged` fails | The laptop or the printer has other addresses than before, and theirs were right. Choose **Reset network**. Then change only the host whose prefix is not `/16`. |
| `camera-has-prefix` passes, another check fails | The camera has the right address and prefix now, but a ping still gets no reply. Something else changed. Choose **Reset network**, and change only the camera's prefix. |
| `camera-still-24` passes, first or second wrong check | On each of the three hosts, run `ip addr` and look at the line that begins with `inet 10.2`. Which host has another number after the slash? |
| `camera-still-24` passes, later wrong checks | The camera still has 10.2.9.30 with `/24`. With this prefix, only addresses that begin with 10.2.9 are local, and the laptop's does not. The camera needs 10.2.9.30 with `/16`. |
| Any other result | The camera does not have 10.2.9.30 with `/24` any more, but it does not have it with `/16` on `eth0` yet. Run `ip addr` on the camera, and compare. Without a number after the slash, Linux takes `/32`. |

Done: "Lesson 3.1 done. The camera compares two numbers now, like the other hosts. So the laptop is local for it, and
it can reply."

Answer (shown after three wrong checks):

> The camera has 10.2.9.30/24 and should have 10.2.9.30/16. On the camera:
>
> ```sh
> ip addr del 10.2.9.30/24 dev eth0
> ip addr add 10.2.9.30/16 dev eth0
> ```

Why this fix step is not the example: in the example both prefixes are the same and the addresses differ. Here
the addresses are right. The commands of the example, on every host, do not change the camera's prefix.

### Owner decisions for 3.1

1. **The other way round than the plan.** The plan had a host with `/16` where the others have `/24`. In the guest
   nothing is wrong then: every host still treats the others as local, and every ping gets its reply. A prefix
   that is too long breaks the network, so the fault is a `/24` where the others have `/16`. A prefix that is too
   short does harm only when there is a second network, and 3.4 has that fault.

---

## 3.2 Smaller subnets

### The example network (scenario `subnets-small-networks`, with `prefix-26`)

```text
pc-a ─────────┬───────── pc-b
10.0.1.10/26  │  10.0.1.60/26
            pc-c
            10.0.1.70/26
```

The picture has the name net1 on the line that joins the three hosts.

Picture: yes. The question is about which of the two others pc-a reaches, so all three addresses must be in view.
After the run, a second picture shows the four networks that `/26` makes, and where each host is.

Text before the choices:

> A prefix can also end inside a number. Here it is `/26`: the first three numbers name the network, and so do two bits
> of the fourth.
>
> One cable joins the three hosts. pc-a pings pc-b, and then pc-c.

The commands, on pc-a:

```sh
ping -c 1 10.0.1.60
ping -c 1 10.0.1.70
```

### Prediction

**Who replies to pc-a?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | Both: pc-b and pc-c | "The first three numbers are the same, so it is one network." |
| B (answer) | Only pc-b, 10.0.1.60 | — |
| C | Neither of them | "`/26` is a network of 26 addresses, so both numbers are too high." |

Feedback after the run:

- **A:** Not right. With `/24` both would reply. With `/26`, pc-a's network ends at 10.0.1.63, so pc-c is outside it.
- **B:** Right. With `/26`, pc-a's network goes from 10.0.1.0 to 10.0.1.63. So pc-b is inside, and pc-c is outside.
- **C:** Not right. The 26 counts bits, not addresses. The other 6 bits make 64 addresses, from 10.0.1.0 to 10.0.1.63, and pc-b is one of them.
- **No guess:** Answer: B. With `/26`, pc-a's network goes from 10.0.1.0 to 10.0.1.63. So pc-b is inside, and pc-c is outside.

### What happened

Output (verified):

```text
PING 10.0.1.60 (10.0.1.60) 56(84) bytes of data.
64 bytes from 10.0.1.60: icmp_seq=1 ttl=64 time=1.30 ms

--- 10.0.1.60 ping statistics ---
1 packets transmitted, 1 received, 0% packet loss, time 0ms
rtt min/avg/max/mdev = 1.300/1.300/1.300/0.000 ms
ping: connect: Network is unreachable
```

> **How many addresses?** An address has 32 bits. The prefix takes 26, and 6 are left for the hosts. Six bits
> make 2 × 2 × 2 × 2 × 2 × 2 = 64 different numbers, so the network has 64 addresses.
>
> **Where does a network begin?** The networks lie one after the other. With 64 addresses in each, they begin at 0, 64,
> 128 and 192:

The second picture, a strip from 0 to 255 in four parts:

```text
10.0.1.   0          64         128        192        255
          |  .0/26   |  .64/26  |  .128/26 |  .192/26 |
           pc-a .10   pc-c .70
           pc-b .60
```

> pc-a and pc-b are in the first one, 10.0.1.0/26. pc-c is in the second one, 10.0.1.64/26. A network that is made
> by dividing a bigger one is called a **subnet**.
>
> Each extra bit in the prefix halves the network:
>
> | Prefix | Bits left | Addresses | Room for hosts |
> |---|---|---|---|
> | `/24` | 8 | 256 | 254 |
> | `/25` | 7 | 128 | 126 |
> | `/26` | 6 | 64 | 62 |
> | `/27` | 5 | 32 | 30 |
> | `/28` | 4 | 16 | 14 |
> | `/29` | 3 | 8 | 6 |
> | `/30` | 2 | 4 | 2 |
>
> The last column is two less than the number of addresses, because two addresses in each network are not for hosts.
> Lesson 3.3 shows which two.
>
> Watch for: a bigger number after the slash means a smaller network.
>
> Remember: the bits that the prefix leaves over give the size, and each network begins at a multiple of its
> size.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Does pc-c reach pc-a? Think first, then run this on pc-c:
>
>    ```sh
>    ping -c 1 10.0.1.10
>    ```
>
> 2. Give pc-c a second address, one in pc-a's network. Then ping it from pc-a:
>
>    ```sh
>    ip addr add 10.0.1.50/26 dev eth0
>    ```
>
>    ```sh
>    ping -c 1 10.0.1.50
>    ```

### Fix the network and check it (scenario `subnets-wrong-half`, fault `printer-outside`)

```text
laptop ─────┬───── printer
10.0.12.10  │      10.0.12.130
          camera
          10.0.12.120
```

The picture has the name net12 on the line that joins the three hosts. It shows the addresses that the hosts have now.

> All three hosts should be on the network 10.0.12.0/25, and all have the prefix `/25`. But one of them has an
> address outside this network, so the other two cannot reach it.
>
> **Should work:** each host has an address of its own in 10.0.12.0/25, and they all reach each other.
>
> 1. How many addresses does a `/25` have? So where does 10.0.12.0/25 end?
> 2. Find the host whose address comes after the end.
> 3. On that host, take the address away, and give it one in the network that no other host has. Leave out the first
>    and the last one:
>
>    ```text
>    ip addr del ADDRESS/PREFIX dev INTERFACE
>    ip addr add ADDRESS/PREFIX dev INTERFACE
>    ```
>
> Then choose **Check**.

The terminal starts on the laptop. There, a ping to 10.0.12.130 prints `ping: connect: Network is unreachable`.

| Check | Must |
|---|---|
| `printer-in-network` | pass: the printer has an address from 10.0.12.1 to 10.0.12.126, with `/25` |
| `printer-address-is-free` | pass: it has neither 10.0.12.10 nor 10.0.12.120 |
| `printer-reaches-laptop`, `printer-reaches-camera` | pass |
| `laptop-address-unchanged`, `camera-address-unchanged` | pass |
| `printer-number-is-right`, `printer-still-outside` | not needed to pass; they only choose a hint |

The printer may keep the old address as well: then it is on both networks, and the goal is met.

Hints:

| Result | Hint |
|---|---|
| `laptop-address-unchanged` or `camera-address-unchanged` fails | The laptop or the camera has other addresses than before, and theirs were inside the network. Choose **Reset network**. Then change only the host whose address is outside. |
| `printer-address-is-free` fails | The printer has an address now that the laptop or the camera has too. Take it away, and choose one that no host in the picture has. |
| `printer-in-network` passes, another check fails | The printer has an address in the network now, but it does not reach both of the others. Something else changed. Choose **Reset network**, and change only the printer's address. |
| `printer-in-network` fails and `printer-number-is-right` passes | The printer's new address is in the network, but its prefix is not `/25`. Take it away, and add it again with `/25` straight after the address. |
| `printer-still-outside` passes | A `/25` leaves 7 bits for hosts, and that makes 128 addresses. The first one here is 10.0.12.0, so what is the last? One host in the picture has a higher number. |
| Any other result | The printer does not have 10.0.12.130 any more, but it has no address for a host in 10.0.12.0/25 yet. The network goes from 10.0.12.0 to 10.0.12.127. Leave out these two, and choose one between them that no other host has. |

Done: "Lesson 3.2 done. The network 10.0.12.0/25 ends at 10.0.12.127, and all three hosts are inside it now."

Answer (shown after three wrong checks):

> A `/25` has 128 addresses, so 10.0.12.0/25 ends at 10.0.12.127. The printer has 10.0.12.130. Give it a free one, for
> example 10.0.12.20. On the printer:
>
> ```sh
> ip addr del 10.0.12.130/25 dev eth0
> ip addr add 10.0.12.20/25 dev eth0
> ```

Why this fix step is not the example: the size is another one, and the learner works out where the network ends. The
address that the example adds, 10.0.1.50/26, is in another network and leaves the printer where it was.

### Owner decisions for 3.2

1. **Two commands in one run.** The question compares two hosts, and one ping shows only one. The page prints both
   commands, one under the other, and runs them together.
2. **Any free address is right.** The learner chooses one, so the check accepts every address that fits, and the
   lesson does not name one before the answer.

---

## 3.3 Network and broadcast addresses

### The example network (scenario `first-loopback`, with `prefix-26`)

```text
pc-a ──── net1 ──── pc-b
10.0.1.10/26    10.0.1.20/26
```

Picture: yes, small. The learner has to see that no host has the address in the command.

Text before the choices:

> pc-a's network is 10.0.1.0/26. It has 64 addresses, from 10.0.1.0 to 10.0.1.63.
>
> pc-a pings the last one, 10.0.1.63. No host has this address.

The command, on pc-a:

```sh
ping -c 1 10.0.1.63
```

### Prediction

**What does this command print?** (Each choice shows the words that matter.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `Destination Host Unreachable` | "It is an address like the others, and nobody has it. Only 255 is special." |
| B (answer) | `Do you want to ping broadcast?` | — |
| C | `Network is unreachable` | "There is room for 62 hosts, so the network ends before 63." |

Feedback after the run:

- **A:** Not right. That message comes for an address such as 10.0.1.62, which a host could have. The address 10.0.1.63 is the last one of the network, and it means every host there.
- **B:** Right. The address 10.0.1.63 is the last one of the network, and it means every host there. So ping asks whether you mean that.
- **C:** Not right. The address 10.0.1.63 is on pc-a's network: it is the last of the 64 addresses. The last one means every host there.
- **No guess:** Answer: B. The address 10.0.1.63 is the last one of the network, and it means every host there. So ping asks whether you mean that.

### What happened

Output (verified):

```text
ping: Do you want to ping broadcast? Then -b. If not, check your local firewall rules
```

> ping has sent nothing. A packet to this address goes to every host on the network, in a frame to
> `ff:ff:ff:ff:ff:ff`, so ping wants to be sure that you mean it. It does not wait for an answer: it has stopped. To send
> the ping all the same, you add the option `-b`. Linux hosts usually do not reply to such a ping. The end of the
> line is about firewalls (chapter 10), which can lead to the same message.
>
> **Two addresses in each network are not for hosts:**
>
> | Address | Its host bits | What it is for |
> |---|---|---|
> | The first, here 10.0.1.0 | all 0 | The **network address**. It names the network itself, as in `10.0.1.0/26`. |
> | The last, here 10.0.1.63 | all 1 | The **broadcast address**. It means every host on the network. |
>
> So of 64 addresses, 62 are for hosts: 10.0.1.1 to 10.0.1.62.
>
> **Why you often see 255.** In a `/24` the last address ends in 255, and many networks are a `/24`. In a smaller
> network it is often another number, such as 63 here. On your own computer, `ip addr` usually shows it after the word `brd`.
>
> Watch for: Linux lets you give a host one of these two addresses, and says nothing. The host can even ping others. But
> when they ping its broadcast address, they get the message above, and no reply.
>
> There is one exception. A link that joins only two hosts can have the prefix `/31`, with two addresses, and
> both are for hosts. This course uses `/30` for such a link.
>
> Remember: the first address names the network, the last one means every host, and the hosts get those
> between.

### Try it (optional)

> The lesson is done when you mend the network in the last step. Run these on pc-a.
>
> 1. Ping the address before the last one. No host has it either. What is different?
>
>    ```sh
>    ping -c 1 10.0.1.62
>    ```
>
> 2. Ping the address after the last one. Which message comes now, and why?
>
>    ```sh
>    ping -c 1 10.0.1.64
>    ```

For the reviewer: the first prints `From 10.0.1.10 icmp_seq=1 Destination Host Unreachable`, and the second
`ping: connect: Network is unreachable`.

### Fix the network and check it (scenario `subnets-last-address`, fault `printer-has-broadcast`)

```text
laptop ─────┬───── printer
10.0.13.70  │      10.0.13.95
          camera
          10.0.13.80
```

The picture has the name net13 on the line that joins the three hosts. It shows the addresses that the hosts have now.

> The three hosts are on the network 10.0.13.64/27, and all have the prefix `/27`. One of them has an address
> that is not for hosts, so the other two cannot ping it.
>
> **Should work:** each host has an address of its own that is for hosts, and they all reach each other.
>
> 1. How many addresses does a `/27` have? This network begins at 10.0.13.64. Which is its last address?
> 2. Find the host that has the first or the last address.
> 3. On that host, take the address away, and give it one between the first and the last that no other host has:
>
>    ```text
>    ip addr del ADDRESS/PREFIX dev INTERFACE
>    ip addr add ADDRESS/PREFIX dev INTERFACE
>    ```
>
> Then choose **Check**.

The terminal starts on the laptop.

| Check | Must |
|---|---|
| `printer-not-broadcast` | pass: 10.0.13.95 is not on the printer |
| `printer-in-network` | pass: the printer has an address from 10.0.13.65 to 10.0.13.94, with `/27` |
| `printer-not-network-address` | pass: 10.0.13.64 is not on the printer |
| `printer-address-is-free` | pass: it has neither 10.0.13.70 nor 10.0.13.80 |
| `printer-reaches-laptop`, `printer-reaches-camera` | pass. They pass before the fix too: the printer can ping the others |
| `laptop-address-unchanged`, `camera-address-unchanged` | pass |
| `printer-number-is-right` | not needed to pass; it only chooses a hint |

Hints:

| Result | Hint |
|---|---|
| `laptop-address-unchanged` or `camera-address-unchanged` fails | The laptop or the camera has other addresses than before, and theirs were right. Choose **Reset network**. Then change only the host that has the first or the last address. |
| `printer-address-is-free` fails | The printer has an address now that the laptop or the camera has too. Take it away, and choose one that no host in the picture has. |
| `printer-not-broadcast` fails and `printer-in-network` passes | The printer has a right address now, but it still has 10.0.13.95 too. Take that one away. |
| `printer-not-network-address` fails and `printer-in-network` passes | The printer has a right address now, but it still has 10.0.13.64 too, and that is the network address. Take that one away. |
| `printer-not-broadcast` fails, first or second wrong check | A `/27` leaves 5 bits for hosts, and that makes 32 addresses. The first one here is 10.0.13.64, so what is the last? One host has it. |
| `printer-not-broadcast` fails, later wrong checks | The last address of the network is 10.0.13.95, and the printer has it. Take it away, and give the printer one from 10.0.13.65 to 10.0.13.94 that no other host has. |
| `printer-in-network` passes, a ping fails | The printer has a right address now, but it does not reach both of the others. Something else changed. Choose **Reset network**, and change only the printer's address. |
| `printer-number-is-right` passes | The printer's new address is right, but its prefix is not `/27`. Take it away, and add it again with `/27` straight after the address. |
| Any other result | The printer does not have 10.0.13.95 any more, but it has no address for a host in this network yet. Choose one from 10.0.13.65 to 10.0.13.94 that no other host has, and add it with `/27`. |

Done: "Lesson 3.3 done. The printer had 10.0.13.95, the broadcast address of 10.0.13.64/27. Now it has one that is for a
host, so the others can ping it."

Answer (shown after three wrong checks):

> A `/27` has 32 addresses, so 10.0.13.64/27 ends at 10.0.13.95. The printer has this last one. Give it a free one, for
> example 10.0.13.90. On the printer:
>
> ```sh
> ip addr del 10.0.13.95/27 dev eth0
> ip addr add 10.0.13.90/27 dev eth0
> ```

Why this fix step is not the example: the network does not begin at 0, its size is another one, and the learner has to
work out the last address before anything points to the printer. The example only pings.

### Owner decisions for 3.3

1. **The first address works on this Linux.** Linux hosts of today reply when somebody pings the network address and a
   host has it. Older systems and other devices may not. The lesson says that it is not for hosts, and the check refuses it, also beside a right one.
2. **The fault is one-sided.** In the guest, the printer with the broadcast address could ping the others. The lesson
   says so under "Watch for", so that a learner who tries it is not surprised.

---

## 3.4 Same subnet, or through a router?

### The example network (scenario `two-lans`, with `pc-a-pings`)

```text
pc-a ──── lan-a ──── router ──── lan-b ──── pc-b
10.0.1.10       10.0.1.1  10.0.2.1       10.0.2.10
```

Picture: yes. The choices are three of these four addresses, and the learner has to see on which side each one is.
The caption says that both networks have the prefix `/24`, and that pc-a asks, and then pings, all the time.

Text before the choices:

> pc-b is on another network. A **router** stands between: a host with a link to both networks, which passes packets
> from one to the other. pc-a knows this router.
>
> Every few seconds pc-a forgets the hardware addresses that it knows, and then pings 10.0.2.10. For the frame it needs
> a hardware address, so it first asks with ARP. The command shows this question.

The command, on pc-a:

```sh
tcpdump -n -c 1 arp
```

### Prediction

**The ping is for 10.0.2.10. Which address does pc-a ask for?** (Each choice shows the words that matter.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `who-has 10.0.2.10` | "The ping goes to pc-b, so pc-a needs pc-b's hardware address." |
| B (answer) | `who-has 10.0.1.1` | — |
| C | `who-has 10.0.2.1` | "The packet has to get to lan-b, so pc-a asks for the router's address there." |

Feedback after the run:

- **A:** Not right. pc-a's question reaches only its own network, and pc-b is not there. pc-a sees that from its prefix, and asks for the router.
- **B:** Right. The address 10.0.2.10 is not local for pc-a, so the frame goes to the router. pc-a asks for the router's address on its own network.
- **C:** Not right. pc-a does ask for the router, but 10.0.2.1 is on the other network. pc-a's question reaches only its own network, where the router is 10.0.1.1.
- **No guess:** Answer: B. The address 10.0.2.10 is not local for pc-a, so the frame goes to the router. pc-a asks for the router's address on its own network.

### What happened

Output (verified), without the lines that tcpdump prints at the start and the end:

```text
09:38:42.419599 ARP, Request who-has 10.0.1.1 tell 10.0.1.10, length 28
```

> Before it sends a packet, pc-a compares the address with its own, as far as its prefix says:
>
> | The address is | What pc-a does |
> |---|---|
> | on its own network, such as 10.0.1.20 | It asks who has that address, and sends the frame straight to that host. |
> | on another network, such as 10.0.2.10 | It asks who has the router's address, and sends the frame to the router. |
> | on another network, and it knows no router | It sends nothing: `Network is unreachable`. |
>
> **The frame and the packet go to different places.** The frame's label has the router's hardware address. The
> packet inside still says 10.0.2.10. The router takes the packet out, and puts it in a new frame to pc-b.
>
> pc-a knows the router's address because somebody set it, or because the network told it. In this lab it is set
> already. Chapter 5 shows how, and what the router does.
>
> Watch for: pc-a uses only its own prefix. It does not know pc-b's, and nothing tells it when its own is wrong.
>
> Remember: for a local address, the frame goes straight to that host. For every other address, it goes to the router.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On pc-a, look at a request to pc-b with its frame. After the first `>` stands the hardware address that the frame
>    goes to:
>
>    ```sh
>    tcpdump -e -n -c 2 icmp
>    ```
>
> 2. Whose is it? Look on the router and on pc-b:
>
>    ```sh
>    ip link
>    ```
>
> 3. Ping pc-b once from pc-a. Linux starts `ttl` at 64. What does the reply have, and why?
>
>    ```sh
>    ping -c 1 10.0.2.10
>    ```

For the reviewer: it is the hardware address of the router's `eth0`. The reply has `ttl=63`, because each router on the
way takes one off (1.2).

### Fix the network and check it (scenario `subnets-looks-local`, fault `laptop-prefix-16`)

```text
laptop ────┬──── office ──── router ──── servers ──── server
10.3.1.10  │             10.3.1.1  10.3.2.1          10.3.2.30
        printer
        10.3.1.20
```

The caption says that both networks have the prefix `/24`.

> Both networks here have the prefix `/24`. The printer reaches the server through the router, but the laptop does not.
> The laptop's address is right, and it knows the router. Its prefix is wrong.
>
> **Should work:** the laptop has 10.3.1.10 with the prefix of its network, and `ping -c 1 10.3.2.30` gets a reply.
>
> 1. On the laptop, ping the server. Did the laptop treat it as local? The message tells you:
>
>    ```sh
>    ping -c 1 10.3.2.30
>    ```
>
> 2. Look at the laptop's prefix. Which addresses are local with it?
>
>    ```sh
>    ip addr
>    ```
>
> 3. Add the address with the right prefix first, and then take the wrong one away. In the other order, the laptop has no
>    address for a moment, and then Linux also forgets the router:
>
>    ```text
>    ip addr add ADDRESS/PREFIX dev INTERFACE
>    ip addr del ADDRESS/PREFIX dev INTERFACE
>    ```
>
> Then choose **Check**.

The terminal starts on the laptop.

| Check | Must |
|---|---|
| `laptop-has-prefix` | pass: `10.3.1.10/24` is on the laptop's `eth0` |
| `laptop-wrong-prefix-gone` | pass: `10.3.1.10/16` is not |
| `laptop-reaches-server`, `laptop-reaches-printer` | pass |
| `printer-address-unchanged`, `router-addresses-unchanged`, `server-address-unchanged` | pass |
| `laptop-knows-router`, `laptop-has-one` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `printer-`, `router-` or `server-` `…-unchanged` fails | The addresses changed on the printer, the router or the server, and all of them were right. Choose **Reset network**, and change only the laptop. |
| `laptop-knows-router` fails | The laptop has forgotten the router. That happens when it has no address for a moment, or when its `eth0` is turned off. Choose **Reset network**. Then add the right address first, and take the wrong one away after that. |
| `laptop-has-prefix` passes and `laptop-wrong-prefix-gone` fails | The laptop has the right address now, but it still has the one with `/16` too. So it still treats the server as local. Take 10.3.1.10/16 away. |
| `laptop-has-prefix` passes, `laptop-has-one` fails | The laptop has the right address now, and another one as well. The other one can still make the server look local. Run `ip addr` on the laptop, and take the other address away. |
| `laptop-has-prefix` passes, another check fails | The laptop's address and prefix are right now. Something else changed. Choose **Reset network**, and change only the laptop's prefix. |
| `laptop-wrong-prefix-gone` fails, first or second wrong check | The laptop asks its own network who has 10.3.2.30, and nobody there answers. That shows that it treats the server as local. Which number after the slash makes it do that? Compare `ip addr` on the laptop and on the printer. |
| `laptop-wrong-prefix-gone` fails, later wrong checks | The laptop has `/16`, so every address that begins with 10.3 is local for it, the server's too. It needs `/24`, like the printer. |
| Any other result | The laptop does not have 10.3.1.10 with `/16` any more, but it does not have it with `/24` on `eth0` yet. Run `ip addr` on the laptop, and compare it with the picture and with the printer's prefix. |

Done: "Lesson 3.4 done. With `/24`, the server is not local for the laptop any more. So the laptop sends to the
router, and the router passes it on."

Answer (shown after three wrong checks):

> The laptop has 10.3.1.10/16, so 10.3.2.30 looks local. On the laptop:
>
> ```sh
> ip addr add 10.3.1.10/24 dev eth0
> ip addr del 10.3.1.10/16 dev eth0
> ```

Why this fix step is not the example: the example only looks, at a host that decides right. Here the learner finds a
host that decides wrong, from the message that ping prints.

### Owner decisions for 3.4

1. **What the lesson says about routers.** One sentence on what a router is, and that pc-a knows its address. It does not
   say *default gateway*, and it does not show `ip route`. Both come in 5.1 and 5.2.
2. **The order of the two commands.** When the last address goes, Linux drops every route of that interface, the one to
   the router too. A learner could not put that back before 5.2. So the steps give the order and the reason, and a
   hint knows the other order.
3. **The lesson says that the prefix is wrong.** The learner's work is to see why a wrong prefix has this effect, and
   which one is right. To find a prefix among several hosts was 3.1's step.
4. **5.1 asks something that 3.4 now shows.** 3.4's picture has the router's address on each network, and 5.1's question is
   which addresses a router has. The question of 3.4 needs both in view. A learner who comes from chapter 3 will find
   5.1's guess easy, so an issue asks for another question there (#44).

---

## Chapter 3 task: Plan three networks

### The network (scenario `subnets-task`, fault `no-addresses`)

```text
desk ──── office ──── eth0 router eth2 ──── link ──── provider
                             eth1
                              │
                            sales
                              │
                             till
```

Picture: yes. The learner needs to see which host is on which network. It shows no addresses, because the learner
works them out.

> A shop has the addresses from 192.168.20.0 to 192.168.20.255. It needs three networks, and they lie one after
> the other. The router has its addresses already. You plan the sizes, and give the other three hosts their addresses.

The terminal starts on desk. The task has two parts.

**Part 1: plan the networks, and give each host its address**

> | Network | Begins at | Hosts |
> |---|---|---|
> | office | 192.168.20.0 | 100 |
> | sales | 192.168.20.128 | 50 |
> | link | 192.168.20.192 | 2 |
>
> *Hosts* is how many the network has to hold, with the router. The picture shows which host you set up in each: desk,
> till or provider. For each network:
>
> 1. Choose the smallest size that has room for its hosts. No network here has the prefix `/31`.
> 2. Work out the last address that a host can have there.
> 3. Give your host this address, with the prefix:
>
>    ```text
>    ip addr add ADDRESS/PREFIX dev INTERFACE
>    ```
>
> **Done when:** desk, till and provider each have that one address, and get a reply from the router.
>
> Where to look: the sizes are in 3.2, and the addresses that are not for hosts are in 3.3.

| Check | Must |
|---|---|
| `desk-has-address`, `till-has-address`, `provider-has-address` | pass: 192.168.20.126/25, 192.168.20.190/26 and 192.168.20.194/30 |
| `desk-has-one`, `till-has-one`, `provider-has-one` | pass: the host has no other address |
| `desk-reaches-router`, `till-reaches-router`, `provider-reaches-router` | pass |
| `router-addresses-unchanged` | pass |
| `…-has-any`, `…-has-prefix` for each host | not needed to pass; they only choose a hint |

Hints. The first row comes first. The next four are tried for desk, then for till, then for provider, and HOST stands for
the first of them that is not ready:

| Result | Hint |
|---|---|
| `router-addresses-unchanged` fails | The router's addresses changed, and they were right. Choose **Reset network**, and give addresses only to desk, till and provider. |
| `HOST-has-any` fails | HOST has no address yet. Its network has to hold N hosts, and two more addresses that are not for hosts. |
| `HOST-has-address` passes and `HOST-has-one` fails | HOST has the right address, and another one as well. Take the other one away. |
| `HOST-has-prefix` fails | HOST does not have the right prefix yet. Its network needs N + 2 addresses. Which is the smallest of 4, 8, 16, 32, 64, 128 and 256 that is enough? Lesson 3.2 has the prefix for each. |
| `HOST-has-prefix` passes and `HOST-has-address` fails | HOST has an address with the right prefix, but it is not the last one that a host can have. The network begins at BEGIN. Add the number of addresses in it, and you are at the start of the next network. The address before that is the broadcast address, and the one before that is yours. |
| Any other result | All three hosts have the right address, but one gets no reply from the router. Something else changed. Choose **Reset network**, and give each host its address again. |

N is 100, 50 or 2, and BEGIN is the address in the table. The page writes the numbers out.

Passed: "Part 1 is done. The office is 192.168.20.0/25, sales is 192.168.20.128/26 and the link is
192.168.20.192/30."

Answer (shown after three wrong checks):

> The office needs 102 addresses, so 128: `/25`. Sales needs 52, so 64: `/26`. The link needs 4: `/30`. On desk:
>
> ```sh
> ip addr add 192.168.20.126/25 dev eth0
> ```
>
> On till:
>
> ```sh
> ip addr add 192.168.20.190/26 dev eth0
> ```
>
> On provider:
>
> ```sh
> ip addr add 192.168.20.194/30 dev eth0
> ```
>
> If a host has another address already, take that one away with `del` in place of `add`.

**Part 2: find a sign in the manual**

> `ip addr` on your three hosts shows no broadcast address. On most computers it stands there, after the word `brd`,
> because somebody gave it together with the address:
>
> ```text
> ip addr add 10.0.1.10/26 brd 10.0.1.63 dev eth0
> ```
>
> You do not have to work it out. In its place you can write one sign, and Linux works out the broadcast address from the
> prefix. **Which sign?**
>
> The answer is in the manual page for `ip addr`. Open it, and search for `broadcast address`:
>
> ```sh
> man ip-address
> ```

The learner types one sign. The page takes `+`, also with `brd` or `broadcast` before it, in a whole command, and in
quotation marks.

| Typed | Reply |
|---|---|
| `-` | Not this one. It sets the host bits to 0, and that gives the first address. In the broadcast address, every host bit is 1. |
| An address, such as 10.0.1.63 | That is an address. It works, but the manual names a sign that you can write in its place. |
| Anything else | Not this one. In the manual, look at the entry for *broadcast* under *ip address add*. It names two special symbols. |

Right: "**Right: +.** It sets every host bit to 1, and that is the last address of the network. With it, `ip addr` on desk
shows this:"

```text
inet 192.168.20.126/25 brd 192.168.20.127 scope global eth0
```

Answer (shown after three wrong tries): "The sign is `+`."

Done: "Chapter 3 done. You planned three networks, gave each host its address, and found a sign in the manual."

### Owner decisions for the task

1. **The last address, not any address.** One right answer for each host makes the learner work out the size and
   both ends of the network, and it lets the hints be exact.
2. **The router's prefixes are there to read.** `ip addr` on the router shows them. A learner who looks there reads a real
   plan from a real router, and still has to work out the addresses.
3. **Part 2 is the chapter's question for the manual.** The lessons show the word `brd` and never the sign.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `ip addr` | Shows each address, with its prefix after the slash. | `man ip-address` | [ip-address(8)](https://manpages.debian.org/bookworm/iproute2/ip-address.8.en.html) |
| `ip addr add ADDRESS/PREFIX dev INTERFACE` | Gives an interface an address. Without a prefix, Linux takes `/32`. | `man ip-address` | the same page |
| `ip addr del ADDRESS/PREFIX dev INTERFACE` | Takes an address away. | `man ip-address` | the same page |
| `ping -c 1` | Asks once for a reply. | `man ping` | [ping(8)](https://manpages.debian.org/bookworm/iputils-ping/ping.8.en.html) |
| `tcpdump -n -c 1 arp` | Shows one ARP packet. | `man tcpdump` | [tcpdump(8)](https://manpages.debian.org/bookworm/tcpdump/tcpdump.8.en.html) |

The course has all these pages already. In the task, the panel does not name the sign.

---

## The pages

`site/lessons/3-1/` to `3-4/` and `3-task/`, with `site/chapters/subnets/`. They follow the text above. Commands with
spaces stand in blocks, as the shared guide asks, so some sentences say "this command". Tables of two columns are lists of
terms. 3.1 and 3.3 open with the course's one saved machine and change its addresses; the others build their network first.

`tests/chapter3-browser.cjs` does each lesson from the guess to the done mark in Chromium, with the real hosts. On each
network to fix it first runs commands of the example, and the first Check still fails. It also types right and wrong signs in
the task, tries the search in the manual, and checks where the home page goes on after chapters 2 and 3.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), built with
`spike/v86/guest/build-min.sh` from this branch and with the scenarios compiled by
`course-and-lab-shared/platform/scenario`. This runs every command below and compares the result:

```sh
node bench/first-network.mjs --steps ./subnets-steps.mjs
```

Of 174 steps, 131 say what they expect, and each of those gave it. Each section had a guest of its own. The outputs quoted
in the lessons come from this run or an earlier one of the same commands in the same guest. Hardware addresses and times
change from run to run.

**The example is not the answer (issue #20).** For 3.1 to 3.4, the steps file runs the example's command and the Try it
commands on every host of the network to fix, and then the checks. They still failed each time.

- **3.1** The message as quoted, on both hosts, and tcpdump on pc-a saw no packet. With a second address in 10.0.2.0/24, a
  reply came. The plan's fault, `/16` on one host among hosts with `/24`: both pings got their reply. In the fix network the laptop's ping
  prints no message, only `0 received`; on the camera, ping prints `Network is unreachable`. Accepted: `/24` taken away and `/16`
  added, and `/16` added beside `/24`. Refused: no address; no prefix, which gives `/32`; 10.2.9.31/16; the laptop changed
  to `/24`.
- **3.2** Only pc-b replies, and pc-c cannot reach pc-a either. Accepted: 10.0.12.20/25, and 10.0.12.126/25 beside the
  old address. Refused: 10.0.12.127/25; the laptop's address; no prefix; 10.0.12.130/24.
- **3.3** The question as quoted. 10.0.1.62 gives `Destination Host Unreachable` and 10.0.1.64 `Network is unreachable`. With `-b`, the
  frame goes to `ff:ff:ff:ff:ff:ff`. Linux takes 10.0.1.63/26 and 10.0.1.0/26 for a host without a word. In the fix network the
  printer pings the others with 10.0.13.95, and they cannot ping it. Accepted: 10.0.13.90/27 and 10.0.13.94/27. Refused:
  the old address still there; 10.0.13.64/27, alone and beside a right one; no prefix; the camera's address.
- **3.4** pc-a asks for 10.0.1.1, in six runs begun at different moments. The request's frame goes to the hardware
  address of the router's `eth0`, and the reply has `ttl=63`. In the fix network the laptop pings the printer and not the server, and its
  entry for 10.3.2.30 is `FAILED`. Accepted: `/24` added, then `/16` taken away. Refused: both prefixes; `/20`, alone and beside `/24`; and the
  other order, which prints `Network is unreachable`, because the route to the router is gone.
- **Task** Accepted: the three addresses. Refused: `/24` on desk; the right address with another one beside it; the
  broadcast address on till; `/31` on provider. With `brd` and the address written out, pc-a's own `ip addr`
  shows it. With `brd +`, desk shows `brd 192.168.20.127`; with `brd -`, till
  shows `brd 192.168.20.128`.

**In the guest.** No package was added, and the versions are the same as in `packages.txt`. The six new networks, two faults
in `first-loopback` and one in `two-lans` are in `scenarios/`. The steps of chapters 1 and 2 still give what they gave.

**The manual pages.** Read in the course's own set: `broadcast ADDRESS` in ip-address(8), with its two special symbols.

**Not verified**

- Other systems than Linux. Some do not take a network or broadcast address for a host at all.
- The links to manpages.debian.org: this session's network does not allow that host.
- Nothing was run on a real phone. No learner has tried the text.
