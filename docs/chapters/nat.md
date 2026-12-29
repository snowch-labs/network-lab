# Chapter 9: Address translation

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 8](dhcp-dns.md). The networks are scenarios in the shared format, in `scenarios/nat-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** `ip addr` (1.1), ping and its output (1.2), reading a manual page (2.1), tcpdump and its output (2.2, 2.4), the default gateway and `ip route add` (5.2), `ip route` (5.1), a route back
(5.5), the message *Destination Net Unreachable* (6.1, 7.1), and a firewall with its table, chain and rule, `nft list ruleset` and `nft delete table` (7.4).

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 9.1 Can the office reach the internet? | Yes, 3 choices | The server answers whoever asks; or the router without a route tells the pc | The router puts in its address on the wrong side |
| 9.2 A server blocks one address | Yes, 3 choices | Each pc is seen with its own address; or a blocked host is told so | A server's list has the address that the pc sees on itself |
| 9.3 A visitor asks for the office's web page | Yes, 3 choices | The router finds the web server by itself; or address translation drops what comes in | A port forward sends visitors to the printer |
| Chapter 9 task | No (checked task) | — | A router without a way out and without rules, and a web server without a gateway |

Commands this chapter teaches, in order: `nft add rule ip nat postrouting oifname INTERFACE masquerade` and `nft flush chain ip TABLE CHAIN` (9.1), `tcpdump -i any` and
`nft add rule ip TABLE CHAIN ip saddr ADDRESS accept` (9.2), `wget -qO - ADDRESS`, `nft add rule ip nat prerouting iifname INTERFACE tcp dport PORT dnat to ADDRESS:PORT` and `tcpdump -q` (9.3).
New words: **private address**, **address translation** or **NAT**, **source address** and **destination address** (9.1), **port forward** (9.3). In the lists of nft: `postrouting`, `oifname` and `masquerade` (9.1), `input`, `policy drop`, `saddr` and `accept` (9.2), `prerouting`, `iifname`, `dport` and `dnat` (9.3).
New messages: `Connection refused` and `Connection timed out`, both from wget (9.3). The word of the task's manual question is `redirect`.

Each lesson's idea in one sentence:

- **9.1** Nobody on the internet has a route to a private address, so the office's router puts its own address in its place.
- **9.2** For everybody outside, all hosts behind such a router are one address.
- **9.3** The router sends what comes in for one port to one host inside, because a rule says so.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

**What of nft is taught here, and what waits for chapter 10.** The learner adds a rule to a chain that is there, and empties a chain. The networks bring the tables and the chains. Making a table and a chain, taking one
rule away, the order of rules and rules for replies are chapter 10.

---

## 9.1 Can the office reach the internet?

### The example network (scenario `nat-no-way-back`, no fault)

```text
pc ──── office ──── r1 ──── line ──── isp ──── far ──── web
10.0.1.10      10.0.1.1  203.0.113.2   203.0.113.1  198.51.100.1    198.51.100.80
```

Picture: yes. The learner follows the packet there and back.

Text before the choices:

> The office uses **private addresses**. Everybody may use the ones that begin with 10 in a network of their own, and very many do. So no router on the internet has a route to them.
>
> r1 is the office's router, and isp is the router of its internet provider. Each of them knows the way to web, a server on the internet.

The command, on the pc:

```sh
ping -c 1 198.51.100.80
```

### Prediction

**What does ping print between its first line and the statistics?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `64 bytes from 198.51.100.80: icmp_seq=1 ttl=62 …` | "Every router on the way there knows the way, so it works." |
| B | `From 203.0.113.1 icmp_seq=1 Destination Net Unreachable` | "The router without a route tells the pc." |
| C (answer) | nothing | — |

Feedback after the run:

- **A:** Not right. The ping gets to web, and web replies. But isp has no route to 10.0.1.10, so the reply is lost there.
- **B:** Not right. isp does send this message, because it has no route to 10.0.1.10. But what it could not deliver was web's reply, so the message goes to web.
- **C:** Right. The ping gets to web, and web replies. But isp has no route to 10.0.1.10, so the reply is lost there.
- **No guess:** Answer: C. The ping gets to web, and web replies. But isp has no route to 10.0.1.10, so the reply is lost there.

### What happened

Output (verified):

```text
PING 198.51.100.80 (198.51.100.80) 56(84) bytes of data.

--- 198.51.100.80 ping statistics ---
1 packets transmitted, 0 received, 100% packet loss, time 0ms
```

> tcpdump on web shows the ping, the reply, and the message from isp:
>
> ```text
> IP 10.0.1.10 > 198.51.100.80: ICMP echo request, id 20, seq 1, length 64
> IP 198.51.100.80 > 10.0.1.10: ICMP echo reply, id 20, seq 1, length 64
> IP 198.51.100.1 > 198.51.100.80: ICMP net 10.0.1.10 unreachable, length 92
> ```
>
> A route on isp would not help. Thousands of its customers use 10.0.1.10 at the same time. On the real internet, many providers drop packets from private addresses even earlier.
>
> **r1 has an address that the internet knows,** 203.0.113.2. So r1 can put it into each packet that goes out, in place of the pc's. web then replies to r1. r1 remembers whose packet it was, puts the pc's
> address back into the reply, and passes it on.
>
> This is called **address translation**, or **NAT**, *network address translation*. Almost every home router does it.
>
> **One rule on r1 does this:**
>
> ```sh
> nft add rule ip nat postrouting oifname eth1 masquerade
> ```
>
> | Part | What it says |
> |---|---|
> | `nft add rule` | Add a rule to a list |
> | `ip nat postrouting` | The list *postrouting* in the table *nat*, for IPv4. r1 has it already, and it is empty |
> | `oifname eth1` | For packets that leave through eth1. *oif* is short for *output interface* |
> | `masquerade` | Put the address of that interface in place of the sender's |
>
> A packet has two addresses. The sender's is the **source address**, and the other one is the **destination address**. *Masquerade* changes the source address.
>
> **The interface matters.** eth1 leads to the internet, and eth0 to the office. Packets into the office keep the address of their sender.
>
> **To see the rules:**
>
> ```sh
> nft list ruleset
> ```
>
> ```text
> table ip nat {
> 	chain postrouting {
> 		type nat hook postrouting priority srcnat; policy accept;
> 		oifname "eth1" masquerade
> 	}
> }
> ```
>
> **To empty a list,** for example when a rule in it is wrong, name the table and the list. The list itself stays:
>
> ```text
> nft flush chain ip TABLE CHAIN
> ```
>
> Watch for: nft takes a rule with a wrong interface without a word. So test it from the pc.
>
> Remember: nobody on the internet has a route to a private address, so the office's router puts its own address in its place.

> **What do all the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `type nat` | The rules in this list change addresses. |
> | `hook postrouting` | The moment when a packet passes this list: after the router has chosen its route, just before it leaves. |
> | `priority srcnat` | The usual place among other lists at the same moment. *srcnat* is short for *source NAT*. |
> | `policy accept` | A packet that no rule names goes on as it is. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On r1, add the rule:
>
>    ```sh
>    nft add rule ip nat postrouting oifname eth1 masquerade
>    ```
>
> 2. Ping again from the pc. What does it print now?
>
>    ```sh
>    ping -c 1 198.51.100.80
>    ```
>
> 3. On r1, look at the rule, and empty the list again:
>
>    ```sh
>    nft list ruleset
>    nft flush chain ip nat postrouting
>    ```

For the reviewer: 2 prints a reply from 198.51.100.80 with `ttl=62`. After 3 the ping gets no reply again.

### Fix the network and check it (scenario `nat-other-side`, fault `rule-names-the-office`)

```text
pc ──── office ──── r1 ──── line ──── isp ──── far ──── web
10.7.1.10      10.7.1.1  192.0.2.2   192.0.2.1  198.51.100.1    198.51.100.80
```

> Another office. Its router r1 has a rule that translates, and still the pc gets no reply from web.
>
> **Should work:** the pc gets a reply from 198.51.100.80. isp and web belong to others, so leave them as they are. Packets into the office keep the address of their sender.
>
> 1. On r1, look at the routes. Through which interface do packets leave for the internet?
>
>    ```sh
>    ip route
>    ```
>
> 2. On r1, look at the rule. Which interface does it name?
>
>    ```sh
>    nft list ruleset
>    ```
>
> 3. Empty the list, and add the right rule:
>
>    ```text
>    nft flush chain ip nat postrouting
>    nft add rule ip nat postrouting oifname INTERFACE masquerade
>    ```
>
> Then choose **Check**.

The terminal starts on r1.

| Check | Must |
|---|---|
| `pc-reaches-web` | pass |
| `only-outside-changed` | pass: no rule changes the source address of packets that go into the office |
| `isp-knows-no-office`, `web-as-it-was` | pass (they were right) |
| `list-is-there`, `a-rule-is-there`, `rule-for-outside` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `isp-knows-no-office` or `web-as-it-was` fails | A route on isp or on web changed. They belong to others, and thousands of offices use the same private addresses. Choose **Reset network**, and change only the list on r1. |
| `list-is-there` fails | r1 has no list *postrouting* in a table *nat* any more. Choose **Reset network**. Then empty the list, and leave the table where it is. |
| `pc-reaches-web` passes | The pc gets its reply now. But a rule still changes packets that go into the office, so nobody there sees who really sent them. Empty the list, and add only the rule for the interface to the internet. |
| `rule-for-outside` passes | The rule for the interface to the internet is right. Something else changed on the way: choose **Reset network**, and change only the list on r1. |
| `a-rule-is-there` fails | No rule in the list puts in another address now. Add the one for the interface that leads to the internet. |
| Any other result, first or second wrong check | On r1, run `ip route`. The line that begins with *default* names the interface that leads to the internet. Does the rule name the same one? |
| Any other result, later wrong checks | On this router the way to the internet is eth0, and eth1 leads to the office. Empty the list, and add a rule that names eth0. |

Done: "Lesson 9.1 done. r1 puts its own address into what leaves for the internet, and the replies find their way back."

Answer (shown after three wrong checks):

> The line *default* on r1 names eth0, and the rule named eth1. On r1:
>
> ```sh
> nft flush chain ip nat postrouting
> nft add rule ip nat postrouting oifname eth0 masquerade
> ```

Why this fix step is not the example: here eth0 leads to the internet, and not eth1. The example's rule is the very fault.

### Decisions for 9.1

1. **The title.** "Many hosts behind one address" is the answer. The new title is the question that the lesson begins with.
2. **The run shows the problem, not the rule.** A learner who sees a translated ping sees a ping that works, and learns nothing from it. Without the rule the reason for it is on the screen. The rule comes
   with Try it, and in the fix step.
3. **Addresses for documentation.** 192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24 are kept for examples, so no real host has them.
4. **A rule left on the wrong side is refused.** The pc's ping works with both rules, and then nothing in the office sees who calls from outside. 9.3 builds on that.
5. **Other rules that do the same are taken:** `snat to` with r1's address, or a rule for the office's addresses in place of an interface.

---

## 9.2 A server blocks one address

### The example network (scenario `nat-one-blocked`, no fault)

```text
pc-1 ──┐
       ├── office ──── r1 ──── internet ──── web
pc-2 ──┘         10.0.1.1  203.0.113.2     203.0.113.80
10.0.1.10, 10.0.1.11
```

Picture: yes. It has the address of each pc.

Text before the choices:

> Two pcs in an office, and a router that translates. pc-1 sends the server web one ping after another. The people who run web have had enough. They look up which address these pings come from,
> and web now drops everything from this address.
>
> pc-2 has sent web nothing yet. This is its first ping.

The command, on pc-2:

```sh
ping -c 1 203.0.113.80
```

### Prediction

**What does ping print on pc-2, between its first line and the statistics?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `64 bytes from 203.0.113.80: icmp_seq=1 ttl=63 …` | "web has blocked pc-1, and pc-2 has another address." |
| B (answer) | nothing | — |
| C | `From 203.0.113.80 icmp_seq=1 Destination Host Unreachable` | "A server tells those it has blocked." |

Feedback after the run:

- **A:** Not right. pc-2 has an address of its own only in the office. Outside, the packets of both pcs come from r1's address, and web has blocked that one.
- **B:** Right. Outside, the packets of both pcs come from r1's address, and web has blocked that one.
- **C:** Not right. pc-2 is blocked, but a rule that drops says nothing to the sender. web has blocked r1's address, and outside the packets of both pcs come from it.
- **No guess:** Answer: B. Outside, the packets of both pcs come from r1's address, and web has blocked that one.

### What happened

Output (verified):

```text
PING 203.0.113.80 (203.0.113.80) 56(84) bytes of data.

--- 203.0.113.80 ping statistics ---
1 packets transmitted, 0 received, 100% packet loss, time 0ms
```

> r1 sees both sides. There, `-i any` makes tcpdump listen on all interfaces, and each line says which one, and whether the packet comes *In* or goes *Out*. This is one ping from pc-1, at a time when web answers:
>
> ```text
> eth0  In  IP 10.0.1.10 > 203.0.113.80: ICMP echo request, id 41, seq 1, length 64
> eth1  Out IP 203.0.113.2 > 203.0.113.80: ICMP echo request, id 41, seq 1, length 64
> eth1  In  IP 203.0.113.80 > 203.0.113.2: ICMP echo reply, id 41, seq 1, length 64
> eth0  Out IP 203.0.113.80 > 10.0.1.10: ICMP echo reply, id 41, seq 1, length 64
> ```
>
> Above these, tcpdump prints some lines that only say how it listens. *LINUX_SLL2* there is the form in which it notes packets from all interfaces at once.
>
> Line 2 is what web gets. The pc's address is not in it anywhere.
>
> **How does r1 know which pc a reply is for?** It keeps a note about each conversation. For a ping, the note has the number after *id*. If two pcs use the same number, r1 changes one of them.
>
> **For everybody outside, the office is one address.** Whoever blocks one pc blocks the whole office. A server that counts its visitors counts one. And if you look up your own address on a pc, you do not find the one that others see.
>
> **web's list.** On web, `nft list ruleset` prints this:
>
> ```text
> table ip guard {
> 	chain incoming {
> 		type filter hook input priority filter; policy accept;
> 		ip saddr 203.0.113.2 drop
> 	}
> }
> ```
>
> *hook input* means that the list is for packets to web itself. *saddr* is short for *source address*. So the rule says: drop what comes from 203.0.113.2.
>
> **A list can also name those who may come in.** Then it ends with *policy drop*: who is not on the list stays out. This table, for example, lets in one address:
>
> ```text
> table ip club {
> 	chain incoming {
> 		type filter hook input priority filter; policy drop;
> 		ip saddr 192.0.2.44 accept
> 	}
> }
> ```
>
> To add an address to such a list:
>
> ```text
> nft add rule ip TABLE CHAIN ip saddr ADDRESS accept
> ```
>
> Remember: behind a router that translates, all hosts have one address for everybody outside.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On web, take away the table that blocks an address:
>
>    ```sh
>    nft delete table ip guard
>    ```
>
> 2. pc-1 still sends its pings. Watch four packets on r1. Which address stands before the `>` when the ping goes out?
>
>    ```sh
>    tcpdump -n -i any -c 4 icmp
>    ```
>
> 3. Ping web from pc-2 again. What does it print now?
>
>    ```sh
>    ping -c 1 203.0.113.80
>    ```

For the reviewer: 2 prints the four lines above, with other numbers. The first lines of tcpdump only name the way it listens. 3 prints a reply with `ttl=63`.

### Fix the network and check it (scenario `nat-guest-list`, fault `list-has-the-pc`)

```text
pc ──── home ──── r1 ──── provider ──── r2 ──── internet ──── web        203.0.113.80
10.7.1.10   10.7.1.1  100.64.0.2   100.64.0.1  203.0.113.7       └─── stranger   203.0.113.66
```

> web lets in only the addresses on its list. The pc should be a guest there, so its owner looked up its address on the pc, and web's list has this one. Still the pc gets no reply.
>
> **Should work:** the pc gets a reply from 203.0.113.80, and the stranger gets none.
>
> 1. The pc sends web a ping every few seconds. On web, watch two packets. Which address do they come from?
>
>    ```sh
>    tcpdump -n -c 2 icmp
>    ```
>
> 2. On web, look at the list:
>
>    ```sh
>    nft list ruleset
>    ```
>
> 3. Add the address that web sees:
>
>    ```text
>    nft add rule ip TABLE CHAIN ip saddr ADDRESS accept
>    ```
>
> Then choose **Check**.

The terminal starts on web.

| Check | Must |
|---|---|
| `pc-gets-in`, `stranger-stays-out` | pass |
| `list-is-there`, `r1-translates`, `r2-translates` | pass (they were right) |
| `list-has-r2`, `list-has-r1` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-translates` or `r2-translates` fails | A rule on r1 or on r2 changed, and both were right. Choose **Reset network**, and change only the list on web. |
| `list-is-there` fails | web does not keep others out any more. Choose **Reset network**, and add one address to the list. |
| `stranger-stays-out` fails | The stranger gets in now too. A rule fits more than the one address that you want. Empty the list with `nft flush chain ip guests incoming`, and add only the address that web sees. |
| `list-has-r2` passes | The address that web sees is on the list now. Something else changed on the way: choose **Reset network**, and change only the list on web. |
| `list-has-r1` passes | 100.64.0.2 is r1's address, and web does not see that one either. On web, run `tcpdump -n -c 2 icmp`. Which address stands before the `>`? |
| Any other result, first or second wrong check | web never sees the address that the pc has at home. On web, run `tcpdump -n -c 2 icmp`. The address before the `>` is the one that the packets come from. |
| Any other result, later wrong checks | The pings come to web from 203.0.113.7. The table on web is *guests*, and the list in it is *incoming*. |

Done: "Lesson 9.2 done. Two routers put in their own address, r1 and then r2, and web sees only the last one."

Answer (shown after three wrong checks):

> On web, tcpdump shows that the pings come from 203.0.113.7, r2's address. On web:
>
> ```sh
> nft add rule ip guests incoming ip saddr 203.0.113.7 accept
> ```

On the page, a note stands under the result when the lesson is done: "Many providers do this. They have fewer addresses than customers, so a second router translates again. Addresses that begin with 100.64 are kept for the network between the two."

Why this fix step is not the example: two routers translate here. A learner who takes the outside address of the first one, as in the example, is wrong.

### Decisions for 9.2

1. **The title.** "What the far end sees" is short for the answer, and it said nothing about the question. The new one says what has happened, and not to whom it matters.
2. **A block, and not a look at tcpdump.** After 9.1 a learner knows that r1 puts in its own address. What it means for the neighbour is still open, and it is what people meet: a whole office is locked out because of one machine.
3. **The plan's fix step was a prediction:** say which address the server sees. A list on the server makes it a thing to do and to check.
4. **Two routers that translate.** With one, the picture alone would give the address. Here the learner has to look, and this is how many homes and most phones are connected.
5. **pc-1 and the pc ping by themselves,** because the page runs one command at a time. Each ping is a new one with its own number.
6. **`policy drop` in one sentence.** Chapter 10 teaches it in 10.4. Here the learner needs only to know what a list of guests does.

---

## 9.3 A visitor asks for the office's web page

### The example network (scenario `nat-visitor`, no fault)

```text
web ──── office ──── r1 ──── internet ──── visitor
10.0.1.80       10.0.1.1  203.0.113.2       203.0.113.50
```

Picture: yes. The learner sees that the visitor can name only one address of the office.

Text before the choices:

> The office has a web server, web. r1 translates what goes out, as home routers do. It has no other rules, and no web server of its own.
>
> A visitor on the internet asks for the page, at the only address of the office that the internet knows. The program `wget` fetches a web page and prints it.

The command, on the visitor:

```sh
wget -qO - 203.0.113.2
```

### Prediction

**What does wget print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A (answer) | `wget: can't connect to remote host (203.0.113.2): Connection refused` | — |
| B | `Welcome to the bakery.` | "There is only one web server behind r1, so r1 passes the request on to it." |
| C | `wget: can't connect to remote host (203.0.113.2): Connection timed out` | "Address translation hides the office, so r1 drops what nobody has asked for." |

Above the choices stands: "*Refused* means that somebody said no. *Timed out* means that nobody answered."

Feedback after the run:

- **A:** Right. The packet is for r1's own address, and no rule sends it on. So r1 takes it for itself. It has no web server, and says no.
- **B:** Not right. r1 does not look for a web server in the office. The packet is for r1's own address, so r1 takes it for itself. It has no web server, and says no.
- **C:** Not right. r1 only translates, and drops nothing. The packet is for r1's own address, so r1 takes it for itself. It has no web server, and says no.
- **No guess:** Answer: A. The packet is for r1's own address, and no rule sends it on. So r1 takes it for itself. It has no web server, and says no.

### What happened

Output (verified):

```text
wget: can't connect to remote host (203.0.113.2): Connection refused
```

> When a pc in the office asks first, r1 makes a note, and the reply finds its way. The visitor's packet comes first, and there is no note for it. So r1 needs a rule that says where it should go. Such a rule is a **port forward**:
>
> ```sh
> nft add rule ip nat prerouting iifname eth1 tcp dport 80 dnat to 10.0.1.80
> ```
>
> A **port** is a number in the packet that says which program on the host it is for. Web servers normally wait at port 80, and wget asks there when you name no other. Chapter 12 explains ports.
>
> | Part | What it says |
> |---|---|
> | `ip nat prerouting` | The list *prerouting* in the table *nat*. A packet passes it when it comes in, before the router chooses a route |
> | `iifname eth1` | For packets that come in through eth1, from the internet. *iif* is short for *input interface* |
> | `tcp dport 80` | For packets to port 80. *dport* is short for *destination port*, and web pages travel over TCP, which chapter 13 explains |
> | `dnat to 10.0.1.80` | Put this address in place of the destination. *dnat* is short for *destination NAT* |
>
> **The interface matters here too.** Without it, the rule would fit more than visitors: what the office itself sends to port 80 of any server on the internet would go to web too.
>
> With this rule, tcpdump on r1 shows the visitor's first packet and the first one back:
>
> ```text
> eth1  In  IP 203.0.113.50.39040 > 203.0.113.2.80: tcp 0
> eth0  Out IP 203.0.113.50.39040 > 10.0.1.80.80: tcp 0
> eth0  In  IP 10.0.1.80.80 > 203.0.113.50.39040: tcp 0
> eth1  Out IP 203.0.113.2.80 > 203.0.113.50.39040: tcp 0
> ```
>
> The last number of each address is the port. *tcp 0* means that there is no text in the packet yet. The first packets only open the connection.
>
> - Going in, r1 changes the **destination**: from its own address to web's.
> - The source stays the visitor's. So web sees who asks. It also has to know the way back, and needs r1 as its gateway.
> - Going out, r1 puts its own address back in. The visitor never sees 10.0.1.80.
>
> **The port outside can be another one.** This rule sends port 8080 of r1 to port 80 of web:
>
> ```text
> nft add rule ip nat prerouting iifname eth1 tcp dport 8080 dnat to 10.0.1.80:80
> ```
>
> The visitor then names the port after the address: `203.0.113.2:8080`. Without *:80* at the end of the rule, the packet would keep port 8080, and there no program waits on web.
>
> **Refused, or timed out?** *Refused* came from r1 at once. *Timed out* means that no answer came: something on the way drops packets, or the answer is lost. This visitor gives up after three seconds. Other programs often wait for more than two minutes.
>
> Watch for:
>
> - Address translation is not a firewall. Many home routers have both, and there the visitor gets no answer at all.
> - The forward is for those outside. In the office, use web's own address.
>
> Remember: a port forward sends what comes in for one port to one host inside, and changes the destination address.

> **What do the options and the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `wget -q` | *Quiet*: print nothing about the work itself. |
> | `wget -O -` | *Output*: write the page to the screen, for which the dash stands, and not into a file. `-qO -` is both options in one. |
> | `tcpdump -q` | *Quiet* too: print less about each packet. |
> | `priority dstnat` | In the list of r1: the usual place for a list that changes the destination. *dstnat* is short for *destination NAT*. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On r1, add the port forward:
>
>    ```sh
>    nft add rule ip nat prerouting iifname eth1 tcp dport 80 dnat to 10.0.1.80
>    ```
>
> 2. On the visitor, ask again:
>
>    ```sh
>    wget -qO - 203.0.113.2
>    ```
>
> 3. The visitor also asks by itself every few seconds. Watch four packets on r1. Which address does r1 change on the way in?
>
>    ```sh
>    tcpdump -n -q -i any -c 4 tcp
>    ```

For the reviewer: 2 prints `Welcome to the bakery.` 3 prints four lines like those above. It can begin in the middle of a visit, and then the lines are later packets of it.

### Fix the network and check it (scenario `nat-wrong-page`, fault `forward-to-printer`)

```text
web ─────┐
10.7.1.80├── office ──── r1 ──── internet ──── visitor
printer ─┘         10.7.1.1  203.0.113.7       203.0.113.50
10.7.1.30
```

> The office's web page is for visitors, at port 8080 of 203.0.113.7. They get another page. Many printers have a web page of their own, and this one does too.
>
> **Should work:** on the visitor, `wget -qO - 203.0.113.7:8080` prints web's page, *Welcome to the flower shop.* On web, the page is at port 80.
>
> 1. On the visitor, ask for the page:
>
>    ```sh
>    wget -qO - 203.0.113.7:8080
>    ```
>
> 2. On r1, look at the rules. Where does r1 send these packets?
>
>    ```sh
>    nft list ruleset
>    ```
>
> 3. Empty the list *prerouting*, and add the right rule:
>
>    ```text
>    nft flush chain ip nat prerouting
>    nft add rule ip nat prerouting iifname INTERFACE tcp dport PORT dnat to ADDRESS:PORT
>    ```
>
> Then choose **Check**.

The terminal starts on the visitor.

| Check | Must |
|---|---|
| `visitor-gets-the-page` | pass |
| `only-visitors-forwarded` | pass: the rule names the interface to the internet, or r1's address there |
| `web-has-its-page`, `printer-has-its-page`, `still-shares-address` | pass (they were right) |
| `visitor-gets-the-printer`, `list-is-there`, `a-rule-names-web`, `rule-is-for-8080`, `rule-names-port-80` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `web-has-its-page` or `printer-has-its-page` fails | web or the printer does not give its page in the office any more, and both did. Choose **Reset network**, and change only the list *prerouting* on r1. |
| `list-is-there` fails | r1 has no list *prerouting* in the table *nat* any more. Choose **Reset network**. Then empty the list, and leave the table where it is. |
| `still-shares-address` fails | The list *postrouting* on r1 changed, and it was right: it translates what goes out. Choose **Reset network**, and change only the list *prerouting*. |
| `visitor-gets-the-page` passes | The visitor gets web's page now. But the rule fits more than visitors: what the office itself sends to this port of any server goes to web too. Empty the list *prerouting*, and add the rule again, with the interface where visitors come in. |
| `visitor-gets-the-printer` and `a-rule-names-web` pass | There is a rule for web now, but the one for the printer still stands above it. r1 takes the first rule that fits. Empty the list *prerouting*, and add only the rule for web. |
| `visitor-gets-the-printer` passes, first or second wrong check | The visitor still gets the printer's page. On r1, run `nft list ruleset`, and read the address after *dnat to*. Which host in the picture has it? |
| The same, later wrong checks | The rule sends visitors to 10.7.1.30, the printer. web has 10.7.1.80, and its page is at port 80. Empty the list *prerouting*, and add the rule with web's address. |
| `a-rule-names-web` fails | No rule sends visitors to web now. Add one to the list *prerouting*, for the port where they ask, with the address of web and its port. |
| `rule-is-for-8080` fails | The rule names web, but it is not for port 8080, where the visitors ask. That number stands after *dport*. Empty the list *prerouting*, and add the rule again. |
| `rule-names-port-80` fails | The rule sends port 8080 to web, but not to the port where web's page is, port 80. Empty the list *prerouting*, and write this port at the end of the rule, after a colon. |
| `only-visitors-forwarded` fails | There is a rule for web, but it does not name the interface where the visitors come in. On r1, the routes show which one is on the internet's network, 203.0.113.0/24. Empty the list *prerouting*, and add the rule again. |
| Any other result | The rule for web is there, but an earlier one in the list may fit first. Empty the list *prerouting*, and add only the right rule. If that does not help, choose **Reset network**. |

Done: "Lesson 9.3 done. Visitors get web's page, and the printer is private again."

Answer (shown after three wrong checks):

> The rule sent visitors to 10.7.1.30, the printer. web has 10.7.1.80. On r1:
>
> ```sh
> nft flush chain ip nat prerouting
> nft add rule ip nat prerouting iifname eth1 tcp dport 8080 dnat to 10.7.1.80:80
> ```

Why this fix step is not the example: the visitors ask at port 8080 here, so the example's rule is for a port where nobody asks, and names a host that is not there.

### Decisions for 9.3

1. **The title.** "Letting one service in" and the word *port forward* come after the run. The title only says what the visitor wants.
2. **The run shows the problem,** as in 9.1. "My server runs, and nobody outside can reach it" is what people meet at home.
3. **The two messages are told apart before the guess.** Without that, A and C would be a guess about words. It does not say which one comes.
4. **BusyBox's `wget`,** which the guest has already, as it has the web server, BusyBox's `httpd`. curl comes with chapter 16. BusyBox's `wget` in Debian crashes with the option `-T`, so no command here uses it, and the visitor gets a
   short waiting time from the kernel (`net.ipv4.tcp_syn_retries`).
5. **The printer has a page of its own.** So the wrong forward is something that the visitor sees, and publishing a device by mistake is a real danger.
6. **The rule names the interface where visitors come in.** A forward for port 80 without it also catches what the office sends to web servers outside. The review of this chapter found that, in the guest. The fix step and the task refuse such a rule.
7. **What 16.6 and 16.7 need** is here: the packet's destination is changed and nothing inside it, the source stays the visitor's, and the port outside can differ from the one inside.
8. **The order of rules in one hint.** A learner who adds the right rule below the wrong one still gets the printer. The hint says why in a sentence, and 10.2 teaches it.

---

## Chapter 9 task: Connect a new office

### The network (scenario `nat-task`, fault `not-set-up`)

```text
pc ──┐
     ├── office ──── r1 ──── line ──── isp ──── far ──── visitor
web ─┘         10.7.1.1  203.0.113.2  203.0.113.1  198.51.100.1  198.51.100.50
10.7.1.10, 10.7.1.80:8080
```

Picture: yes. It has every address and port that the task needs.

> A new office with a line to the internet. All hosts have their addresses, and the pc knows its gateway. The people there want to use the internet, and to show their web page to visitors.

The terminal starts on r1. The task has two parts.

**Part 1: out, and in**

> - r1 does not know the way to the internet yet. Its provider's router is isp.
> - r1 forwards packets, and it has a table *nat* with the lists *prerouting* and *postrouting*. Both are empty.
> - web's page is at port 8080 of web. Visitors ask for it at 203.0.113.2, without naming a port.
>
> **Done when:** the pc and the visitor get each other's page. On the pc, `wget -qO - 198.51.100.50` prints *Greetings from far away.* On the visitor, `wget -qO - 203.0.113.2` prints *Welcome to the bookshop.* isp and the visitor belong to others, so leave them as they are.
>
> Where to look: a way to the internet is a default route, in 5.2. The rule for what goes out is in 9.1, and the one for visitors in 9.3. If the visitor's request times out, read in 9.3 what web needs to answer.

| Check | Must |
|---|---|
| `pc-reaches-visitor`, `pc-gets-a-page`, `visitor-gets-the-page` | pass |
| `only-outside-changed` | pass: no rule changes the source address of packets that go into the office |
| `isp-knows-no-office`, `visitor-as-it-was`, `visitor-has-its-page`, `web-has-its-page` | pass (they were right) |
| `lists-are-there`, `r1-knows-the-way-out`, `rule-for-outside`, `web-knows-the-way-back`, `a-rule-names-web`, `rule-is-for-80`, `rule-names-port-8080` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `isp-knows-no-office`, `visitor-as-it-was` or `visitor-has-its-page` fails | Something on isp or on the visitor changed. They belong to others. Choose **Reset network**, and change only hosts in the office. |
| `web-has-its-page` fails | web does not give its page in the office any more, and at first it did. Choose **Reset network**, and leave web's address and its program as they are. |
| `lists-are-there` fails | r1 has lost one of the two lists in its table *nat*. Choose **Reset network**. To take a rule away, empty its list, and leave the table where it is. |
| `r1-knows-the-way-out` fails | r1 has no default route through isp. Which address of isp is on the line between the two? |
| `only-outside-changed` fails | A rule changes packets that go into the office too, so web would take every visitor for r1. Empty the list *postrouting*, and add only a rule for the interface that leads to isp. |
| `pc-reaches-visitor` fails, `rule-for-outside` passes | r1 has its route and the rule for what goes out. Something else changed on the way: choose **Reset network**, and do the same steps once more. |
| `pc-reaches-visitor` fails | r1 knows the way out, but no rule in *postrouting* puts in its address for packets that leave to isp. On r1, `ip route` shows which interface that is. |
| `pc-gets-a-page` fails | The pc's pings go out now, but its requests for web pages do not. A rule in the list *prerouting* fits them too, and sends them somewhere else. Empty this list, and add a rule that also names the interface where visitors come in. |
| `a-rule-names-web` fails | The pc reaches the internet. For visitors there is no rule yet that sends them to web. Add one to the list *prerouting*. |
| `rule-is-for-80` fails | The rule names web, but it is not for port 80. That is where wget asks when nobody names a port. Empty the list *prerouting*, and add the rule again. |
| `rule-names-port-8080` fails | The rule sends port 80 to web, but not to the port where web's page is. Look at the picture. Empty the list *prerouting*, and add the rule again. |
| `web-knows-the-way-back` fails | There is a right rule for visitors now. But their packets still have the visitor's address in them, and web has no route to it. On web, look at `ip route`. What does a host need to answer somebody outside its own network? |
| Any other result | A rule sends visitors to web, but it may name the wrong interface, or an earlier one in the list fits first. Empty the list *prerouting*, and add only the right rule. If that does not help, choose **Reset network**, and do the same steps once more. |

Passed: "Right. Part 1 is done. The office shares one address, and visitors find its page there."

Answer (shown after three wrong checks):

> On r1:
>
> ```sh
> ip route add default via 203.0.113.1
> nft add rule ip nat postrouting oifname eth1 masquerade
> nft add rule ip nat prerouting iifname eth1 tcp dport 80 dnat to 10.7.1.80:8080
> ```
>
> Then, on web:
>
> ```sh
> ip route add default via 10.7.1.1
> ```

**Part 2: find a word in the manual**

> r1 has a page of its own, at port 8000. Visitors should get it at port 81 as well. One kind of rule is made for this: it always sends a packet to the router itself, whatever address the router has, and can change the port.
>
> **Which word stands in the rule, where a port forward has `dnat`?** Type it as the manual writes it.
>
> The answer is in the manual page for nft. Search it for `NAT STATEMENTS`:
>
> ```sh
> man nft
> ```

The learner types the word. The page takes `redirect`, also in capitals, in quotation marks, with *to* and a port behind it, and in a whole rule.

| Typed | Reply |
|---|---|
| `redirect` with other words around it, not a rule | Almost. The right word is in there. Type it alone. |
| `dnat` | Not this one. That is the word of a port forward. Look for its special form, which always takes the host's own address. |
| `snat`, `masquerade` | Not this one. It changes where a packet comes from. Look for the statement that changes where it goes. |
| `tproxy` | Not this one. It hands a packet to a program and does not change it. Look for the statement that changes the port. |
| `fwd`, `dup` | Not this one. It sends a packet out of another interface. Look for the statement that changes the port. |
| Anything else | Not this one. The section begins with four words that change addresses or ports. One of them is a special form of *dnat*. |

Right: "**Right: redirect.** When part 1 is done, run this on r1:", with `nft add rule ip nat prerouting iifname eth1 tcp dport 81 redirect to :8000` in a block, "and this on the visitor:", with `wget -qO - 203.0.113.2:81`. "The answer comes from r1 itself, although
no program there waits at port 81."

Answer (shown after three wrong tries): "The word is `redirect`."

Done: "Chapter 9 done. You connected an office through one address, in both directions."

### Decisions for the task

1. **Routes as well as rules.** In practice both are missing at first, and the learner has to tell which of them a silence comes from. All of it was taught: the default route in 5.2.
2. **web has no gateway.** This is a common reason why a right port forward does not work, and 9.3 says why. The visitor's request then times out, and is not refused.
3. **web waits at port 8080,** so the learner has to use both ports of the rule.
4. **The tables and chains are there.** Making them is chapter 10, and typing the braces and semicolons on a phone would teach nothing here.
5. **`redirect`, and not `snat`.** Whoever knows `dnat` can guess `snat` without the manual.
6. **The visitor has a page too.** The check then sees whether the pc's own requests still go out, and a ping would not show it.
7. **r1's own page** is there only so that the learner can try the word. It waits at port 8000, away from the port of the forward.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `nft list ruleset` | Shows all tables, lists and rules on this host. | `man nft` | [nft(8)](https://manpages.debian.org/bookworm/nftables/nft.8.en.html) |
| `nft add rule ip TABLE CHAIN RULE` | Adds a rule at the end of a list. | `man nft` | the same page |
| `nft flush chain ip TABLE CHAIN` | Takes all rules out of a list. | `man nft` | the same page |
| `tcpdump -n -i any -c 4 icmp` | Watches all interfaces, and says for each packet where it came in or went out. | `man tcpdump` | [tcpdump(8)](https://manpages.debian.org/bookworm/tcpdump/tcpdump.8.en.html) |
| `ip route` | Shows the routes, and the interface that each one uses. | `man ip-route` | [ip-route(8)](https://manpages.debian.org/bookworm/iproute2/ip-route.8.en.html) |

The course has these pages already. In 9.1 the panel does not say that a reply is lost, in 9.2 not that the pcs share an address, and in 9.3 not that a rule is missing. In the task it does not name the word.

`wget` is a part of BusyBox. The set has no page for BusyBox, as it has none for `cat`, `sed` and `pkill` of chapter 8, so 9.3 explains the two options itself.

---

## In the guest

- **Two kernel modules** more: `nft_nat`, for `dnat to` and `snat to` (#33), and `nft_redir`, for `redirect`. Together they have about 20 kB.
- **No new program.** `httpd` and `wget` are parts of BusyBox, which was there.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), built with
`spike/v86/guest/build-min.sh` and with the scenarios compiled by `course-and-lab-shared/platform/scenario`. This runs every
command below and compares the result:

```sh
node bench/first-network.mjs --steps ./nat-steps.mjs
```

Of its 224 steps, 222 say what they expect, and each gave it. The other two only wait. Each section had a guest of its own. The outputs quoted in the lessons come from these runs or an earlier
one of the same commands in the same guest. The page leaves out the times at the front of tcpdump's lines. Numbers after *id*, the visitor's port, and times change from run to run.

**The example is not the answer (issue #20).** For 9.1 to 9.3, the steps file runs the example's commands and the Try it commands on
every host of the network to fix, and then the checks. The network was still broken each time.

- **9.1** The three packets on web, the reply after the rule, and silence again after the list is emptied. nft takes a rule with an interface that does not exist. Accepted: `masquerade` for eth0, by `oifname` or `oif`; `snat to` r1's address; a rule for the office's
  addresses. Refused: the right rule below the wrong one; `masquerade` for every interface; the table deleted; a route on isp.
- **9.2** pc-2 gets nothing, and r1 as well, because it has the blocked address. The four packets on r1. Two pcs that ping with the same number at the same time both get all their replies. In the network to fix, web sees 203.0.113.7. Accepted: this address on the
  list, with or without others that do no harm. Refused: r1's address alone; everybody; the whole network, which lets the stranger in; the table deleted; a change on r2.
- **9.3** `Connection refused` without a rule, the page with it, and the four packets. Without the port at the end, port 8081 of r1 becomes 8081 of web, and is refused. When web has no gateway, or r1 has a firewall that drops, the visitor sees `Connection timed out` after three seconds. A request
  from web itself to 203.0.113.2 is refused by r1. Without `iifname`, a request from the office to port 80 of a server outside gets no answer. Accepted: the rule for web, with `iifname` or with r1's address. Refused: that rule without either; the right rule below the wrong one; an empty list; port 80 outside; no port, or the wrong one, inside; a change in *postrouting*.
- **Task** `Destination Net Unreachable` at first, and `timed out` until web has its gateway. Accepted: the four commands, in two orders; a rule for the office's addresses. Refused: only the first, the first two or the first three of them; web's port left out; the wrong port outside; the pc in place of web;
  `masquerade` into the office in place of web's gateway; a forward that also catches the pc's requests; a route on isp. `redirect to :8000` gives r1's page at port 81.

**Memory.** With the largest network of the chapter up (the task, with five hosts), `free` shows 29 of 95 MB available. The networks took 10 to 17 seconds to build on this computer, with others running beside them.

**The manual pages.** nft(8) says under *NAT STATEMENTS* that redirect "is a special form of dnat which always translates the destination address to the local host's one".

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org: this session's network does not allow that host.
- That providers drop packets from private addresses, that most phones and many homes are behind two routers that translate, and how long other programs wait, are common knowledge, not measurements.
- Nothing was run on a real phone. No learner has tried the text.
