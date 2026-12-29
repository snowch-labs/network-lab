# Chapter 11: IPv6

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 10](firewalls.md). The networks are scenarios in the shared format, in `scenarios/ip6-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** `ip addr`, `ip addr add` and the line `inet6` (1.1), ping and its output (1.2), loopback (1.3), reading a manual page and `ip addr del` (2.1), hardware addresses, hexadecimal digits and tcpdump, also with `-e` (2.2, 2.4), ARP, `ip neigh` and `ip neigh del` (2.3), a prefix (3.1),
a switch with `bridge -d link` and `bcast_flood` (4.3), `ip route` (5.1), the default gateway and `ip route add` (5.2), `traceroute` (5.3), `sysctl` and forwarding (5.4), a route back (5.5), `metric` (6.2), *Destination … Unreachable* (6.1, 7.1), DHCP and a lease (8.1), `cat`, `sed -i s/OLD/NEW/ FILE` and `pkill` (8.2),
`dig NAME`, a record, `dnsmasq` and `echo LINE > FILE` (8.3), a private address and address translation (9.1), `wget -qO - ADDRESS` and *Connection timed out* (9.3), the rules, lists, handles, states and hooks of nft (10.1 to 10.4).

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 11.1 Read an IPv6 address | Yes, 3 choices | Every run of zeros becomes `::`, or every zero can go | A server has its address with the `::` in another place than its label |
| 11.2 Hosts that nobody gave an address | Yes, 3 choices | An address alone says where a host is; or a host without a given address can send nothing | A file names the right address with the wrong interface |
| 11.3 The first packet to a server | Yes, 3 choices | ARP asks for IPv6 addresses too; or no question is needed | A switch sends nothing for groups to the port of a printer |
| 11.4 To another network | Yes, 3 choices | The gateway of a host is for IPv4 and IPv6 | A router on the way has no IPv6 route back |
| 11.5 A pc that nobody set up | Yes, 3 choices | Without DHCP there is no address; or the router hands out the next free one | A router has an address of another network, and announces that one |
| 11.6 One name, two addresses | Yes, 3 choices | IPv4 comes first; or both are used | A name leads to an IPv6 address that the server had before |
| 11.7 Can a visitor reach the pc? | Yes, 3 choices | The router protects the hosts behind it, as with IPv4 | A rule against pings drops every ICMP message of IPv6 |
| Chapter 11 task | No (checked task) | — | Two offices with IPv4 only |

Commands this chapter teaches, in order: `ip -6 addr` (11.1), `ping -c 1 ADDRESS%INTERFACE` (11.2), `ip -6 neigh` and `bridge link set dev INTERFACE mcast_flood on` (11.3), `ip -6 route`, `ip route add default via ADDRESS` with an IPv6 address, and
the setting `net.ipv6.conf.all.forwarding` (11.4), `tcpdump -n -c 1 ip6 multicast` (11.5), `dig NAME AAAA` and `ip -6 route del default` (11.6), `wget -qO - [ADDRESS]`, `nft add rule inet TABLE CHAIN iifname INTERFACE ct state new drop` and `icmpv6 type echo-request drop` (11.7).
`ip addr add`, `ip addr del`, `ip route add` and `traceroute` take IPv6 addresses as they take others.
New words: **group**, or eight of them, and `::` (11.1), **link-local address** (11.2), **neighbour discovery** and **multicast** (11.3), **global address** (11.4), **router announcement**, *router advertisement* in tcpdump (11.5), **AAAA record** (11.6), and the table families `ip`, `ip6` and `inet` of nft (11.7).
New messages: *Destination unreachable: Address unreachable* (11.1 fix, 11.2), *Destination unreachable: No route* (11.6 fix). In outputs: `scope global`, `scope link` and `scope host` (11.1), `neighbor solicitation` and `neighbor advertisement` (11.3), `pref medium` (11.4), `mngtmpaddr`, `deprecated`,
`proto ra`, `expires` and `hoplimit` (11.5), `meta l4proto ipv6-icmp` (11.7 fix). The setting of the task's manual question is `use_tempaddr`.

Each lesson's idea in one sentence:

- **11.1** An IPv6 address has eight groups, and `::` stands once for groups that are only zeros.
- **11.2** Every interface has an address of its own making, which works only on its own link.
- **11.3** IPv6 asks for a hardware address with a message to a small group, not to everybody.
- **11.4** IPv6 has a list of routes of its own.
- **11.5** A router announces the network, and each host makes its own address in it.
- **11.6** A name can have an address of each kind, and programs prefer IPv6.
- **11.7** With IPv6 no address translation hides the hosts, so a firewall has to protect them.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

**The addresses.** All begin with 2001:db8, which is reserved for examples (RFC 3849). The examples use 2001:db8:0:1::/64 and the like, the networks to fix 2001:db8:7:1::/64, and the task 2001:db8:70:a::/64.

**How a network gets IPv6.** The scenario format knows IPv4 only. So each host has a small file, `/etc/lab/ipv6`, and a service of the scenario sets up what stands in it. The hosts do not look for a second host with the same address before they use a new one, so an address works at once. On a
machine of one's own, `ip -6 addr` shows the word *tentative* for a second or two. In 11.1 to 11.3 and 11.5, the hosts have no IPv4 address, or fixed hardware addresses, so that the outputs are short and stay the same.

---

## 11.1 Read an IPv6 address

### The example network (scenario `ip6-read-address`, no fault)

```text
pc ──── lan ──── printer
```

Picture: yes. It has the two hosts, and the pc's address. The printer's address is what the question is about, so it is not in the picture.

Text before the choices:

> The printer has an IPv6 address. This kind of address is newer than 10.0.1.20, and much longer. On the printer's label it is written in full:
>
> ```text
> 2001:0db8:0000:0001:0000:0000:0005:0020
> ```
>
> These are eight groups of four digits. Nobody likes to type that. So Linux leaves out zeros that it does not need, and writes `::` in place of groups that are only zeros.

The command, on the printer:

```sh
ip -6 addr
```

### Prediction

**How does Linux write this address?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `inet6 2001:db8::1::5:20/64` | "Every run of zeros becomes `::`." |
| B | `inet6 2001:db8:0:1::5:2/64` | "Every zero can go, wherever it stands in its group." |
| C (answer) | `inet6 2001:db8:0:1::5:20/64` | — |

Feedback after the run:

- **A:** Not right. The two colons can stand only once in an address. With two of them, nobody could tell how many groups each one stands for. So the single group of zeros after *db8* stays, as a 0.
- **B:** Not right. Only zeros at the front of a group can go. The group *0020* is 20. If its last zero went too, it would be another number, as with 20 and 2.
- **C:** Right. Zeros at the front of a group go, and the two colons stand once, for the longest run of zeros. The single group of zeros after *db8* stays, as a 0.
- **No guess:** Answer: C. Zeros at the front of a group go, and the two colons stand once, for the longest run of zeros. The single group of zeros after *db8* stays, as a 0.

### What happened

Output (verified):

```text
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN qlen 1000
    inet6 ::1/128 scope host 
       valid_lft forever preferred_lft forever
2: eth0@if4: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP qlen 1000
    inet6 2001:db8:0:1::5:20/64 scope global 
       valid_lft forever preferred_lft forever
    inet6 fe80::aff:fe00:120/64 scope link 
       valid_lft forever preferred_lft forever
```

> With `-6`, the command `ip addr` shows only IPv6. You have seen the word *inet6* before: it stands in front of each IPv6 address.
>
> **An IPv6 address has eight groups.** A colon stands between them. Each group is a number of up to four hexadecimal digits: 0 to 9 and *a* to *f*, as in a hardware address.
>
> **To shorten an address:**
>
> 1. Leave out the zeros at the front of each group: *0db8* is *db8*, and *0000* is 0.
> 2. Write `::` in place of the longest run of groups that are 0. Do this once.
>
> **To read a short one,** count the groups that are there. Here there are six: 2001, db8, 0, 1, 5 and 20. Eight are needed, so `::` stands for two groups of zeros.
>
> **The prefix works as before.** It counts bits, and a group has 16 of them. So `/64` means that the first four groups name the network, and the other four the host. Most networks with IPv6 have this prefix.
>
> **The other two addresses.** The address `::1` is seven groups of zeros and a 1. It is the host itself, as 127.0.0.1 is. The one that begins with *fe80* is in lesson 11.2.
>
> **Why are the addresses so long?** IPv4 has about four thousand million addresses, and there are more devices than that. IPv6 has so many that a single office network has more of them than all of IPv4.
>
> Watch for: *2001:db8:0:1:5::20* looks nearly the same, and is another address. There, the zeros stand after the 5.
>
> Remember: an address has eight groups, and `::` stands once for groups that are only zeros.

> **What do the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `scope host` | The address works only inside this host. |
> | `scope link` | It works only on this link. See 11.2. |
> | `scope global` | It can be used from other networks too. See 11.4. |
> | `valid_lft`, `preferred_lft` | How long the address may be used. *Forever* means that somebody has set it by hand, or that Linux made it for this link. See 11.5. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. From the pc, ping the printer with its address in full. How does ping write it?
>
>    ```sh
>    ping -c 1 2001:0db8:0000:0001:0000:0000:0005:0020
>    ```
>
> 2. Give the pc a second address, typed in full. What will Linux make of it? Then look.
>
>    ```sh
>    ip addr add 2001:0db8:0000:0001:0000:0000:0000:0033/64 dev eth0
>    ```
>
>    ```sh
>    ip -6 addr
>    ```
>
> 3. Try to ping with `::` twice. What does ping say?
>
>    ```sh
>    ping -c 1 2001:db8::1::5:20
>    ```

For the reviewer: ping in 1 writes 2001:db8:0:1::5:20 in the line of the reply. In 2 the pc has 2001:db8:0:1::33. In 3 ping takes the text for a name, and prints *Name or service not known*.

### Fix the network and check it (scenario `ip6-wrong-place`, fault `wrong-place`)

```text
pc ──── lan ──── server
2001:db8:7:1::10
```

> The server has a label with its address in full:
>
> ```text
> 2001:0db8:0007:0001:0000:0000:0003:0080
> ```
>
> Somebody shortened this address, and typed it into the server. Now the pc does not find the server: ping says *Address unreachable*, because no host on the network has this address.
>
> **Should work:** on the pc, `ping -c 1 2001:0db8:0007:0001:0000:0000:0003:0080` gets a reply. The server has no other address beside this one, except the one that begins with *fe80*.
>
> 1. On the server, look at the address that it has. Which groups do its two colons stand for?
>
>    ```sh
>    ip -6 addr
>    ```
>
> 2. Take the wrong address away, and add the right one:
>
>    ```text
>    ip addr del ADDRESS/64 dev eth0
>    ip addr add ADDRESS/64 dev eth0
>    ```
>
> Then choose **Check**.

The terminal starts on the server.

| Check | Must |
|---|---|
| `pc-reaches-server`, `server-has-the-address`, `prefix-is-64` | pass |
| `server-has-one-address`, `pc-has-its-address`, `server-is-on` | pass (they were right) |
| `wrong-address-gone` | not needed to pass; it only chooses a hint |

Hints:

| Result | Hint |
|---|---|
| `pc-has-its-address` or `server-is-on` fails | Something changed that was right: the addresses of the pc, or the server's *eth0*, which is off now. Choose **Reset network**, and change only the address of the server. |
| `server-has-the-address` passes, `prefix-is-64` fails | The server has the right address, but not with the prefix `/64` that this network has. Take the address away with the prefix that `ip -6 addr` shows, and add it with `/64`. |
| `server-has-the-address` passes, `wrong-address-gone` fails | The server has the address on the label now, and the wrong one too. Take the wrong one away. Its two colons stand at the end. |
| `server-has-the-address` passes, `server-has-one-address` fails | The server has the address on the label now, and one more that nobody asked for. Look with `ip -6 addr`, and take that one away. |
| `server-has-the-address` passes | The server has the address on the label, and the pc still gets no reply. Choose **Reset network**, and change only the address of the server. |
| `wrong-address-gone` passes | The wrong address is gone, but the server does not have the one on the label yet. Write all eight groups first, without the zeros at the front of each. Then put the two colons in place of the groups that are 0. |
| Any other result, first or second wrong check | The server's address has six groups, so its two colons stand for two groups of zeros. Where are the two groups of zeros on the label: before the group with the 3, or after it? |
| Any other result, later wrong checks | On the label, the two groups of zeros stand before *0003*. In the server's address the two colons stand after the 3. They have to stand before it. |

Done: "Lesson 11.1 done. The server has the address on its label, written the short way."

Answer (shown after three wrong checks):

> The two colons stand for the wrong groups. On the server:
>
> ```sh
> ip addr del 2001:db8:7:1:3::80/64 dev eth0
> ip addr add 2001:db8:7:1::3:80/64 dev eth0
> ```

Why this fix step is not the example: the address has other groups, and the learner has to write it, not read it.

### Decisions for 11.1

1. **The title of the plan stays.** It says what the learner will do, and nothing about the answer.
2. **The rule is in the text, without its limits.** Without the rule, nobody could guess. That `::` stands only once, and that zeros at the end of a group stay, is the question.
3. **The label has the address in full.** The page never names the short form before the answer, also not in the sentence that says what should work. ping takes the full form.
4. **The second address of the interface is seen here** and explained in 11.2. The learner has seen such a line in 1.1.

---

## 11.2 Hosts that nobody gave an address

### The example network (scenario `ip6-own-link`, no fault)

```text
printer ──── net1 ──── pc ──── net2 ──── server
                   eth0  eth1            fe80::aff:fe00:280
```

Picture: yes. It shows on which side of the pc the server is.

Text before the choices:

> Nobody has given these three hosts an address. Linux has made an IPv6 address for each of their interfaces by itself. The one of the server is fe80::aff:fe00:280.
>
> The pc pings the server at this address.

The command, on the pc:

```sh
ping -c 1 fe80::aff:fe00:280
```

### Prediction

**What does ping print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `64 bytes from fe80::aff:fe00:280: icmp_seq=1 ttl=64 time=2.6 ms` | "The address is enough: the pc finds out where the server is." |
| B (answer) | `From fe80::aff:fe00:110%eth0 icmp_seq=1 Destination unreachable: Address unreachable` | — |
| C | `ping: connect: Network is unreachable` | "A host can send nothing before somebody has given it an address." |

Feedback after the run:

- **A:** Not right. Addresses that begin with *fe80* are on every link, so the address does not say on which side of the pc the server is. The pc asked through eth0, and nobody there has this address.
- **B:** Right. Addresses that begin with *fe80* are on every link, so the address does not say on which side of the pc the server is. The pc asked through eth0, and nobody there has this address.
- **C:** Not right. The pc has an address too, made by itself, and it did send something. But addresses that begin with *fe80* are on every link. The pc asked through eth0, and nobody there has this address.
- **No guess:** Answer: B. Addresses that begin with *fe80* are on every link, so the address does not say on which side of the pc the server is. The pc asked through eth0, and nobody there has this address.

### What happened

Output (verified):

```text
PING fe80::aff:fe00:280(fe80::aff:fe00:280) 56 data bytes
From fe80::aff:fe00:110%eth0 icmp_seq=1 Destination unreachable: Address unreachable

--- fe80::aff:fe00:280 ping statistics ---
1 packets transmitted, 0 received, +1 errors, 100% packet loss, time 3ms
```

> The second line comes from the pc itself. *Address unreachable* means that it asked for the server's hardware address, and nobody answered. With IPv4, ping says *Destination Host Unreachable* in the same case.
>
> **Say which interface.** Put a percent sign and the name of the interface after the address:
>
> ```sh
> ping -c 1 fe80::aff:fe00:280%eth1
> ```
>
> ```text
> 64 bytes from fe80::aff:fe00:280%eth1: icmp_seq=1 ttl=64 time=2.60 ms
> ```
>
> **Such an address is called link-local.** It begins with *fe80*. Linux makes one for every interface that is on, also when nobody has set up anything. It works only on its own link: a router does not pass a packet with such an address on.
>
> So each network that a host is on has the same first half, fe80::/64. Without the name of an interface, the pc takes the first one, eth0. A host with one interface has no choice to make, and you can leave the percent sign out.
>
> **Where does the second half come from?** Here, Linux builds it from the hardware address. The server has 02:00:0a:00:02:80, and you find most of it in *aff:fe00:280*. Many systems take random digits in its place, because a hardware address tells which device it is.
>
> **What is it good for?** Neighbours can talk before anybody has set them up. You will see it at work in the next lessons: routers use it when they speak to the hosts on their link.
>
> Watch for: the name after the percent sign is that of your own interface, not of the other host's.
>
> Remember: every interface has an address that begins with *fe80*, and it works only on its own link.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Ping the server through the right interface:
>
>    ```sh
>    ping -c 1 fe80::aff:fe00:280%eth1
>    ```
>
> 2. Look at the pc's own addresses. How many has it made?
>
>    ```sh
>    ip -6 addr
>    ```
>
> 3. The printer has the address fe80::aff:fe00:120. Which interface do you name for it?
>
>    ```text
>    ping -c 1 fe80::aff:fe00:120%INTERFACE
>    ```

For the reviewer: 1 gets a reply. In 2 the pc has one for each interface, fe80::aff:fe00:110 and fe80::aff:fe00:210, besides ::1. In 3 the interface is eth0.

### Fix the network and check it (scenario `ip6-wrong-link`, fault `other-link`)

```text
camera ──── office ──── pc ──── storage ──── store
fe80::aff:fe07:130  eth0  eth1        fe80::aff:fe07:280
```

> Every night, the pc copies its files to the store. The program that does it reads the address of the store from the file `/etc/backup/target`. Last night it said that the store does not answer. But the store is on, and its address in the file is right.
>
> **Should work:** the store replies at what stands in the file. The file has one line.
>
> 1. On the pc, read the file:
>
>    ```sh
>    cat /etc/backup/target
>    ```
>
> 2. Ping the store through each interface of the pc:
>
>    ```text
>    ping -c 1 fe80::aff:fe07:280%INTERFACE
>    ```
>
> 3. Write the line that works into the file:
>
>    ```text
>    echo ADDRESS%INTERFACE > /etc/backup/target
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `file-leads-to-the-store` | pass |
| `file-has-one-line`, `pc-reaches-store` | pass (they were right) |
| `file-names-the-store`, `file-names-an-interface` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `pc-reaches-store` fails | The pc does not reach the store any more, whatever stands in the file. Choose **Reset network**, and change only the file. |
| `file-has-one-line` fails | The file should have one line with one address and nothing else. With one `>`, echo puts its line in place of all that was there. |
| `file-names-the-store` fails | The address in the file is not that of the store any more. The picture has it. |
| `file-names-an-interface` fails | The address is right. After it, a percent sign and an interface of the pc have to follow. The pc has eth0 and eth1. |
| Any other result, first or second wrong check | The file leads to the wrong side of the pc. Ping the store from the pc, once with *%eth0* after the address and once with *%eth1*. Which one gets a reply? |
| Any other result, later wrong checks | The store is on the network behind eth1. The file names eth0, where only the camera is. |

Done: "Lesson 11.2 done. The file says who the store is, and through which interface the pc finds it."

Answer (shown after three wrong checks):

> The store is behind eth1. On the pc:
>
> ```sh
> echo fe80::aff:fe07:280%eth1 > /etc/backup/target
> ```

Why this fix step is not the example: no address or interface of the example is in it, and the learner has to change what a program reads.

### Decisions for 11.2

1. **The title.** "Link-local addresses" is a word that the lesson explains. The new title says what the hosts lack.
2. **The plan's fix step is the example.** To ping a link-local address without its interface is a mistake in a command, and no fault of a network. As the question, it surprises. The fix step has the same mistake in a file, where such an address stands in real life.
3. **The pc has two interfaces.** With one, Linux 6.1 and ping need no interface after the address, so the lesson would show nothing.
4. **No IPv4 address on the hosts,** so that nobody reaches the server another way.

---

## 11.3 The first packet to a server

### The example network (scenario `ip6-first-question`, no fault)

```text
pc ──────────── lan ──────────── server
2001:db8:0:1::10                 2001:db8:0:1::20
```

Picture: yes. The learner matches the addresses in the output with the hosts.

Text before the choices:

> The pc pings the server every few seconds. Before each ping, it forgets everything that it knows about the server. So every ping is like the first one.
>
> On the pc, tcpdump shows four packets.

The command, on the pc:

```sh
tcpdump -n -c 4
```

### Prediction

**What does the pc send first?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `ARP, Request who-has 2001:db8:0:1::20 tell 2001:db8:0:1::10` | "The pc needs the hardware address, and ARP finds it, as always." |
| B (answer) | `IP6 2001:db8:0:1::10 > ff02::1:ff00:20: ICMP6, neighbor solicitation, who has 2001:db8:0:1::20` | — |
| C | `IP6 2001:db8:0:1::10 > 2001:db8:0:1::20: ICMP6, echo request` | "An IPv6 address needs no question: the hardware address is in it." |

Feedback after the run:

- **A:** Not right. The pc does ask for the hardware address, but ARP knows only IPv4. IPv6 has a message of its own for this question.
- **B:** Right. The pc needs the server's hardware address first. ARP knows only IPv4, so IPv6 has a message of its own for this question.
- **C:** Not right. The pc has to know the server's hardware address before it can send a ping. The IPv6 address does not tell: this one was chosen by hand. So the pc asks first.
- **No guess:** Answer: B. The pc needs the server's hardware address first. ARP knows only IPv4, so IPv6 has a message of its own for this question.

### What happened

Output (verified; the page leaves out the time in front of each line, and tcpdump's own lines):

```text
IP6 2001:db8:0:1::10 > ff02::1:ff00:20: ICMP6, neighbor solicitation, who has 2001:db8:0:1::20, length 32
IP6 2001:db8:0:1::20 > 2001:db8:0:1::10: ICMP6, neighbor advertisement, tgt is 2001:db8:0:1::20, length 32
IP6 2001:db8:0:1::10 > 2001:db8:0:1::20: ICMP6, echo request, id 46, seq 1, length 64
IP6 2001:db8:0:1::20 > 2001:db8:0:1::10: ICMP6, echo reply, id 46, seq 1, length 64
```

> *IP6* means IPv6, and *ICMP6* is its ICMP. The first two lines do the work of ARP:
>
> | Line | What it says |
> |---|---|
> | `neighbor solicitation` | The pc: who has 2001:db8:0:1::20? A *solicitation* is a request. |
> | `neighbor advertisement` | The server: I have it, and here is my hardware address. The word *tgt* is short for *target*, the address that was asked for. |
>
> This is called **neighbour discovery**. The last two lines are the ping, as you know it.
>
> **To whom does the pc send its question?** ARP asks everybody on the network. IPv6 has no broadcasts. The question goes to the address *ff02::1:ff00:20*, which belongs to a group. Hosts join such a group, and only its members read what comes for it. This is called **multicast**.
>
> The group's address ends in the last digits of the address that the pc looks for, here *00:20*. The server has joined it because of its own address. So the server reads the question, and nearly all others can leave it alone.
>
> **The answer is kept.** The command `ip neigh` shows the neighbours that a host knows, for IPv4 and IPv6. With `-6` it shows only IPv6:
>
> ```sh
> ip -6 neigh
> ```
>
> ```text
> 2001:db8:0:1::20 dev eth0 lladdr 02:00:0a:00:01:20 REACHABLE
> ```
>
> When nobody answers, the word at the end of the line is *FAILED*.
>
> **What does a switch do with it?** Most switches send a frame for a group out of every port, like a broadcast. Whoever is not in the group ignores it. A switch with Linux has a setting for this at each port. It is called `mcast_flood`, where *mcast* is short for multicast.
>
> Watch for: when a network loses multicast, IPv4 goes on working, and IPv6 does not. That looks strange, because it is the same cable.
>
> Remember: IPv6 asks for a hardware address with a message to a small group, not to everybody.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, look at the neighbours that it knows:
>
>    ```sh
>    ip -6 neigh
>    ```
>
> 2. With `-e`, tcpdump also shows the hardware addresses. To which one does the question go? One that begins with 33:33 is for a group, and it ends as the group's address does.
>
>    ```sh
>    tcpdump -n -e -c 1
>    ```
>
> 3. From the server, ping an address that no host has. Then look at the server's neighbours.
>
>    ```sh
>    ping -c 1 2001:db8:0:1::77
>    ```
>
>    ```sh
>    ip -6 neigh
>    ```

For the reviewer: 1 prints the line above. If the list is empty, the pc has just forgotten the server: run it again. In 2 the question goes to 33:33:ff:00:00:20, a hardware address for a group. When the command starts in the middle of a ping, it shows a later packet of the four. In 3 ping prints *Address unreachable*, and the line for the address ends in *FAILED*.

### Fix the network and check it (scenario `ip6-unheard`, fault `port-without-groups`)

```text
laptop ──── eth0 switch eth2 ──── printer
                 eth1
                  │
                  pc

laptop   10.7.1.11  2001:db8:7:1::11
pc       10.7.1.10  2001:db8:7:1::10
printer  10.7.1.20  2001:db8:7:1::20
```

> The pc and the laptop print with IPv4. With IPv6 they do not find the printer. Between themselves, IPv6 works.
>
> **Should work:** the pc and the laptop get a reply from 2001:db8:7:1::20. Nobody writes a hardware address into a list by hand.
>
> 1. On the pc, ping the printer with IPv6. Then look at the pc's neighbours:
>
>    ```sh
>    ping -c 1 2001:db8:7:1::20
>    ```
>
>    ```sh
>    ip -6 neigh
>    ```
>
> 2. On the switch, look at the settings of its ports. Which one is not the same everywhere?
>
>    ```sh
>    bridge -d link
>    ```
>
> 3. Turn it on:
>
>    ```text
>    bridge link set dev INTERFACE SETTING on
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `pc-reaches-printer`, `laptop-reaches-printer` | pass |
| `printer-reaches-pc`, `pc-reaches-laptop`, `ipv4-works`, `ports-on-switch` | pass (they were right) |
| `no-entry-by-hand`, `laptop-has-no-entry-by-hand` | pass (they were right) |
| `printer-port-floods-groups` | not needed to pass; it only chooses a hint |

Hints:

| Result | Hint |
|---|---|
| `ports-on-switch` fails | Not all three cables are in the switch any more. Choose **Reset network**, and change only one setting of one port. |
| `ipv4-works`, `pc-reaches-laptop` or `printer-reaches-pc` fails | Something does not work now that worked at first. Choose **Reset network**, and change only one setting of one port. |
| `no-entry-by-hand` or `laptop-has-no-entry-by-hand` fails | The pc or the laptop has a line in its list that ends in *PERMANENT*, written by hand. Every other host would need one too. Take it away with `ip neigh del 2001:db8:7:1::20 dev eth0`, and mend the switch if you have not yet. |
| `printer-port-floods-groups` passes | The printer's port has the right setting now, and something else is in the way. Choose **Reset network**, and change only this setting. |
| Any other result, first or second wrong check | A ping may get a reply just now: a host learns the printer's hardware address when the printer asks first. Check makes the host forget it and ask again, and then no answer comes. The question goes to a group. Which setting of a port is for groups, and at which port is it off? |
| Any other result, later wrong checks | The printer is at eth2 of the switch. There, `mcast_flood` is off, so no question for a group gets to the printer. A ping works only for a host that the printer has asked first. |

Done: "Lesson 11.3 done. The printer hears the question again, and answers it."

Answer (shown after three wrong checks):

> At the printer's port, the switch leaves out what is for a group. On the switch:
>
> ```sh
> bridge link set dev eth2 mcast_flood on
> ```

Why this fix step is not the example: the example has no switch that the learner can change, and its commands only look.

### Decisions for 11.3

1. **The title.** "Neighbour discovery" is what the lesson explains. The new title asks for the first packet, as the question does.
2. **The fix step.** The plan says "read the neighbour table", which mends nothing. The learner reads it in step 1. The fault goes on from 4.3: there a port lost broadcasts, and IPv4 stopped working. Here a port loses multicast, and only IPv6 does.
3. **Multicast in two sentences,** because 17.1 teaches it. This lesson says that hosts join a group, and that only members read what comes for it.
4. **The pc forgets the server before each ping,** by a service of the scenario. The page runs one command at a time, so somebody else has to ping while tcpdump runs. The server does not ask back after five seconds, as it would otherwise do, so four packets are always these four. The network counts as ready three seconds after its hosts, because each host first sends a message or two to say which groups it has joined.

---

## 11.4 To another network

### The example network (scenario `ip6-two-tables`, no fault)

```text
pc ──────── net1 ──────── r1 ──────── net2 ──────── web
10.0.1.10       10.0.1.1     10.0.2.1               10.0.2.80
2001:db8:0:1::10    ::1       ::1                   2001:db8:0:2::80
```

Picture: yes. It has both addresses of the pc and of web. It says that r1's addresses end in 1 on each side.

Text before the choices:

> Every host here has an IPv4 address and an IPv6 address. r1 passes packets of both kinds on. On the pc, `ip route` prints this:
>
> ```text
> default via 10.0.1.1 dev eth0 
> 10.0.1.0/24 dev eth0 proto kernel scope link src 10.0.1.10 
> ```
>
> r1 is the pc's default gateway, and a ping to 10.0.2.80 gets a reply. Now the pc pings web's IPv6 address.

The command, on the pc:

```sh
ping -c 1 2001:db8:0:2::80
```

### Prediction

**What does ping print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `64 bytes from 2001:db8:0:2::80: icmp_seq=1 ttl=63 time=11.2 ms` | "The pc has a default gateway, and it is for everything." |
| B | `1 packets transmitted, 0 received, 100% packet loss` | "The packet gets to r1, and is lost there." |
| C (answer) | `ping: connect: Network is unreachable` | — |

Feedback after the run:

- **A:** Not right. The gateway in this list is for IPv4 only. IPv6 has a list of routes of its own, and on the pc that list has no way to other networks.
- **B:** Not right. The packet never leaves the pc. The gateway in this list is for IPv4 only. IPv6 has a list of its own, and on the pc that list has no way to other networks.
- **C:** Right. The gateway in this list is for IPv4 only. IPv6 has a list of routes of its own, and on the pc that list has no way to other networks.
- **No guess:** Answer: C. The gateway in this list is for IPv4 only. IPv6 has a list of routes of its own, and on the pc that list has no way to other networks.

### What happened

Output (verified):

```text
ping: connect: Network is unreachable
```

> **IPv6 has a list of routes of its own.** To see it:
>
> ```sh
> ip -6 route
> ```
>
> ```text
> 2001:db8:0:1::/64 dev eth0 proto kernel metric 256 pref medium
> fe80::/64 dev eth0 proto kernel metric 256 pref medium
> ```
>
> Both routes came with the pc's addresses, as 10.0.1.0/24 did. There is none for 2001:db8:0:2::/64, and no *default*. So the pc has nowhere to send the packet.
>
> **To give the pc a gateway for IPv6:**
>
> ```sh
> ip route add default via 2001:db8:0:1::1
> ```
>
> You need no `-6` here: the address shows which list is meant. A command without an address, such as one that takes the default route away, does need it. Now ping gets its reply.
>
> **All that you know about routes holds.** The longest prefix wins, the gateway is on the host's own network, and a reply needs a way back. Two networks run over the same cables, and each has to be set up.
>
> **Passing packets on has two settings as well.** For IPv4 it is `net.ipv4.ip_forward`, and for IPv6 it is `net.ipv6.conf.all.forwarding`. On r1, both are 1.
>
> **The pc needs a global address for this.** That is one that works across routers, and not only on its own link. At present, global addresses begin with a 2 or a 3. Those that begin with *2001:db8* are reserved for examples, as in this course, so nobody on the internet has one.
>
> Watch for: when IPv4 works, that says nothing about IPv6. Test each of them.
>
> Remember: IPv6 has a list of routes of its own, and a gateway for IPv4 does not help it.

> **What do the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `proto kernel` | Linux added the route by itself, when the interface got its address. |
> | `metric 256` | Of two routes with the same prefix, the one with the lower metric is used. IPv6 always shows the number. A route that you add gets 1024. |
> | `pref medium` | How much a router recommends itself, when hosts learn a route from it. It is *medium* unless somebody has changed it. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, add the gateway, and ping web again:
>
>    ```sh
>    ip route add default via 2001:db8:0:1::1
>    ```
>
>    ```sh
>    ping -c 1 2001:db8:0:2::80
>    ```
>
> 2. Look at both lists. Which one has the new route?
>
>    ```sh
>    ip route
>    ```
>
>    ```sh
>    ip -6 route
>    ```
>
> 3. Look at the way that packets take:
>
>    ```sh
>    traceroute -n 2001:db8:0:2::80
>    ```

For the reviewer: ping in 1 gets a reply with a TTL of 63. In 2 only the list for IPv6 has changed. 3 shows 2001:db8:0:1::1 and then web.

### Fix the network and check it (scenario `ip6-one-way`, fault `r2-lost-a-route`)

```text
pc ──── net1 ──── r1 ──── net2 ──── r2 ──── net3 ──── web
2001:db8:7:1::/64    2001:db8:7:2::/64    2001:db8:7:3::/64
pc ::10   r1 ::1     r1 ::1    r2 ::2     r2 ::1   web ::80
```

> The pc reaches web at 10.7.3.80. At 2001:db8:7:3::80 it gets no reply. r1 gets one from both.
>
> **Should work:** on the pc, `ping -c 1 2001:db8:7:3::80` gets a reply. So does every other host on the pc's network.
>
> 1. On each router, compare the two lists. Is there a route in one of them that the other does not have?
>
>    ```sh
>    ip route
>    ```
>
>    ```sh
>    ip -6 route
>    ```
>
> 2. Add the missing route:
>
>    ```text
>    ip route add NETWORK/64 via ADDRESS
>    ```
>
> Then choose **Check**.

The terminal starts on r1.

| Check | Must |
|---|---|
| `pc-reaches-web`, `whole-network-has-a-way-back` | pass |
| `ipv4-works`, `r1-reaches-web`, `r1-sends-to-r2`, `pc-uses-r1`, `web-uses-r2`, `r1-forwards`, `r2-forwards` | pass (they were right) |
| `r2-has-a-route` | not needed to pass; it only chooses a hint |

Hints:

| Result | Hint |
|---|---|
| Any check that was right fails | Something changed that was right: a route, an address, or a router that passes packets on. Choose **Reset network**, and add only one route. |
| `pc-reaches-web` passes | The pc gets its reply now, but another address on its network does not. The route has to be for the whole network, with `/64`. |
| `r2-has-a-route` passes | r2 has a new route, but the pc still gets no reply. The route has to be for the pc's network, 2001:db8:7:1::/64, and lead to r1's address on net2, 2001:db8:7:2::1. Take a wrong route away first, as in 6.1. |
| Any other result, first or second wrong check | r1 gets a reply from web, so the way there is right as far as web. The pc's ping gets there too. Which router does not know the way back to the pc's network? |
| Any other result, later wrong checks | For IPv4, r2 has the route *10.7.1.0/24 via 10.7.2.1*. For IPv6 it has none like it. The network is 2001:db8:7:1::/64, and r1 is 2001:db8:7:2::1 there. |

Done: "Lesson 11.4 done. IPv6 has its way back now, as IPv4 has."

Answer (shown after three wrong checks):

> r2 has no IPv6 route to the pc's network, so web's reply is lost there. On r2:
>
> ```sh
> ip route add 2001:db8:7:1::/64 via 2001:db8:7:2::1
> ```

Why this fix step is not the example: every host has its gateway. The missing route is on a router, for the way back.

### Decisions for 11.4

1. **The title.** "Global addresses and a router" is not wrong, but it does not say what the learner wants to do.
2. **The two lists are the question.** That routes look the same is quickly said. That a working gateway does nothing for IPv6 is what people find out late.
3. **`Network is unreachable`** is ping's own message, when the host has no route. The learner has seen it for IPv4.
4. **The fault is on the way back.** So the learner has to compare two routers, and does not repeat the example's command.

---

## 11.5 A pc that nobody set up

### The example network (scenario `ip6-new-pc`, no fault)

```text
pc ──────── net1 ──────── r1 ──────── net2 ──────── web
          2001:db8:0:1::/64                         2001:db8:0:2::80
```

Picture: yes. It has the network that r1 announces, and no address for the pc.

Text before the choices:

> The pc has just been plugged in, and nobody has typed an address. Its hardware address is 02:00:0a:00:01:10. No DHCP server is on this network.
>
> Every few seconds, r1 sends a message to all hosts on net1. It says: this is the network 2001:db8:0:1::/64, and I am a router.

The command, on the pc:

```sh
ip -6 addr
```

### Prediction

**Which address does eth0 of the pc have, besides the one with fe80?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | None | "Without a DHCP server, nobody can give it one." |
| B | `inet6 2001:db8:0:1::2/64` | "The router hands out the next free address." |
| C (answer) | `inet6 2001:db8:0:1:0:aff:fe00:110/64` | — |

Feedback after the run:

- **A:** Not right. The pc needs nobody to give it an address. It takes the network from r1's message, and makes the second half itself, here from its hardware address.
- **B:** Not right. r1 hands out no addresses. It only says which network this is. The pc makes the second half itself, here from its hardware address.
- **C:** Right. The pc takes the network from r1's message, and makes the second half itself, here from its hardware address.
- **No guess:** Answer: C. The pc takes the network from r1's message, and makes the second half itself, here from its hardware address.

### What happened

Output (verified; the seconds change):

```text
1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN qlen 1000
    inet6 ::1/128 scope host 
       valid_lft forever preferred_lft forever
2: eth0@if7: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP qlen 1000
    inet6 2001:db8:0:1:0:aff:fe00:110/64 scope global dynamic mngtmpaddr 
       valid_lft 20sec preferred_lft 10sec
    inet6 fe80::aff:fe00:110/64 scope link 
       valid_lft forever preferred_lft forever
```

> The message of r1 is a **router announcement**. tcpdump and the manuals call it *router advertisement*. The first half of the pc's address comes from it. The second half is the same as in the address with *fe80*, because the pc makes both in the same way.
>
> **The pc has learned its gateway too.** Its list of routes has a line that nobody typed:
>
> ```text
> default via fe80::aff:fe00:101 dev eth0 proto ra metric 1024 expires 11sec hoplimit 64 pref medium
> ```
>
> The gateway is r1's link-local address, because r1 sends its announcements from there. The letters *ra* are short for router advertisement.
>
> **Compare it with DHCP:**
>
> | | DHCP | Router announcement |
> |---|---|---|
> | Who chooses the address? | The server | Each host |
> | Who knows which host has which address? | The server has a list | Nobody |
>
> The way of the announcement is called *SLAAC* in many manuals. IPv6 has DHCP as well, for networks that want such a list.
>
> **From where does r1 take the network?** From its own address on net1, 2001:db8:0:1::1/64. The program on r1 that sends the announcements reads it there. If the address changes, r1 announces the new network.
>
> **The address ends by itself.** Each announcement says how long it holds, and the next one begins the time again. Here it is 20 seconds, so that you can watch it. Real networks use hours or days.
>
> Watch for: one wrong router is enough, and every host on its link makes itself a wrong address.
>
> Remember: the router announces the network, and each host makes its own address in it.

> **What do the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `dynamic` | The address will end, unless somebody renews it. |
> | `mngtmpaddr` | Linux may make further addresses with random digits from this one, if it is told to. It is not told to here. |
> | `valid_lft 20sec` | The seconds until the address is gone. |
> | `preferred_lft 10sec` | The seconds until the host stops using it for something new. After that, the line says *deprecated*. |
> | `expires 11sec` | The seconds until the route is gone, if no announcement comes. |
> | `hoplimit 64` | The TTL that the host's packets start with. IPv6 calls it the hop limit. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, wait for one announcement. The words *ip6 multicast* show only packets for groups. The group *ff02::1* is that of all hosts on the link.
>
>    ```sh
>    tcpdump -n -c 1 ip6 multicast
>    ```
>
> 2. Look at the pc's routes, and ping web:
>
>    ```sh
>    ip -6 route
>    ```
>
>    ```sh
>    ping -c 1 2001:db8:0:2::80
>    ```
>
> 3. Take the address away. Count to five, and look again.
>
>    ```sh
>    ip addr del 2001:db8:0:1:0:aff:fe00:110/64 dev eth0
>    ```
>
>    ```sh
>    ip -6 addr
>    ```

For the reviewer: 1 shows *fe80::aff:fe00:101 > ff02::1: ICMP6, router advertisement, length 48*. The group ff02::1 is that of all hosts on the link. web in 2 replies. In 3 the pc has made its address again after the next announcement.

### Fix the network and check it (scenario `ip6-wrong-network`, fault `other-network`)

```text
pc ──────── office ──────── r1 ──────── net2 ──────── web
         2001:db8:7:1::/64  ::1   ::1               2001:db8:7:2::80
```

> The provider has given this office the network 2001:db8:7:1::/64. web knows the way to this network, and to no other. r1 should have the first address in it, the one with ::1, and announce this network.
>
> Now the pc gets no reply from web.
>
> **Should work:** on the pc, `ping -c 1 2001:db8:7:2::80` gets a reply. The pc makes its address by itself.
>
> 1. On the pc, look at the address that it has made:
>
>    ```sh
>    ip -6 addr
>    ```
>
> 2. Whoever told the pc is wrong. Look at the addresses there, too.
>
> 3. Take the wrong address away, and add the right one:
>
>    ```text
>    ip addr del ADDRESS/64 dev INTERFACE
>    ip addr add ADDRESS/64 dev INTERFACE
>    ```
>
> Then choose **Check**. The pc keeps its old address for up to 20 seconds, beside the new one.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `pc-has-made-the-right-address`, `pc-reaches-web`, `r1-has-the-right-address` | pass |
| `r1-has-one-address`, `r1-announces`, `r1-reaches-web`, `r1-forwards`, `web-is-as-it-was`, `pc-has-no-address-by-hand` | pass (they were right) |
| `r1-has-it-with-any-prefix`, `r1-is-in-the-network` | not needed to pass; they only choose a hint |

The first check waits up to six seconds for an announcement.

Hints:

| Result | Hint |
|---|---|
| `r1-announces`, `r1-reaches-web`, `r1-forwards` or `web-is-as-it-was` fails | Something on r1 or web changed that was right. Choose **Reset network**, and change only one address. |
| `pc-has-no-address-by-hand` fails | The pc has an address that somebody typed. Every new host in the office would need one too. Take it away, and look at the host that sends the announcements. |
| `r1-has-the-right-address` passes, `r1-has-one-address` fails | r1 has the right address now, and another one beside it. It announces the networks of both. Take the other one away. |
| `r1-has-the-right-address` passes, `pc-has-made-the-right-address` fails | r1 has the right address now. The pc has not made its own yet. Wait a few seconds, and choose **Check** again. If that does not help, choose **Reset network**. |
| `r1-has-the-right-address` passes | The pc has an address in the right network, and still no reply. Wait ten seconds, and choose **Check** again. If that does not help, choose **Reset network**, and change only one address. |
| `r1-has-one-address` and `r1-is-in-the-network` pass, `r1-has-it-with-any-prefix` fails | r1 announces the right network now. But its own address is not the first one in it, the one that ends in ::1. Take it away, and add the right one. |
| `r1-has-it-with-any-prefix` passes | r1 has the right address, but not with the prefix `/64`. Take it away with the prefix that `ip -6 addr` shows, and add it with `/64`. |
| `r1-has-one-address` fails | The address that r1 has in the office is not right yet, or it has none there. It is the first one in the network that the provider has given, and it needs the prefix `/64`. |
| Any other result, first or second wrong check | Compare the first four groups of the pc's address with the network in the picture. The pc has them from an announcement. Which host sends it, and from where does that host take the network? |
| Any other result, later wrong checks | The address of r1 on eth0 is not right yet. r1 announces the network of this address, and the pc takes the first half of its own address from there. The office's network is 2001:db8:7:1::/64, and r1 should have the first address in it, with the prefix `/64`. |

Done: "Lesson 11.5 done. r1 announces the right network, and every host in the office makes itself a right address."

Answer (shown after three wrong checks):

> r1 has an address of another network on eth0, so it announces that network. On r1:
>
> ```sh
> ip addr del 2001:db8:7:9::1/64 dev eth0
> ip addr add 2001:db8:7:1::1/64 dev eth0
> ```

Why this fix step is not the example: in the example the learner changes only the pc. Here the pc is right, and the fault is on the host that told it.

### Decisions for 11.5

1. **The title.** "A host makes its own address" is the answer.
2. **BIRD sends the announcements.** It is in the guest already. It takes the network from the address of the interface, so the fault is an address on r1, and the learner needs no file and no new program. The text says "the program on r1", because BIRD comes in chapter 17.
3. **Short lifetimes,** 20 and 10 seconds. With BIRD's own values of a day and four hours, the wrong address would stay beside the right one for the rest of the lesson.
4. **web has a route for the office's network only.** With a default gateway it would reply to the wrong address too, by way of r1.
5. **An address on the pc by hand is refused,** because the next pc in the office would be wrong again.

---

## 11.6 One name, two addresses

### The example network (scenario `ip6-two-addresses`, no fault)

```text
pc ─────┐
server ─┴── net1 ──── r1 ──── net2 ──── web, www.shop.test
                                        10.0.2.80
                                        2001:db8:0:2::80
```

Picture: yes. It has the two addresses of web. The server's part in it is "names".

Text before the choices:

> The pc and web have an IPv4 address and an IPv6 address each. Both ways work. The server that the pc asks for names has both addresses of web:
>
> ```text
> www.shop.test  10.0.2.80
> www.shop.test  2001:db8:0:2::80
> ```
>
> The pc pings the name.

The command, on the pc:

```sh
ping -c 1 www.shop.test
```

### Prediction

**What does ping print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `64 bytes from www.shop.test (10.0.2.80): icmp_seq=1 ttl=63 time=2.4 ms` | "IPv4 is the normal case, and IPv6 is for when it fails." |
| B (answer) | `64 bytes from www.shop.test (2001:db8:0:2::80): icmp_seq=1 ttl=63 time=8.3 ms` | — |
| C | Both of these lines | "The name has two addresses, so ping tries them both." |

Feedback after the run:

- **A:** Not right. The pc has an IPv6 address and a way out for it. So Linux puts web's IPv6 address first, and ping takes the first one.
- **B:** Right. The pc has an IPv6 address and a way out for it. So Linux puts web's IPv6 address first, and ping takes the first one.
- **C:** Not right. ping sends to one address. The pc has an IPv6 address and a way out for it. So Linux puts web's IPv6 address first, and ping takes that one.
- **No guess:** Answer: B. The pc has an IPv6 address and a way out for it. So Linux puts web's IPv6 address first, and ping takes the first one.

### What happened

Output (verified):

```text
PING www.shop.test(www.shop.test (2001:db8:0:2::80)) 56 data bytes
64 bytes from www.shop.test (2001:db8:0:2::80): icmp_seq=1 ttl=63 time=8.27 ms

--- www.shop.test ping statistics ---
1 packets transmitted, 1 received, 0% packet loss, time 0ms
rtt min/avg/max/mdev = 8.267/8.267/8.267/0.000 ms
```

> **Many hosts have both kinds of address today,** and so do many large websites. A program asks for a name, gets both addresses, and begins with one of them. Linux puts IPv6 first when the host has a global IPv6 address and a route for it. If not, it puts IPv4 first.
>
> **The two addresses are two records.** The record for an IPv4 address is called *A*. The one for an IPv6 address is called **AAAA**, because it is four times as long. dig asks for the A record, unless you name another one:
>
> ```sh
> dig www.shop.test AAAA
> ```
>
> ```text
> ;; ANSWER SECTION:
> www.shop.test. 300 IN AAAA 2001:db8:0:2::80
> ```
>
> **When one of the two is broken,** programs differ. ping stays with the address that it began with, and fails. A web browser tries the other one after a moment. So the page still opens, and somebody says only that it is slow.
>
> Watch for: "it works for me" can mean that your host has no IPv6. Then you have used the other address.
>
> Remember: a name can lead to two addresses, and programs prefer the one for IPv6.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, ask for the IPv6 address and then for the IPv4 address:
>
>    ```sh
>    dig www.shop.test AAAA
>    ```
>
>    ```sh
>    dig www.shop.test
>    ```
>
> 2. Take the pc's gateway for IPv6 away, and ping the name again. Which address does it use now? The command names no address, so it needs `-6`. Without it, the gateway for IPv4 would go.
>
>    ```sh
>    ip -6 route del default
>    ```
>
>    ```sh
>    ping -c 1 www.shop.test
>    ```

For the reviewer: in 2 ping uses 10.0.2.80.

### Fix the network and check it (scenario `ip6-old-record`, fault `old-record`)

```text
pc ─────┐
server ─┴── net1 ──── r1 ──── net2 ──── web, www.shop.test
10.7.1.2                                10.7.2.80
                                        2001:db8:7:2::80
```

> Some customers of the shop do not reach www.shop.test. Others have no trouble. The pc is one of those that do not reach it.
>
> web itself is fine: it replies at both addresses in the picture.
>
> **Should work:** on the pc, `ping -c 1 www.shop.test` gets a reply, and the name leads to both addresses of web.
>
> 1. On the pc, ping the name. Then ask for each of its two addresses, and compare them with the picture:
>
>    ```sh
>    ping -c 1 www.shop.test
>    ```
>
>    ```text
>    dig www.shop.test
>    dig www.shop.test AAAA
>    ```
>
>    *No route* comes from r1, which is 2001:db8:7:1::1. It means that r1 knows no way to the address that ping uses.
>
> 2. On the server, the names are in a file. Look at it:
>
>    ```sh
>    cat /etc/dnsmasq.d/office.conf
>    ```
>
> 3. Change what is wrong, and start the program for names again:
>
>    ```text
>    sed -i s/OLD/NEW/ /etc/dnsmasq.d/office.conf
>    pkill dnsmasq
>    dnsmasq
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `pc-learns-the-ipv6-address`, `name-leads-to-web` | pass |
| `pc-learns-the-ipv4-address`, `server-runs`, `web-replies-with-ipv6`, `web-has-one-address` | pass (they were right) |
| `file-has-the-ipv6-address`, `file-has-the-old-address`, `file-has-the-ipv4-address` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `web-replies-with-ipv6` or `web-has-one-address` fails | web or the way to it changed, and they were right. Choose **Reset network**, and change only the file on the server. |
| `file-has-the-ipv4-address` fails | The line in the server's file does not have web's IPv4 address any more, and it was right. Choose **Reset network**, and change only the IPv6 address. |
| `server-runs` fails | The program for names does not run on the server. Start it with `dnsmasq`. If it prints an error, the line in the file is not right yet. |
| `file-has-the-ipv6-address` and `file-has-the-old-address` pass | The file has the right IPv6 address now, and the old one too. Nobody should get the old one any more. Take it out of the file, and start the program again. |
| `file-has-the-ipv6-address` passes, `pc-learns-the-ipv6-address` fails | The file is right now. But the program read it before you changed it. On the server, run `pkill dnsmasq` and then `dnsmasq`. |
| `file-has-the-ipv6-address` passes | The server gives the right addresses now, but the pc does not reach web by its name. Choose **Reset network**, and change only the file on the server. |
| `file-has-the-old-address` fails | The old address is gone from the file, but web's IPv6 address is not in its place. The line needs both addresses, with a comma between them. |
| Any other result, first or second wrong check | r1 says *No route*: it knows no way to the address that ping uses. Is that one of web's addresses in the picture? Who told the pc this address? |
| Any other result, later wrong checks | The file on the server has 2001:db8:7:9::80, and web has 2001:db8:7:2::80. Change *7:9::80* into *7:2::80*, and start the program again. |

Done: "Lesson 11.6 done. The name leads to both addresses of web, and both are right."

Answer (shown after three wrong checks):

> The server still has the IPv6 address that web had before. On the server:
>
> ```sh
> sed -i s/7:9::80/7:2::80/ /etc/dnsmasq.d/office.conf
> pkill dnsmasq
> dnsmasq
> ```

Why this fix step is not the example: in the example nothing is wrong with the names, and the commands only look, or change the pc's route.

### Decisions for 11.6

1. **The title.** "IPv4 and IPv6 side by side" is fine as well. The new one names what the learner sees.
2. **The wrong address has no route,** as the plan says. The fault is in the record and not in a route, because 11.4 has mended a route already.
3. **ping, and not wget.** BusyBox's wget tries one address, and does not say which. ping prints it.
4. **No `ping -4`.** In this version, ping leaves the name out of its first line when `-4` is given. The learner uses dig, and web's IPv4 address.
5. **Why some customers have no trouble** is for the learner to see: they have no IPv6, or their program tries again.

---

## 11.7 Can a visitor reach the pc?

### The example network (scenario `ip6-open-office`, no fault)

```text
pc ──────── office ──────── r1 ──────── internet ──────── visitor
10.0.1.10                        203.0.113.2              203.0.113.50
2001:db8:0:1::10                                          2001:db8:0:9::50
```

Picture: yes. It has both addresses of the pc, and shows who is outside.

Text before the choices:

> The pc has a small web page that is meant for the office only. For IPv4, r1 shares one address among all hosts of the office, as in 9.1. So nobody outside can reach 10.0.1.10.
>
> For IPv6, every host has an address of its own, and r1 translates nothing. A visitor on the internet asks for the page at the pc's IPv6 address. The brackets keep the colons of the address apart from the one before a port.

The command, on the visitor:

```sh
wget -qO - [2001:db8:0:1::10]
```

### Prediction

**What does wget print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `wget: can't connect to remote host: Connection timed out` | "The router keeps visitors out, as it does with IPv4." |
| B | `wget: can't connect to remote host: Connection refused` | "The router says no to them." |
| C (answer) | `Lunch list, for the office only.` | — |

Feedback after the run:

- **A:** Not right. With IPv4, visitors stay out only because nobody outside has a way to a private address. The pc's IPv6 address is a global one, and r1 passes the packets on like any others.
- **B:** Not right. Nobody here says no. The pc's IPv6 address is a global one, and r1 passes the packets on like any others.
- **C:** Right. The pc's IPv6 address is a global one, and r1 passes the packets on like any others.
- **No guess:** Answer: C. The pc's IPv6 address is a global one, and r1 passes the packets on like any others.

### What happened

Output (verified):

```text
Lunch list, for the office only.
```

> **Address translation was never meant to protect anybody.** But it hides the hosts behind a router, and many people rely on that. With IPv6 there are enough addresses for all, so nothing needs translating, and nothing is hidden. If visitors should stay out, a firewall has to say so.
>
> **Which packets does a table see?** The word after *table* says it. It is called the family of the table:
>
> | Family | The table sees |
> |---|---|
> | `ip` | IPv4 only |
> | `ip6` | IPv6 only |
> | `inet` | Both |
>
> All tables in chapter 10 were of the family `ip`. A host with only such a table has no firewall at all for IPv6.
>
> **r1 has a table for both,** and its list for packets that pass is still empty:
>
> ```text
> table inet guard {
> 	chain passing {
> 		type filter hook forward priority filter; policy accept;
> 	}
> }
> ```
>
> One rule keeps visitors out. The interface eth1 of r1 leads to the internet, and *new* is a packet that begins a conversation (10.3):
>
> ```sh
> nft add rule inet guard passing iifname eth1 ct state new drop
> ```
>
> The family stands before the name of the table, where you typed `ip` before. The office can still ask outside, because the answers are not new.
>
> **Rules for ICMP have another name too.** For IPv6 it is `icmpv6`:
>
> | Rule | What it is about |
> |---|---|
> | `icmpv6 type echo-request` | Pings |
> | `icmpv6 type nd-neighbor-solicit` | The question for a hardware address (11.3) |
> | `icmpv6 type nd-neighbor-advert` | The answer to it |
> | `icmpv6 type nd-router-advert` | A router's announcement (11.5) |
> | `icmpv6 type packet-too-big` | What IPv4 calls *Frag needed* |
>
> Watch for: ICMP does more work in IPv6 than in IPv4, as this table shows. Think about each line of it before you drop such messages.
>
> Remember: with IPv6 no address translation hides the hosts, so a firewall has to protect them.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On r1, add the rule. Then ask for the page from the visitor again.
>
>    ```sh
>    nft add rule inet guard passing iifname eth1 ct state new drop
>    ```
>
>    ```sh
>    wget -qO - [2001:db8:0:1::10]
>    ```
>
> 2. Can the pc still reach the visitor's page?
>
>    ```sh
>    wget -qO - [2001:db8:0:9::50]
>    ```
>
> 3. On r1, look at both tables. Which of them is for IPv4 only?
>
>    ```sh
>    nft list ruleset
>    ```

For the reviewer: wget in 1 prints *Connection timed out*. In 2 the pc gets *News from outside.* In 3 the table *nat* is of the family `ip`.

### Fix the network and check it (scenario `ip6-no-neighbours`, fault `drops-too-much`)

```text
pc ─────┐
server ─┴── office ──── r1 ──── internet ──── visitor

pc       10.7.1.10  2001:db8:7:1::10
server   10.7.1.80  2001:db8:7:1::80
```

> The server has a page for everybody. It should not answer pings, so somebody added two rules to its firewall: one for IPv4, and one for IPv6.
>
> With IPv4 all is as it should be. With IPv6, nobody gets the page any more.
>
> **Should work:** the pc and the visitor get *Welcome to the bakery.* from [2001:db8:7:1::80]. The server still answers no pings, with IPv4 or with IPv6.
>
> 1. On the pc, ask for the page, and look at the pc's neighbours:
>
>    ```sh
>    wget -qO - [2001:db8:7:1::80]
>    ```
>
>    ```sh
>    ip -6 neigh
>    ```
>
> 2. On the server, look at the rules and their numbers:
>
>    ```sh
>    nft -a list ruleset
>    ```
>
> 3. Take the wrong rule away, and add a better one:
>
>    ```text
>    nft delete rule inet TABLE CHAIN handle NUMBER
>    nft add rule inet TABLE CHAIN RULE
>    ```
>
> Then choose **Check**.

> **What does `meta l4proto ipv6-icmp` mean?** (closed on the page, under the steps)
>
> These words stand for every ICMP message of IPv6, of whatever type. *L4proto* is the protocol inside the packet: ICMP here, or TCP for a web page.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `server-finds-the-pc`, `pc-gets-the-page`, `r1-finds-the-server`, `visitor-gets-the-page` | pass |
| `no-reply-to-pings`, `visitor-gets-no-reply`, `no-reply-with-ipv4`, `ipv4-page-works`, `list-is-there` | pass (they were right) |
| `drops-all-icmpv6`, `drops-pings` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `list-is-there` fails | The server has no list *entry* in a table *door* any more. Choose **Reset network**, and take away only one rule. |
| `ipv4-page-works` fails | The page does not come with IPv4 any more, and at first it did. Choose **Reset network**, and change only one rule. |
| `no-reply-with-ipv4` fails | The server answers pings with IPv4 now. The first rule was right. Add it again: `nft add rule inet door entry icmp type echo-request drop`. |
| `drops-all-icmpv6` and `pc-gets-the-page` pass | The pc gets the page now. But a rule still drops messages that the server needs: when it asks for a hardware address itself, it never hears the answer. Take the rule away that drops every ICMP message of IPv6. |
| `drops-all-icmpv6` passes, first or second wrong check | On the pc, the line for the server ends in *FAILED*: the pc asks for its hardware address, and gets no answer. Which kind of message is this question, and which rule of the server drops it? |
| `drops-all-icmpv6` passes, later wrong checks | The rule *meta l4proto ipv6-icmp drop* drops every ICMP message of IPv6, also the questions of the neighbours. Take it away by its number. In its place comes one that names only pings, as the first rule does for IPv4. |
| `drops-pings` and `no-reply-to-pings` fail, `pc-gets-the-page` and `visitor-gets-the-page` pass | The page comes now. But the server answers pings with IPv6 too. Add a rule for them. The words for it are in the table of this lesson, under *What happened*. |
| Any other result | No rule drops all ICMP messages any more, but something else is not right. A rule drops too much, or one that accepts pings stands above the one that drops them. Choose **Reset network**, and change only one rule. |

Done: "Lesson 11.7 done. The server's neighbours find it again, and pings still get no answer."

Answer (shown after three wrong checks):

> The second rule drops every ICMP message of IPv6, also the questions of the neighbours. On the server, find its number:
>
> ```sh
> nft -a list ruleset
> ```
>
> Take it away with this number, and add one for pings only:
>
> ```text
> nft delete rule inet door entry handle NUMBER
> nft add rule inet door entry icmpv6 type echo-request drop
> ```

Why this fix step is not the example: the example's rule names a table that is not there, and nothing in the example is about ICMP.

### Decisions for 11.7

1. **The title.** "A firewall without NAT" says that something is missing. The new title is the learner's question.
2. **The empty list is not shown before the guess,** but the text says that r1 translates nothing for IPv6. It has to be clear that no rule is hidden.
3. **The network brings the table.** The learner types no braces, as in chapter 10.
4. **The rule for IPv4 is the model** for the one that the learner writes. So the fix needs one word from the table.
5. **Rules that let in the question but not the answer are refused.** The pc gets the page then, because its question tells the server where it is. But the server itself finds nobody, and `server-finds-the-pc` fails.
6. **`packet-too-big` is in the table and not in the fix.** 7.4 and the task of chapter 10 show what happens without such a message.

---

## Chapter 11 task: Give two offices IPv6

### The network (scenario `ip6-task`, fault `only-ipv4`)

```text
pc-a ──── office A ──── r1 ──── line ──── r2 ──── office B ──── pc-b
10.7.1.10          eth0  eth1        eth0  eth1            10.7.3.10
```

Picture: yes. It has the interfaces of the routers, and the three networks of the plan.

> Two offices of one firm are joined by a line. IPv4 works between them. The firm has been given addresses for IPv6, and this is the plan:
>
> | Network | r1 | r2 |
> |---|---|---|
> | Office A: 2001:db8:70:a::/64 | ::1 on eth0 | |
> | The line: 2001:db8:70:c::/64 | ::1 on eth1 | ::2 on eth0 |
> | Office B: 2001:db8:70:b::/64 | | ::1 on eth1 |
>
> So the address of r1 in office A is 2001:db8:70:a::1, for example. On each router a program is ready: it announces the network of its office as soon as the router has an address there.

The terminal starts on r1. The task has two parts.

**Part 1: from office to office**

> **Done when:** pc-a gets a reply from the IPv6 address of pc-b. Both pcs have made their addresses themselves. IPv4 still works. Change only r1 and r2.
>
> Where to look: adding an address is in 11.1, and routes and the setting that makes a router pass packets on are in 11.4. What the pcs do is in 11.5. To see the address of pc-b, run `ip -6 addr` there. If you want to begin again, choose **Reset network**.

| Check | Must |
|---|---|
| `pc-a-has-made-an-address`, `pc-b-has-made-an-address`, `pc-a-reaches-pc-b`, `offices-reach-each-other` | pass |
| `r1-has-its-office-address`, `r1-has-its-line-address`, `r2-has-its-line-address`, `r2-has-its-office-address`, `r1-forwards`, `r2-forwards`, `r1-knows-office-b`, `r2-knows-office-a` | pass |
| `r1-has-no-other-address`, `r2-has-no-other-address`, `r1-announces`, `r2-announces`, `pc-a-has-nothing-by-hand`, `pc-b-has-nothing-by-hand`, `ipv4-works` | pass (they were right) |

Hints:

| Result | Hint |
|---|---|
| `ipv4-works`, `r1-announces` or `r2-announces` fails | IPv4 does not work between the offices any more, or the program that announces a network does not run. Both were right. Choose **Reset network**, and change only what IPv6 needs. |
| `pc-a-has-nothing-by-hand` or `pc-b-has-nothing-by-hand` fails | One of the pcs has an address that somebody typed. Take it away. The pcs make their own as soon as their router has an address in the office. |
| `r1-has-no-other-address` or `r2-has-no-other-address` fails | A router has an address that is not in the plan, or has one at the wrong interface or with a wrong number. Look at both with `ip -6 addr`, and take away what does not belong there. |
| `r1-has-its-office-address` or `r2-has-its-office-address` fails | Not both routers have their address in their own office yet. Take it from the plan, with the prefix `/64`. An address that is there with another prefix has to go first. |
| `r1-has-its-line-address` or `r2-has-its-line-address` fails | Both routers have their address in the office. On the line between them, at least one of them does not have the one from the plan yet, with its prefix `/64`. |
| `pc-a-has-made-an-address` or `pc-b-has-made-an-address` fails | The routers have all their addresses, and announce the networks. Not both pcs have made their address yet. Wait a few seconds, and choose **Check** again. If that does not help, choose **Reset network**. |
| `r1-forwards` or `r2-forwards` fails | All addresses are right. But not both routers pass IPv6 packets on. This setting is not the one for IPv4. Its name is in 11.4, under *What happened*. |
| `r1-knows-office-b` or `r2-knows-office-a` fails | Both routers pass packets on, but not both know the way to the other office. Each one needs a route to it that goes to the other router's address on the line. Take a wrong route away first, as in 6.1. |
| Any other result | Nearly all is right, but the offices do not reach each other yet. Is each route for the whole network, with `/64`? If you do not find it, choose **Reset network**, and begin again. |

Passed: "Right. Part 1 is done. The offices reach each other with IPv6, and their pcs needed no visit."

Answer (shown after three wrong checks):

> On r1:
>
> ```sh
> ip addr add 2001:db8:70:a::1/64 dev eth0
> ip addr add 2001:db8:70:c::1/64 dev eth1
> sysctl -w net.ipv6.conf.all.forwarding=1
> ip route add 2001:db8:70:b::/64 via 2001:db8:70:c::2
> ```
>
> On r2:
>
> ```sh
> ip addr add 2001:db8:70:c::2/64 dev eth0
> ip addr add 2001:db8:70:b::1/64 dev eth1
> sysctl -w net.ipv6.conf.all.forwarding=1
> ip route add 2001:db8:70:a::/64 via 2001:db8:70:c::1
> ```
>
> If you have changed something else before, choose **Reset network** first.

**Part 2: find a setting in the manual**

> The pcs make the second half of their address from their hardware address. So it is the same in every network where a laptop goes, and a website can recognise the laptop by it.
>
> Linux can also make addresses with a random second half, and new ones from time to time. A setting of the kernel turns this on, one for each interface.
>
> **What is this setting called?** Its full name is `net.ipv6.conf.eth0.` and one more word. Type this word.
>
> The answer is in the manual page about the settings for networks. It is long, so search in it. The manual calls the idea *privacy extensions*.
>
> ```sh
> man ip-sysctl
> ```

The learner types the word. The page takes `use_tempaddr`, also in quotation marks, with its full name or a part of it, with a value, and in a whole command.

| Typed | Reply |
|---|---|
| `idgen_delay`, `idgen_retries` | Not this one. It is about addresses that look random and stay as they are. Look for a setting that makes new ones from time to time. |
| `addr_gen_mode`, `stable_secret` | Not this one. With it, Linux makes one address with a second half that looks random, and keeps it. Look for a setting that makes new ones from time to time. |
| `temp_valid_lft`, `temp_prefered_lft`, `max_desync_factor`, `regen_max_retry` | Almost. This one says how long such an address lasts, or how new ones are made. Look for the setting that turns them on. |
| `accept_ra`, `autoconf` | Not this one. It is about whether the host makes itself an address from an announcement at all. |
| `tempaddr`, `use_temp_addr`, `use-tempaddr` | Almost. Type it letter by letter as the manual writes it. |
| Anything else | Not this one. In the manual page, search for *Privacy Extensions*. The name of the setting stands just above. |

Right: "**Right: `use_tempaddr`.** When part 1 is done, run this on pc-a:", with `sysctl -w net.ipv6.conf.eth0.use_tempaddr=2` in a block. "Count to five, and look with `ip -6 addr`. The pc has a second address now, and its line says *temporary*. The 2 means that the pc uses this one when it begins a conversation. The other one stays, so that others can still find the pc."

Answer (shown after three wrong tries): "The setting is `use_tempaddr`."

Done: "Chapter 11 done. You have read, set and routed IPv6 addresses, and you know what a firewall has to let through."

### Decisions for the task

1. **Two offices of its own.** The plan says "the branch offices". The project with them is not written, so the task has a small network of the same kind. When that project exists, it can go on from here.
2. **The plan gives the addresses.** To choose them is not the point, and with fixed ones the hints can say what is missing.
3. **All of 11.1 to 11.5 is needed once:** addresses with `::`, the lists of routes, forwarding, and the announcements. The learner has to see that the pcs need nothing.
4. **The letters a, b and c in the networks** are hexadecimal digits, as the learner knows since 11.1.
5. **The question is about a setting,** and `man ip-sysctl` has a few hundred of them. So the page gives one word to search for. It stands in the first line of the text about the setting.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `ip -6 addr` | Shows the IPv6 addresses of this host. | `man ip-address` | [ip-address(8)](https://manpages.debian.org/bookworm/iproute2/ip-address.8.en.html) |
| `ping -c 1 ADDRESS%INTERFACE` | Pings through the interface that you name. | `man ping` | [ping(8)](https://manpages.debian.org/bookworm/iputils-ping/ping.8.en.html) |
| `ip -6 neigh` | Shows the neighbours whose hardware address this host has asked for. | `man ip-neighbour` | [ip-neighbour(8)](https://manpages.debian.org/bookworm/iproute2/ip-neighbour.8.en.html) |
| `bridge -d link` | Shows the ports of a switch, with their settings. | `man bridge` | [bridge(8)](https://manpages.debian.org/bookworm/iproute2/bridge.8.en.html) |
| `ip -6 route` | Shows the routes for IPv6. | `man ip-route` | [ip-route(8)](https://manpages.debian.org/bookworm/iproute2/ip-route.8.en.html) |
| `sysctl net.ipv6.conf.all.forwarding` | Shows whether this host passes IPv6 packets on. | `man sysctl` | [sysctl(8)](https://manpages.debian.org/bookworm/procps/sysctl.8.en.html) |
| `dig NAME AAAA` | Asks for the IPv6 address of a name. | `man dig` | [dig(1)](https://manpages.debian.org/bookworm/bind9-dnsutils/dig.1.en.html) |
| `nft add rule inet TABLE CHAIN RULE` | Adds a rule to a list of a table for IPv4 and IPv6. | `man nft` | [nft(8)](https://manpages.debian.org/bookworm/nftables/nft.8.en.html) |

The course has these pages already. In 11.4 the panel does not say before the guess that IPv6 has routes of its own: there it names only `ip route` and ping. In 11.2 its line for ping does not name the percent sign, in 11.3 it does not name the message, and in 11.6 it does not say which address comes first. In 11.7 it names nft and wget's brackets, and no family. In the task it does not name the setting.

---

## In the guest

- **No new program.** BIRD, which chapter 17 needs, sends the router announcements.
- **Two kernel modules** more, `nft_reject_inet` and `nft_reject_ipv6`. They are for `reject`, which no text here names, as in chapter 10. Without them, a learner who finds the word in the manual gets a strange error in a table of the family `inet`.
- **A file `/etc/protocols`** with four lines, written for this course. Without it, nft prints the number 58 in place of *ipv6-icmp*, and does not take this word.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), built with
`spike/v86/guest/build-min.sh` and with the scenarios compiled by `course-and-lab-shared/platform/scenario`. This runs every
command below and compares the result:

```sh
node bench/first-network.mjs --steps ./ipv6-steps.mjs
```

Each of its 316 steps says what it expects, and each gave it. Each section had a guest of its own. The outputs quoted in the lessons come from these runs or an earlier
one of the same commands in the same guest. The page leaves out the times at the front of tcpdump's lines. The numbers behind *@if* and after *id*, handles, times and seconds change from run to run.

**The example is not the answer (issue #20).** For 11.1 to 11.7, the steps file runs the example's commands and the Try it commands on
every host of the network to fix, and then the checks. The network was still broken each time.

- **11.1** The short form in the list and in ping's reply; two double colons, which ping takes for a name; an address that cannot be taken away without its prefix. Accepted: the right address, short or in full. Refused: beside the wrong one; the wrong one only taken away; *3:8* in place of *3:80*; without `/64`; a second address; eth0 turned off, which also takes the address away.
- **11.2** No reply without an interface, and one with eth1; a host with one interface needs no name. Accepted: the line with eth1, by echo or by sed, short or in full. Refused: no interface; eth2; the camera's address; two lines; an empty file; eth1 turned off.
- **11.3** The four packets, the list of neighbours, the group's hardware address 33:33:ff:00:00:20, and *FAILED* for an address that nobody has. Accepted: `mcast_flood` on at eth2. Refused: entries by hand on the pc and the laptop; the setting at another port; the port taken off the switch.
- **11.4** *Network is unreachable*, both lists before and after the gateway, and traceroute. With forwarding for IPv6 off, IPv4 goes on. Accepted: the route for the network, or a default route on r2. Refused: a route for the pc alone, and one for another network; forwarding turned off.
- **11.5** The pc's address, its route, the announcement, and the address coming back after it was taken away. After the fix, the old address goes by itself. Accepted: the right address in place of the wrong one. Refused: both beside each other; another number in the right network; an address by hand on the pc; no address; without `/64`; the program stopped.
- **11.6** ping takes the IPv6 address, and the IPv4 address when the pc has no gateway for IPv6. Accepted: the new address in the file and the program started again, by sed or by echo. Refused: the file alone; the program stopped; the IPv6 address left out; the old address given to web.
- **11.7** The visitor gets the page, and not from 10.0.1.10. The rule stops the visitor and not the pc. A table of the family `ip` with *policy drop* does not stop the visitor, and one of the family `ip6` does. Accepted: the rule for pings in place of the wrong one, also with `reject`; both messages of the neighbours let in above the wrong rule.
  Refused: the right rule beside the wrong one; only the question let in; the question dropped in place of the pings, also when the pc has learned the hardware address before; no rule; the rule for IPv4 lost; the table deleted.
- **Task** Accepted: the eight commands, and a default route on r2 in place of one of the routes. Refused: each group of commands left out, in the order of the hints; a route for one host; another number for r1; a second address; an address by hand on pc-a; the program stopped. With `use_tempaddr` set to 2, pc-a has a second address with *temporary* in its line within five seconds.

**Memory.** With the task's network up, with BIRD on two routers, `free` shows 26 of 95 MB available.

**The manual page.** The kernel's ip-sysctl says of `use_tempaddr`: "Preference for Privacy Extensions (RFC3041)."

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org: this session's network does not allow that host.
- What browsers do when one of two addresses is broken, how long real networks let an address hold, that most switches send a frame for a group out of every port, and that many systems make link-local addresses with random digits, are common knowledge, not measurements.
- Nothing was run on a real phone. No learner has tried the text.
