# Chapter 8: DHCP and DNS

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 7](icmp-mtu.md). The networks are scenarios in the shared format, in `scenarios/dhcp-*` and `dns-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** `ip addr` and an address that stays `forever` (1.1), ping and its output (1.2), `ip addr` with a prefix (3.1), the broadcast address (3.3), reading a manual page
(2.1), hardware addresses (2.2), `ip route` (5.1), the default gateway (5.2), forwarding (5.4), and the TTL of a packet (5.3, 7.2).

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 8.1 A host without an address | Yes, 3 choices | The host knows its server; or it cannot send before it has an address | The DHCP server of one network does not run |
| 8.2 Can the pc leave its network? | Yes, 3 choices | DHCP gives an address and nothing else; or the DHCP server is the gateway | The server hands out its own address as the gateway |
| 8.3 Who knows the address of a name? | Yes, 3 choices | A web server answers for its own name; or the router does | A pc asks the router for names |
| 8.4 Ask the server at the top | Yes, 3 choices | The server at the top knows every address; or it says that there is no such name | The server at the top gives the address of an old name server |
| 8.5 A name gets a new address | Yes, 3 choices | A change is seen everywhere at once; or old and new are both given | One of two resolvers still has the old address |
| Chapter 8 task | No (checked task) | — | A server with gaps in its settings, and two pcs without an address |

Commands this chapter teaches, in order: `dhclient -v INTERFACE`, `dhclient -r INTERFACE`, `pgrep -a PROGRAM` and `dnsmasq` (8.1), `cat FILE`,
`sed -i s/OLD/NEW/ FILE` and `pkill PROGRAM` (8.2), `dig NAME` and `echo LINE > FILE` (8.3), `dig @SERVER NAME`, `dig +trace NAME` and `unbound` (8.4).
New files: `/etc/dnsmasq.d/office.conf` and `/var/lib/dhcp/dhclient.leases` (8.2), `/etc/resolv.conf` (8.3), and a list of names, `/etc/unbound/names.zone` (8.4).
New words: **DHCP**, **lease** (8.1), **DHCP option** (8.2), **resolver**, **DNS**, **record** (8.3), **delegation**, **authoritative** and **recursive** (8.4), and the **TTL of an answer** (8.5). New messages:
`No DHCPOFFERS received` (8.1), `Temporary failure in name resolution` (8.3), and dig's `NOERROR`, `NXDOMAIN` (8.3) and `SERVFAIL` (8.4). The option of the
task's manual question is `-x` of dig.

Each lesson's idea in one sentence:

- **8.1** A host without an address asks everybody on its network for one, and gets it on loan.
- **8.2** With the address come the prefix, the gateway and the server for names.
- **8.3** A host asks its resolver for the address that belongs to a name.
- **8.4** Each server knows a part of all names, and names the server for the next part.
- **8.5** A resolver keeps an answer for a time that the answer itself sets.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

---

## 8.1 A host without an address

### The example network (scenario `dhcp-first-address`, no fault)

```text
pc ─────────── net1 ─────────── server
no address       │              10.0.1.2
              printer
              10.0.1.20
```

Picture: yes. The learner matches the addresses in the choices with the hosts.

Text before the choices:

> The pc has just been switched on. It has no address yet, and nobody will type one. On its network there is a server that gives addresses to hosts.
>
> The program `dhclient` asks for an address. With `-v` it prints each message that it sends or gets.

The command, on the pc:

```sh
dhclient -v eth0
```

### Prediction

**To whom does the pc send its first message?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | To the server: `DHCPDISCOVER on eth0 to 10.0.1.2 port 67` | "The pc knows where its server is." |
| B (answer) | To every host on its network: `DHCPDISCOVER on eth0 to 255.255.255.255 port 67` | — |
| C | To nobody: `send_packet: Network is unreachable` | "Without an address of its own, a host cannot send anything." |

Feedback after the run:

- **A:** Not right. The pc does not know yet that there is a server at 10.0.1.2. So it asks every host on its network, and the server answers.
- **B:** Right. The pc does not know who can help it, so it asks every host on its network. The server answers.
- **C:** Not right. The pc has a hardware address, and that is enough for a message on its own network. It asks every host there, and the server answers.
- **No guess:** Answer: B. The pc does not know who can help it, so it asks every host on its network. The server answers.

### What happened

Output (verified):

```text
Internet Systems Consortium DHCP Client 4.4.3-P1
Copyright 2004-2022 Internet Systems Consortium.
All rights reserved.
For info, please visit https://www.isc.org/software/dhcp/

Listening on LPF/eth0/9e:f8:49:1e:73:79
Sending on   LPF/eth0/9e:f8:49:1e:73:79
Sending on   Socket/fallback
DHCPDISCOVER on eth0 to 255.255.255.255 port 67 interval 4
DHCPOFFER of 10.0.1.100 from 10.0.1.2
DHCPREQUEST for 10.0.1.100 on eth0 to 255.255.255.255 port 67
DHCPACK of 10.0.1.100 from 10.0.1.2
bound to 10.0.1.100 -- renewal in 1477 seconds.
```

> The first lines only name the program, its makers, and the interface with its hardware address. Then come the four messages of **DHCP**, the *Dynamic Host Configuration Protocol*:
>
> | Message | What it says |
> |---|---|
> | DHCPDISCOVER | The pc: is there anybody who gives addresses? |
> | DHCPOFFER | The server: you can have 10.0.1.100. |
> | DHCPREQUEST | The pc: I take 10.0.1.100. |
> | DHCPACK | The server: it is yours. *ACK* is short for *acknowledge*. |
>
> The address **255.255.255.255** means every host on this network. The third message goes to everybody as well. There can be several servers, and so each of them
> hears which offer the pc took.
>
> **A router does not pass such a message on.** So each network needs a DHCP server of its own, or a router that asks a distant server for it.
>
> **The address is on loan.** This is called a *lease*, and here it is for one hour. After about half of that time the program asks for more, and that is the *renewal* in the last line. It goes on
> in the background for this. When you look at the interface, such an address is *dynamic*, and `valid_lft` counts the seconds that are left:
>
> ```sh
> ip addr show dev eth0
> ```
>
> ```text
> inet 10.0.1.100/24 brd 10.0.1.255 scope global dynamic eth0
>    valid_lft 3568sec preferred_lft 3568sec
> ```
>
> **The server is a program too.** Here it is `dnsmasq`, which is in many home routers. The first command shows whether it runs, with its number and its name, or prints nothing. The second one starts it. If it runs already, that one says *Address already in use*:
>
> ```text
> pgrep -a dnsmasq
> dnsmasq
> ```
>
> **When nobody answers,** the pc asks a few times, and then it gives up:
>
> ```text
> No DHCPOFFERS received.
> No working leases in persistent database - sleeping.
> ```
>
> The second line says that it has no older lease that it could go on with. It tries again after some minutes. In these labs it gives up after ten seconds. Without that setting, this program does so after a minute.
>
> Remember: a host without an address asks everybody on its network, and a DHCP server there gives it one on loan.

> **What do all the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `LPF` | The way in which this program reads and sends whole frames, so that it needs no address. |
> | `Socket/fallback` | A second, ordinary way to send. The program uses it when it has an address. |
> | `port` | The number under which DHCP servers wait for messages. Chapter 12. |
> | `interval` | If nobody answers, the program asks again after so many seconds. It chooses the number by chance. |
> | `bound` | The pc uses this address now. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, run this twice. Which number gets smaller?
>
>    ```sh
>    ip addr show dev eth0
>    ```
>
> 2. Give the address back, and look again. The first command also says that it ended the program that was still running:
>
>    ```sh
>    dhclient -r eth0
>    ip addr show dev eth0
>    ```
>
> 3. Ask for an address again. Do you get the same one?
>
>    ```sh
>    dhclient -v eth0
>    ```

For the reviewer: 1 shows `valid_lft` and `preferred_lft` getting smaller. After 2 there is no `inet` line, and the program prints `Killed old client process`. In 3 it is 10.0.1.100 again, because nobody else took it.

### Fix the network and check it (scenario `dhcp-no-offer`, fault `r2-silent`)

```text
pc-1 ──── net1 ──── r1 ──── net12 ──── r2 ──── net2 ──── pc-2
from DHCP   10.7.1.1  .12.1       .12.2  10.7.2.1     no address
```

> Two offices, and a router in each. A router here is also the DHCP server for its office: r1 for net1, and r2 for net2. pc-1 has its address. pc-2 gets no answer.
>
> **Should work:** pc-2 has an address from DHCP, and `ping -c 1 10.7.1.1` gets a reply there.
>
> 1. On pc-2, ask for an address:
>
>    ```sh
>    dhclient -v eth0
>    ```
>
> 2. Who should answer on pc-2's network? On that host, see whether the DHCP server runs:
>
>    ```sh
>    pgrep -a dnsmasq
>    ```
>
> 3. Mend it. Then ask again on pc-2.
>
> Then choose **Check**.

The terminal starts on pc-2.

| Check | Must |
|---|---|
| `pc-2-has-a-lease` | pass: an address between 10.7.2.100 and 10.7.2.199, and *dynamic* |
| `pc-2-reaches-net1` | pass |
| `r1-serves`, `pc-1-has-a-lease` | pass (they were right) |
| `r2-serves`, `pc-2-has-an-address` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-serves` or `pc-1-has-a-lease` fails | r1 and pc-1 were right, and one of them changed. Choose **Reset network**, and mend only what pc-2 needs. |
| `pc-2-has-a-lease` passes | pc-2 has its address from DHCP now. Something else changed on the way: choose **Reset network**, and mend only what pc-2 needs. |
| `r2-serves` and `pc-2-has-an-address` pass | The DHCP server on r2 runs now. But the address on pc-2 is one that you typed. Ask for one there, with `dhclient -v eth0`. |
| `pc-2-has-an-address` passes | pc-2 has an address, but not from a DHCP server. An address that you type helps only this one host. Choose **Reset network**, and find out why nobody answers pc-2. |
| `r2-serves` passes | The DHCP server on r2 runs now, but pc-2 has no address yet. Ask again on pc-2, with `dhclient -v eth0`. |
| Any other result, first or second wrong check | pc-2's question reaches every host on its own network, and no further. In the picture, which other host is on net2? |
| Any other result, later wrong checks | r2 is the DHCP server for net2, and the program does not run there. The command that starts it is its name. |

Done: "Lesson 8.1 done. r2 answers again, and every host in this office gets its address by itself."

Answer (shown after three wrong checks):

> The question of pc-2 does not pass a router, so r1 cannot answer it. On r2, start the server:
>
> ```sh
> dnsmasq
> ```
>
> Then, on pc-2:
>
> ```sh
> dhclient -v eth0
> ```

Why this fix step is not the example: in the example the server runs. Here the learner has to know who can hear the question.

### Decisions for 8.1

1. **The title.** The plan's "A host asks for an address" is the first half of the answer.
2. **`dhclient`, not busybox `udhcpc`.** The guest has `udhcpc` already. But `dhclient` prints the four names that every book uses, and Debian's own script sets the
   time that is left (`valid_lft`), as 1.1 promises.
3. **A stopped server, not a missing one.** The plan has "a network with no server". To mend that, somebody has to write settings, and those come in 8.2.
4. **Ten seconds.** The guest's `dhclient.conf` has a `timeout` of 10 seconds, because the learner waits for it. The text says so.
5. **The first lines of the program.** They come at every run, and there is no option that takes only them away. So the text says what they are.

---

## 8.2 Can the pc leave its network?

### The example network (scenario `dhcp-gateway`, no fault)

```text
pc ──── net1 ──── r1 ──── net3 ──── web
          │     10.0.1.1  10.0.3.1   10.0.3.10
       server
       10.0.1.2, gives addresses
```

Picture: yes. It shows that the DHCP server and the router are two hosts.

Text before the choices:

> The pc has just got its address by DHCP from the server, 10.0.1.2. Nobody has typed anything else on the pc.
>
> To reach the web server on another network, it needs a default gateway.

The command, on the pc:

```sh
ip route
```

### Prediction

**Which default route does the pc have?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | None, only the route to its own network | "DHCP gives an address. The gateway is set by hand." |
| B (answer) | `default via 10.0.1.1 dev eth0` | — |
| C | `default via 10.0.1.2 dev eth0` | "The host that gives the addresses is the way out as well." At home both are one box. |

Feedback after the run:

- **A:** Not right. The server gave the pc more than an address. It named the gateway too, and that is the router, 10.0.1.1.
- **B:** Right. The server gave the pc more than an address. It named the gateway too, and that is the router.
- **C:** Not right. The gateway came from the server, but the server is not the gateway. It named the router, 10.0.1.1.
- **No guess:** Answer: B. The server gave the pc more than an address. It named the gateway too, and that is the router.

### What happened

Output (verified):

```text
default via 10.0.1.1 dev eth0
10.0.1.0/24 dev eth0 proto kernel scope link src 10.0.1.100
```

> The DHCP server sends a small list with the address. Each entry is called an *option*. The pc keeps the list in a file, and `cat` prints a file:
>
> ```sh
> cat /var/lib/dhcp/dhclient.leases
> ```
>
> These are its main lines. The file gets a new block for each lease, and the last one counts.
>
> | Line | What the pc does with it |
> |---|---|
> | fixed-address 10.0.1.100 | This is its address. |
> | subnet-mask 255.255.255.0 | An older way to write the prefix. This one is `/24`. |
> | routers 10.0.1.1 | It makes this the default gateway. |
> | domain-name-servers 10.0.1.2 | The host that it asks for names. Lesson 8.3. |
> | dhcp-lease-time 3600 | It may keep the address for so many seconds. |
>
> **The server has its settings in a file too.** Run this on the server:
>
> ```sh
> cat /etc/dnsmasq.d/office.conf
> ```
>
> It prints:
>
> ```text
> dhcp-range=10.0.1.100,10.0.1.199,1h
> dhcp-option=option:router,10.0.1.1
> dhcp-option=option:dns-server,10.0.1.2
> ```
>
> The first line has the first address, the last one, and the time: one hour. The other two name the router and the host for names.
>
> **To change what a server hands out** takes three steps:
>
> 1. Change the file. This puts NEW in place of the first OLD in each line. With `-i` it changes the file itself:
>
>    ```text
>    sed -i s/OLD/NEW/ FILE
>    ```
>
> 2. Stop the program, and start it again. It reads its file only when it starts:
>
>    ```text
>    pkill dnsmasq
>    dnsmasq
>    ```
>
> 3. On each host, give the old address back, and ask again:
>
>    ```text
>    dhclient -r eth0
>    dhclient -v eth0
>    ```
>
> Watch for: a host that has a lease does not hear about the change at once. Many hosts take the new gateway when they renew the lease. The program here keeps the old one until you give the address back. If you
> only ask again, it prints *RTNETLINK answers: File exists*, because the pc has a default route already.
>
> Watch for: one wrong line on the server reaches every host. So when several hosts have the same fault, look at what gave them their settings.
>
> Remember: with the address come the prefix, the gateway and the server for names, and all of them come from the DHCP server.

> **What do all the other words mean?** (closed on the page: the rest of the pc's file)
>
> | Word | Meaning |
> |---|---|
> | `interface` | The interface that the lease is for. |
> | `dhcp-message-type` | The kind of the last message. The number 5 is DHCPACK. |
> | `dhcp-server-identifier` | The server that gave the lease. |
> | `dhcp-renewal-time`, `dhcp-rebinding-time` | After so many seconds the pc asks this server for more time, and later any server. |
> | `broadcast-address` | The address that means every host on this network. |
> | `host-name` | The name of the pc. |
> | `renew`, `rebind`, `expire` | The same times as dates, and the end of the lease. The number in front is the day of the week: 0 is Sunday. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, look at the whole list. In which line is the time when the lease ends?
>
>    ```sh
>    cat /var/lib/dhcp/dhclient.leases
>    ```
>
> 2. On the server, look at its settings:
>
>    ```sh
>    cat /etc/dnsmasq.d/office.conf
>    ```
>
> 3. On the pc, ping the web server. Did anybody type a route for that?
>
>    ```sh
>    ping -c 1 10.0.3.10
>    ```

For the reviewer: 1 ends with `renew`, `rebind` and `expire`; `expire` is the end. In 3 the web server replies with `ttl=63`.

### Fix the network and check it (scenario `dhcp-wrong-gateway`, fault `names-itself`)

```text
pc-1 ──┐
pc-2 ──┼── net1 ──── r1 ──── net3 ──── web
server ┘          10.7.1.1  10.7.3.1   10.7.3.10
10.7.1.2, gives addresses
```

> Both pcs have an address from DHCP, and neither of them reaches the web server. Every link works, and r1 forwards.
>
> **Should work:** on both pcs, `ping -c 1 10.7.3.10` gets a reply, and so it does on every pc that comes later.
>
> 1. On pc-1, look at the default route, and compare it with the picture:
>
>    ```sh
>    ip route
>    ```
>
> 2. Mend it in the place where both pcs have it from. These are the commands:
>
>    ```text
>    cat /etc/dnsmasq.d/office.conf
>    sed -i s/OLD/NEW/ /etc/dnsmasq.d/office.conf
>    pkill dnsmasq
>    dnsmasq
>    ```
>
> 3. On each pc, give the address back and ask again:
>
>    ```sh
>    dhclient -r eth0
>    dhclient -v eth0
>    ```
>
> Then choose **Check**.

The terminal starts on pc-1.

| Check | Must |
|---|---|
| `pc-1-reaches-web`, `pc-2-reaches-web` | pass |
| `server-hands-out-r1` | pass: a question to the server now gets 10.7.1.1 as the router. It changes nothing on the pcs |
| `pc-1-has-a-lease`, `pc-2-has-a-lease` | pass |
| `pc-1-uses-r1`, `pc-2-uses-r1`, `file-names-r1`, `server-runs` | not needed to pass; they only choose a hint |

Hints. PC stands for the first of the two pcs that fits; both rows about a pc are tried for pc-1, and then for pc-2:

| Result | Hint |
|---|---|
| `server-runs` fails | The DHCP server does not run now. On the server, start it with `dnsmasq`. If it prints an error, it names the line of the file that it cannot read. |
| `server-hands-out-r1` fails, `file-names-r1` passes | The file is right now, but the program still has the old settings. On the server, stop it with `pkill dnsmasq`, and start it again. |
| `server-hands-out-r1` fails, and PC uses r1 | PC has the right gateway now, but only until it asks again. The server still hands out the wrong one, to every host that asks. Mend it there. |
| `server-hands-out-r1` fails, and both pcs reach web | Both pcs get through now, but by a detour over the server. The server should name the router itself. Choose **Reset network**, and mend the server's file. |
| `server-hands-out-r1` passes, and PC has no lease | The server is right now. PC has no address from it: ask on PC with `dhclient -v eth0`. |
| `server-hands-out-r1` passes, and PC does not use r1 | The server is right now, but PC still has what it was told before. On PC, give the address back with `dhclient -r eth0`, and then ask again. |
| `server-hands-out-r1` passes, any other result | Something else changed on the way: choose **Reset network**, and mend only the server's settings. |
| Any other result, first or second wrong check | Both pcs have their settings from the same host. On that host, look at the line with *router* in its file. Which host in the picture has this address, and is it a router? |
| Any other result, later wrong checks | The server's file needs a line with *router* that gives the address of r1 on net1, 10.7.1.1. Mend it there, and start the program again. |

Done: "Lesson 8.2 done. The server names the right gateway, to these pcs and to every other host that asks."

Answer (shown after three wrong checks):

> The server hands out its own address as the gateway, and it is no router. On the server:
>
> ```sh
> sed -i s/10.7.1.2/10.7.1.1/ /etc/dnsmasq.d/office.conf
> pkill dnsmasq
> dnsmasq
> ```
>
> Then, on each pc:
>
> ```sh
> dhclient -r eth0
> dhclient -v eth0
> ```

Why this fix step is not the example: the example only reads the settings. Here the learner sees one fault on two hosts, and has to mend it where it comes from.

### Decisions for 8.2

1. **The title.** "What DHCP hands out" says that it hands out more than an address.
2. **The DHCP server is not the router.** At home they are one box, so many learners take them for one thing. Two hosts show the difference.
3. **`sed -i` and `cat`.** The page's terminal has no editor. One line of `sed` is a real way to change a file, and later lessons and the task use the same one.
4. **Stop and start.** The guest has no `systemctl`. On a Debian machine that would be `systemctl restart dnsmasq`; the page does not say so, because the command does not work here.
5. **Both pcs have to ask again.** With one, a learner could think that the change on the server reaches the others by itself.

---

## 8.3 Who knows the address of a name?

### The example network (scenario `dns-who-answers`, no fault)

```text
pc ──── net1 ──── r1 ──── net3 ──── web
          │     10.0.1.1  10.0.3.1   10.0.3.10
       server                        www.shop.test
       10.0.1.2
```

Picture: yes. The learner matches the address in each choice with a host.

Text before the choices:

> The web server has a name, www.shop.test. To send it a packet, the pc needs its address.
>
> The pc has its settings from DHCP. On it, the program `dig` asks for the address of a name. One of its last lines says which host answered.

The command, on the pc:

```sh
dig www.shop.test
```

### Prediction

**Which host answers the pc?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `;; SERVER: 10.0.3.10#53(10.0.3.10) (UDP)` | "The web server knows its own name, so it is asked." |
| B | `;; SERVER: 10.0.1.1#53(10.0.1.1) (UDP)` | "Everything goes through the router, so the router answers." |
| C (answer) | `;; SERVER: 10.0.1.2#53(10.0.1.2) (UDP)` | — |

Feedback after the run:

- **A:** Not right. To ask the web server, the pc would need its address, and that is what it wants to know. It asks the server at 10.0.1.2, which DHCP has named.
- **B:** Not right. A router passes packets on, and here it knows no names. The pc asks the server at 10.0.1.2, which DHCP has named.
- **C:** Right. When the pc got its address by DHCP, it was also told to ask 10.0.1.2 for names.
- **No guess:** Answer: C. When the pc got its address by DHCP, it was also told to ask 10.0.1.2 for names.

### What happened

Output (verified):

```text
; <<>> DiG 9.18.49-1~deb12u3-Debian <<>> www.shop.test
;; global options: +cmd
;; Got answer:
;; ->>HEADER<<- opcode: QUERY, status: NOERROR, id: 28011
;; flags: qr aa rd ra; QUERY: 1, ANSWER: 1, AUTHORITY: 0, ADDITIONAL: 1

;; OPT PSEUDOSECTION:
; EDNS: version: 0, flags:; udp: 1232
;; QUESTION SECTION:
;www.shop.test.			IN	A

;; ANSWER SECTION:
www.shop.test.		300	IN	A	10.0.3.10

;; Query time: 4 msec
;; SERVER: 10.0.1.2#53(10.0.1.2) (UDP)
;; WHEN: Tue Dec 29 02:17:47 UTC 2026
;; MSG SIZE  rcvd: 58
```

> dig prints a lot. You need three things:
>
> 1. **status** says how it went. *NOERROR*: the server found nothing wrong with the question. *NXDOMAIN*: there is no such name.
> 2. **ANSWER SECTION** has the answer, if there is one: the address of www.shop.test is 10.0.3.10. Such a line is called a *record*.
> 3. **SERVER** is the host that answered.
>
> The system of names and the servers that know them is called **DNS**, the *Domain Name System*. The server that a host asks is its **resolver**.
>
> **A host finds its resolver in a file.** Run this on the pc:
>
> ```sh
> cat /etc/resolv.conf
> ```
>
> It prints:
>
> ```text
> nameserver 10.0.1.2
> ```
>
> Here the DHCP client wrote it. On a host that is set by hand, you write it yourself. This makes a file with one line, and what was in it before is gone:
>
> ```text
> echo nameserver ADDRESS > /etc/resolv.conf
> ```
>
> **Other programs ask as well.** Give ping a name, and it asks the resolver first. Its first line shows the address that it got:
>
> ```text
> PING www.shop.test (10.0.3.10) 56(84) bytes of data.
> ```
>
> **When no resolver answers,** ping sends nothing at all to the web server:
>
> ```text
> ping: www.shop.test: Temporary failure in name resolution
> ```
>
> The web server and the way to it can be fine. So when a name does not work, try the address. In the same case, dig says whom it asked, and that *no servers could be reached*. When it says *connection refused*, the
> host is there, but no program on it answers questions about names.
>
> Watch for: a host also has a short list of its own, `/etc/hosts`. Most programs look there first, and dig does not. So ping and dig can give different addresses for one name.
>
> Watch for: on many machines, a program writes `/etc/resolv.conf`, as DHCP does here. Then a change by hand is lost the next time that it does.
>
> Remember: a host asks its resolver for the address of a name, and `/etc/resolv.conf` says who that is.

> **What do all the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | the first lines | The version of dig, and your command. *+cmd* means that it prints these lines. |
> | `opcode`, `id` | The kind of message, and a number that a question and its answer share. |
> | `qr` | This message is an answer. |
> | `aa` | The server has this name in a list of its own. Lesson 8.4. |
> | `rd`, `ra` | The pc asked the server to search for the answer, if need be, and this server does so. Lesson 8.4. |
> | `QUERY`, `ANSWER`, `AUTHORITY`, `ADDITIONAL` | How many lines each part of the message has. |
> | `OPT`, `EDNS`, `udp` | An addition to the first form of DNS. The number is the size of the largest message that this server takes, in bytes. |
> | `300` | For how many seconds the answer may be kept. Lesson 8.5. |
> | `IN` | Internet. It is always there. |
> | `A` | The record is an address. |
> | `#53`, `UDP` | The number under which such servers wait for questions, and the way in which the question travels. Chapter 12. |
> | *Query time*, `WHEN`, *MSG SIZE* | How long it took, when it was, and the size of the answer. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, ping the web server by its name. Which address does the first line show?
>
>    ```sh
>    ping -c 1 www.shop.test
>    ```
>
> 2. Ask for a name that does not exist. What is the status now?
>
>    ```sh
>    dig nosuch.shop.test
>    ```
>
> 3. On the server, look at the lines that begin with *host-record*. Which other name does it know?
>
>    ```sh
>    cat /etc/dnsmasq.d/office.conf
>    ```

For the reviewer: 1 shows 10.0.3.10, and the reply says the name too. 2 has `status: NXDOMAIN`. 3 has mail.shop.test.

### Fix the network and check it (scenario `dns-no-resolver`, fault `pc-1-asks-r1`)

```text
pc-1 ──┐
pc-2 ──┼── net1 ──── r1 ──── net3 ──── web
dns  ──┘          10.7.1.1  10.7.3.1   10.7.3.10, www.shop.test
10.7.1.53
```

> On these pcs, the settings were typed by hand. pc-2 reaches the web server by its name. pc-1 reaches it only by its address.
>
> **Should work:** on pc-1, `ping -c 1 www.shop.test` gets a reply, and `dig www.shop.test` shows 10.7.3.10.
>
> 1. On pc-1, ping the name, and then the address:
>
>    ```sh
>    ping -c 1 www.shop.test
>    ping -c 1 10.7.3.10
>    ```
>
> 2. Which host does each pc ask for names? Run this on both:
>
>    ```sh
>    cat /etc/resolv.conf
>    ```
>
>    A line that begins with `#` is only a note.
>
> 3. Mend the file on pc-1.
>
> Then choose **Check**.

The terminal starts on pc-1.

| Check | Must |
|---|---|
| `pc-1-pings-www`, `pc-1-asks-and-learns` | pass |
| `pc-2-pings-www`, `dns-answers` | pass (they were right) |
| `pc-1-reaches-web`, `pc-1-still-asks-r1`, `pc-1-names-a-server` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `dns-answers` fails | The server for names, dns, does not answer any more, and it was right. Choose **Reset network**, and mend only the file on pc-1. |
| `pc-2-pings-www` fails | pc-2 was right, and now it does not get through. Choose **Reset network**, and mend only the file on pc-1. |
| `pc-1-reaches-web` fails | pc-1 does not reach the web server's address any more, and at first it did. Choose **Reset network**, and mend only `/etc/resolv.conf`. |
| `pc-1-asks-and-learns` passes | dig gets the right address now, but ping does not. A line in `/etc/hosts` on pc-1 can do that. Choose **Reset network**, and mend only `/etc/resolv.conf`. |
| `pc-1-pings-www` passes | ping finds the web server now, but dig gets no answer. pc-1 has the name from a list of its own. It should ask the server for names: look at `/etc/resolv.conf`. |
| `pc-1-names-a-server` fails | The file on pc-1 has no line that Linux understands. It needs the word *nameserver*, a space, and an address. pc-2 has such a line. |
| `pc-1-still-asks-r1` fails | The file names another host now, but that one does not answer. Which address does pc-2 have in its file? |
| Any other result, first or second wrong check | Compare the two files. Whose address does pc-1 have after *nameserver*, and what does that host do in this network? |
| Any other result, later wrong checks | pc-1 asks 10.7.1.1. That is r1, a router, and it answers no questions about names. pc-2 asks 10.7.1.53. |

Done: "Lesson 8.3 done. pc-1 asks the host that knows the names."

Answer (shown after three wrong checks):

> pc-1 asks the router for names, and the router knows none. On pc-1:
>
> ```sh
> echo nameserver 10.7.1.53 > /etc/resolv.conf
> ```

Why this fix step is not the example: in the example DHCP wrote the file. Here it was typed, and the learner finds the mistake by comparing two hosts.

### Decisions for 8.3

1. **The question is who answers,** not what the answer is. The address is in the picture, and nobody would guess wrong.
2. **The server is called `server`** in the example, not `dns`. The name would give the answer away.
3. **A wrong resolver, not a missing one.** The plan says "A host has no resolver". With an empty file, Linux asks the host itself, at 127.0.0.1, and that needs another explanation. "The router knows names"
   is a mistake that people make, because the box at home does both.
4. **All of dig's output.** The option `+short` prints only the address. But the learner will meet the long form everywhere, and 8.4 and 8.5 need its parts. The rest of the words is in a closed list.

---

## 8.4 Ask the server at the top

### The example network (scenario `dns-top-server`, no fault)

```text
pc ───────────── net1 ───────────── resolver
10.0.1.10      │      │             10.0.1.53
              top    shop
         10.0.1.5    10.0.1.20
```

Picture: yes. It gives the address of each server.

Text before the choices:

> Every search for a name begins at the server at the top, and here that is top.
>
> The command asks top itself for the address of the shop's web server. After `@` stands the address of the host that dig asks.

The command, on the pc:

```sh
dig @10.0.1.5 www.shop.test
```

### Prediction

**What does top answer?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | The address: `www.shop.test.  300  IN  A  10.0.3.10` | "The server at the top knows everything below it." |
| B (answer) | The name of another server: `shop.test.  3600  IN  NS  ns.shop.test.` | — |
| C | There is no such name: `status: NXDOMAIN` | "It does not have the name, so for it there is no such name." |

Feedback after the run:

- **A:** Not right. top does not know this address. It knows only which server has the names of shop.test, and that is what it says.
- **B:** Right. top does not know the address, but it knows which server to ask next: the one for shop.test.
- **C:** Not right. top does not know the address, but it knows that shop.test has a server of its own. So it names that server.
- **No guess:** Answer: B. top does not know the address, but it knows which server to ask next: the one for shop.test.

### What happened

Output (verified; the page shows all of it, and here are the lines that count):

```text
;; ->>HEADER<<- opcode: QUERY, status: NOERROR, id: 40358
;; flags: qr rd; QUERY: 1, ANSWER: 0, AUTHORITY: 1, ADDITIONAL: 2
;; WARNING: recursion requested but not available

;; AUTHORITY SECTION:
shop.test.		3600	IN	NS	ns.shop.test.

;; ADDITIONAL SECTION:
ns.shop.test.		3600	IN	A	10.0.1.20
```

> There is no answer section. No server has a list of all names, and top says who can help:
>
> - *NS* is short for *name server*. The server for all names that end in shop.test is called ns.shop.test.
> - The additional section has the address of that server, 10.0.1.20. In the picture it is shop.
>
> Handing a part of the names over to another server is called **delegation**.
>
> **The resolver does the walking.** It asks one server after another, until one of them has the answer. A server that does the whole search for you is called *recursive*. With `+trace`, dig walks the same way itself, and prints each step:
>
> ```text
> .			86400	IN	NS	top.
> ;; Received 60 bytes from 10.0.1.53#53(10.0.1.53) in 16 ms
>
> shop.test.		3600	IN	NS	ns.shop.test.
> ;; Received 75 bytes from 10.0.1.5#53(top) in 8 ms
>
> www.shop.test.		300	IN	A	10.0.3.10
> ;; Received 58 bytes from 10.0.1.20#53(ns.shop.test) in 8 ms
> ```
>
> Read it from the top. The single dot stands for the top of all names, and the resolver says that the server for it is top. This one names the server for shop.test, and that one has the address.
>
> There are two kinds of servers for names:
>
> | Kind | What it does | Here |
> |---|---|---|
> | Recursive, a resolver | Searches for you, among all servers | resolver |
> | Authoritative | Answers only from its own list, and has the last word on those names | top, shop |
>
> The *warning* in the output says the same: dig asked for a full search, and top does not search. An answer from the server that has the last word has the flag *aa*, for *authoritative answer*.
>
> On the internet, the servers at the top are called the *root servers*. Between them and a shop there is one more step, such as the servers for *com*. Here top does both.
>
> **The list of names is a file.** On top it is `/etc/unbound/names.zone`, and these two lines are the delegation:
>
> ```text
> shop.test.     3600  IN NS  ns.shop.test.
> ns.shop.test.  3600  IN A   10.0.1.20
> ```
>
> The line with *SOA*, at the beginning of such a list, has settings for the whole list.
>
> The program that reads it here is called `unbound`. After a change it has to start again:
>
> ```text
> pkill unbound
> unbound
> ```
>
> **When the search fails,** the resolver says *SERVFAIL*: it asked, and got nothing that it could use. That is not *NXDOMAIN*, which says that the name does not exist.
>
> Watch for: a resolver remembers a failure for a short time. Here that is five seconds. So after you mended something, wait a little, and ask again.
>
> Remember: each server knows its own part of the names, and which server has the next part. The resolver goes from one to the next.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, ask the shop's own server. Which flag is there now that was not in top's answer?
>
>    ```sh
>    dig @10.0.1.20 www.shop.test
>    ```
>
> 2. Go the whole way, from the top:
>
>    ```sh
>    dig +trace www.shop.test
>    ```
>
> 3. On top, look at its list. Is www.shop.test in it?
>
>    ```sh
>    cat /etc/unbound/names.zone
>    ```

For the reviewer: 1 has `flags: qr aa rd`. 3 has only shop.test and ns.shop.test.

### Fix the network and check it (scenario `dns-wrong-delegation`, fault `top-names-old`)

```text
pc ───────────── net1 ───────────── resolver
10.7.1.10    │     │     │          10.7.1.53
            top   shop   old
       10.7.1.5  10.7.1.20  10.7.1.21
```

> The shop has a new server for its names, shop. The old one, old, has no names any more. Since the change, nobody finds www.shop.test.
>
> **Should work:** on the pc, `dig www.shop.test` shows 10.7.3.10, and so it does for everybody who begins at the top.
>
> 1. On the pc, ask for the name. What is the status?
>
>    ```sh
>    dig www.shop.test
>    ```
>
> 2. Ask top the same. To which address does it send you? Compare it with the picture:
>
>    ```sh
>    dig @10.7.1.5 www.shop.test
>    ```
>
> 3. Mend the list on that server, and start the program again:
>
>    ```text
>    cat /etc/unbound/names.zone
>    sed -i s/OLD/NEW/ /etc/unbound/names.zone
>    pkill unbound
>    unbound
>    ```
>
> Then choose **Check**.

The terminal starts on the pc. The resolver keeps no answers here (its `cache-max-ttl` is 0), so a mended list works at once; only a failure stays for five seconds, and the check waits for that.

| Check | Must |
|---|---|
| `pc-finds-www`, `top-sends-to-shop` | pass |
| `shop-answers`, `resolver-answers` | pass (they were right) |
| `top-answers`, `file-names-shop`, `file-names-old` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `shop-answers` or `resolver-answers` fails | The new server of the shop, or the resolver, does not answer any more, and both were right. Choose **Reset network**, and mend only the list on top. |
| `top-answers` fails | The program on top does not run now. Start it there with `unbound`. If you see this hint again, the program cannot read its list, and it does not say so: choose **Reset network**, and change only the address. |
| `top-sends-to-shop` passes | top names the right server now. The resolver keeps a failure for some seconds, so choose **Check** once more. If it still fails, something else changed on the way: choose **Reset network**, and mend only the list on top. |
| `file-names-shop` passes, `file-names-old` fails | The list on top is right now, but the program still has the old one. On top, stop it with `pkill unbound`, and start it again. |
| `pc-finds-www` passes | The pc finds the name now, but top still sends everybody else to the old server. Choose **Reset network**, and mend the list on top. |
| Any other result, first or second wrong check | On the pc, run `dig @10.7.1.5 www.shop.test`, and read the additional section. Which host in the picture has this address, and does it still have the names? |
| Any other result, later wrong checks | In top's list, the line that begins with ns.shop.test has to end in the address of the new server, shop: 10.7.1.20. Change it, and start the program again. |

Done: "Lesson 8.4 done. top sends the search to the server that has the shop's names."

Answer (shown after three wrong checks):

> top gives the address of the old server. On top:
>
> ```sh
> sed -i s/10.7.1.21/10.7.1.20/ /etc/unbound/names.zone
> pkill unbound
> unbound
> ```

Why this fix step is not the example: in the example the delegation is right. Here the learner follows it, and finds the step that leads to the wrong host.

### Decisions for 8.4

1. **The title.** "Asking the right server" says that top is not the right one.
2. **One server for the root and for *test*.** The step between them teaches nothing new, and a third server costs memory and time on a phone. The text says that there is one more on the internet.
3. **An old server that answers *REFUSED*,** not one that is off. A resolver that gets no answer at all tries for a long time.
4. **The text before the guess says little.** "No server has all names" would take away choice A, so it comes after the run.
5. **The names end in `.test`.** That ending is kept for tests, and nobody can own such a name on the internet.
6. **`unbound` for both kinds.** It is a resolver, and it can also answer from a list with the last word on it. So the guest needs no third program.

---

## 8.5 A name gets a new address

### The example network (scenario `dns-moved`, state `moved`)

```text
pc ───────────── net1 ───────────── resolver
10.0.1.10    │     │     │          10.0.1.53
           shop   old   new
     10.0.1.20  10.0.1.80  10.0.1.90
```

Picture: yes. The learner matches the address in the output with the old and the new machine.

Text before the choices:

> The shop's web server has just moved from the machine old to the machine new. The shop's own server for names, shop, already gives the new address for www.shop.test.
>
> The pc asked its resolver for this name shortly before the move. Now it asks again.

The command, on the pc:

```sh
dig www.shop.test
```

### Prediction

**Which address does the pc get?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | Only the new one, 10.0.1.90 | "The shop's server has the last word, so everybody gets what it says." |
| B (answer) | Only the old one, 10.0.1.80 | — |
| C | Both of them | "The resolver has heard two answers, so it gives both." |

Feedback after the run:

- **A:** Not right. The shop's server was not asked this time. The resolver still had its earlier answer, and gave that.
- **B:** Right. The resolver still had its earlier answer, and gave that. It did not ask the shop's server again.
- **C:** Not right. The resolver has only one answer, the earlier one. It has not asked the shop's server again, so it does not know the new address.
- **No guess:** Answer: B. The resolver still had its earlier answer, and gave that. It did not ask the shop's server again.

### What happened

The line that counts (verified; the page shows all of the output):

```text
www.shop.test.		86391	IN	A	10.0.1.80
```

> The resolver keeps each answer for a while, so that it does not have to search again. The number says for how many more seconds: 86391. Ask again, and it is smaller. At 0, the resolver throws the answer away, and asks the shop's server
> the next time.
>
> **The answer itself sets the time.** The shop's list says 86400 seconds for this name, and that is one day. So for up to a day, some people get to the old machine, and others to the new one.
>
> DNS calls this number the **TTL** as well, *time to live*. It has nothing to do with the TTL of a packet:
>
> | | Counts | Goes down |
> |---|---|---|
> | TTL of a packet | routers | by one at each router |
> | TTL of an answer | seconds | by one each second |
>
> **Before a move,** people make the number small, for example 60, and wait until the old one has run out. Then the change reaches everybody within a minute.
>
> **To ask past the resolver,** give dig the address of the shop's own server. It shows the new address, with the whole time:
>
> ```text
> www.shop.test.		86400	IN	A	10.0.1.90
> ```
>
> **To clear what a resolver keeps,** stop the program and start it again. It keeps its answers in memory only. The resolver here runs `unbound`:
>
> ```text
> pkill unbound
> unbound
> ```
>
> That helps the hosts that ask this resolver. Others have to be cleared too, or they wait. Your own computer and your browser often keep answers as well.
>
> Watch for: the words *it works for me* mean little after a change. Look at the line *SERVER*: who asks another resolver can get another answer.
>
> Remember: a resolver gives the answer that it has until its time is over, even when the address has changed.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, ask again. What became of the number?
>
>    ```sh
>    dig www.shop.test
>    ```
>
> 2. Ask the shop's own server:
>
>    ```sh
>    dig @10.0.1.20 www.shop.test
>    ```
>
> 3. On the resolver, start the program again. Then ask on the pc once more:
>
>    ```sh
>    pkill unbound
>    unbound
>    ```

For the reviewer: 1 has a smaller number. 2 has 10.0.1.90 and 86400. After 3 the pc gets 10.0.1.90. Then the example prints the new address, and the page offers to put the network back.

### Fix the network and check it (scenario `dns-old-answer`, fault `dns-2-has-the-old-one`)

```text
pc-1 ──┐                     ┌── dns-1  10.7.1.53
       ├─────── net1 ────────┤
pc-2 ──┘      │       │      └── dns-2  10.7.1.54
            shop     web
       10.7.1.20    10.7.1.90
```

> www.shop.test has moved from 10.7.1.80 to 10.7.1.90. pc-1 reaches it by its name. pc-2 does not: it still goes to the old address. The shop's own server, shop, is right.
>
> **Should work:** on pc-2, `ping -c 1 www.shop.test` gets a reply, and so it does on every host that asks the same resolver.
>
> 1. Run this on both pcs. Compare the address, and the line *SERVER*:
>
>    ```sh
>    dig www.shop.test
>    ```
>
> 2. Where is the old answer kept? On that host, start the program again. Here every server for names runs `dnsmasq`, and it also keeps its answers in memory:
>
>    ```text
>    pkill dnsmasq
>    dnsmasq
>    ```
>
> Then choose **Check**.

The terminal starts on pc-2, where ping prints `From pc-2 (10.7.1.11) icmp_seq=1 Destination Host Unreachable`, because nobody has 10.7.1.80 any more.

| Check | Must |
|---|---|
| `pc-2-pings-www`, `dns-2-has-the-new-address` | pass |
| `pc-1-pings-www`, `dns-1-answers`, `shop-answers` | pass (they were right) |
| `dns-2-runs`, `pc-2-asks-dns-2` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `shop-answers` fails | The shop's own server does not give the new address any more, and it was right. Choose **Reset network**, and clear only the resolver that has the old answer. |
| `dns-1-answers` or `pc-1-pings-www` fails | pc-1 and its resolver, dns-1, were right, and one of them changed. Choose **Reset network**, and clear only the resolver that has the old answer. |
| `dns-2-runs` fails | The program on dns-2 does not run now, so nobody gets an answer from it. Start it there with `dnsmasq`. |
| `dns-2-has-the-new-address` passes, `pc-2-asks-dns-2` fails | dns-2 has the new address now, but pc-2 asks another host. Choose **Reset network**, and leave the file on pc-2 as it is. |
| `dns-2-has-the-new-address` passes | dns-2 has the new address now. Something else changed on the way: choose **Reset network**, and clear only the resolver that has the old answer. |
| `pc-2-pings-www` passes | pc-2 gets through now, but dns-2 still gives the old address to every other host. Clear it there. |
| `pc-2-asks-dns-2` fails | pc-2 asks another host for names now, and gets no useful answer there. Choose **Reset network**, and leave the file on pc-2 as it is. |
| Any other result, first or second wrong check | On pc-2, run `dig www.shop.test`, and read the line *SERVER*. In the picture, which host has this address? |
| Any other result, later wrong checks | pc-2 asks 10.7.1.54, and that is dns-2. It keeps the old answer for a day, or until the program starts again. |

Done: "Lesson 8.5 done. dns-2 forgot the old address, and asked the shop's server again."

Answer (shown after three wrong checks):

> pc-2 asks dns-2, and dns-2 still has the old answer. On dns-2:
>
> ```sh
> pkill dnsmasq
> dnsmasq
> ```

Why this fix step is not the example: there are two resolvers, and the learner has to find out which one a host asks. The program has another name too, so the example's commands do nothing here.

### Decisions for 8.5

1. **The title.** "An answer that is out of date" is the answer to the question.
2. **A whole day.** With a short time, the old answer would be gone before a slow reader has finished. The number also shows why such a change can take so long.
3. **No web server runs on old and new.** The lesson is about the address, and nothing asks for a page.
4. **The other TTL.** The plan asks for a clear line between the two meanings. A small table does it, after the run.
5. **A restart, and not a command that clears one name.** Every program has a command of its own for that. Stop and start works for all of them, and the learner knows it already.

---

## Chapter 8 task: Bring up a small network

### The network (scenario `dhcp-dns-task`, fault `not-set-up`)

```text
pc-1 ──┐
pc-2 ──┼── net1 ──── r1 ──── net3 ──── web
server ┘          10.7.1.1  10.7.3.1   10.7.3.10
10.7.1.2
```

Picture: yes. It has every address that the task needs.

> A new office. Its server will give the addresses, and it will answer questions about names. Nothing runs there yet, and the two pcs have no address.

The terminal starts on the server. The task has two parts.

**Part 1: addresses and a name**

> On the server, the file `/etc/dnsmasq.d/office.conf` has gaps, written in capitals:
>
> ```text
> dhcp-range=FIRST,LAST,1h
> dhcp-option=option:router,GATEWAY
> dhcp-option=option:dns-server,RESOLVER
> host-record=www.shop.test,WEB
> local=/shop.test/
> ```
>
> The line with *host-record* gives a name its address. The last line says that this server knows all names that end in shop.test, and need not ask anybody else for them.
>
> Fill each gap with an address:
>
> - The pcs get addresses from 10.7.1.100 to 10.7.1.199.
> - The others you find in the picture. www.shop.test is the name of web.
>
> **Done when:** both pcs have an address from this server, and `ping -c 1 www.shop.test` gets a reply on both.
>
> Where to look: filling a gap works like changing an address in a file, in 8.2. Starting the server and asking for an address are in 8.1.

| Check | Must |
|---|---|
| `pc-1-has-a-lease`, `pc-2-has-a-lease` | pass: from 10.7.1.100 to 10.7.1.199, and *dynamic* |
| `pc-1-pings-www`, `pc-2-pings-www` | pass |
| `server-knows-www`, `file-has-the-range` | pass |
| `pc-1-uses-r1`, `pc-2-uses-r1`, `pc-1-asks-the-server`, `pc-2-asks-the-server`, `file-has-no-gaps`, `file-names-r1`, `file-names-the-server`, `server-runs`, `web-replies` | not needed to pass; they only choose a hint |

Hints. PC stands for the first of the two pcs that fits:

| Result | Hint |
|---|---|
| `web-replies` fails | The server gets no reply from web any more, and at first it did. Choose **Reset network**, and change only the server's file and the pcs. |
| `file-has-no-gaps` fails | There is still a gap in the server's file. Look for the words in capitals with `cat /etc/dnsmasq.d/office.conf`. To fill one, put its word in place of OLD, and an address in place of NEW. |
| `file-has-the-range` fails | The range in the first line is not from 10.7.1.100 to 10.7.1.199. The order is: the first address, a comma, the last address. |
| `file-names-r1` fails | The line with *router* does not have the address of the router. A gateway is the host that joins net1 to the other network, and it has an address on net1. To change only this line, begin OLD and NEW with the word before the address, and its comma: `router,`. |
| `file-names-the-server` fails | The line with *dns-server* does not have the right address. Which host in this office answers questions about names? To change only this line, begin OLD and NEW with the word before the address, and its comma: `server,`. |
| `server-runs` fails | The program does not run on the server. Start it there with `dnsmasq`. If it prints an error, it names the line of the file that it cannot read. |
| `server-knows-www` fails | The server does not give the address of web for www.shop.test. If the line *host-record* in the file is right, the program still has the old one: stop it with `pkill dnsmasq`, and start it again. |
| PC has no lease | PC has no address from 10.7.1.100 to 10.7.1.199 yet. If you changed the file while the program was running, stop the program and start it again. Then ask on PC, with `dhclient -v eth0`. |
| PC does not use r1, or does not ask the server | The file is right, but PC still has what it was told before. On the server, stop the program and start it again. Then give the address back on PC with `dhclient -r eth0`, and ask again. |
| Any other result | Everything in the file is right. Something else changed on the way: choose **Reset network**, and do the same steps once more. |

Passed: "Right. Part 1 is done. Every host that joins this office now gets an address, the gateway, and a server for names."

Answer (shown after three wrong checks):

> On the server, fill the gaps and start the program:
>
> ```sh
> sed -i s/FIRST/10.7.1.100/ /etc/dnsmasq.d/office.conf
> sed -i s/LAST/10.7.1.199/ /etc/dnsmasq.d/office.conf
> sed -i s/GATEWAY/10.7.1.1/ /etc/dnsmasq.d/office.conf
> sed -i s/RESOLVER/10.7.1.2/ /etc/dnsmasq.d/office.conf
> sed -i s/WEB/10.7.3.10/ /etc/dnsmasq.d/office.conf
> dnsmasq
> ```
>
> Then, on each pc:
>
> ```sh
> dhclient -v eth0
> ```

**Part 2: find an option in the manual**

> Sometimes you have an address, for example from a log, and want to know which name belongs to it. dig can ask that way round too.
>
> **Which option?** Type it as the manual writes it.
>
> The answer is in the manual page for dig. Search it for `addresses to names`, or look through the options:
>
> ```sh
> man dig
> ```

The learner types the option. The page takes `-x`, also as a capital, in quotation marks, with the dashes that phones make, and in a whole command.
A list of several options is not taken.

| Typed | Reply |
|---|---|
| `-x` with other words around it | Almost. The right option is in there. Type it alone. |
| `x`, `--x`, `- x`, dash x, minus x | Almost. The manual writes it with one dash in front, and no space. |
| `+trace` | Not this one. It shows the way from the top to a name. Look for the option that takes an address. |
| `-t`, `-q`, `ptr`, `-t ptr` | Close, but there is a shorter way. Look for the option that takes an address, and does the rest by itself. |
| `-b`, `-4`, `-p` | Not this one. It is about how dig sends its question. Look for the option that takes an address to ask about. |
| `@` | Not this one. It names the server that dig asks. Look for the option that takes the address you want a name for. |
| Anything else | Not this one. In the manual, look for the words *reverse lookups*. |

Right: "**Right: -x.** When part 1 is done, run this on pc-1:", with `dig -x 10.7.3.10` in a block. "The answer is the name. The address stands in the question backwards, with *in-addr.arpa* behind it, because names are read from the end. *PTR* is the kind of record that has a name in it."

Answer (shown after three wrong tries): "The option is `-x`."

Done: "Chapter 8 done. You brought up an office where every host gets its address by itself, and finds others by their names."

### Decisions for the task

1. **Gaps to fill, not an empty file.** The page's terminal has no editor. The gaps leave every decision to the learner: which address is the gateway, and who answers for names.
2. **No wrong values.** Two of the addresses differ only in the last digit, and a `sed` that mends one of them could spoil the other. A gap has a word of its own.
3. **`-x`, and not something from the manual of dnsmasq.** The project "A home router from nothing" asks for dnsmasq's fixed address, and a search in its long page is work enough there.
4. **Part 2 says *in the manual, look for the words reverse lookups*** only after a wrong try. The words are the manual's own.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `dhclient -v INTERFACE` | Asks for an address by DHCP, and prints each message. | `man dhclient` | [dhclient(8)](https://manpages.debian.org/bookworm/isc-dhcp-client/dhclient.8.en.html) |
| `dhclient -r INTERFACE` | Gives the address back. | `man dhclient` | the same page |
| `dnsmasq` | Starts the server for DHCP and names. It reads its settings when it starts. | `man dnsmasq` | [dnsmasq(8)](https://manpages.debian.org/bookworm/dnsmasq-base/dnsmasq.8.en.html) |
| `dig NAME` | Asks for the address of a name. | `man dig` | [dig(1)](https://manpages.debian.org/bookworm/bind9-dnsutils/dig.1.en.html) |
| `dig @SERVER NAME` | Asks the server that you name. | `man dig` | the same page |
| `dig +trace NAME` | Goes the whole way, from the server at the top. | `man dig` | the same page |
| `/etc/resolv.conf` | The file that names the resolver of a host. | `man resolv.conf` | [resolv.conf(5)](https://manpages.debian.org/bookworm/manpages/resolv.conf.5.en.html) |
| `unbound` | Starts the other server for names. | `man unbound` | [unbound(8)](https://manpages.debian.org/bookworm/unbound/unbound.8.en.html) |

Five pages are new in the course's set: dhclient(8), dnsmasq(8), dig(1), resolv.conf(5) and unbound(8). In 8.1 the panel does not say to whom the first message goes, in 8.2 not what comes with an address, in 8.3 not who the resolver is, in 8.4 not what
the server at the top answers, and in 8.5 not that answers are kept. In the task it does not name the option.

---

## The pages

`site/lessons/8-1/` to `8-5/` and `8-task/`, with `site/chapters/dhcp-dns/`. They follow the text above. Every network of the chapter is built in the page; the saved machine starts with chapter 1's.
In the quoted outputs the pages have one space where dig prints tabs, so that a line fits on a phone.
In 8.1 the page takes the pc's address and its list of leases away before each run, so that all four messages come every time.

`tests/chapter8-browser.cjs` does each lesson from the guess to the done mark in Chromium, with the real hosts. On each network to fix it first runs commands that only look, and the first Check still fails. It runs each example again after Try it,
types right and wrong options in the task, and checks that the page does not show the option before the learner has found it.

---

## New programs in the guest

This is the first chapter that needs programs that the guest did not have. All come from Debian 12, unchanged.

| Program | Package | Licence | Why this one |
|---|---|---|---|
| `dnsmasq` | dnsmasq-base 2.90-4~deb12u2 | GPL-2 or GPL-3 | DHCP, names, and a resolver that keeps answers, in one small program. The project "A home router from nothing" needs it as well |
| `unbound` | unbound 1.17.1-2+deb12u4 | BSD-3-Clause | A resolver that starts at the top. It also answers from a list of its own with the last word, so no third server is needed |
| `dig` | bind9-dnsutils 1:9.18.49-1~deb12u3 | MPL-2.0 | The plan names it, and it is what people use |
| `dhclient` | isc-dhcp-client 4.4.3-P1-2 | MPL-2.0 | See 8.1, decision 2 |
| `run-parts` | debianutils | GPL-2 and others | Debian's `dhclient-script` calls it with an option that busybox does not have |

- **Memory.** The guest's files are in its memory. The four programs and the 27 libraries that only they need have 26 MB, so they are in a compressed image of 10 MB, `/sw.img`, which
  the guest mounts when it starts. The kernel can drop pages of it, which it cannot do with the other files.
- **A library left out.** dig needs libxml2, libxml2 needs ICU, and ICU's data library has 31 MB of tables. Nothing here reads them. In its place the guest has an empty library that the build makes, with the one name that ICU looks for.
- **Size.** The initramfs grew from 11 to 21 MB. `lab.bin.gz` grew from 25 to 35 MB.
- **Licences.** `site/lessons/machine/LICENCES-guest.txt` has the copyright file of every package in the guest, and the licence texts. The build writes it.
- **Settings.** What is the same in every lab stands in `spike/v86/guest/etc/`: dnsmasq does not test an address with a ping first, which takes three seconds, and hands addresses out in order; Unbound has
  small caches and no signatures. Each scenario adds a host's own file.
- **In the guest.** The file `nsswitch.conf` now says that names come from `/etc/hosts` and then from DNS. `/var/run` is a link to `/run`, as in Debian, so that each host has its own process numbers. The root file system is a ramfs, because a
  tmpfs may take only half of the memory (`rootfstype=ramfs`).

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), built with
`spike/v86/guest/build-min.sh` and with the scenarios compiled by `course-and-lab-shared/platform/scenario`. This runs every
command below and compares the result:

```sh
node bench/first-network.mjs --steps ./dhcp-dns-steps.mjs
```

Each of its 245 steps says what it expects, and each gave it. Each section had a guest of its own. The outputs quoted in the lessons come from these runs or an earlier
one of the same commands in the same guest. Hardware addresses, message numbers, times and the seconds left change from run to run.

**The example is not the answer (issue #20).** For 8.1 to 8.5, the steps file runs the example's commands and the Try it commands on
the hosts of the network to fix, and then the checks. The network was still broken each time. In 8.1 these commands take away and give back addresses, so there the
file checks only that pc-2 has none.

- **8.1** The four messages, `dynamic` and `valid_lft`. A second `dhclient -v` without `-r` prints only DHCPREQUEST and DHCPACK, so the page gives the address back before the example runs. With no server: DHCPDISCOVER two or three times, and then `No DHCPOFFERS received`,
  after about 11 seconds. Accepted: `dnsmasq` on r2. Refused: an address typed on pc-2; the server started, and nobody asked again. On r1, a second `dnsmasq` prints `Address already in use`.
- **8.2** `ip route` as quoted. Without its *router* line, dnsmasq names itself as the gateway. In the network to fix, ping prints nothing but its first line and the statistics. Accepted: the file, the restart, and both pcs asking again. Refused: `ip route replace` on both pcs; the file without the restart;
  one pc only; forwarding on the server, so that the packets take a detour. A pc that asks again without `-r` keeps the old gateway.
- **8.3** dig's output, `NXDOMAIN`, and ping with a name. A line in `/etc/hosts` changes what ping uses, and not what dig prints. Accepted: the right address in the file; a second line with the right address below the wrong one. Refused: the example's address; an address without the word *nameserver*; a line in `/etc/hosts`.
- **8.4** top's answer, `+trace`, and the flags of the three servers. In the network to fix, the resolver says `SERVFAIL`, and old says `REFUSED`. Accepted: the new address in the list, and a restart. Refused: shop as the pc's resolver; the list without a restart; top stopped.
- **8.5** The old address with fewer seconds each time, the new one from shop, and the new one after `unbound` was restarted. Accepted: `dnsmasq` restarted on dns-2. Refused: dns-1 or shop restarted; dns-1 as pc-2's resolver; dns-2 stopped.
- **Task** dnsmasq names the line that it cannot read, for as long as an address is missing in the first three lines. Accepted: all five gaps filled, and both pcs asking. Refused: nobody asked yet; one pc only; gateway and resolver the wrong way round;
  the gap WEB left, or filled with r1's address. `dig -x 10.7.3.10` prints www.shop.test.

**Memory.** With the largest network of the chapter up (8.4: seven programs for names on five hosts), `free` shows 21 of 95 MB available. The networks take 6 to 14 seconds to build on this computer, as long as those of chapters 4 and 6.

**The manual pages.** dig(1) says that `-x` "sets simplified reverse lookups, for mapping addresses to names".

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org: this session's network does not allow that host.
- How long other DHCP clients wait, and that home routers often run dnsmasq, are common knowledge, not measurements.
- Nothing was run on a real phone. No learner has tried the text.
