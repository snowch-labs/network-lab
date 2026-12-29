# Chapter 12: Ports and UDP

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 10](firewalls.md). The networks are scenarios in the shared format, in `scenarios/ports-*` and `scenarios/udp-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** loopback and 127.0.0.1 (1.3), reading a manual page (2.1), tcpdump, its options `-n` and `-c`, and its output (2.2, 2.4), ICMP messages and *Destination Port Unreachable* (7.1), `cat`, `sed -i` and `pkill` (8.2),
`dig`, `dnsmasq` and `echo LINE > FILE` (8.3), `dig @SERVER NAME` (8.4), `wget -qO - ADDRESS`, ports in one paragraph, `Connection refused` and `Connection timed out` (9.3), `tcpdump -i any` (9.2), `tcpdump -q` (9.3), `nft list ruleset`, `nft add rule` with `dport`, and `hook forward` (10.1),
`nft flush chain` (9.1), *policy drop* and the state of a conversation (10.3, 10.4).

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 12.1 Two programs on one host | Yes, 3 choices | The words in a message, or the address alone, decide which program gets it | A thermometer sends to the port of another program |
| 12.2 Who is listening? | Yes, 3 choices | A program that runs on a host waits at every address of the host, also at 127.0.0.1 | A name server waits only at 127.0.0.1 |
| 12.3 An alarm for the guard | Yes, 3 choices | Whoever sends a message hears when it did not arrive | A firewall lets in TCP for the port, and the messages are UDP |
| 12.4 Two tills on one line | Yes, 3 choices | A filter for a port shows only what goes to this port | One of three tills sends to a port that nobody knows |
| Chapter 12 task | No (checked task) | — | A gate that a message from the office should open |

Commands this chapter teaches, in order: `echo TEXT | nc -u -w 1 ADDRESS PORT` and `tcpdump -n udp` (12.1), `ss -lun`, `ss -lunp`, `ss -ltn` and `dig +short` (12.2), `nft add rule ip TABLE CHAIN udp dport PORT accept` (12.3), and tcpdump's filter words `host`, `port`, `src`, `dst`, `and`, `or` and `not` (12.4).
New words: **port** in full, **UDP** (12.1), **to listen** (12.2), **filter** (12.4). New messages: `communications error to ADDRESS#53: connection refused`, and the same with `timed out`, of dig (12.2, 12.3), and `udp port N unreachable` of tcpdump (12.2). The word of the task's manual question is `portrange`.

Each lesson's idea in one sentence:

- **12.1** An address leads to a host, and a port to one program on it.
- **12.2** A program waits at an address and a port, and gets only what comes to both.
- **12.3** UDP sends a message and forgets it, so silence says nothing.
- **12.4** A filter picks packets by their addresses and ports, in both directions unless you say which one.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

**The page runs one command at a time.** Nobody can wait for a message on one host and send it from another. So the networks bring the programs that listen. Each writes what it gets into a file under `/srv`, and some send an answer.

---

## 12.1 Two programs on one host

### The example network (scenario `ports-two-programs`, no fault)

```text
pc ──── lan ──── cafe
10.0.1.10        10.0.1.80
                 kitchen waits at port 5001
                 bar waits at port 5002
```

Picture: yes. It has the two programs with their ports.

Text before the choices:

> cafe is one computer with two programs, *kitchen* and *bar*. Each waits for orders at a port of its own, writes them down, and answers.
>
> nc sends a line of text to another host. Here echo prints the text, and the sign `|` hands it to nc. At the end stand the address and the port.
>
> The pc sends an order for soup.

The command, on the pc:

```sh
echo soup for the kitchen | nc -u -w 1 10.0.1.80 5002
```

### Prediction

**What does nc print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `Kitchen: I have it.` | "The message says who it is for." |
| B (answer) | `Bar: I have it.` | — |
| C | `Kitchen: I have it.` and `Bar: I have it.` | "Both programs are at this address, so both get it." |

Feedback after the run:

- **A:** Not right. The network does not read the text of a message. It looks at the address and the port, and port 5002 belongs to the bar.
- **B:** Right. The address leads to the host, and the port to one program on it. Port 5002 belongs to the bar, whatever the text says.
- **C:** Not right. The address leads to the host. Then the port decides which program gets the message, and port 5002 belongs to the bar alone.
- **No guess:** Answer: B. The address leads to the host, and the port to one program on it. Port 5002 belongs to the bar, whatever the text says.

### What happened

Output (verified):

```text
Bar: I have it.
```

> **An address finds the host. A port finds the program.** A **port** is a number from 1 to 65535. A program asks its host for one, and from then on it gets what comes to this number.
>
> **There are two ports in every message.** This is what tcpdump on cafe shows:
>
> ```text
> IP 10.0.1.10.43806 > 10.0.1.80.5002: UDP, length 21
> IP 10.0.1.80.5002 > 10.0.1.10.43806: UDP, length 16
> ```
>
> The last number of each address is the port. The order goes to port 5002. It comes from port 43806, which Linux on the pc has just picked for nc. The bar sends its answer there, so the answer finds nc, and not another program on the pc. The next time the pc picks another number.
>
> *length 21* is the size of the text in bytes, with the end of the line.
>
> **UDP is the simplest way to send a message.** It puts the two ports in front of the text, and sends that as one packet. TCP, which wget uses, opens a connection first: that is chapter 13. The two count their ports separately. Port 5002 of UDP and port 5002 of TCP are two different doors.
>
> **Well-known services have fixed ports,** so that everybody knows where to ask:
>
> | Port | Service | |
> |---|---|---|
> | 53 | Names (8.3) | UDP and TCP |
> | 67 and 68 | DHCP: the server and the host that asks (8.1) | UDP |
> | 80 and 443 | Web pages, and web pages over HTTPS (chapter 16) | Mostly TCP |
> | 22 | SSH, a terminal on another host | TCP |
> | 123 | NTP, the right time | UDP |
>
> On Linux, only root may wait at a port below 1024. The ports that Linux picks for senders are from 32768 to 60999.
>
> Watch for: the text of a message can say anything. A program that gets a message for another one may write it down all the same, and nobody hears of the mistake.
>
> Remember: an address leads to a host, and a port to one program on it.

> **What do the parts of the command mean?** (closed on the page)
>
> | Part | Meaning |
> |---|---|
> | `echo` | Prints the words after it. |
> | `\|` | Gives what the command on the left prints to the command on the right. |
> | `nc` | Short for netcat. Sends what it is given to a host and a port, and prints what comes back. |
> | `-u` | Use UDP. Without it, nc uses TCP. |
> | `-w 1` | End when nothing has happened for one second. Without it, nc would go on waiting. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On cafe, look at what the bar has written down. The first number is the time, and then comes the sender:
>
>    ```sh
>    cat /srv/bar.txt
>    ```
>
> 2. On the pc, order again, this time from the kitchen:
>
>    ```sh
>    echo soup | nc -u -w 1 10.0.1.80 5001
>    ```
>
> 3. On the pc, ask for a web page at port 5002. wget uses TCP. Does the bar answer?
>
>    ```sh
>    wget -qO - 10.0.1.80:5002
>    ```

For the reviewer: 1 prints a line like *06:58:45 10.0.1.10: soup for the kitchen*. 2 prints *Kitchen: I have it.* 3 prints *Connection refused*, because nobody waits at port 5002 of TCP.

### Fix the network and check it (scenario `ports-wrong-program`, fault `wrong-port`)

```text
thermometer  10.7.1.20 ──┐
door         10.7.1.30 ──┼── lan
server       10.7.1.80 ──┘
             climate waits at port 6001
             doors waits at port 6002
```

> A greenhouse. The thermometer sends the temperature to the server every few seconds, and the door says whether it is closed. On the server, the program *climate* writes the temperatures into `/srv/climate.txt`, and *doors* writes what the doors say into `/srv/doors.txt`.
>
> Now no temperature gets into its file any more.
>
> **Should work:** the program *climate* gets the temperatures, and *doors* still gets the messages of the door.
>
> 1. On the server, watch four messages. Which host sends to which port?
>
>    ```sh
>    tcpdump -n -c 4 udp
>    ```
>
> 2. On the thermometer, look at its file:
>
>    ```sh
>    cat /etc/sensor/thermometer.conf
>    ```
>
> 3. Put the right port there. The thermometer reads the file before each message, so you need not start anything again:
>
>    ```text
>    sed -i s/OLD/NEW/ FILE
>    ```
>
> Then choose **Check**. It waits for a new temperature, so it can take a few seconds.

The terminal starts on the server.

| Check | Must |
|---|---|
| `climate-gets-temperatures` | pass |
| `doors-gets-the-door`, `both-programs-wait` | pass (they were right) |
| `thermometer-sends-to-6002`, `thermometer-sends-to-6001` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `both-programs-wait` fails | One of the two programs does not wait at its port on the server any more. Choose **Reset network**, and change only the file of the thermometer. |
| `doors-gets-the-door` fails | The messages of the door do not come to the program *doors* any more, and at first they did. Choose **Reset network**, and change only the file of the thermometer. |
| `thermometer-sends-to-6002` passes, first or second wrong check | tcpdump on the server shows two senders, and both send to the same port. Which program waits there? The picture has the ports. |
| The same, later wrong checks | The thermometer, 10.7.1.20, sends to port 6002, where *doors* waits. Its file has to name the port of *climate*. |
| `thermometer-sends-to-6001` fails | The file of the thermometer names neither of the two ports now. It needs one line, with *port=* and the number of the port where *climate* waits. If the file is lost, choose **Reset network**. |
| Any other result | The file is right, but no new temperature has come yet. Wait a few seconds, and choose **Check** again. If it stays so, choose **Reset network**, and change only the port. |

Done: "Lesson 12.1 done. Each program gets the messages that are meant for it."

Answer (shown after three wrong checks):

> The thermometer sent its messages to the port of the program *doors*. On the thermometer:
>
> ```sh
> sed -i s/6002/6001/ /etc/sensor/thermometer.conf
> ```

Why this fix step is not the example: the learner reads the port out of tcpdump's output, and changes a sender that is already running. Sending a message by hand mends nothing.

### Decisions for 12.1

1. **The title.** "Ports name programs" is the answer. The new title says what the picture shows.
2. **The text of the message names the wrong program.** With a neutral text, everybody would read the answer from the picture. What surprises people is that nobody on the way reads the text.
3. **The wrong port is one where a program waits.** A message to an empty port shows nothing at all, and 12.3 is about that. Here the learner finds the temperatures in the wrong file.
4. **Both ports in full, here.** 7.1, 8.1, 8.3, 9.3 and 10.3 point to this chapter.
5. **`nc` and the sign `|`** are explained in one sentence before the guess, and part by part in a closed list after the run.

---

## 12.2 Who is listening?

### The example network (scenario `ports-one-address`, no fault)

```text
pc ──── lan ──── ns
10.0.1.10        10.0.1.53
```

Picture: yes. It has the address of ns.

Text before the choices:

> ns is a name server. The pc asks it for names, and gets its answers. A program that waits at a port is said to **listen** there. ss shows which ones do. On ns, *ss -lun* prints this:
>
> ```text
> State  Recv-Q Send-Q Local Address:Port Peer Address:Port Process
> UNCONN 0      0          10.0.1.53:53        0.0.0.0:*
> ```
>
> The first address in the line that begins with *UNCONN* is the *Local Address:Port*. There the program listens. The number after the colon is the port: 53, for questions about names.
>
> Somebody on ns itself asks for a name, at 127.0.0.1. With `+short`, dig prints only the answer.

The command, on ns:

```sh
dig +short @127.0.0.1 www.shop.test
```

### Prediction

**What does dig print first?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `10.0.1.80` | "127.0.0.1 is the host itself, and the program runs on it." |
| B | `;; communications error to 127.0.0.1#53: timed out` | "Where nobody listens, there is only silence." |
| C (answer) | `;; communications error to 127.0.0.1#53: connection refused` | — |

Feedback after the run:

- **A:** Not right. The name server listens at 10.0.1.53, port 53. The question goes to 127.0.0.1, port 53. Nobody listens there, although it is the same host.
- **B:** Not right. Nobody listens at 127.0.0.1, port 53, that is so. But the host is there, and it says at once that nobody takes the message.
- **C:** Right. The name server listens at 10.0.1.53, and nobody listens at 127.0.0.1, although it is the same host. So the host says no at once.
- **No guess:** Answer: C. The name server listens at 10.0.1.53, and nobody listens at 127.0.0.1, although it is the same host. So the host says no at once.

### What happened

Output (verified):

```text
;; communications error to 127.0.0.1#53: connection refused
;; communications error to 127.0.0.1#53: connection refused
;; communications error to 127.0.0.1#53: connection refused
;; no servers could be reached
```

> **A program listens at an address and a port.** It gets only what comes to both. A host has several addresses: 127.0.0.1 for itself (1.3), and one on each of its networks. A program chooses:
>
> | Local Address | The program gets |
> |---|---|
> | `10.0.1.53:53` | What comes to this address of the host |
> | `127.0.0.1:53` | Only what the host sends to itself |
> | `0.0.0.0:53` | What comes to any IPv4 address of the host |
> | `*:80` | What comes to any address of the host, IPv4 or IPv6 |
>
> **Who said no?** The host itself did. When a UDP message comes to a port where nobody listens, the host sends the ICMP message *Destination Port Unreachable* back (7.1). dig calls that *connection refused*, although UDP has no connections. It asks three times before it gives up. tcpdump on ns shows this one when the pc asks at port 5353, where nobody listens:
>
> ```text
> IP 10.0.1.53 > 10.0.1.10: ICMP 10.0.1.53 udp port 5353 unreachable, length 90
> ```
>
> **To see which programs listen.** Four letters stand together in one option:
>
> ```sh
> ss -lunp
> ```
>
> | Letter | Meaning |
> |---|---|
> | `l` | Only programs that listen |
> | `u` | UDP. For TCP, write `t` |
> | `n` | Numbers, and no names for ports |
> | `p` | The program, at the end of each line |
>
> **When a service does not answer,** look on its host first. If ss does not show the port, the program does not run, or listens somewhere else. If ss shows 127.0.0.1, no other host can reach it, whatever the firewall says.
>
> Watch for: 127.0.0.1 can be right. A database that only programs on its own host use should listen there and nowhere else.
>
> Remember: a program gets only what comes to the address and the port where it listens.

> **What do the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `UNCONN` | Not connected: the program takes messages from everybody. With TCP the word is *LISTEN*. Chapter 13 has the other states. |
> | `Recv-Q` | Bytes that have arrived, and that the program has not read yet. |
> | `Send-Q` | For UDP, bytes that the program has sent, and that still wait on this host. For a TCP program that listens, this is another number: how many new connections may wait until the program takes them. |
> | `Peer Address:Port` | The other side. `0.0.0.0:*` means any address and any port. |
> | `Process` | The program, when you ask for it with `p`. Otherwise this column is empty. |
> | `users:(("dnsmasq",pid=24,fd=4))` | The name of the program, its number on this host, and the number that the program itself uses for this port. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, ask ns at the address where it listens:
>
>    ```sh
>    dig +short @10.0.1.53 www.shop.test
>    ```
>
> 2. On ns, see which program listens:
>
>    ```sh
>    ss -lunp
>    ```
>
> 3. On ns, look at TCP too. What else runs here, and does it answer at 127.0.0.1?
>
>    ```sh
>    ss -ltn
>    ```
>
>    ```sh
>    wget -qO - 127.0.0.1
>    ```

For the reviewer: 1 prints *10.0.1.80*. 2 names *dnsmasq*. In 3, a web server listens at `*:80`, and wget prints *This is ns.* The column *Send-Q* has a number there, such as 9 or 32: the closed list says what it is.

### Fix the network and check it (scenario `ports-only-itself`, fault `only-itself`)

```text
ns   10.7.1.53 ──┐
pc   10.7.1.10 ──┼── office
web  10.7.1.80 ──┘
```

> An office has a new name server, ns. Whoever set it up tried it on ns itself, at 127.0.0.1, and it worked. But when the pc asks, dig says *connection refused*.
>
> **Should work:** on the pc, `dig +short @10.7.1.53 www.office.test` prints 10.7.1.80. On ns, `dig +short @127.0.0.1 www.office.test` still prints it too.
>
> 1. On ns, see where the program listens:
>
>    ```sh
>    ss -lunp
>    ```
>
> 2. Look at its file. The line with *listen-address* has the addresses where dnsmasq should listen, with commas between them:
>
>    ```sh
>    cat /etc/dnsmasq.d/office.conf
>    ```
>
> 3. Change this line, stop the program, and start it again:
>
>    ```text
>    sed -i s/OLD/NEW/ FILE
>    pkill dnsmasq
>    dnsmasq
>    ```
>
> Then choose **Check**.

The terminal starts on ns.

| Check | Must |
|---|---|
| `pc-gets-the-address` | pass |
| `ns-gets-the-address`, `dnsmasq-runs`, `file-has-the-name` | pass (they were right) |
| `file-has-the-office`, `file-has-itself` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `file-has-the-name` fails | The file has no address for www.office.test any more, and at first it had. Choose **Reset network**, and change only the line with *listen-address*. |
| `dnsmasq-runs` fails | The name server does not run on ns. Start it with `dnsmasq`. If it does not start, it says why: often the file has an address that ns does not have. |
| `pc-gets-the-address` or `ns-gets-the-address` fails, `file-has-the-office` and `file-has-itself` pass | The file is right now, but the program still has the old settings. Stop it with `pkill dnsmasq`, and start it again. |
| `ns-gets-the-address` fails, `pc-gets-the-address` passes | The pc gets the address now, and ns itself does not. It asks at 127.0.0.1, and nobody listens there any more, as in the example. The line can have two addresses. |
| `file-has-the-office` fails, first or second wrong check | On ns, look at the first address in the line of *dnsmasq* that ss prints. The pc asks at 10.7.1.53. Does anybody listen there? |
| The same, later wrong checks | The program listens only at 127.0.0.1, so nobody but ns can ask. The line with *listen-address* needs the address of ns in the office as well: 127.0.0.1, a comma, and 10.7.1.53. |
| Any other result | The file has the address in the office, and 127.0.0.1 is missing there. It needs both, with a comma between them. Then stop the program, and start it again. |

Done: "Lesson 12.2 done. The office can ask the name server now, and ns still can too."

Answer (shown after three wrong checks):

> The program listened only at 127.0.0.1, where no other host can reach it. If you have changed the file already, choose **Reset network** first. On ns:
>
> ```sh
> sed -i s/127.0.0.1/127.0.0.1,10.7.1.53/ /etc/dnsmasq.d/office.conf
> pkill dnsmasq
> dnsmasq
> ```

Why this fix step is not the example: here it is the other way round. The host reaches its own program, and the others do not. Whoever puts the example's address in place of 127.0.0.1 makes the example's fault.

### Decisions for 12.2

1. **The title stays.** It asks the question, and does not answer it.
2. **The example is the mirror of the plan's fault.** That 127.0.0.1 is the host itself was taught in 1.3, so many expect that every program on the host can be reached there.
3. **A real name server** in place of a program made for the lesson. Name servers have this very setting, and several listen only at 127.0.0.1 when they are new. dig also says something when nobody listens, and nc does not.
4. **Both addresses have to work** in the fix step. So the learner needs what the example showed, and thinks about each address.
5. **`0.0.0.0` is accepted,** and so is a file without the line: ns then listens at every address.
6. **ss without its empty columns.** The text before the guess shows ss's table with fewer spaces. On the page a long line wraps, so the text speaks of the first address in the line, and not of a column.

---

## 12.3 An alarm for the guard

### The example network (scenario `udp-through-a-firewall`, no fault)

```text
shop ──── street ──── r1 ──── station ──── guard
10.0.1.10       10.0.1.1  10.0.2.1        10.0.2.80
                                          alarm listens at port 5001
```

Picture: yes. It shows that r1 stands between the two.

Text before the choices:

> When something is wrong, the shop sends a message to the guard. There the program *alarm* listens at port 5001 and writes the messages down.
>
> r1 has a firewall. Somebody has added a rule to its list for packets that it passes on:
>
> ```text
> udp dport 5001 drop
> ```
>
> The shop sends an alarm.

The command, on the shop:

```sh
echo fire | nc -u -w 1 10.0.2.80 5001
```

### Prediction

**What does the shop see?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | An error: `Connection timed out` | "The packet is dropped, as with wget in chapter 9, so nc says so after a while." |
| B | An error: `Connection refused` | "Somebody tells the sender that the message was not delivered." |
| C (answer) | Nothing. nc ends without a word | — |

Feedback after the run:

- **A:** Not right. wget waits for an answer, and complains when none comes. nc with UDP only sends. r1 drops the message in silence, so there is nothing to print.
- **B:** Not right. r1 drops the message, and *drop* is silent. UDP does not ask whether a message has arrived. So nobody tells nc.
- **C:** Right. r1 drops the message in silence, and UDP does not ask whether it has arrived. So the shop believes that all is well.
- **No guess:** Answer: C. r1 drops the message in silence, and UDP does not ask whether it has arrived. So the shop believes that all is well.

### What happened

Output (verified): none.

> **nc prints the same when the alarm arrives: nothing.** The program *alarm* writes messages down and does not answer. So the shop cannot tell the two cases apart.
>
> **UDP sends a message and forgets it.** It does not ask whether the message has arrived, and it does not send it again. The message can be lost in many places: at a firewall, for example, or on a link with too much to do.
>
> **And when nobody listens?** Then the guard does send the message *Destination Port Unreachable* back, as in 12.2. dig prints it, and nc does not. So nc is silent in this case too.
>
> **To find out, look at the other end.** On the guard, the file `/srv/alarm.txt` is still empty. On r1, tcpdump on all interfaces shows the message coming in, and no line for eth1:
>
> ```text
> eth0  In  IP 10.0.1.10.48552 > 10.0.2.80.5001: UDP, length 5
> ```
>
> **A program that has to know asks for an answer.** dig does that. It waits five seconds for an answer, and asks three times in all. If r1 dropped questions about names too, dig would print this after each try:
>
> ```text
> ;; communications error to 10.0.2.80#53: timed out
> ```
>
> **Why use UDP at all?** It is quick. One packet asks, and one answers, with nothing to set up before. That suits questions about names. It also suits calls and games, where a word that comes a second late is of no use to anybody. When every byte has to arrive, programs use TCP, which looks after that itself: chapters 13 and 14.
>
> Watch for: with UDP, *no error* does not mean *it works*. An alarm that nobody answers has to be tried out from time to time.
>
> Remember: UDP sends a message and forgets it, so silence says nothing.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On r1, empty the list. Then send the alarm again from the shop. Does the shop see a difference?
>
>    ```sh
>    nft flush chain ip guard passing
>    ```
>
>    ```sh
>    echo fire | nc -u -w 1 10.0.2.80 5001
>    ```
>
> 2. On the guard, see what has arrived:
>
>    ```sh
>    cat /srv/alarm.txt
>    ```
>
> 3. On the guard, stop the program. Send the alarm once more from the shop. Does nc say now that nobody listens?
>
>    ```sh
>    pkill alarm
>    ```

For the reviewer: nc prints nothing each time. After 1, the file has one line, *10.0.1.10: fire* with the time in front. After 3 it has no more than that.

### Fix the network and check it (scenario `udp-wrong-rule`, fault `tcp-in-place-of-udp`)

```text
freezer ──── bakery ──── r1 ──── line ──── r2 ──── office ──── logger
10.7.1.20         10.7.1.1  10.7.2.1  10.7.2.2  10.7.3.1       10.7.3.80
                                                readings listens at port 6001
                                                setup listens at port 6002
```

> A bakery. The freezer sends its temperature every few seconds to the logger in the office. Since both routers have a firewall, nothing has arrived. The freezer shows no error.
>
> The logger has a second program, *setup*, at port 6002. It is only for the office.
>
> **Should work:** the readings of the freezer come to the logger, into `/srv/readings.txt`. Nobody outside the office gets an answer from port 6002.
>
> 1. Follow the messages. On r1, and then on r2, see whether they come in, and whether they go out:
>
>    ```sh
>    tcpdump -n -i any -c 2 udp
>    ```
>
> 2. On the router where they stop, look at the list:
>
>    ```sh
>    nft list ruleset
>    ```
>
> 3. Add the missing rule:
>
>    ```text
>    nft add rule ip TABLE CHAIN RULE
>    ```
>
> Then choose **Check**. It waits for a new reading, so it can take a few seconds.

The terminal starts on r1.

| Check | Must |
|---|---|
| `readings-arrive` | pass |
| `setup-is-closed`, `setup-is-closed-to-the-freezer`, `logger-has-both-programs`, `freezer-reaches-the-logger`, `r1-is-as-it-was`, `r2-drops-the-rest` | pass (they were right) |
| `rule-for-udp` | not needed to pass; it only chooses a hint |

Hints:

| Result | Hint |
|---|---|
| `logger-has-both-programs` fails | One of the two programs does not listen on the logger any more. Choose **Reset network**, and change only the list on one router. |
| `r1-is-as-it-was` fails | The list on r1 is not as it was, and it was right: the messages went out of r1. Choose **Reset network**, and look at r2. |
| `r2-drops-the-rest` fails | r2 does not drop the rest any more. Choose **Reset network**, and add one rule to its list. |
| `freezer-reaches-the-logger` fails | Pings do not get through r2 any more, and at first they did. Choose **Reset network**, and add one rule to its list. |
| `setup-is-closed` or `setup-is-closed-to-the-freezer` fails | The program *setup* answers people outside the office now. A rule on a router lets in more than the readings. Choose **Reset network**, and add a rule that names UDP and the port of the readings. |
| `rule-for-udp` passes | r2 has a rule for this port of UDP now, but it does not let the readings through. They come in through eth0, from 10.7.1.20. Does the rule name something else, or does one above it drop them? If you do not find it, choose **Reset network**. |
| Any other result, first or second wrong check | The messages go out of r1, and come into r2. There they stop. Compare the lists of the two routers, line by line. |
| Any other result, later wrong checks | r2 accepts *tcp dport 6001*, and the readings are UDP. A rule for TCP does not fit them, although the port is the same. The rule that r2 needs stands in the list of r1. |

Done: "Lesson 12.3 done. The readings arrive, and *setup* is still only for the office."

Answer (shown after three wrong checks):

> The messages stop at r2. Its rule for port 6001 is for TCP, and the readings are UDP. On r2:
>
> ```sh
> nft add rule ip shield transit udp dport 6001 accept
> ```

Why this fix step is not the example: in the example a rule drops the message. Here no rule names it, and the policy drops it. The learner first has to find the router.

### Decisions for 12.3

1. **The title.** "UDP does not notice loss" is the answer.
2. **The firewall is in the text.** The question is not whether the message arrives, but what the sender sees. Since chapter 9 the learner has seen *Connection timed out* after a dropped packet, so A is what most expect.
3. **A rule for TCP in place of UDP.** The plan says "messages vanish at a firewall". This is a common way to make that happen, it uses that TCP and UDP count their ports separately (12.1), and 10.4 had the plain missing rule already.
4. **Two routers, and the rule on one of them is right.** So the learner can find the rule by comparing.
5. **The second program** makes "accept everything" wrong. The checks ask from the freezer and from r1, because r1's own list does not filter what r1 sends.

---

## 12.4 Two tills on one line

### The example network (scenario `ports-two-tills`, no fault)

```text
till-1  10.0.1.10 ──┐
till-2  10.0.1.20 ──┼── shop
server  10.0.1.80 ──┘
        sales listens at port 5001
```

Picture: yes. The learner matches the addresses in the choices with the hosts.

Text before the choices:

> Two tills send each sale to the program *sales* on the server, at port 5001. The program answers each of them with *ok*. Both tills also ping the server all the time.
>
> tcpdump on the server would show all of that mixed. The words at the end of this command are a **filter**: tcpdump shows only the packets that fit.

The command, on the server:

```sh
tcpdump -n -c 2 host 10.0.1.10 and port 5001
```

### Prediction

**Which two packets does tcpdump show?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `IP 10.0.1.10.56394 > 10.0.1.80.5001: UDP, length 11` and `IP 10.0.1.10.38208 > 10.0.1.80.5001: UDP, length 11` | "Port 5001 is where the packets go to, so I see only sales." |
| B | `IP 10.0.1.10.56394 > 10.0.1.80.5001: UDP, length 11` and `IP 10.0.1.20.41742 > 10.0.1.80.5001: UDP, length 10` | "It shows everything for port 5001, from both tills." |
| C (answer) | `IP 10.0.1.10.56394 > 10.0.1.80.5001: UDP, length 11` and `IP 10.0.1.80.5001 > 10.0.1.10.56394: UDP, length 3` | — |

Feedback after the run:

- **A:** Not right. The filter does not say in which direction. The answer comes from port 5001 and goes to 10.0.1.10, so it fits as well.
- **B:** Not right. *and* means that both parts have to fit. A packet of till-2 has port 5001, but not the address 10.0.1.10.
- **C:** Right. The filter does not say in which direction. So the sale fits, and the answer to it fits too.
- **No guess:** Answer: C. The filter does not say in which direction. So the sale fits, and the answer to it fits too.

### What happened

Output (verified):

```text
IP 10.0.1.10.56394 > 10.0.1.80.5001: UDP, length 11
IP 10.0.1.80.5001 > 10.0.1.10.56394: UDP, length 3
```

> **A filter has small parts.** These are the ones that you need most:
>
> | Part | Fits packets |
> |---|---|
> | `host 10.0.1.10` | from this address, or to it |
> | `port 5001` | from this port, or to it |
> | `src host 10.0.1.10` | only from this address: *source* |
> | `dst port 5001` | only to this port: *destination* |
> | `udp`, `tcp`, `icmp`, `arp` | of this kind |
>
> **Three words join them.**
>
> | Word | Example | Fits |
> |---|---|---|
> | `and` | `host 10.0.1.10 and udp` | when both parts fit |
> | `or` | `icmp or port 5001` | when at least one of them fits |
> | `not` | `not icmp` | when the part after it does not fit |
>
> **On a busy link, begin with *not*.** Look at everything for a moment. Then leave out what you know, one kind after the other, until only the strange packets are left:
>
> ```sh
> tcpdump -n -c 4 not icmp and not port 5001
> ```
>
> Here almost nothing is left, because the tills send only pings and sales. Now and then ARP asks for an address. When tcpdump shows nothing, choose **Stop**.
>
> Watch for: a filter that is too narrow hides the fault. If you look only at the port that should be used, you never see the host that uses another one.
>
> Remember: a filter for a host or a port shows both directions, unless you write *src* or *dst*.

### Try it (optional)

> The lesson is done when you mend the network in the last step. All of these are for the server.
>
> 1. Show only what goes to port 5001. Which tills do you see?
>
>    ```sh
>    tcpdump -n -c 3 dst port 5001
>    ```
>
> 2. Show what has nothing to do with sales:
>
>    ```sh
>    tcpdump -n -c 4 not port 5001
>    ```
>
> 3. Show only the sales that till-2 sends:
>
>    ```sh
>    tcpdump -n -c 2 src host 10.0.1.20 and udp
>    ```

For the reviewer: 1 shows both tills and no answers. 2 shows pings and their replies, and sometimes ARP. 3 shows two messages from 10.0.1.20 to port 5001.

### Fix the network and check it (scenario `ports-lost-till`, fault `odd-port`)

```text
till-1  10.7.1.10 ──┐
till-2  10.7.1.20 ──┤
till-3  10.7.1.30 ──┼── line
server  10.7.1.80 ──┘
        sales listens at port 6001
```

> Three flower shops, one line to the server. Each till sends its sales to the program *sales*, at port 6001. The sales of till-3 are missing: its settings have a wrong port, and nobody knows which.
>
> The shops are far away, so you have a terminal only on the server. But *sales* can listen at one more port. It reads the number from the file `/etc/sales/second-port`, a second after it has changed.
>
> There is more on this line: pings, web pages at port 80, and questions about names at port 53.
>
> **Should work:** the sales of all three tills come into `/srv/sales.txt`.
>
> 1. See how much goes on. With `-q` the lines are short:
>
>    ```sh
>    tcpdump -n -q -c 20
>    ```
>
> 2. Write a filter that leaves out what you know, or that shows only what comes from till-3. To which port does its UDP message go?
>
>    ```text
>    tcpdump -n -q -c 3 FILTER
>    ```
>
> 3. Let *sales* listen there too:
>
>    ```text
>    echo PORT > /etc/sales/second-port
>    ```
>
> Then choose **Check**. It waits for a new sale, so it can take a few seconds.

The terminal starts on the server, and it is the only one.

| Check | Must |
|---|---|
| `lilies-arrive` | pass |
| `roses-arrive`, `sales-waits-at-6001`, `server-has-names-and-prices` | pass (they were right) |
| `file-has-a-port`, `file-has-the-tills-port` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `sales-waits-at-6001`, `roses-arrive` or `server-has-names-and-prices` fails | Something that worked on the server does not work any more. Choose **Reset network**, and change only the file for the second port. |
| `file-has-a-port` fails, first or second wrong check | till-3 has the address 10.7.1.30, and its sales are UDP. Which filter shows only packets that come from this address, and only UDP? The words are in the table of this lesson. |
| The same, later wrong checks | This filter leaves out all other UDP on the line: `tcpdump -n -q -c 3 udp and not port 6001 and not port 53`. The port that you need stands after the address of the server, 10.7.1.80. Write it into the file. |
| `file-has-the-tills-port` fails | The file has a port, but till-3 does not send to it. Look at one of its lines again. The number after 10.7.1.30 is the till's own port, and it is new each time. You need the one after 10.7.1.80. |
| Any other result | The port in the file is right, but no sale of till-3 has come yet. Wait a few seconds, and choose **Check** again. If it stays so, choose **Reset network**. |

Done: "Lesson 12.4 done. The sales of all three shops arrive. Somebody can mend the settings of till-3 later."

Answer (shown after three wrong checks):

> This filter shows only the packets of till-3 that are UDP:
>
> ```sh
> tcpdump -n -q -c 3 src host 10.7.1.30 and udp
> ```
>
> They go to port 6014. Let *sales* listen there too:
>
> ```sh
> echo 6014 > /etc/sales/second-port
> ```

Why this fix step is not the example: the example's filter names the port that should be used, and that one hides the fault. The learner has to write a filter of their own.

### Decisions for 12.4

1. **The title.** "Choose what tcpdump shows" could stay, but the new one says where the learner is.
2. **Both directions are the question.** That *port* means either end is what people miss when they first write a filter.
3. **No terminal on the tills.** Otherwise the learner would read the port from the settings of the till, and need no filter. That the program can listen at one more port gives the number a use, and the page can check it.
4. **No parentheses.** In a shell they need quotation marks, which are hard to type on a phone. *and not* does without them.
5. **These networks have no IPv6,** so that tcpdump shows only what the text explains.
6. **A rule with *redirect* on the server passes too:** the sales arrive.

---

## Chapter 12 task: Open the gate from the office

### The network (scenario `ports-task`, fault `gate-shut`)

```text
desk ──── office ──── r1 ──── yard ──┬── depot  10.7.2.80
10.7.1.10       10.7.1.1  10.7.2.1   └── shed   10.7.2.20
```

Picture: yes. It has every address, and no port.

> A depot with a gate. On the host *depot*, the program *gate* opens it when it gets the UDP message *open*. Until now somebody had to walk there and send the message on the depot itself. From today on, the desk in the office should be able to do it.

The terminal starts on the depot. The task has two parts.

**Part 1: send the message**

> - Find out where the program *gate* listens. It reads its file, `/etc/gate/gate.conf`, only when it starts. When you stop it, it starts again by itself after a second.
> - r1 has a firewall. It drops what its list does not name.
> - The depot has another program, *camera*. It is only for the yard, and has to stay closed for the office.
> - Then send the word *open* from the desk to the program *gate*.
>
> **Done when:** the desk has opened the gate. nc on the desk then prints *The gate is open.*
>
> Where to look: sending a message is in 12.1, the address and the port of a program in 12.2, and a rule for UDP in 12.3. If you want to begin again, choose **Reset network**.

| Check | Must |
|---|---|
| `gate-waits-at-all`, `depot-has-its-programs`, `r1-drops-the-rest`, `camera-is-closed` | pass (they were right) |
| `desk-gets-an-answer`, `desk-has-opened-the-gate` | pass |
| `gate-waits-in-the-yard`, `file-has-the-yard`, `rule-for-the-gate`, `opened-from-elsewhere` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `depot-has-its-programs` fails | One of the other programs does not listen on the depot any more. Choose **Reset network**, and stop only the program *gate*. |
| `r1-drops-the-rest` fails | The list on r1 has lost something that was right. Choose **Reset network**, and add one rule to it. |
| `camera-is-closed` fails | The desk gets an answer from the program *camera* now. A rule on r1 lets in too much. Choose **Reset network**, and add a rule for the port of *gate* only. |
| `gate-waits-at-all` fails | The program *gate* does not start any more. Its file needs one line with *address=* and one address, and the depot has to have this address. On the depot, look at the file. |
| `gate-waits-in-the-yard` fails, `file-has-the-yard` passes | The file is right now, but the program still has the old address. Stop it with `pkill gate`. It starts again by itself. |
| `gate-waits-in-the-yard` fails | On the depot, `ss -lunp` shows where *gate* listens. Can another host send something to this address? The table is in 12.2. |
| `desk-gets-an-answer` fails, `rule-for-the-gate` fails | The program *gate* listens in the yard now, but no message from the office gets there. r1 has no rule for the port of *gate* yet. Is the message UDP or TCP? |
| `desk-gets-an-answer` fails | r1 has a rule for the port of *gate*, but the message from the desk does not get through. Does the rule name a wrong interface or address, or does one above it drop the message? If you do not find it, choose **Reset network**. |
| `opened-from-elsewhere` passes | The way from the desk is free now. But the word *open* has come only from another host. Send it from the desk. |
| Any other result | The way from the desk is free now. Send the word *open* from the desk, to the address of the depot and the port of *gate*. |

Passed: "Right. Part 1 is done. The desk has opened the gate."

Answer (shown after three wrong checks):

> The program *gate* listens at port 6077, and only at 127.0.0.1. On the depot:
>
> ```sh
> sed -i s/127.0.0.1/10.7.2.80/ /etc/gate/gate.conf
> pkill gate
> ```
>
> On r1:
>
> ```sh
> nft add rule ip shield transit udp dport 6077 accept
> ```
>
> On the desk:
>
> ```sh
> echo open | nc -u -w 1 10.7.2.80 6077
> ```

**Part 2: find a word in the manual**

> The programs in the yard use ports from 6000 to 6099. You want tcpdump to show all of their packets, and you do not want to write a hundred ports.
>
> There is one word for a filter that takes the first and the last port, with a dash between them, and fits all of them.
>
> **Which word is it?** Type it as the manual writes it.
>
> The answer is in the manual page for filters. It has a page of its own:
>
> ```sh
> man pcap-filter
> ```

The learner types the word. The page takes `portrange`, also in capitals, in quotation marks, with the two ports behind it, with *src*, *dst* or *udp* in front, and in a whole command.

| Typed | Reply |
|---|---|
| `port range`, `port-range`, `portranges` | Almost. The manual writes it as one word, without an *s*. |
| `port` | Not this one. It takes one port. Look a little further down in the manual. |
| `net` | Not this one. It fits all addresses of a network. You need the word for ports. |
| `less`, `greater`, `len` | Not this one. It is about the size of a packet. You need the word for ports. |
| `range` | Not this one. The word begins like the one for a single port. |
| Anything else | Not this one. In the manual, look for the entry for a single port, *dst port*. The word that you need stands a few entries below it. |

Right: "**Right: `portrange`.** Run this on the depot:", with `tcpdump -n -c 2 portrange 6000-6099` in a block. "It shows the lights of the shed, at port 6021, and the answer to them. As with *port*, both directions fit. With *dst* in front, only one does."

Answer (shown after three wrong tries): "The word is `portrange`."

Done: "Chapter 12 done. You found out where a program listens, opened the way to it, and sent it a message."

### Decisions for the task

1. **The port is not given.** `ss -lunp` shows it, with the name of the program beside it. The file has only the address.
2. **Three things stand in the way,** one from each of the first three lessons: the port, the address, and the firewall. nc says nothing about any of them.
3. **The program answers only when the word is right.** So the learner sees at the desk that it worked, and the check can ask the program without opening the gate.
4. **The gate opened from somewhere else does not count.** On the depot itself it always worked.
5. **`portrange` cannot be guessed,** but it stands next to `port` in the manual, so a learner who knows how to search finds it. The text shows the dash, because the page asks for the word only.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `nc -u ADDRESS PORT` | Sends text to a port, and prints what comes back. | `man nc` | [nc_openbsd(1)](https://manpages.debian.org/bookworm/netcat-openbsd/nc_openbsd.1.en.html) |
| `ss -lunp` | Shows the programs that listen. | `man ss` | [ss(8)](https://manpages.debian.org/bookworm/iproute2/ss.8.en.html) |
| `tcpdump FILTER` | Shows only the packets that fit. | `man tcpdump`, `man pcap-filter` | [pcap-filter(7)](https://manpages.debian.org/bookworm/libpcap0.8/pcap-filter.7.en.html) |
| `dig +short NAME` | Prints only the answer. | `man dig` | [dig(1)](https://manpages.debian.org/bookworm/bind9-dnsutils/dig.1.en.html) |
| `nft add rule ip TABLE CHAIN RULE` | Adds a rule to a list. | `man nft` | [nft(8)](https://manpages.debian.org/bookworm/nftables/nft.8.en.html) |

The page of nc is new, and comes with the pages of this chapter. In 12.1 the panel does not say what a port is for, in 12.2 not that a program listens at one address, in 12.3 not that UDP is silent, and in 12.4 not that a port fits both directions. In the task it does not name the word.

---

## In the guest

- **netcat-openbsd.** BusyBox has an `nc` too, and it has no option for UDP: `nc -u` prints *invalid option -- 'u'*. So the guest has the one of OpenBSD in its place, as Debian does. It also takes `-l` with a port behind it, `-k`, `-p` and `-v`, for chapter 13.
- **socat.** The programs of these networks have to answer every message, also several at once, and nc cannot. socat is not for the learner. It can also turn keepalive on for a TCP connection, which 13.5 needs.
- **`lab-listen`,** a short shell script of this course (`spike/v86/guest/lesson/lab-listen`), starts socat under the name of the program, writes each message into `/srv/NAME.txt`, and sends the answer. So ss shows *kitchen* and *bar*.
- **What they cost:** with their five libraries, the compressed image of the guest grows by 0.2 MB.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), built with
`spike/v86/guest/build-min.sh` and with the scenarios compiled by `course-and-lab-shared/platform/scenario`. This runs every
command below and compares the result:

```sh
node bench/first-network.mjs --steps ./ports-udp-steps.mjs
```

Each of its 206 steps says what it expects, and each gave it. Each section had a guest of its own. The outputs quoted in the lessons come from these runs or an earlier
one of the same commands in the same guest. The page leaves out the times at the front of tcpdump's lines. A sender's own port, the numbers after *pid* and times change from run to run.

**The example is not the answer (issue #20).** For 12.1 to 12.4, the steps file runs the example's commands and the Try it commands on
every host of the network to fix, and then the checks. The network was still broken each time.

- **12.1** The bar answers at port 5002 and the kitchen at 5001, whatever the text says. `wget` at port 5002 is refused. The two packets are those of the text. Linux takes a sender's port from 32768 to 60999, and keeps ports below 1024 for root. Accepted: port 6001 in the thermometer's file. Refused: a temperature sent by hand; port 6003; a file without
  a port; the door's file changed; the program *climate* stopped.
- **12.2** dig is refused three times at 127.0.0.1, and gets the address at 10.0.1.53, also on ns itself. tcpdump shows *udp port 5353 unreachable* for a question to a port where nobody listens. Accepted: both addresses, `0.0.0.0`, and a file without the line. Refused: the address in the office alone; the right file with the old program; an address that ns does not have,
  with which dnsmasq does not start. Without `pkill`, dnsmasq says *Address already in use*.
- **12.3** nc prints nothing when r1 drops the message, when the message arrives, and when nobody listens. dig prints *timed out* three times, in a little more than 15 seconds, when its question is dropped. In the network to fix, the readings go out of r1, come into r2, and stop. Accepted: the rule for UDP, also only for the freezer, and also when r1 got the same rule a second time. Refused: a rule for all of UDP or for everything; one for eth1; the
  table deleted; r1's list emptied.
- **12.4** The sale and its answer; with `dst port`, sales of both tills; with `not port`, pings. Two filters show only the packets of till-3, and `icmp and host 10.7.1.30` shows port 6014 too. Accepted: 6014 in the file, also with the word *port* in front, and a rule with `redirect`. Refused: 6041; 6001; the program stopped.
- **Task** Accepted: the address in the yard or `0.0.0.0`, the rule for port 6077, and *open* from the desk. Refused: the gate opened from the depot itself or from r1; another word; the file changed without stopping the program; a rule for all of UDP, which opens the camera; r1's list emptied, or written again without the rule for answers; an address that the depot does not have. `portrange 6000-6099` shows the message of the shed and its answer.

**Memory.** With the largest network of the chapter up (12.4, with four hosts and all their traffic), `free` shows 25 of 95 MB available.

**The manual page.** pcap-filter(7) says of `portrange`: "True if either the source or destination port of the packet is between *port1* and *port2*."

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org: this session's network does not allow that host.
- That several name servers listen only at 127.0.0.1 when they are new, what calls and games use, and the services in the table of ports are common knowledge, not measurements.
- Nothing was run on a real phone. No learner has tried the text.
