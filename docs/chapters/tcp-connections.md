# Chapter 13: TCP connections

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 12](ports-udp.md). The networks are scenarios in the shared format, in `scenarios/tcp-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** reading a manual page (2.1), tcpdump, its options `-n` and `-c`, and its output (2.2, 2.4), `sysctl` (5.4), ICMP messages (7.1), header, MTU and the size of a packet (7.3), `cat`, `sed -i` and `pkill` (8.2), `echo LINE > FILE` (8.3),
`wget -qO - ADDRESS`, `Connection refused` and `Connection timed out` (9.3), `nft -a list ruleset` and `nft delete rule` with `handle` (10.1), `nft insert rule` (10.2), the state of a conversation and the kernel's list of them (10.3), `nft flush chain` (9.1), *policy drop* (10.4),
`echo TEXT | nc -w 1 ADDRESS PORT`, a sender's own port (12.1), `ss -ltn` and `ss -ltnp` with their columns (12.2), and tcpdump's filter words (12.4).

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 13.1 An order over TCP | Yes, 3 choices | The first packet carries the text, or one question and one answer come before it | The program *stock* listens at another port than the one that the tills use |
| 13.2 Two orders, one connection | Yes, 3 choices | TCP counts messages, or begins to count again with each one | The last of three messages is lost, and the sender has to go on from the right byte |
| 13.3 After the order | Yes, 3 choices | When both ends have closed a connection, nothing is left of it | One of three programs never closes its connections |
| 13.4 Reject in place of drop | Yes, 3 choices | Only the host itself can refuse a connection | One of two routers rejects, and its list lacks a rule |
| 13.5 After a power cut | Yes, 3 choices | An open connection notices by itself when the other end is gone | A firewall forgets a quiet connection |
| Chapter 13 task | No (checked task) | — | A rule that drops, and a program at another port |

Commands this chapter teaches, in order: `tcpdump -n tcp`, `nc -v` and `nc -N` (13.1), `tcpdump -n -r FILE` (13.2), `ss -tan` and `ss -tanp` (13.3), `nft add rule ip TABLE CHAIN RULE` with `reject` and `reject with tcp reset` (13.4), and `ss -tno` (13.5).
New words: **connection**, **flags**, **SYN**, **ACK**, **reset** (13.1), **sequence number** (13.2), **state of a connection**, **FIN** (13.3), **reject** (13.4), **keepalive** (13.5). In tcpdump: `Flags [S]`, `[S.]`, `[.]`, `[P.]`, `[F.]`, `[R.]`, `[R]`, `win`, `options [mss 1460]` (13.1), `seq`, `ack` (13.2), `tcp port N unreachable` (13.4). In ss: *ESTAB*, *TIME-WAIT*, *CLOSE-WAIT*, *SYN-SENT*, *FIN-WAIT-1* and *-2*, *LAST-ACK* (13.3), `timer:(keepalive,…)` (13.5).
New messages, all of `nc -v`: `Connection to ADDRESS PORT port [tcp/*] succeeded!`, `failed: Connection refused` (13.1), and `timed out: Operation now in progress` (task). The word of the task's manual question is `tcp_keepalive_time`.

Each lesson's idea in one sentence:

- **13.1** Three packets open a TCP connection, and the text comes after them.
- **13.2** TCP numbers every byte, and the other end says which byte it expects next.
- **13.3** Each end closes its own half of a connection, and the state says which half is closed.
- **13.4** *Drop* says nothing and *reject* says no, and the packets tell you who said it.
- **13.5** TCP sends nothing while nobody speaks, so one end can keep a connection that the other has forgotten.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

**The page runs one command at a time.** While tcpdump runs on one host, nobody can send from another. So the hosts of these networks send by themselves every few seconds, or tcpdump has recorded the packets before.

**Short lines.** Three extras of TCP are off in these networks: time stamps, selective acknowledgement and the window scale. With them each line of tcpdump would be half as long again. 13.1 says so in its closed list.

---

## 13.1 An order over TCP

### The example network (scenario `tcp-first-order`, no fault)

```text
pc ──── lan ──── cafe
10.0.1.10        10.0.1.80
                 kitchen listens at TCP port 5001
```

Picture: yes. It has the port.

Text before the choices:

> With UDP, an order was one packet, and the text was in it. Now the kitchen takes orders over TCP. The pc sends the word *soup* every few seconds.
>
> tcpdump on cafe shows the first four packets of such an order. At the end of each line stands *length*: how many bytes of text the packet carries.

The command, on cafe:

```sh
tcpdump -n -c 4 tcp
```

### Prediction

**Which packet carries the word?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | The first | "TCP sends the text at once, as UDP does." |
| B | The third | "The pc asks once, the cafe says yes, and then the text goes." |
| C (answer) | The fourth | — |

Feedback after the run:

- **A:** Not right. The first three packets have *length 0*. With them the two hosts open a connection. The word goes in the fourth.
- **B:** Not right. The pc asks, and the cafe says yes. But then the pc also says yes to the cafe, and this is the third packet. The word goes in the fourth.
- **C:** Right. The first three packets have *length 0*. With them the two hosts open a connection. Then the word goes.
- **No guess:** Answer: C. The first three packets have *length 0*. With them the two hosts open a connection. Then the word goes.

### What happened

Output (verified):

```text
IP 10.0.1.10.38694 > 10.0.1.80.5001: Flags [S], seq 772745259, win 64240, options [mss 1460], length 0
IP 10.0.1.80.5001 > 10.0.1.10.38694: Flags [S.], seq 559610088, ack 772745260, win 64240, options [mss 1460], length 0
IP 10.0.1.10.38694 > 10.0.1.80.5001: Flags [.], ack 1, win 64240, length 0
IP 10.0.1.10.38694 > 10.0.1.80.5001: Flags [P.], seq 1:6, ack 1, win 64240, length 5
```

> **TCP opens a connection first.** A **connection** is an agreement between two programs, each at its address and port. Both hosts keep a note of it until it is closed. Three packets open it:
>
> | Packet | From | Flags | It says |
> |---|---|---|---|
> | 1 | pc | `[S]` | I want to open a connection. |
> | 2 | cafe | `[S.]` | Yes, and I want to open one to you. |
> | 3 | pc | `[.]` | Yes. |
>
> **Why three?** Each end asks, and each end gets a yes. The cafe puts its yes and its own question into one packet. After that, both know that packets get through in both directions.
>
> **The flags say what a packet is for.** They are switches in the header of TCP. tcpdump writes one sign for each:
>
> | Sign | Name | Meaning |
> |---|---|---|
> | `S` | SYN | Opens a connection. |
> | `.` | ACK | Says what has arrived. Nearly every packet has it. |
> | `P` | PUSH | Here is text. Give it to the program now. |
> | `F` | FIN | I have nothing more to send (13.3). |
> | `R` | RST, reset | No. There is no such connection. |
>
> **And when nobody listens?** The host answers the first packet with a **reset**. This is an order to port 5002, where no program waits:
>
> ```text
> IP 10.0.1.10.40190 > 10.0.1.80.5002: Flags [S], seq 4034929554, win 64240, options [mss 1460], length 0
> IP 10.0.1.80.5002 > 10.0.1.10.40190: Flags [R.], seq 0, ack 4034929555, win 0, length 0
> ```
>
> The program on the pc then says *Connection refused*. A reset is good news in one way: the packet came to the host, and an answer came back.
>
> Watch for: the kernel opens the connection, and not the program. A program that hangs can still have connections that open.
>
> Remember: three packets open a TCP connection, and the text comes after them.

> **What do the other words in the lines mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `seq`, `ack` | Numbers for the bytes. The next lesson is about them. |
> | `win 64240` | How many bytes this end has room for. Chapter 15 comes back to it. |
> | `options [mss 1460]` | The most text that this end takes in one packet. With 20 bytes for the header of IP and 20 for that of TCP, that makes 1500, the MTU (7.3). |
>
> On your own computer the list of options is longer. These hosts have three extras of TCP turned off, so that the lines are short.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On cafe, watch a whole order, from the first packet to the last. Which packets have an `F`?
>
>    ```sh
>    tcpdump -n -c 8 tcp
>    ```
>
> 2. On the pc, order by hand. With `-v`, nc says whether the connection opens. With `-N`, it closes the connection when the text is sent:
>
>    ```sh
>    echo soup | nc -v -N 10.0.1.80 5001
>    ```
>
>    In the brackets, nc prints *tcp* and the name of the port. This port has no name, so a star stands there.
>
> 3. On the pc, try the port where nobody listens:
>
>    ```sh
>    echo soup | nc -v -N 10.0.1.80 5002
>    ```

For the reviewer: 1 shows two packets with `[F.]`, one from each end. 2 prints *Connection to 10.0.1.80 5001 port [tcp/\*] succeeded!*, and 3 *nc: connect to 10.0.1.80 port 5002 (tcp) failed: Connection refused*.

### Fix the network and check it (scenario `tcp-nobody-listens`, fault `moved-port`)

```text
till-1  10.7.1.10 ──┐
till-2  10.7.1.20 ──┼── line
server  10.7.1.80 ──┘
        prices listens at port 6001
        stock listens at ?
```

> Two shops far away, and one server. Each till opens two connections to it, again and again: one to the program *prices*, and one to the program *stock*, to say what it has sold.
>
> Since yesterday *stock* hears nothing. Nobody has written down which port the tills use for it, and you have a terminal only on the server.
>
> **Should work:** the sales of both tills come to *stock*, into `/srv/stock.txt`. The program *prices* still answers.
>
> 1. On the server, watch the connections. Which one does not open, and what is its port?
>
>    ```sh
>    tcpdump -n -c 24 tcp
>    ```
>
> 2. See where the programs listen:
>
>    ```sh
>    ss -ltnp
>    ```
>
> 3. Put the right port into the file of *stock*. The program reads it only when it starts. When you stop it, it starts again by itself after a second:
>
>    ```text
>    sed -i s/OLD/NEW/ /etc/stock/stock.conf
>    pkill stock
>    ```
>
> Then choose **Check**. It waits for new sales, so it can take a few seconds.

The terminal starts on the server, and it is the only one.

| Check | Must |
|---|---|
| `both-sales-arrive` | pass |
| `stock-listens`, `prices-answers` | pass (they were right) |
| `file-has-another-port`, `file-has-the-port-of-prices`, `file-has-the-tills-port` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `prices-answers` fails | The program *prices* does not answer any more, and at first it did. Choose **Reset network**, and change only the file of *stock*. |
| `stock-listens` fails, `file-has-the-port-of-prices` passes | The program *stock* cannot start: port 6001 belongs to *prices*. Two programs cannot listen at one port. |
| `stock-listens` fails | The program *stock* does not start any more. Its file needs one line with *port=* and a number. If the file is lost, choose **Reset network**. |
| `file-has-another-port` passes | The file has a new port, but the program still has the old one. Stop it with `pkill stock`. It starts again by itself. |
| `file-has-the-tills-port` passes | The program listens at the right port, but no sale of both tills has come yet. Wait a few seconds, and choose **Check** again. If it stays so, choose **Reset network**. |
| Any other result, first or second wrong check | In tcpdump, look for a packet with `[S]` that is not answered with `[S.]`. What comes back, and from which port of the server? |
| Any other result, later wrong checks | The server answers the packets to port 6002 with `[R.]`: nobody listens there. The tills use this port for *stock*, and *stock* listens at another one. |

Done: "Lesson 13.1 done. The connections open, and *stock* hears from both tills."

Answer (shown after three wrong checks):

> The tills try port 6002, and get a reset. On the server, *ss -ltnp* shows that *stock* listens at port 6020. If you have changed the file already, choose **Reset network** first. On the server:
>
> ```sh
> sed -i s/6020/6002/ /etc/stock/stock.conf
> pkill stock
> ```

Why this fix step is not the example: in the example every connection opens. Here the learner has to find the one that does not, between others that do.

### Decisions for 13.1

1. **The title.** "Three packets open a connection" is the answer.
2. **The question is about the text.** A learner of 12.1 knows that the text is in the first UDP packet. The word *length* is all they need to check the guess.
3. **An order every four seconds.** Its packets take a hundredth of a second, so tcpdump begins between two orders. If it does begin in the middle, the page says that the run does not show the question, and offers another one.
4. **The port is not given in the fix step.** The reset has it. `ss` alone shows where *stock* listens, but not where it should.
5. **`[S.]` as "yes, and I want to open one to you".** The packet has both flags. The names SYN and ACK stand in the table, because every manual uses them.

---

## 13.2 Two orders, one connection

### The example network (scenario `tcp-two-orders`, no fault)

```text
pc ──── lan ──── cafe
10.0.1.10        10.0.1.80
                 kitchen listens at TCP port 5001
                 bar listens at TCP port 5002
```

Picture: yes.

Text before the choices:

> The pc has sent two orders to the kitchen, one after the other, over the same connection. The first is *soup for the kitchen*: 21 bytes, with the end of the line. For this packet, tcpdump prints *seq 1:22*. The second order is *tea*: 4 bytes.
>
> tcpdump on cafe has recorded the packets in a file. With `-r` it reads them from there.

The command, on cafe:

```sh
tcpdump -n -c 7 -r /srv/kitchen.pcap
```

### Prediction

**What stands after *seq* in the packet with the tea?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | `2:3` | "It is the second message." |
| B (answer) | `22:26` | — |
| C | `1:5` | "Each message is counted from its own beginning." |

Feedback after the run:

- **A:** Not right. TCP does not count messages. It counts bytes, over the whole connection. The soup had the bytes 1 to 21, so the tea begins with byte 22.
- **B:** Right. TCP counts the bytes of the whole connection. The soup had the bytes 1 to 21, so the tea begins with byte 22.
- **C:** Not right. TCP goes on counting for the whole connection. The soup had the bytes 1 to 21, so the tea begins with byte 22.
- **No guess:** Answer: B. TCP counts the bytes of the whole connection. The soup had the bytes 1 to 21, so the tea begins with byte 22.

### What happened

Output (verified), the last four of seven lines:

```text
IP 10.0.1.10.39272 > 10.0.1.80.5001: Flags [P.], seq 1:22, ack 1, win 64240, length 21
IP 10.0.1.80.5001 > 10.0.1.10.39272: Flags [.], ack 22, win 64219, length 0
IP 10.0.1.10.39272 > 10.0.1.80.5001: Flags [P.], seq 22:26, ack 1, win 64240, length 4
IP 10.0.1.80.5001 > 10.0.1.10.39272: Flags [.], ack 26, win 64215, length 0
```

> **TCP numbers every byte.** After *seq*, the **sequence number**, stands the first byte of the packet. After the colon stands the byte with which the next packet begins:
>
> | In the line | Meaning |
> |---|---|
> | `seq 1:22` | This packet has the bytes 1 to 21. |
> | `seq 22:26` | This packet has the bytes 22 to 25. |
>
> **The other end says which byte it expects next.** This is the number after *ack*. With *ack 22*, cafe says: I have everything up to byte 21, and now I expect byte 22. Only then does the pc know that the soup has arrived. UDP has nothing like it (12.3). The kernel of cafe says this. Whether the program has read the text, TCP does not say.
>
> **Each end numbers what it sends.** The kitchen has sent no text. So the pc writes *ack 1* all the time: it still expects the kitchen's first byte. The bar does answer. Its *Bar: I have it.* has numbers of its own:
>
> ```text
> IP 10.0.1.10.45916 > 10.0.1.80.5002: Flags [P.], seq 1:5, ack 1, win 64240, length 4
> IP 10.0.1.80.5002 > 10.0.1.10.45916: Flags [.], ack 5, win 64236, length 0
> IP 10.0.1.80.5002 > 10.0.1.10.45916: Flags [P.], seq 1:17, ack 5, win 64236, length 16
> IP 10.0.1.10.45916 > 10.0.1.80.5002: Flags [.], ack 17, win 64224, length 0
> ```
>
> **Why is the first number so long?** Each end begins at a number that nobody can guess, such as 803815588. It stands in the packets with `S`. After these, tcpdump counts from 1, because that is easier to read.
>
> **What are the numbers for?** With them, the other end notices when bytes are missing, come twice, or come in the wrong order. It puts them right before the program gets them.
>
> Watch for: a program can send two messages, and TCP may put them into one packet. TCP knows bytes, and no messages. So a program has to show where a message ends, for example with the end of a line.
>
> Remember: TCP numbers every byte, and the other end says which byte it expects next.

> **What does the first line of the output mean?** (closed on the page)
>
> | Part | Meaning |
> |---|---|
> | `reading from file /srv/kitchen.pcap` | tcpdump reads a recording, and does not listen to the network. |
> | `link-type EN10MB (Ethernet)` | The packets are recorded with their Ethernet frames. |
> | `snapshot length 262144` | The most bytes that the recording keeps of one packet. |
>
> To record packets, use `-w` and the name of a file in place of `-r`.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On cafe, read the recording of an order at the bar. Which bytes does the bar send, and who says that they have arrived?
>
>    ```sh
>    tcpdump -n -r /srv/bar.pcap
>    ```
>
>    A packet with *S* or *F* counts as one byte, although it has no text. So the last *ack* is one higher.
>
> 2. On cafe, see what the kitchen has written down:
>
>    ```sh
>    cat /srv/kitchen.txt
>    ```

For the reviewer: 1 has the four lines of the text, with *seq 1:17* and *ack 17*.

### Fix the network and check it (scenario `tcp-missing-bytes`, fault `last-message-lost`)

```text
buoy ──── sea ──── r1 ──── shore ──── station
10.7.1.10     10.7.1.1  10.7.2.1      10.7.2.80
                                      weather listens at port 6001
```

> A buoy at sea has sent its weather report to the station: three messages over one connection. The third one has not arrived. The router r1 belongs to the phone company. It drops long packets and says nothing, and you have no terminal there.
>
> The buoy can send its report again in short pieces, and it can begin at any byte. It reads the number of this byte from the file `/etc/buoy/from`. The station puts what comes behind the first two messages.
>
> **Should work:** the station has the whole report in `/srv/weather.txt`, with no byte missing and none twice.
>
> 1. On the station, see what has arrived:
>
>    ```sh
>    cat /srv/weather.txt
>    ```
>
> 2. On the buoy, read the recording of the connection. Which byte does the station expect at the end? The last lines are all the same: TCP sends the lost bytes again and again. Chapter 14 is about that.
>
>    ```sh
>    tcpdump -n -r /srv/buoy.pcap
>    ```
>
> 3. On the buoy, write the number of the first missing byte into the file. A second later the buoy sends:
>
>    ```text
>    echo NUMBER > /etc/buoy/from
>    ```
>
> Then choose **Check**.

The terminal starts on the buoy. Its other tab is the station.

| Check | Must |
|---|---|
| `report-is-whole` | pass |
| `file-has-a-number`, `is-the-last-one-there`, `starts-too-early`, `starts-too-late` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `file-has-a-number` fails, first or second wrong check | The file does not begin with a number. In the recording, look at the last packet that comes from the station. What does the number after *ack* say? |
| The same, later wrong checks | The station has said *ack 38*. So it has the bytes 1 to 37, and expects byte 38. The lost packet has *seq 38:126*. Write the first of these numbers into the file. |
| `is-the-last-one-there` passes | Nearly. The station has byte 37 already, and now it has it twice. The number after *ack* is the next byte, and not the last one that has arrived. |
| `starts-too-early` passes | The station has some bytes twice now, because the buoy began too early. Which byte did the station expect after the second message? |
| `starts-too-late` passes | Some bytes are still missing, because the buoy began too late. Which byte did the station expect after the second message? |
| Any other result | The number is right, but the report is not whole yet. Wait a few seconds, and choose **Check** again. If it stays so, choose **Reset network**. |

Done: "Lesson 13.2 done. The station has every byte of the report once."

Answer (shown after three wrong checks):

> The last packet of the station has *ack 38*: it expects byte 38. On the buoy:
>
> ```sh
> echo 38 > /etc/buoy/from
> ```

Why this fix step is not the example: in the example every byte arrives. Here the learner has to find in the numbers where the other end stopped.

### Decisions for 13.2

1. **A recording.** Whoever starts tcpdump in the middle of a connection does not see its first number, and tcpdump then prints long numbers or counts from another byte. The recording begins with the first packet, always. `-r` is worth knowing: people send each other such files.
2. **`seq 1:22` is in the text.** So the question is only how it goes on, and not what the number means.
3. **r1 drops every packet of more than 100 bytes.** The first two messages are short, and the third has 128 bytes with its headers. So every copy is lost, and the pieces of 40 bytes get through.
4. **The number is used.** The plan says "read from the numbers which bytes are missing". A program that goes on from a byte makes the answer count: one byte too early, and the report is wrong. Programs that load large files go on from a byte in the same way.
5. **The fault does nothing new.** The network is built with the lost message, so the recording is there before the learner is. The site's rules want a named fault for each network to fix.

---

## 13.3 After the order

### The example network (scenario `tcp-after-the-order`, no fault)

```text
pc     10.0.1.10 ──┐
cafe   10.0.1.80 ──┼── lan     bar listens at TCP port 5002
radio  10.0.1.90 ──┘           music listens at TCP port 5003
```

Picture: yes.

Text before the choices:

> The pc has ordered tea at the bar, and the bar has answered. Then both ends closed the connection, and nc on the pc has ended.
>
> With the letter `a`, for *all*, ss shows connections too, and not only programs that listen. In its first column stands the **state** of each. An open connection has the state *ESTAB*, short for *established*.

The command, on the pc:

```sh
ss -tan
```

### Prediction

**What does ss show for this connection?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | Nothing: only the names of the columns | "Both ends have closed it, and the program has ended." |
| B | A line that begins with `ESTAB` | "The connection stays open for the next order." |
| C (answer) | A line that begins with `TIME-WAIT` | — |

Feedback after the run:

- **A:** Not right. The program has ended, but the kernel of the pc keeps its note of the connection for one more minute. Its state is *TIME-WAIT*.
- **B:** Not right. The connection is closed. The kernel of the pc still keeps its note of it for one more minute. Its state is *TIME-WAIT*.
- **C:** Right. The connection is closed, but the kernel of the pc keeps its note of it for one more minute.
- **No guess:** Answer: C. The connection is closed, but the kernel of the pc keeps its note of it for one more minute.

### What happened

Output (verified):

```text
State     Recv-Q Send-Q Local Address:Port   Peer Address:Port Process
TIME-WAIT 0      0          10.0.1.10:56482     10.0.1.80:5002
```

> There can be more than one line. The pc orders every 25 seconds, and each order has a connection of its own.
>
> **Each end closes its own half.** A connection carries bytes in two directions. An end that has nothing more to send says so with a **FIN**: the flag `F`. The other end can still send. When both have sent a FIN, the connection is closed.
>
> **The state says how far it has come:**
>
> | State | Meaning |
> |---|---|
> | `LISTEN` | No connection. A program waits for one. |
> | `SYN-SENT` | This end has asked, and nobody has answered yet. |
> | `ESTAB` | Open. |
> | `CLOSE-WAIT` | The other end has closed its half. The program here has not. |
> | `TIME-WAIT` | Closed. This end closed first, and keeps the note for a minute. |
>
> **Why the minute?** The last packet of all can get lost. Then the other end sends its FIN once more, and somebody has to answer it. Also, a late packet of the old connection must not get into a new one. Only the end that closed first waits. So cafe shows nothing of this connection.
>
> **To look for a fault, look at the states:**
>
> - *SYN-SENT* that stays: no answer comes. Something on the way drops the packets, or they get lost.
> - *CLOSE-WAIT* that stays: the program on **this** host has a fault. The other end has said goodbye, and this program has not closed its half. The network is not the reason.
> - *TIME-WAIT*, also many: this is no fault. They go away by themselves.
>
> Watch for: *CLOSE-WAIT* does not go away until the program closes the connection or ends. Each one takes up a place in it, until no place is left.
>
> Remember: each end closes its own half, and the state says which half is closed.

> **Are there more states?** (closed on the page)
>
> | State | Meaning |
> |---|---|
> | `FIN-WAIT-1` | This end has sent its FIN, and has no answer to it yet. |
> | `FIN-WAIT-2` | The FIN has arrived. The other end has not closed its half yet. |
> | `LAST-ACK` | Both have closed. This end waits for the answer to its own FIN. |
>
> Most of the time they last only for a moment. `SYN-RECV` and `CLOSING` are so short that you will hardly ever see them.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On cafe, look at the states. With the radio it has a connection that stays open. Is there anything from the pc?
>
>    ```sh
>    ss -tan
>    ```
>
> 2. On cafe, see which programs these are. The letter `p` works here too:
>
>    ```sh
>    ss -tanp
>    ```
>
> 3. On the pc, order again. Then look at the states once more:
>
>    ```sh
>    echo tea | nc -N 10.0.1.80 5002
>    ```
>
>    ```sh
>    ss -tan
>    ```

For the reviewer: 1 shows *LISTEN* at port 5002 and *ESTAB* with 10.0.1.90:5003, and nothing from the pc. 2 names *bar* and *player*. 3 prints *Bar: I have it.*, and ss has one more line with *TIME-WAIT*.

### Fix the network and check it (scenario `tcp-not-closed`, fault `never-closes`)

```text
kiosk    10.7.1.10 ──┐
kitchen  10.7.1.20 ──┼── hall
server   10.7.1.80 ──┘
         seats, prices and snacks listen at 6001, 6002 and 6003
```

> A cinema. The server has three programs: *seats*, *prices* and *snacks*. After some time the kiosk always hangs, and shows only *Please wait*.
>
> One of the three programs has a fault: it does not close its half of a connection. It serves at most three connections at a time, and then nobody else gets an answer. The mended program is there already, but the old one still runs. When you stop the old one, the mended one starts by itself.
>
> **Should work:** the kiosk gets an answer from *seats* and from *prices*. The screen in the kitchen keeps its connection, so do not stop the wrong program.
>
> 1. On the server, look at the states. Which program has not closed?
>
>    ```sh
>    ss -tanp
>    ```
>
> 2. Stop this program:
>
>    ```text
>    pkill PROGRAM
>    ```
>
> Then choose **Check**.

The terminal starts on the server.

| Check | Must |
|---|---|
| `seats-answers` | pass |
| `kiosk-gets-the-price`, `kitchen-is-connected` | pass (they were right) |

Hints:

| Result | Hint |
|---|---|
| `kitchen-is-connected` fails | The screen in the kitchen has lost its connection. Its program was not the one with the fault. Choose **Reset network**, and look at the first column of ss before you stop a program. |
| `kiosk-gets-the-price` fails | The kiosk does not get an answer from *prices* any more, and at first it did. Choose **Reset network**, and stop only the program with the fault. |
| Any other result, first or second wrong check | One state in the table of this lesson means that the other end has closed, and the program here has not. Which lines have it, and which program stands at their end? |
| Any other result, later wrong checks | Look at the lines that begin with *CLOSE-WAIT*. Where a program stands at the end, it is *seats*. Stop this program. |

Done: "Lesson 13.3 done. The new *seats* closes its connections, and the kiosk gets its answers."

Answer (shown after three wrong checks):

> The connections of the program *seats* stay in the state *CLOSE-WAIT*. On the server:
>
> ```sh
> pkill seats
> ```

Why this fix step is not the example: in the example the end that closed first keeps a note, and nothing is wrong. Here the other end has not closed at all.

### Decisions for 13.3

1. **The plan's fix step was to predict a state.** That is the question of the example now. *CLOSE-WAIT* is the state that finds a fault, so the fix step is about it.
2. **`ESTAB` in place of ESTABLISHED,** because ss writes it so.
3. **Three programs, and only one may be stopped.** So the learner has to read the states. *prices* closes first, and leaves lines with *TIME-WAIT* on the server, which look suspicious and are not.
4. **"The mended program is there already."** Without that, stopping a program that has a fault only helps for a while. The page says so in the fix step, and the check would pass either way.
5. **What the kernel keeps is called a note.** It is not a connection any more, and the program is gone.

---

## 13.4 Reject in place of drop

### The example network (scenario `tcp-reject`, no fault)

```text
pc ──── lan-a ──── r1 ──── lan-b ──── web
10.0.1.10      10.0.1.1  10.0.2.1     10.0.2.80
```

Picture: yes.

Text before the choices:

> web has a page, and its program listens at port 80. r1 has a firewall. Its list for packets that it passes on has one rule:
>
> ```text
> tcp dport 80 reject
> ```
>
> You know *accept* and *drop*. *reject* does not let the packet through either. The pc asks for the page.

The command, on the pc:

```sh
wget -qO - 10.0.2.80
```

### Prediction

**What does the pc see?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `wget: can't connect to remote host (10.0.2.80): Connection timed out` | "A firewall is always silent." |
| B (answer) | `wget: can't connect to remote host (10.0.2.80): Connection refused` | — |
| C | `wget: can't connect to remote host (10.0.2.80): No route to host` | "The router does not let it through, so there is no way to web." |

Feedback after the run:

- **A:** Not right. That is what *drop* does: nobody answers. *reject* stops the packet too, but r1 tells the sender. So wget knows soon.
- **B:** Right. *reject* stops the packet, and r1 tells the sender. For wget this looks as if nobody listened on web.
- **C:** Not right. r1 has a route to web, and says something else: that this port cannot be reached. wget calls that *refused*.
- **No guess:** Answer: B. *reject* stops the packet, and r1 tells the sender. For wget this looks as if nobody listened on web.

### What happened

Output (verified):

```text
wget: can't connect to remote host (10.0.2.80): Connection refused
```

> **Refused, although the program listens.** So *Connection refused* does not say who refused. The packets do. This is what tcpdump on the pc shows:
>
> ```text
> IP 10.0.1.10.48112 > 10.0.2.80.80: Flags [S], seq 557487802, win 64240, options [mss 1460], length 0
> IP 10.0.1.1 > 10.0.1.10: ICMP 10.0.2.80 tcp port 80 unreachable, length 52
> ```
>
> You may see both packets twice. The first answer can come before the pc is ready for it, and then the pc asks once more, a second later.
>
> The answer comes from 10.0.1.1, and that is r1. It is the ICMP message that you know from UDP (12.2).
>
> **Three ways to fail, and who is behind each:**
>
> | The answer to `[S]` | wget says | Who did it |
> |---|---|---|
> | `[R.]` from the host itself | refused | The host: nobody listens at this port |
> | ICMP *port … unreachable* | refused | A firewall with *reject*. The address of the sender says on which host |
> | No answer at all | timed out | A firewall with *drop*, or packets that get lost on the way, there or back |
>
> **When to use which?** For your own people, *reject* is kinder: their programs know soon, and do not wait long. *drop* tells a stranger less, but it does not hide much. Whoever looks for a fault has a harder time with it.
>
> **As the last rule of a list.** The policy of a list can be *accept* or *drop*, and not *reject*. So a list that should reject the rest has a rule at its end with this one word:
>
> ```text
> reject
> ```
>
> It fits every packet. A rule below it is never read (10.2).
>
> Watch for: a rule can also end with *reject with tcp reset*. Then the firewall sends a `[R.]` in the name of the host, and in the packets the two cases look the same. When in doubt, look on the host itself with ss.
>
> Remember: *drop* says nothing and *reject* says no, and the packets tell you who said it.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On r1, use *drop* in place of *reject*. Then ask again from the pc. How long does it take?
>
>    ```sh
>    nft flush chain ip guard passing
>    ```
>
>    ```sh
>    nft add rule ip guard passing tcp dport 80 drop
>    ```
>
> 2. Take the firewall out of the way, and stop the program on web. Then ask again from the pc. Who refuses now?
>
>    On r1:
>
>    ```sh
>    nft flush chain ip guard passing
>    ```
>
>    On web:
>
>    ```sh
>    pkill httpd
>    ```

For the reviewer: after 1 wget prints *Connection timed out* after three seconds. After 2 it prints *Connection refused* at once, and that is web's own reset. After step 1, a second run of the example offers to put the network back. After step 2 it prints the same as at first, although now web itself refuses.

### Fix the network and check it (scenario `tcp-who-says-no`, fault `no-rule`)

```text
reader ──── hall ──── r1 ──── line ──── r2 ──── archive ──── web
10.7.1.10       10.7.1.1  10.7.2.1  10.7.2.2  10.7.3.1       10.7.3.80
```

> A library and its archive, each with a router and a firewall. The page of the archive is at port 80 of web. The reader gets *Connection refused*. The people of the library say that it is web, and those of the archive say that it is the library.
>
> web has a second page at port 8080. It is only for the archive.
>
> **Should work:** the reader gets the page at port 80. Port 8080 is still refused.
>
> 1. The reader's pc asks for the page every few seconds. On the reader, see who says no:
>
>    ```sh
>    tcpdump -n -c 4 tcp or icmp
>    ```
>
> 2. On the host that says no, look at the list:
>
>    ```sh
>    nft list ruleset
>    ```
>
> 3. Add the missing rule at a place where it is read:
>
>    ```text
>    nft insert rule ip TABLE CHAIN RULE
>    ```
>
> Then choose **Check**.

The terminal starts on the reader.

| Check | Must |
|---|---|
| `reader-gets-the-page` | pass |
| `staff-page-is-refused`, `r2-refuses-the-staff-page`, `web-has-both-pages`, `r1-is-as-it-was`, `answers-pass-r2` | pass (they were right) |
| `rule-below-reject`, `r2-drops` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `web-has-both-pages` fails | A page is missing on web, and at first both were there. Choose **Reset network**, and change only the list of one router. |
| `r1-is-as-it-was` fails | The list on r1 is not as it was, and it was right. Choose **Reset network**, and look once more at the address from which the *no* comes. |
| `answers-pass-r2` fails | The rule that lets answers through is gone on r2. Choose **Reset network**, and only add one rule. |
| `r2-drops` passes | r2 has a rule with *drop* now. Choose **Reset network**, and add a rule that accepts. |
| `staff-page-is-refused` or `r2-refuses-the-staff-page` fails | Port 8080 is not refused any more. r2 lets in more than the page for everybody. Choose **Reset network**, and add a rule for port 80 only. |
| `rule-below-reject` passes | r2 has a rule for port 80 now, but it stands below *reject*, and there it is never read. `nft insert rule` puts a rule at the top of the list. |
| Any other result, first or second wrong check | In tcpdump, each `[S]` of the reader gets an answer with *unreachable*. It is not from web. From which address does it come, and which host has this address? |
| Any other result, later wrong checks | The *no* comes from 10.7.2.2, and that is r2. Compare its list with the one on r1: r1 has a rule for port 80, and r2 has none that works. |

Done: "Lesson 13.4 done. The reader gets the page, and port 8080 is still refused."

Answer (shown after three wrong checks):

> r2 rejects port 80, because no rule above *reject* accepts it. On r2:
>
> ```sh
> nft insert rule ip shield transit tcp dport 80 accept
> ```

Why this fix step is not the example: in the example a rule names the port, and there is one router. Here nothing names it, and three hosts could have said no.

### Decisions for 13.4

1. **The title** has the two words, and not what they do.
2. **`No route to host` is the third choice.** `reject` can send that message too, when a rule asks for it, but not by itself.
3. **The rest of a list as a rule.** This is how most lists reject, and it needs `insert` from 10.2.
4. **"Three ways to fail"** also answers the question of 9.3: who says *refused*?
5. **The first packet goes out twice.** The message of r1 can come while the pc's kernel is still busy with the first packet. Then the kernel sends it once more after a second, and gives up at the second message. The text says so below the packets.

---

## 13.5 After a power cut

### The example network (scenario `tcp-power-cut`, fault `power-cut`)

```text
phone ──── lan ──── server
10.0.1.10           10.0.1.80
                    door listens at TCP port 5001
```

Picture: yes.

Text before the choices:

> A phone has a connection to the program *door* on the server. Nothing has gone over it for a while.
>
> Then the power of the server failed. It could not send a FIN or anything else. Now it runs again, and *door* listens as before. But the server has no note of the old connection any more.

The command, on the phone:

```sh
ss -tan
```

### Prediction

**What does the phone show for this connection?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A (answer) | A line that begins with `ESTAB` | — |
| B | A line that begins with `CLOSE-WAIT` | "The other end is gone, and the program here has not closed yet." |
| C | Nothing: only the names of the columns | "A connection is gone when one end is gone." |

Feedback after the run:

- **A:** Right. Nobody has told the phone. TCP sends nothing while nobody speaks, so the phone still takes the connection for open.
- **B:** Not right. This state needs a FIN from the server, and none came. TCP sends nothing while nobody speaks, so the phone still takes the connection for open.
- **C:** Not right. Nobody has told the phone. TCP sends nothing while nobody speaks, so the phone still takes the connection for open.
- **No guess:** Answer: A. Nobody has told the phone. TCP sends nothing while nobody speaks, so the phone still takes the connection for open.

### What happened

Output (verified):

```text
State Recv-Q Send-Q Local Address:Port   Peer Address:Port Process
ESTAB 0      0          10.0.1.10:40574     10.0.1.80:5001
```

> **A connection is only two notes, one at each end.** No wire is kept busy, and no packet goes back and forth while nobody speaks. If one end loses its note, the other end does not notice. It can stay so for days.
>
> **The phone notices when it speaks.** Then the server gets a packet for a connection that it does not know, and answers with a reset:
>
> ```text
> IP 10.0.1.10.40574 > 10.0.1.80.5001: Flags [P.], seq 1223580499:1223580505, ack 2802907734, win 64240, length 6
> IP 10.0.1.80.5001 > 10.0.1.10.40574: Flags [R], seq 2802907734, win 0, length 0
> ```
>
> The numbers are long, because tcpdump did not see the beginning of this connection.
>
> But a phone that only waits for news never speaks. It waits for ever.
>
> **A firewall can forget too.** It keeps a note of each connection that it lets through (10.3), and throws a note away when nothing has come for some time. Some home routers do that after a few minutes. After that, both ends still show *ESTAB*, and the packets from outside are dropped in between.
>
> **Keepalive asks now and then.** With **keepalive**, the kernel sends an empty packet when a connection has been quiet for some time. The other end has to answer. This does two things: a dead connection is found, and every firewall on the way sees a packet and keeps its note.
>
> The program has to turn keepalive on, and it can say after how many seconds the first question goes out. If it does not say so, Linux waits two hours. For many firewalls that is too late.
>
> Watch for: *ESTAB* says what this end believes. It does not say that the other end is there.
>
> Remember: TCP sends nothing while nobody speaks, so one end can keep a connection that the other has forgotten.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the server, look for the connection:
>
>    ```sh
>    ss -tan
>    ```
>
> 2. On the phone, let the program say something. It sends what stands in this file, and it looks there every second. Wait two seconds, and look at the states again:
>
>    ```sh
>    echo hello > /srv/say.txt
>    ```
>
>    ```sh
>    ss -tan
>    ```

For the reviewer: 1 shows only *LISTEN*. After 2 the phone shows no connection any more: the reset has ended it. A second run of the example then offers to put the network back.

### Fix the network and check it (scenario `tcp-forgotten`, fault `silent-app`)

```text
phone ──── home ──── r1 ──── street ──── server
10.7.1.10       10.7.1.1  10.7.2.1       10.7.2.80
                                         bell listens at port 6001
```

> The server knows when somebody rings the bell, and tells the app on the phone. For that the app keeps one connection open. In this lab somebody rings every ten seconds.
>
> r1 lets in only what belongs to a connection that it knows. It has little memory, and forgets a connection when nothing has come for a few seconds. The phone hears nothing.
>
> **Should work:** each ring comes to the phone, into `/srv/bell.txt`. r1 stays as it is.
>
> 1. On r1, see after how many seconds of silence it forgets an open connection:
>
>    ```sh
>    sysctl net.netfilter.nf_conntrack_tcp_timeout_established
>    ```
>
> 2. On the phone, look at the settings of the app. After *idle* stands how many seconds of silence have to pass before the first question:
>
>    ```sh
>    cat /etc/app/app.conf
>    ```
>
> 3. Change both lines. The app reads the file only when it starts. When you stop it, it starts again by itself after a second:
>
>    ```text
>    sed -i s/OLD/NEW/ /etc/app/app.conf
>    pkill app
>    ```
>
> 4. With the letter `o`, ss shows the clock of a connection. When keepalive is on, *timer:(keepalive,* stands at the end of its line:
>
>    ```sh
>    ss -tno
>    ```
>
> Then choose **Check**. It waits for the next ring, so it can take a quarter of a minute.

The terminal starts on the phone. The page has a closed list under step 4:

> | Part of `timer:(keepalive,1.030ms,0)` | Meaning |
> |---|---|
> | `keepalive` | The kernel asks when the connection is quiet. |
> | `1.030ms` | The time until the next question. This one is 1.03 seconds: from one second on, ss writes *ms* behind it all the same, and *sec* behind a full second. |
> | `0` | How many questions have had no answer. |
>
> `timer:(on,` belongs to bytes that this end sends again, because no answer has come. For a while the old connection can also show, with *FIN-WAIT-1*: r1 has forgotten it, so its FIN does not get through.

| Check | Must |
|---|---|
| `phone-hears-the-bell` | pass |
| `r1-lets-nobody-in`, `r1-forgets-after-five`, `app-runs` | pass (they were right) |
| `file-says-yes`, `file-asks-in-time`, `app-asks` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-lets-nobody-in` or `r1-forgets-after-five` fails | r1 is not as it was. Choose **Reset network**, and change only the settings of the app. |
| `file-says-yes` fails, first or second wrong check | The connection is quiet for ten seconds between two rings, and by then r1 has forgotten it. Which setting of the app makes the kernel ask now and then? |
| The same, later wrong checks | The file still has *keepalive=no*. It needs *keepalive=yes*, and a number after *idle=* that is smaller than the time of r1. |
| `file-asks-in-time` fails | Keepalive is on in the file, but the number after *idle=* does not fit. r1 forgets a connection after 5 seconds, and the question has to come before that: after 1 to 4 seconds. |
| `app-runs` fails | The app has no connection to the server now. Wait a few seconds, and choose **Check** again. If it stays so, choose **Reset network**. |
| `app-asks` fails | The file is right now, but the app still has the old settings. Stop it with `pkill app`. It starts again by itself. |
| Any other result | The file is right. If you changed it after you stopped the app, stop it once more with `pkill app`. If the phone still hears nothing, choose **Reset network**. |

Done: "Lesson 13.5 done. The app asks before r1 forgets, and the phone hears the bell."

Answer (shown after three wrong checks):

> r1 forgets a connection after 5 seconds of silence, and the app did not ask. If you have changed the file already, choose **Reset network** first. On the phone:
>
> ```sh
> sed -i s/keepalive=no/keepalive=yes/ /etc/app/app.conf
> sed -i s/idle=60/idle=3/ /etc/app/app.conf
> pkill app
> ```

Why this fix step is not the example: in the example an end has forgotten the connection, and says so when asked. Here both ends remember it. The firewall between them has forgotten, and says nothing.

### Decisions for 13.5

1. **The title.** "A connection that one end has forgotten" gives the answer.
2. **The example is about an end, the fix step about a firewall.** The first is easier to see: two hosts, and one of them has no note.
3. **How the power cut is made.** A rule on the server drops everything that it sends, the program is killed, and the rule goes away. The phone gets as little as in a real one.
4. **Five seconds** in place of minutes or days, so that nobody waits long. The text says that home routers take minutes.
5. **r1 does not pick up a connection in its middle** (`net.netfilter.nf_conntrack_tcp_loose` is 0 there). By default Linux learns it again when the phone speaks. Then a question after seven seconds would open the way for the next ring by luck.
6. **ss writes `1.030ms` for 1.03 seconds.** That is a fault in how ss prints it, so the page says how to read it.

---

## Chapter 13 task: Get the result to the ward

### The network (scenario `tcp-task`, fault `no-result`)

```text
desk ──── ward ──── r1 ──── cellar ──── lab
10.7.1.10      10.7.1.1  10.7.2.1       10.7.2.80
```

Picture: yes. It has every address, and no port.

> A hospital. On the host *lab* in the cellar, the program *results* gives out the result of a test: whoever opens a TCP connection to port 6077 and sends the word *blood* gets it. After some work in the night, the desk on the ward gets nothing.

The terminal starts on the desk. The task has two parts.

**Part 1: get the result**

> - Try it from the desk. More than one thing is wrong, and nc says something else each time:
>
>   ```sh
>   echo blood | nc -v -N -w 2 10.7.2.80 6077
>   ```
>
>   When nc gives up, it can also print *Operation now in progress*. That only means that the connection was still not open.
>
> - r1 has a firewall. It rejects what its list does not name.
> - The program *results* reads its file, `/etc/results/results.conf`, only when it starts. When you stop it, it starts again by itself after a second.
> - The program *samples* on lab is only for the cellar, and has to stay closed for the ward.
>
> **Done when:** the desk has the result. nc on the desk then prints *Blood: all is well.*
>
> Where to look: a reset is in 13.1, who said no in 13.4, a rule and its number in 10.1. If you want to begin again, choose **Reset network**.
>
> **Then name every packet.** The host *lab* records the connections of the desk. Read the recording there, and say for each packet what it is for:
>
> ```sh
> tcpdump -n -r /srv/desk.pcap
> ```

Below it, closed, "Show the names":

> Begin at the last `[S]`: this is the connection that worked. An earlier try can stand above it, with `[S]` and the answer `[R.]`.
>
> | Packet | From | What it is for |
> |---|---|---|
> | `[S]` | desk | Opens the connection. |
> | `[S.]` | lab | Says yes, and opens the other direction. |
> | `[.]` | desk | Says yes to that. |
> | `[P.]`, length 6 | desk | The word *blood*, with the end of the line. |
> | `[.]`, ack 7 | lab | Has the bytes 1 to 6. |
> | `[F.]` | desk | Has nothing more to send. |
> | `[P.]`, length 20 | lab | The result. |
> | `[.]`, ack 21 | desk | Has the bytes 1 to 20. |
> | `[F.]` | lab | Has nothing more to send either. |
> | `[.]` | desk | Says that this has arrived. The connection is closed. |
>
> The *yes* and the text can go in one packet or in two, so yours may have a line more or less.

| Check | Must |
|---|---|
| `results-listens`, `samples-listens`, `samples-is-closed`, `r1-is-right-below` | pass (they were right) |
| `desk-gets-through`, `desk-has-the-result` | pass |
| `r1-drops-the-port`, `results-has-the-port`, `file-has-the-port`, `came-from-elsewhere` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `samples-listens` fails | The program *samples* does not run on lab any more. Choose **Reset network**, and stop only the program *results*. |
| `r1-is-right-below` fails | The list on r1 has lost something that was right. Choose **Reset network**, and take away only one rule. |
| `samples-is-closed` fails | r1 does not refuse the desk the program *samples* any more. A rule lets in too much, or drops. Choose **Reset network**, and change only what is about port 6077. |
| `results-listens` fails | The program *results* does not start any more. Its file needs one line with *port=* and a number, and no other program may have this port. On lab, look at the file. |
| `desk-gets-through` fails, `r1-drops-the-port` passes | On the desk, nc says *timed out*. Nobody answers, so something on the way drops the packets. On r1, read the list from the top. |
| `desk-gets-through` fails, `results-has-the-port` fails, `file-has-the-port` passes | The file is right now, but the program still has the old port. Stop it with `pkill results`. It starts again by itself. |
| `desk-gets-through` fails, `results-has-the-port` fails | r1 lets port 6077 through now, and nc says *refused*. This time it is lab itself: nobody listens at port 6077. On lab, `ss -ltnp` shows where *results* listens. |
| `desk-gets-through` fails | *results* listens at port 6077, but the desk does not get an answer. If you do not find out why, choose **Reset network**. |
| `came-from-elsewhere` passes | The way from the desk is free now. But the word *blood* has come only from another host. Send it from the desk. |
| Any other result | The way from the desk is free now. Send the word *blood* from the desk. |

Passed: "Right. Part 1 is done. The ward has its result."

Answer (shown after three wrong checks):

> A rule at the top of r1's list drops port 6077, and *results* listens at port 6070. On r1, find the number of the rule with *drop*:
>
> ```sh
> nft -a list ruleset
> ```
>
> Take it away with this number:
>
> ```text
> nft delete rule ip shield transit handle NUMBER
> ```
>
> On lab:
>
> ```sh
> sed -i s/6070/6077/ /etc/results/results.conf
> pkill results
> ```
>
> On the desk:
>
> ```sh
> echo blood | nc -v -N -w 2 10.7.2.80 6077
> ```

**Part 2: find a setting in the manual**

> When a program turns keepalive on and does not say when to ask, Linux waits two hours. This time is a setting of the kernel, for the whole host.
>
> **What is the setting called?** Type its name as the manual writes it.
>
> The answer is in the manual page for TCP. The settings are in the part */proc interfaces*, in the order of the alphabet:
>
> ```sh
> man tcp
> ```

The learner types the name. The page takes `tcp_keepalive_time`, also in capitals, in quotation marks, with `net.ipv4.` in front, with a value behind it, in a whole command of sysctl, and with other words around it, unless one of its two neighbours is there too.

| Typed | Reply |
|---|---|
| `tcp_keepalive_intvl` | Not this one. It is the time between two questions, when the first one has had no answer. |
| `tcp_keepalive_probes` | Not this one. It says how many questions go out before Linux gives the connection up. |
| `keepalive_time`, `tcp keepalive time`, `tcp-keepalive-time` | Almost. The manual writes it as one word, with *tcp* in front and the sign `_` between the parts. |
| `so_keepalive`, `tcp_keepidle` | Not this one. With it a program chooses for one connection. You need the setting for the whole host. |
| `tcp_keepalive`, `keepalive` | Not quite. Three settings begin like this. You need the one about the time before the first question. |
| `net.netfilter.…`, `nf_conntrack_…` | Not this one. It is about a firewall that forgets. You need the one for TCP itself. |
| Anything else | Not this one. In the manual, look for the word *keepalive*. Three settings of the kernel have it in their names. |

Right: "**Right: `tcp_keepalive_time`.** Read it on any host:", with `sysctl net.ipv4.tcp_keepalive_time` in a block. "It prints 7200: two hours, in seconds. Behind a firewall that forgets sooner, a smaller number helps every program that uses keepalive and names no time of its own."

Answer (shown after three wrong tries): "The setting is `tcp_keepalive_time`."

Done: "Chapter 13 done. You opened a connection through a firewall, and can say what each of its packets is for."

### Decisions for the task

1. **Two faults, one after the other.** nc says *timed out* first and *refused* then, and that is the difference of 13.4. The second fault only shows when the first is gone.
2. **The rule with *drop* stands above a right one,** so the learner takes a rule away, and does not add one.
3. **Naming the packets is not checked.** A page cannot check a sentence. The recording is the learner's own connection, and the names stand below it, closed.
4. **The checks do not get into the recording.** They use sender's ports from 7000 to 7999, and tcpdump on lab leaves these out.
5. **A setting cannot be guessed from the lesson.** 13.5 gives the time and not the name. Its two neighbours in the manual have replies of their own.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `tcpdump -r FILE` | Reads packets from a recording. | `man tcpdump` | [tcpdump(8)](https://manpages.debian.org/bookworm/tcpdump/tcpdump.8.en.html) |
| `nc -v -N ADDRESS PORT` | Says whether a connection opens, and closes it after the text. | `man nc` | [nc_openbsd(1)](https://manpages.debian.org/bookworm/netcat-openbsd/nc_openbsd.1.en.html) |
| `ss -tanp` | Shows connections, their states and their programs. | `man ss` | [ss(8)](https://manpages.debian.org/bookworm/iproute2/ss.8.en.html) |
| `nft add rule … reject` | Refuses a packet, and tells the sender. | `man nft` | [nft(8)](https://manpages.debian.org/bookworm/nftables/nft.8.en.html) |
| TCP on Linux | Settings and options. | `man tcp` | [tcp(7)](https://manpages.debian.org/bookworm/manpages/tcp.7.en.html) |

No page is new. The notes in the panel do not answer the question of their lesson: in 13.1 not that packets come before the text, in 13.2 not that bytes are counted, in 13.3 not that a state stays, in 13.4 not what *reject* sends, and in 13.5 not that TCP is silent. In the task they do not name the setting.

---

## In the guest

- **Nothing new.** nc and socat came with chapter 12, and the kernel modules for `reject` with chapters 10 and 11.
- **The programs of these networks are socat under a name of its own,** as in chapter 12. What they answer is a small script in `/etc/lab/`, because socat reads a colon in a command as the end of it. `EXEC` in place of `SYSTEM` also keeps ss from showing each program twice.
- **Keepalive with socat:** `keepalive,keepidle=N,keepintvl=N,keepcnt=N` behind the address.
- **A program that never closes:** socat with `-t 100000` and a script that goes on. The connections stay in *CLOSE-WAIT*, and `max-children=3` makes the fourth wait.
- **A firewall that forgets soon:** `net.netfilter.nf_conntrack_tcp_timeout_established` can be set for each host by itself.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), with the programs of chapter 12. This runs every
command below and compares the result:

```sh
node bench/first-network.mjs --steps ./tcp-connections-steps.mjs
```

Each of its 247 steps says what it expects, and each gave it. Each section had a guest of its own. The outputs quoted in the lessons come from these runs or an earlier
one of the same commands in the same guest. The page leaves out the times at the front of tcpdump's lines, and some spaces of ss. A sender's own port, long sequence numbers, the numbers after *pid* and times change from run to run.

**The example is not the answer (issue #20).** For 13.1 to 13.5, the steps file runs the example's commands and the Try it commands on
the hosts of the network to fix, and then the checks. The network was still broken each time. Only `pkill httpd` of 13.4 is left out: on web it would stop the page itself, and the check says so.

- **13.1** The four packets, and the reset from a port where nobody listens. In the network to fix, 24 packets always held a try at port 6002: the longest run without one is never more than 22. Accepted: port 6002 in the file of *stock*, and the program stopped. Refused: 6003; 6001, with which *stock* cannot start; a file without a port; the right file with the old program; *prices* stopped.
- **13.2** The recordings have the numbers of the text every time. Accepted: 38, also as *38:126*. Refused: 37, 1 and 0, which give bytes twice; 39 and 126, which leave some out; a word.
- **13.3** *TIME-WAIT* on the pc, and nothing on cafe. The timer of ss counts down from 60 seconds. In the network to fix, three lines with *CLOSE-WAIT* and *seats*, also after a Check. Accepted: `pkill seats`. Refused: *snacks* stopped, which cuts the kitchen's connection; *prices* stopped.
- **13.4** wget is refused by the rule, within two seconds. Without the rule and without the program, web itself refuses. With *drop* it gives up after three seconds. With *reject with tcp reset* the packet comes in web's name. nft takes no *policy reject*. Accepted: a rule for port 80 above *reject*, also only for the reader. Refused: the rule below *reject*; one for all of TCP; one with *drop*; the lists emptied.
- **13.5** The phone shows *ESTAB*, the server only *LISTEN*, and the first text gets `[R]`. In the network to fix, both ends show *ESTAB* after r1 has forgotten the connection. Accepted: *idle* of 3 and 4. Refused: 0, 7 and 60, also with keepalive on; the file changed without stopping the app; a longer time on r1; a rule on r1 that lets the server in; r1's list emptied.
- **Task** *timed out*, then *refused*, then the result. Accepted: the rule with *drop* taken away; a rule that accepts above it; the accepting rule put back at the top. Refused: *blood* sent from r1; another word; the file changed without stopping the program; a rule for all of TCP, which opens *samples*; r1's list emptied; a port that *samples* has. The recording has the packets of the closed list.

**The manual page.** tcp(7) says of `tcp_keepalive_time`: "The number of seconds a connection needs to be idle before TCP begins sending out keep-alive probes."

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org: this session's network does not allow that host.
- That some home routers forget a quiet connection after a few minutes, and that programs which load large files can go on from a byte, are common knowledge, not measurements.
- Nothing was run on a real phone. No learner has tried the text.
