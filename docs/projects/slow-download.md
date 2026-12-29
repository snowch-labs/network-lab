# The project of Part 3: Find out why a download is slow

An optional project at the end of Part 3, in five steps on one network. The form is that of [small-office.md](small-office.md). The network is
the scenario `scenarios/slow-download`, in the shared format. Every command and output below was run in a real guest: see "What I verified".

**Relies on:** chapters 12 to 16, mostly 14 (loss) and 15 (throughput, window, round trip, CUBIC), the proxy of 16.5, and `curl` (16.1). The steps name no lesson. Their closed hints do.

## Summary

| Step | What the learner does | Ideas from | What makes it hard |
|---|---|---|---|
| 1. Which link does what? | Finds the link that loses packets and the link that is long, and reports both | 14.1, 15.3 | At the server both show at once |
| 2. A relay on the way | Chooses the relay that keeps the loss and the long way apart | 14.2, 15.3, 15.4, 16.5 | The nearest relay does not help |
| 3. The archive moves | Works out the speed after the move, before anybody can measure it | 15.3 | The link stays as fast as it is |
| 4. Three windows, one that counts | Finds which of three windows holds the download back, and works out its size | 15.2, 15.3 | The pc that waits is not the host to change |
| 5. The list that comes late | Splits a wait into its parts, and says who causes it | 15.3, 16.1, and the manual | A slow first byte looks like a slow link |

How to read this document: quoted text (`>`) is what the learner reads. In the tables and the "Done when" lines a command stands
inside the sentence to save space; on the page, a command with arguments gets a block of its own. Hints are tried from
the top, and the first one that fits is shown.

The introduction:

> A film club loads old films from an archive. The links on the way carry 4 Mbit/s towards the club, but the films come at less than 1 Mbit/s. In this project you find
> out why, say what will happen when something changes, and make the download several times as fast.
>
> You need only what the course has taught up to chapter 16, and one word from the manual. This time you choose the commands yourself. There are five
> steps, all on the same network, and the page checks each one. The project is optional.
>
> The page remembers your step. The network itself lives in this tab only. When you come back later, the page builds it again as it is
> at the start of your step.

---

## Step 1: Which link does what?

```text
pc ───── link-1 ───── r1 ───── link-2 ───── r2 ───── link-3 ───── server
10.7.1.10       10.7.1.1  10.7.2.1    10.7.2.2  10.7.3.1       10.7.3.80
```

Picture: yes. The learner needs every address and the name of each link.

> The pc of the club loads a film from the server, all day long. Every ten seconds or so it writes the speed into a file. The first number needs a little longer:
>
> ```sh
> cat /srv/speed.txt
> ```
>
> Two of the three links are not good. One **loses packets**, and the other one is **long**: a packet needs much time to cross it. The third one is good. r1 and r2
> belong to the provider, and the server belongs to the archive. You have only the pc.
>
> Measure from the pc, and write the names of the two links into two files. The link that loses packets goes into `/etc/report/loss`, and the long one into `/etc/report/delay`:
>
> ```text
> echo NAME > /etc/report/loss
> echo NAME > /etc/report/delay
> ```
>
> **Done when:** each file has the name of the right link: *link-1*, *link-2* or *link-3*.

Tabs: pc.

Closed hints:

> **Hint 1.** ping can measure both things, the loss and the time. Lesson 14.1 shows how to send many requests quickly.
>
> **Hint 2.** A request to the server crosses all three links. What do you learn when you ask the hosts on the way too?
>
> **Outline**
>
> 1. Send 200 requests to each of the three hosts behind the pc: 10.7.1.1, 10.7.2.2 and 10.7.3.80.
> 2. Write down the loss and the average time for each.
> 3. Go from the nearest host to the farthest. After which link does the loss begin? After which one does the time grow?
> 4. Write the two names into the files.

| Check | Must |
|---|---|
| `loss-says-link-2`, `delay-says-link-3` | pass. *2* and *Link 2* count too |
| `loss-says-link-1`, `loss-says-link-3`, `delay-says-link-1`, `delay-says-link-2` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| `loss-says-link-3` passes, `delay-says-link-3` passes | The long link is right. The other file names the same link, and that is not so. The server shows some loss, but a request to it crosses every link. Does r2 show loss too? |
| `loss-says-link-3` and `delay-says-link-2` pass | Neither file is right yet. Measure the loss and the time to r1, to r2 and to the server, and look at where each of them begins. |
| `loss-says-link-2` passes | The link that loses packets is right. The file `/etc/report/delay` does not name the long link yet. To which host does a round trip take much longer than to the one before it? |
| `delay-says-link-3` passes | The long link is right. The file `/etc/report/loss` does not name the link that loses packets yet. Send 200 requests to each host, from the nearest to the farthest. At which one does the loss begin? |
| Any other result | Neither file is right yet. Each needs one name: *link-1*, *link-2* or *link-3*. Measure the loss and the time to r1, to r2 and to the server, and look at where each of them begins. |

Passed: "**Step 1 is done.** link-2 loses about 3 of 100 packets on the way to the pc. link-3 takes 80 ms there and back."

Answer (shown after three wrong Checks):

> ping to r1 (10.7.1.1) shows no loss and a short time. To r2 (10.7.2.2) about 3 % get lost, so link-2 loses them. To the server (10.7.3.80) the loss is the same, but
> the time is 80 ms or more, so link-3 is long:
>
> ```sh
> echo link-2 > /etc/report/loss
> echo link-3 > /etc/report/delay
> ```

Why this is not lesson 14.1 or the task of chapter 14 again: 14.1 looks for one setting on two routers, and the task compares three lines side by side. Here two properties
lie one behind the other, and the last measurement has both.

---

## Step 2: A relay on the way

Picture: that of step 1, with a box *relay, port 80* at r1 and at r2.

> Nobody can mend link-2 now: it is a radio link. And link-3 stays long. But the provider has a **relay** on r1 and one on r2. It is a small proxy: the pc opens a connection to the relay, and
> the relay opens a second one to the server. What comes in from one, it sends out over the other. Each of the two connections works by itself: it has a round trip of its own, and mends its own
> losses.
>
> The pc can load the film over one of the relays. Its program reads the address from this file, where the server's address stands now:
>
> ```text
> echo ADDRESS > /etc/load/from
> ```
>
> The new number in `/srv/speed.txt` is there after about 30 seconds.
>
> **Done when:** the film comes over the relay that makes it clearly faster, and you have chosen the reason below.

Tabs: pc.

Closed hints:

> **Hint 1.** Losses keep the congestion window small, at a few packets (lesson 15.4). One window goes over in each round trip (lesson 15.3). Where does a small window hurt more, on a short way or on a long one?
>
> **Hint 2.** For each relay, write down which links the first connection crosses, and which links the second one. Is there a connection that still has the loss and
> the long way?
>
> **Outline**
>
> 1. Draw the way, and cut it at r1. Which of the two parts has link-2, and which has link-3?
> 2. Do the same for r2.
> 3. Choose the relay where no part has both. Write its address into the file.
> 4. Wait 30 seconds, and look at the speed.

| Check | Must |
|---|---|
| `film-arrives` | pass. It runs first, because it waits for the next download |
| `from-is-r2` | pass: 10.7.2.2 or 10.7.3.1 |
| `pc-has-room` | pass (right from the beginning) |
| `from-is-r1`, `from-is-server` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| `pc-has-room` fails | The window of the pc, in `/etc/load/window`, is smaller than at first, or the file has no number. It was right. Write 20000 into it. |
| `from-is-server` passes | The film still comes from the server itself, over one connection. Write the address of one of the relays into the file. |
| `from-is-r1` passes | The film comes over the relay on r1 now, and it is as slow as before. Which links does the connection from r1 to the server cross? |
| `from-is-r2` fails | The file needs one address and nothing else: that of r1, or that of r2. |
| Any other result | The address is right, but the film does not arrive yet. Wait 20 seconds, and choose **Check** again. If it stays so, choose **Reset network**. |

The question, below the terminal:

> **Why does one relay help, and the other one not?**

| Choice | Shown as | Reply |
|---|---|---|
| A | With the right relay, the film takes a shorter way | **Not this one.** The film crosses the same three links with each relay, and without one. |
| B | With the right relay, link-2 loses no packets any more | **Not this one.** A relay does not mend a link. Send 200 requests to r2 again: the loss is still there. |
| C (answer) | With the right relay, no connection has both the loss and the long way | — |
| D | With the right relay, the film does not have to wait in r1 | **Not this one.** r1 passes the packets on at once, with a relay on r2 and without one. |

Right: "**Right.** The losses keep the congestion window at a few packets. Over link-2 alone a round trip is short, so many small windows go over in a second. Over link-3
nothing gets lost, so nothing makes the congestion window small there. Before, one connection had both."

Answer after three wrong tries: "It is C. Over the relay on r2, the loss is in one connection and the long way in the other."

Passed: "**Step 2 is done.** The film comes at least twice as fast, and nobody has mended a link."

Answer:

> With the relay on r1, the second connection crosses link-2 and link-3, so it has the loss and the long way, as before. With the one on r2, each connection has only
> one of them. On the pc:
>
> ```sh
> echo 10.7.2.2 > /etc/load/from
> ```

Why this is not lesson 15.4 or 16.5 again: in 15.4 the learner changes the congestion control on the host that sends. Here that host belongs to somebody else. In 16.5 a proxy shares
work. Here it cuts a connection in two, and the place decides.

---

## Step 3: The archive moves

Picture: that of step 2, with an arrow from the pc over the relay on r2.

> The film comes at nearly 2 Mbit/s now. On a slow phone it can be less. Next week the archive moves to another continent. The provider says: *Then a round trip between r2 and the server takes 200 ms. Everything
> else stays the same. link-3 still carries 4 Mbit/s and loses nothing.*
>
> Every program on the way has room for 20 000 bytes. This is the window that the receiver of a connection tells the sender.
>
> The club wants to know today how fast the films will come. Work it out, and write the number into this file, in Mbit/s:
>
> ```text
> echo NUMBER > /etc/report/speed
> ```
>
> **Done when:** the file has the right speed, with one digit after the point.

Tabs: pc.

Closed hints:

> **Hint 1.** You cannot measure this yet. But you know a rule for the speed of a connection that has to wait for its window (lesson 15.3).
>
> **Hint 2.** Try the rule on today's numbers first: 20 000 bytes and 80 ms. Is the result near the speed that you see?
>
> **Outline**
>
> 1. Work out how many round trips of 200 ms there are in one second.
> 2. In each of them one window goes over. How many bytes is that in a second?
> 3. Turn the bytes into bits, and the bits into Mbit/s.

| Check | Must |
|---|---|
| `speed-is-right` | pass: 0.75 to 0.85, with a point or a comma, also with *Mbit/s* or *Mbps* behind it |
| `from-is-r2` | pass (step 2 left it so) |
| `speed-is-a-number`, `speed-is-as-now`, `speed-is-one-way`, `speed-is-the-link`, `speed-is-in-bytes`, `speed-is-in-small-units` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| `from-is-r2` fails | The film does not come over the relay on r2 any more. The relay on r2 was right. On the pc, write 10.7.2.2 into `/etc/load/from` again. |
| `speed-is-a-number` fails | The file needs one number, such as 1.5, and nothing else. |
| `speed-is-as-now` passes | About 2 Mbit/s is the speed of today. A round trip will take longer. What does the server do when it has sent one window? |
| `speed-is-one-way` passes | Not yet. 200 ms is the time for the way there and back together. And the speed does not follow from the 4 Mbit/s of the link. |
| `speed-is-the-link` passes | link-3 can carry 4 Mbit/s, but today the film does not use all of it. The server sends one window and then waits for an answer. How often can it do that in one second? |
| `speed-is-in-bytes` passes | Nearly: this is the number of megabytes per second. Mbit/s counts bits, and a byte has eight. |
| `speed-is-in-small-units` passes | The speed is right, but in a smaller unit. Write it in Mbit/s: a million bits per second. |
| Any other result | This is not the speed after the move. Speed = window ÷ round-trip time. Take the time in seconds, 200 ms are 0.2, and turn the bytes into bits: times 8. |

Passed: "**Step 3 is done.** The long way decides. It has five round trips in a second, and 20 000 bytes go over in each. That makes 100 000 bytes, or 0.8 Mbit/s."

Answer:

> 20 000 bytes × 8 bits ÷ 0.2 s = 800 000 bits per second:
>
> ```sh
> echo 0.8 > /etc/report/speed
> ```

Why this is not lesson 15.3 again: there the learner chooses one of three speeds, or works out a window. Here the number has to be right before it can be measured, and the next step shows it.

---

## Step 4: Three windows, one that counts

When the step begins, the page makes the round trip over link-3 200 ms.

Picture: that of step 3, with the window file of the pc, of r1 and of r2.

> The archive has moved. Wait 30 seconds, look at `/srv/speed.txt`, and compare it with your number.
>
> The club wants 3 Mbit/s. The links can carry that. Three hosts have a window in a file, each with 20000 in it:
>
> | Host | File |
> |---|---|
> | pc | `/etc/load/window` |
> | r1, for its relay | `/etc/relay/window` |
> | r2, for its relay | `/etc/relay/window` |
>
> Each window is for what comes from the side of the server.
>
> Only one of them holds the download back. Find out which one, and give it a window that is large enough for 3 Mbit/s. The provider lets you work on r1 and r2 for this:
>
> ```text
> echo NUMBER > FILE
> ```
>
> A window can have at most 100 000 bytes. The next download takes the new number.
>
> **Done when:** no window holds the film below 3 Mbit/s any more, and you have answered the question below. With the right window `/srv/speed.txt` shows a little less than 3, and on a slow phone less than that. The page does not check the speed.

Tabs: pc, r1, r2.

Closed hints:

> **Hint 1.** The film goes over two connections. How long is a round trip on each of them? How much can 20 000 bytes do there?
>
> **Hint 2.** The window belongs to the host that receives. Which host receives what comes over the long link?
>
> **Hint 3.** Window = speed × round-trip time (lesson 15.3). The window is in bytes.
>
> **Outline**
>
> 1. Measure the round trip from the pc to r2, and from r2 to the server.
> 2. For each, work out the speed that a window of 20 000 bytes allows.
> 3. The one below 3 Mbit/s is the slow one. Who receives there?
> 4. Work out the window for 3 Mbit/s, and write it into the file of this host.

| Check | Must |
|---|---|
| `r2-uses-the-window` | pass: the kernel has given the connection to the server at least 74 000 bytes. It runs first, because it waits for the next download |
| `film-arrives`, `from-is-r2`, `pc-has-room` | pass (right from the beginning) |
| `r2-has-a-number`, `r2-is-as-at-first`, `r2-is-large-enough`, `r1-has-more`, `pc-has-more` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| `from-is-r2` fails | The film does not come over the relay on r2 any more. The relay on r2 was right. On the pc, write 10.7.2.2 into `/etc/load/from` again. |
| `pc-has-room` fails | As in step 2. |
| `r2-has-a-number` fails | The relay on r2 cannot use its file. It needs one number of at least 3000, without points, spaces or a unit. |
| `r2-is-as-at-first` and `pc-has-more` pass | The pc has more room now, but the film is not faster. How long is a round trip between the pc and the relay on r2? Which host takes in what comes over link-3? |
| `r2-is-as-at-first` and `r1-has-more` pass | r1 has more room now, but the film does not use the relay on r1. Which host takes the film from the server? |
| `r2-is-as-at-first` passes | The window that holds the film back is as it was. Measure the round trip on each of the two connections. On which one do 20 000 bytes not make 3 Mbit/s? |
| `r2-is-large-enough` fails | r2 is the right host, but its window is not large enough for 3 Mbit/s. Window = speed × round-trip time. 3 Mbit/s are 3 000 000 bits per second, the time is 0.2 seconds, and a byte has eight bits. |
| Any other result | The number on r2 is right, but the film does not come with it yet. Wait 20 seconds, and choose **Check** again. If it stays so, choose **Reset network**. |

The question, below the terminal:

> **Why does only one of the three windows count?**

| Choice | Shown as | Reply |
|---|---|---|
| A | The other two hosts are too slow to take more | **Not this one.** The three hosts are equally fast, and each can take far more than this. |
| B (answer) | Only this one belongs to a host that receives over the long way | — |
| C | Only this one belongs to a host that sends the film | **Not this one.** This window says how much room a receiver has. The one that sends has to keep to it. |
| D | Only this one belongs to a connection that loses packets | **Not this one.** The connection over link-2 loses packets, and still it is fast enough. How long is its round trip? |

Right: "**Right.** The film does not use the relay on r1. Between the pc and r2, even with 0.02 seconds for a round trip, 20 000 bytes would make 8 Mbit/s, and the link carries only 4. Over link-3 a round trip takes 0.2 seconds, and r2 is the host that receives there."

Answer after three wrong tries: "It is B. Work out the speed that 20 000 bytes allow on each of the two connections."

Passed: "**Step 4 is done.** The long way needs a large window at its receiving end. Look at `/srv/speed.txt` again after 30 seconds."

Answer:

> From the pc to r2 a round trip takes a few milliseconds, and from r2 to the server 200. Over the long link r2 receives. 3 000 000 × 0.2 ÷ 8 = 75 000 bytes. On r2:
>
> ```sh
> echo 75000 > /etc/relay/window
> ```

Why this is not lesson 15.3 or the task of chapter 15 again: there one program has a window. Here three have one, and the learner has to know which connection has the long way, and which end of it counts.

---

## Step 5: The list that comes late

When the step begins, the films stop, and a program on the pc loads the list of the films again and again over the relay on r2.

Picture: that of step 2.

> The films come fast enough now, and the club loads them at night. But one page is still slow: the list of all films. A member says: *We need a faster link.* Is that so?
>
> A program on the pc loads the list every few seconds with *curl*, and writes into `/srv/watch.txt` how many seconds it took. curl can measure more than the whole time. This file says what curl has to print:
>
> ```sh
> cat /etc/watch/format
> ```
>
> 1. Let the program write how long it takes **until the first byte** of the list comes. You need another word in place of *time_total*, between the same `%{` and `}`. The course has not shown it. It is in the manual, where `-w` is explained:
>
>    ```sh
>    man curl
>    ```
>
> 2. Compare the two times, and answer the question below.
>
> **Done when:** the program writes the time until the first byte, and you have found who makes the list late.

Tabs: pc.

Closed hints:

> **Hint 1.** In the manual, search the page for *first byte*.
>
> **Hint 2.** Before the first byte can come, a few round trips go by. How long are they together? Is the wait much longer than that?
>
> **Hint 3.** A slow link makes every byte slow. What is slow when only the first one takes long?
>
> **Outline**
>
> 1. Write down the whole time.
> 2. Find the word for the time until the first byte, and write it into the file. Wait some seconds, and read the new time.
> 3. Take away what the round trips need: the longest one takes 0.2 seconds.
> 4. Who can have used the rest?

| Check | Must |
|---|---|
| `watch-asks-for-first-byte` | pass: the file has `%{time_starttransfer}`, also beside others |
| `format-has-the-word`, `format-is-as-at-first`, `format-has-another-time` | not needed to pass; they only choose a hint |

Hints after a wrong Check:

| Result | Hint |
|---|---|
| `watch-asks-for-first-byte` fails, `format-has-the-word` passes | The word is right, but curl prints it only with the signs around it: a `%`, and the word between `{` and `}`. |
| `watch-asks-for-first-byte` fails, `format-is-as-at-first` passes | The program still writes the whole time. In the manual, search for *first byte*, and take the word that stands there in place of *time_total*. |
| `watch-asks-for-first-byte` fails, `format-has-another-time` passes | This time ends before the first byte of the list has come. In the manual, look further down in the same list. |
| Any other result | This is not the time until the first byte, or the signs around the word are not right. If curl does not know the word, `/srv/watch.txt` says so. In the manual, search for *first byte*. |

The question, below the terminal:

> **Who makes the list late?**

| Choice | Shown as | Reply |
|---|---|---|
| A | link-2, because it loses packets | **Not this one.** A lost packet costs this connection a fraction of a second, and only now and then. The first byte is late every time. |
| B | link-3, because it is long | **Not this one.** A round trip over link-3 takes 0.2 seconds, and only two of them are needed before the first byte. The wait is more than 3 seconds. |
| C (answer) | The server, because it needs time before it sends anything | — |
| D | The relay on r2, because its window is too small | **Not this one.** A window holds back what comes after the first bytes. Here the first byte itself is late. |

Right: "**Right.** The first byte comes after more than 3 seconds, and the round trips take less than half a second of that. The server needs the rest to make the list."

Answer after three wrong tries: "It is C. No link takes 3 seconds for one byte. After the first byte, the rest of the list comes quickly."

Passed: "**Step 5 is done.** A faster link would not help the list. The archive has to look at its program."

Answer of the Check:

> The word is *time_starttransfer*. On the pc:
>
> ```sh
> echo %{time_starttransfer} > /etc/watch/format
> ```

Done: "Project done. You found the loss and the long way, said how fast a download would be before it was so, and made it several times as fast. And you know when a link is not to blame."

---

## Decisions

1. **Five steps.** The plan's row is measure, find both, and explain the speed. Steps 1 to 3 are that. Steps 4 and 5 use what the explanation is good for.
2. **"Explain" is checked by what follows from the explanation:** a place for a relay and the reason for it (2), a number that nobody can measure yet (3), one window of three and why the others do not count (4) and who causes a wait (5). Two of the wrong reasons in each question are what people
   say when they blame the network.
3. **The server has no terminal.** With one, BBR on the server would solve step 2 as in lesson 15.4. The page says that the server belongs to the archive.
4. **r1 and r2 have no terminal before step 4.** `tc qdisc show` there would name the answers of step 1.
5. **Loss and rates.** link-2 drops one packet of 32 by the number that IP gives to it, as in 15.4, so it is the same share in every run. The rule is on r1, where the packets arrive.
   On r2 it would spare the packets of the relay: Linux hands these over in large pieces with one number, and in a first try only 1 of 1300 packets was lost. Links carry 4 Mbit/s, which the emulator reaches at a quarter of its speed.
   The checks look at files and at what the kernel notes, and never at a speed.
6. **The relay is socat under another name,** and not nginx: it needs a window of its own for the connection to the server, and nginx has no setting for that. It reads its file for each connection, so nothing has to be started again.
7. **The last line of a file counts,** so that somebody who adds a line with `>>` is not refused.
8. **The manual says more than the word.** It says that this time includes what the server needs. So whoever reads it well can answer the question of step 5 from it, and the two times on the screen show that it is so.
9. **All three windows made larger passes,** because it does no harm. The question of step 4 asks why only one counts. It shows as soon as the learner comes to the step, so it names no host.
10. **Links only in the hints,** as in the project of Part 1.

## The parts of the scenario

`up.sh` builds everything. `begin-N` is what changes when step N begins (only 4 and 5 have one), and `done-N` is what the learner does in it. After a reload, `lab-up` builds the same start from all that comes before it:

```sh
lab-up slow-download done-1 done-2 done-3 begin-4
```

## Manuals panel for this project

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `ping -q -i SECONDS` | Sends requests at a pace that you choose, and prints only the statistics. | `man ping` | [ping(8)](https://manpages.debian.org/bookworm/iputils-ping/ping.8.en.html) |
| `ss -ti` | Shows what the kernel knows about a connection. | `man ss` | [ss(8)](https://manpages.debian.org/bookworm/iproute2/ss.8.en.html) |
| `iperf3 -c ADDRESS -R` | Measures how fast a path is. With -R the other end sends, as with the film. It waits for tests on r1, r2 and the server. | `man iperf3` | [iperf3(1)](https://manpages.debian.org/bookworm/iperf3/iperf3.1.en.html) |
| `tcpdump` | Shows the packets that a host sends and gets. | `man tcpdump` | [tcpdump(8)](https://manpages.debian.org/bookworm/tcpdump/tcpdump.8.en.html) |
| `curl` | Loads a page, and can measure how long each part took. | `man curl` | [curl(1)](https://manpages.debian.org/bookworm/curl/curl.1.en.html) |

The course has all these pages already.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), on the machine that the site has. This runs every command below and compares the result:

```sh
node bench/first-network.mjs --steps ./slow-download-steps.mjs
```

**The numbers.** "Alone" is one guest, or the two pages of the browser test. "Crowded" is four guests side by side on four processors, which makes each of them slow.

| Measured | Alone | Crowded |
|---|---|---|
| The film from the server itself, step 1 | 0.6 to 0.7 Mbit/s | 0.5 to 0.6 |
| Over the relay on r1 | not measured alone | 0.5 to 0.6 |
| Over the relay on r2, step 2 | 1.5 to 1.8 | 0.9 to 1.5 |
| The same after the move, step 4 | 0.7 to 0.9 | 0.6 |
| With a window of 75 000 bytes on r2 | 2.7 to 2.9 | 2.7 |
| iperf3 from r2 to the pc, over the link with the loss | 3.7, with 41 packets sent again | 1.8, with 20 or more |
| The list: first byte, and all of it | 3.7 to 3.9 s, and 4.7 to 4.9 s | 4.6 s, and 6.5 s (one guest at a third of the speed) |

So 75 000 bytes make a bit less than 3 Mbit/s, because a round trip takes a little more than 200 ms, as in 15.3. The first number after a change can be lower. A round trip from the pc to r2 takes 1.6 to 2.5 ms on average while the film loads, and up to 31.

- **Step 1** 200 requests lost none to r1, and 7 (3.5 %) to r2 and to the server, in every run. Refused: *link-3* for both; the two names exchanged; *link-1*; other words. Accepted: *Link 2* and *3*.
- **Step 2** Refused: the server itself, r1 at both of its addresses, a name in place of an address, a smaller window on the pc. Accepted: r2 at both of its addresses.
- **Step 3** Refused: 2, 4, 5, 1.6, 1.3, 0.1, 800000, *0.8 MB/s* and a word. Accepted: 0.8 with a point or a comma, *.8*, and with *Mbit/s*, *Mbps* or *Mb/s*.
- **Step 4** Refused: more room on the pc, on r1, or on both; 50 000 on r2; a word; the right number with the film from the server, with too little room on the pc, or with the program on the pc stopped. Accepted: 75 000 and 1 000 000 on r2 (the relay takes 100 000), also with more room on the others, and as a second line of the file.
- **Step 5** Refused: *time_total*, *time_connect*, a word that curl does not know, and the right word without its signs. Accepted: the right word, also beside another one. No program stays behind after a request.
- **The start of step 5** built from nothing is the same as after going on.

**The page.** `tests/slow-download-browser.cjs` does all five steps with the real hosts, at 390 px light and 1200 px dark side by side, at full speed and with the
browser's processor at a third (`SLOW=3`). At a third the speeds are lower, and every Check, hint and answer is the same.

**Three faults that the runs showed.** The loss was on r2 at first, and spared the packets of the relay: see Decisions. The program that loads the film wrote no number in a slow guest, because the download was over before it had looked twice. And the program that makes the list left a process behind after each request, so that the first byte came later and later, after 7 seconds in the end. Its next form wrote line by line, and at a
third of the speed the first byte came after 30 seconds. Now the list is a file.

**The manual page.** curl(1) says of `time_starttransfer`: "The time, in seconds, it took from the start until the first byte was just about to be transferred."

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org: this session's network does not allow that host.
- Nothing was run on a real phone. No learner has tried the text.
