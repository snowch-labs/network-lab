# Chapter 20: BGP policy

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 11](ipv6.md). The networks are scenarios in the shared format, in `scenarios/bgp-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** ping (1.2), reading a manual page (2.1), smaller subnets (3.2), `traceroute` with `-n`, `-q 1` and `-w 1` (5.3), the longest prefix (6.1), *Destination Net Unreachable* (6.1, 7.1), `cat FILE` and `sed -i s/OLD/NEW/ FILE` (8.2), rules with *accept* that are read from the top (10.1). From chapter 17: BIRD, `pgrep -a bird` and `bird`, `birdc configure`, *Reconfigured* and *syntax error*, the router ID, `birdc show route for ADDRESS`. From chapter 18: AS, AS number, session, to announce, `import` and `export`, `birdc show route export NAME` and `birdc show route protocol NAME` (18.3). From chapter 19: AS path, a file for each neighbour, `birdc show route for ADDRESS all` (19.1), the shortest path (19.2), local preference (19.3).

Chapters 12 to 16 are not needed.

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 20.1 A filter with two rules | Yes, 4 choices | The last rule decides, or a rule for a network covers its parts too, or a router has to take what its neighbour announces | The last rule lets everything in, and a neighbour announces a network that is not its own |
| 20.2 A firm between two providers | Yes, 3 choices | The highest preference wins even for a way that nobody has announced, or a filter of BGP throws away packets | A firm announces to one provider what it has learned from the other (a route leak) |
| 20.3 Half of a network | Yes, 3 choices | The local preference or the shortest path decides before the length of the prefix | A stranger announces half of the server's network: find the announcement, and stop it |
| Chapter 20 task | No (checked task) | — | The policy is on paper: one file is a form, and the other one lets too much out |

Commands this chapter teaches, in order: `cat -n FILE` and `sed -i 5s/OLD/NEW/ FILE`, for one line only (20.1), `birdc show route` (20.3).
New words: **filter** and **rule** in BIRD, and **policy** (20.1), **route leak** (20.2), **hijack** and **RPKI** (20.3). In the file for BIRD: `import filter`, `accept`, `reject`, `if net = NETWORK then` and `bgp_local_pref = NUMBER` (20.1), `export filter` (20.2), `net ~ NETWORK` (20.3).
The option of the task's manual question is `-I` of `ping`.

Each lesson's idea in one sentence:

- **20.1** A filter goes through its rules from the top, and the first *accept* or *reject* that fits a route decides.
- **20.2** Others send their packets only where somebody has announced a way, so a firm announces only its own networks.
- **20.3** BGP compares only ways to the same network, so an announcement of a smaller part takes the packets, whatever its path and its number are.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

---

## 20.1 A filter with two rules

### The example network (scenario `bgp-two-lines`, no fault)

```text
pc ──── r1 ───────── r2 ──── server 10.0.2.10
10.0.1.10  AS 65001     AS 65002 └── shop 10.0.3.10
```

Picture: yes. Beside r2, it has the three networks that r2 announces.

Text before the choices:

> r2 announces three networks to r1:
>
> - 10.0.2.0/24, the network of the server
> - 10.0.2.128/25, the upper half of this network
> - 10.0.3.0/24, the network of the shop
>
> In place of *import all*, r1's file about r2 has a **filter**: a list of rules for the routes that come in. *net* is the network of a route. *accept* takes the route, and *reject* refuses it.
>
> ```text
> import filter {
>   if net = 10.0.2.0/24 then accept;
>   reject;
> };
> ```
>
> The command shows what r1 has got from r2.

The command, on r1:

```sh
birdc show route protocol r2
```

### Prediction

**Which networks are in the output?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | None of them | "The last rule refuses everything, and it comes last." |
| B (answer) | Only 10.0.2.0/24 | — |
| C | 10.0.2.0/24 and 10.0.2.128/25 | "The upper half is a part of 10.0.2.0/24, so the rule fits it too." |
| D | All three | "r2 announces them, so r1 has them." |

Feedback after the run:

- **A:** Not right. BIRD goes through the rules from the top, and stops at the first *accept* or *reject* that fits. For 10.0.2.0/24 that is the first rule, so the last one never sees this route.
- **B:** Right. BIRD goes through the rules from the top, and stops at the first *accept* or *reject* that fits. The first rule fits one network, exactly this one. The last rule refuses all others.
- **C:** Not right. In a filter, *=* means exactly this network. The upper half is a part of it, but 10.0.2.128/25 is a route of its own. So only the last rule fits it, and refuses it.
- **D:** Not right. r2 decides what it announces, and r1 decides what it takes. The first rule takes 10.0.2.0/24, and the last one refuses all others.
- **No guess:** Answer: B. BIRD goes through the rules from the top, and stops at the first *accept* or *reject* that fits. The first rule fits one network, exactly this one. The last rule refuses all others.

### What happened

Output (verified):

```text
BIRD 2.0.12 ready.
Table master4:
10.0.2.0/24          unicast [r2 05:13:03.465] * (100) [AS65002i]
	via 10.0.12.2 on eth1
```

> **A filter asks its rules for every route.** This is what it did with the three:
>
> | Route | First rule | Last rule |
> |---|---|---|
> | 10.0.2.0/24 | fits: *accept* | not asked any more |
> | 10.0.2.128/25 | does not fit | *reject* |
> | 10.0.3.0/24 | does not fit | *reject* |
>
> A rule without *if* fits every route. So the last rule says what happens to all that is left.
>
> **r2 does not hear about it.** It still announces three networks. On r1, the refused routes are just not there.
>
> **The whole file.** On r1, this prints it with a number in front of each line. The option `-n` does that:
>
> ```sh
> cat -n /etc/bird/r2.conf
> ```
>
> ```text
>      1	local as 65001;
>      2	neighbor 10.0.12.2 as 65002;
>      3	ipv4 { export all; import filter {
>      4	  if net = 10.0.2.0/24 then accept;
>      5	  reject;
>      6	}; };
> ```
>
> The first brace of the last line ends the filter, and the second one ends the settings for IPv4.
>
> **To change one line only,** put its number before the *s* of `sed`. This changes line 5, and no other:
>
> ```sh
> sed -i 5s/reject/accept/ /etc/bird/r2.conf
> ```
>
> **A filter can also change a route.** In 19.3, a local preference counted for all the routes of a neighbour. In a filter it is called `bgp_local_pref`, and you can give it to one network only:
>
> ```text
> bgp_local_pref = 50;
> if net = 10.0.2.0/24 then bgp_local_pref = 200;
> accept;
> ```
>
> A rule that sets a number does not end the filter. So BIRD goes on to the next rule. Here 10.0.2.0/24 first gets 50 and then 200, and is taken. Every other route is taken with 50.
>
> **Policy** is the word for what an owner decides: which routes to take, which to announce, and which to prefer. The filters write it down.
>
> Watch for: a filter that says neither *accept* nor *reject* for a route refuses it. It is clearer to write the last rule all the same.
>
> Remember: a filter reads its rules from the top, and the first *accept* or *reject* that fits a route decides.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, ping the shop. Who answers, and why?
>
>    ```sh
>    ping -c 1 10.0.3.10
>    ```
>
> 2. On r1, let the last rule take everything, and let BIRD read the file:
>
>    ```sh
>    sed -i 5s/reject/accept/ /etc/bird/r2.conf
>    ```
>
>    ```sh
>    birdc configure
>    ```
>
> 3. Count to three. What does r1 have from r2 now?
>
>    ```sh
>    birdc show route protocol r2
>    ```
>
> 4. Ping the shop from the pc again.

For the reviewer: in 1 r1 prints *From 10.0.1.1 icmp_seq=1 Destination Net Unreachable*, because it has refused the route. In 2 BIRD says *Reconfigured*, and the session stays up. In 3 all three networks are there, in no fixed order. In 4 the reply comes. The page offers to put the network back before another run.

### Fix the network and check it (scenario `bgp-bad-news`, fault `takes-everything`)

```text
             r2  AS 65020, 10.7.2.0/24, at 10.7.12.2
            /
pc ──── r1 ────── r3 ────── r4 ──── server
10.7.1.10  AS 65010  AS 65030  AS 65040  10.7.4.10
```

> The picture shows who owns which network. The server is behind r4, but the pc gets no reply from it. Somebody at r2 has typed a wrong number, so r2 announces the network of the server as its own. r1 believes it. Mistakes like this happen on the internet too.
>
> You can change only r1, because the other routers belong to others.
>
> **Should work:** r1 takes 10.7.2.0/24 from r2, and nothing else. The pc gets a reply from 10.7.4.10.
>
> 1. On the pc, ping the server. Which router answers?
>
>    ```sh
>    ping -c 1 10.7.4.10
>    ```
>
> 2. On r1, look at the two ways. Which path is shorter, and which one ends at the real owner?
>
>    ```sh
>    birdc show route for 10.7.4.10 all
>    ```
>
> 3. On r1, read the filter:
>
>    ```sh
>    cat -n /etc/bird/r2.conf
>    ```
>
> 4. Mend one line. N is its number:
>
>    ```text
>    sed -i Ns/OLD/NEW/ /etc/bird/r2.conf
>    birdc configure
>    ```
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `r1-refuses-the-wrong-route`, `pc-reaches-server`, `r1-file-is-right` | pass |
| `r1-takes-the-network-of-r2`, `nobody-typed-a-route-on-r1` | pass (they were right) |
| `the-rule-for-r2-is-right`, `r1-file-has-no-mistake`, `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird`, `r4-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird` or `r4-runs-bird` fails | BIRD does not run on every router any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. |
| `nobody-typed-a-route-on-r1` fails | r1 has a route that somebody typed. The filter should do the work. Choose **Reset network**, and change only the file. |
| `r1-file-has-no-mistake` fails | BIRD cannot read a file on r1 any more. Choose **Reset network**, and change only the word that is wrong. |
| `r1-file-is-right` passes | The filter is right now. But BIRD reads a file only when you tell it to. On r1, run this: `birdc configure`. If you have done that, count to five and choose **Check** again. If that does not help, choose **Reset network**. |
| `the-rule-for-r2-is-right` fails | The rule for 10.7.2.0/24, the network of r2, does not take it any more. It was right before. Without a number, `sed` changes every line that has the word, and with another number the wrong line. Choose **Reset network**, and put the number of the wrong rule before the *s*. |
| `pc-reaches-server` passes | The pc reaches the server now. But the filter for r2 is not as it should be: r1 takes 10.7.2.0/24 from r2, and refuses the rest. The next mistake at r2 would come in again. |
| Any other result, first or second wrong check | Go through the filter from the top, with the route 10.7.4.0/24. Does the first rule fit it? What does the next one do? |
| Any other result, later wrong checks | At the start, line 5 said *accept*, without *if*: take every other route too. It should refuse them. The line is in `/etc/bird/r2.conf` on r1. |

Done: "Lesson 20.1 done. r1 takes from r2 only what belongs to r2, and a wrong number there does no harm here."

Answer (shown after three wrong checks):

> The last rule takes everything. On r1:
>
> ```sh
> sed -i 5s/accept/reject/ /etc/bird/r2.conf
> birdc configure
> ```

Why this fix step is not the example: the `sed` of the example looks for *reject* in line 5. Here line 5 has no such word, so it changes nothing.

### Decisions for 20.1

1. **The title** says what the learner sees. The plan's "Filtering what you accept" is the idea.
2. **Three networks, one of them a half.** So each of three mistakes has a choice of its own. The half also prepares 20.3, where it matters that BIRD takes it for another network.
3. **The filter is inside the file about the neighbour.** In BIRD it often has a name, and stands elsewhere. Here one file says all about one neighbour, as in 19.1.
4. **A line number for `sed`.** Both rules have the word *accept*, so the command of 8.2 would change both. The number is one character more. `cat -n` shows it.
5. **A number for one network** is told here, and used in the task. No lesson is about it: it is 19.3 again, with a smaller reach.
6. **The wrong announcement is a slip.** It is the most common reason. 20.3 is about the same with a smaller network, which wins in another way.
7. **"Nothing else" is part of the goal.** A lower preference for r2 also brings the ping back, but r1 would still have the wrong route.

---

## 20.2 A firm between two providers

### The example network (scenario `bgp-three-corners`, no fault)

```text
             pc  10.0.1.10
              │
             r1  AS 65001, the firm
            /  \
AS 65002  r2 ── r3  AS 65003
          │      │
        user   server
   10.0.2.10   10.0.3.10
```

Picture: yes. It has the address of each router where the user's packets could come in: r1 at 10.0.12.1, and r3 at 10.0.23.3.

Text before the choices:

> A firm, with r1, has two providers, r2 and r3. The two providers also have a link of their own.
>
> r1 has a route to the server, from r3. But its file about r2 has a filter for what it announces to r2. It works like the one in 20.1, for the routes that go out. 10.0.1.0/24 is the firm's network:
>
> ```text
> export filter {
>   if net = 10.0.1.0/24 then accept;
>   reject;
> };
> ```
>
> r2 prefers what its customers announce, because they pay for it. Routes from r1 get the local preference 200, and those from r3 get 100. The user is another customer of r2.

The command, on the user:

```sh
traceroute -n -w 1 10.0.3.10
```

### Prediction

**Line 1 is r2. What is on line 2?** (The times are left out.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `2  10.0.12.1` | "r1 knows a way, and r2 prefers r1, so the packets go there." |
| B (answer) | `2  10.0.23.3` | — |
| C | `2  * * *` | "r2 sends the packets to r1, and the filter there throws them away." |

Feedback after the run:

- **A:** Not right. r2 would prefer a way through r1. But the filter on r1 lets only the firm's own network out, so r2 has never heard that r1 knows a way to the server. It has one way, through r3.
- **B:** Right. The filter on r1 lets only the firm's own network out, so r2 has never heard that r1 knows a way to the server. It has one way, through r3.
- **C:** Not right. This filter does not see packets. It decides what r1 announces. r2 has not heard of a way through r1, so it sends the packets to r3.
- **No guess:** Answer: B. The filter on r1 lets only the firm's own network out, so r2 has never heard that r1 knows a way to the server. It has one way, through r3.

### What happened

Output (verified):

```text
traceroute to 10.0.3.10 (10.0.3.10), 30 hops max, 60 byte packets
 1  10.0.2.1  1.351 ms  0.851 ms  0.679 ms
 2  10.0.23.3  1.060 ms  0.800 ms  1.079 ms
 3  10.0.3.10  1.150 ms  1.450 ms  1.380 ms
```

> This is all that r1 announces to r2. On r1:
>
> ```sh
> birdc show route export r2
> ```
>
> ```text
> BIRD 2.0.12 ready.
> Table master4:
> 10.0.1.0/24          unicast [direct1 05:13:09.707] * (240)
> 	dev eth0
> ```
>
> **Why the firm keeps quiet.** r1 knows the networks of both providers. If it announced them all, each provider would hear: "You can reach the other one through this firm." Each prefers what a customer announces, so the packets of strangers would come through the firm. Its lines are small, and it pays for them.
>
> **A route leak** is just that: a network passes on to one provider, or to another neighbour, what it should have kept to itself. On the internet, a leak of one small firm has slowed down networks in many countries.
>
> **What a network announces to a provider:** its own networks, and those of its customers, if it has any. Nothing else.
>
> **Two kinds of filter.** The rules of nft (chapter 10) look at packets. A filter of BGP looks at routes, which are news. It throws no packet away. But whoever has not heard of a way does not send packets there.
>
> Watch for: with two providers, *export all* is a leak. The firm in 19.3 had it in its files too. Nobody noticed, because the ways through the firm were longer than the others.
>
> Remember: BGP brings a network only the packets that it asks for with its announcements, so a firm announces only its own networks.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On r2, look for the ways to the server. How many are there?
>
>    ```sh
>    birdc show route for 10.0.3.10
>    ```
>
> 2. On r1, let everything out to r2, and let BIRD read the file:
>
>    ```sh
>    sed -i 5s/reject/accept/ /etc/bird/r2.conf
>    ```
>
>    ```sh
>    birdc configure
>    ```
>
> 3. Count to three, and trace the user's way again. Whose lines do the packets use now?
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.0.3.10
>    ```

For the reviewer: in 1 there is one, from r3. In 3 the packets go from r2 to 10.0.12.1, which is r1, and then to 10.0.13.3: both lines of the firm. The page offers to put the network back before another run.

### Fix the network and check it (scenario `bgp-strangers`, fault `leak`)

```text
             pc  10.7.1.10
              │
             r1  AS 65010, the firm
            /  \
AS 65020  r2 ── r3  AS 65030
          │      │
        user   server
   10.7.2.10   10.7.3.10
```

> The people in this firm say that their internet is slow. The provider with r2 has found out why: the packets of its user to the server go through the firm.
>
> The firm has two networks of its own, 10.7.1.0/24 and 10.7.5.0/24. The second one has no hosts yet.
>
> **Should work:** r1 announces the two networks of the firm to both providers, and nothing else. The packets of the user go straight from r2 to r3. The pc still reaches the user and the server.
>
> 1. On the user, trace the way:
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.7.3.10
>    ```
>
> 2. On r1, look at what it announces to each provider:
>
>    ```text
>    birdc show route export NAME
>    ```
>
> 3. On r1, read the filter that lets too much out, and mend one line. N is its number:
>
>    ```text
>    cat -n /etc/bird/NAME.conf
>    sed -i Ns/OLD/NEW/ /etc/bird/NAME.conf
>    birdc configure
>    ```
>
> Then choose **Check**.

The terminal starts on the user.

| Check | Must |
|---|---|
| `r1-tells-r2-only-its-own`, `strangers-stay-away`, `r1-file-is-right` | pass |
| `r1-tells-r3-only-its-own`, `pc-reaches-server`, `pc-reaches-user`, `r2-keeps-its-numbers`, `nobody-typed-a-route-on-r1`, `nobody-typed-a-route-on-r2` | pass (they were right) |
| `the-rules-for-the-firm-are-right`, `r1-file-about-r3-is-unchanged`, `r1-file-has-no-mistake`, `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-bird`, `r2-runs-bird` or `r3-runs-bird` fails | BIRD does not run on every router any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. |
| `nobody-typed-a-route-on-r1` or `nobody-typed-a-route-on-r2` fails | A router has a route that somebody typed. What r1 announces should decide. Choose **Reset network**, and change only the file. |
| `r2-keeps-its-numbers` fails | A file on r2 has changed. r2 belongs to the provider, and the firm cannot change it. It can only decide what r1 announces. Choose **Reset network**, and look at the files on r1. |
| `r1-file-has-no-mistake` fails | BIRD cannot read a file on r1 any more. Choose **Reset network**, and change only the word that is wrong. |
| `r1-file-is-right` passes, `r1-file-about-r3-is-unchanged` fails | The filter for r2 is right now. But the file about r3 was right before, and it has changed. Choose **Reset network**, and change only the file about r2. |
| `r1-file-is-right` passes | The filter for r2 is right now. But BIRD reads a file only when you tell it to. On r1, run this: `birdc configure`. If you have done that, count to five and choose **Check** again. If that does not help, choose **Reset network**. |
| `the-rules-for-the-firm-are-right` fails | The file about r2 does not let both networks of the firm out any more. These rules were right before. Without a number, `sed` changes every line that has the word, and with another number the wrong line. Choose **Reset network**, and put the number of the wrong rule before the *s*. |
| `strangers-stay-away` passes | The packets of the user do not pass the firm any more. But the filter for r2 is not right yet: it should let the two networks of the firm out, and refuse every other one. |
| Any other result, first or second wrong check | At the start, r1 announced three networks to r2. Which of them is not the firm's? Which rule lets it out? |
| Any other result, later wrong checks | The third network is 10.7.3.0/24, the one of the server. r1 has it from r3. At the start, line 6 in `/etc/bird/r2.conf` on r1 let it out. |

Done: "Lesson 20.2 done. The firm announces only what is its own, and the strangers use the link between the providers."

Answer (shown after three wrong checks):

> Line 6 lets the network of the server out. On r1:
>
> ```sh
> sed -i 6s/accept/reject/ /etc/bird/r2.conf
> birdc configure
> ```

Why this fix step is not the example: the `sed` of the example looks for *reject* in line 5. Here line 5 is the rule for the firm's second network, and has no such word.

### Decisions for 20.2

1. **The title** says who is there. The plan's "Filtering what you announce" is the idea.
2. **The user of a provider runs the command,** and not the firm. A leak does not hurt the packets of the one who leaks, but it brings in those of others. That is why it is noticed late.
3. **The number 200 for customers** is how providers really do it. It also makes the leaked way win, though its path is longer, so nobody needs a ring with a long side.
4. **Choice C** takes a filter of BGP for a firewall. Chapter 10 has just used the same words, *accept* and rules from the top.
5. **The leak is a rule of its own,** and the last rule is right. In 20.1 the last rule was wrong. So the learner has to compare each rule with the list of the firm's networks. It is also in another line than the wrong rule of 20.1, so the same command does not mend it.
6. **The second network of the firm has no hosts.** It is there so that "the first rule is right and the others are wrong" does not work.

---

## 20.3 Half of a network

### The example network (scenario `bgp-half-a-network`, no fault)

```text
               r2  AS 65002
        200  /    \
pc ──── r1 ─────── r4 ──── server
10.0.1.10    100   AS 65004   10.0.4.10
 AS 65001    \    /
        100    r3  AS 65003
```

Picture: yes. It has the number of each neighbour beside the link from r1, the address of each neighbour towards r1, and the network that each announces.

Text before the choices:

> The server's network is 10.0.4.0/24. It belongs to AS 65004, with r4. r1 has a way to it through each of its three neighbours. The numbers in the picture are the local preferences: 200 for r2, and 100 for the other two.
>
> r3 also announces something that does not belong to it: 10.0.4.0/25, the lower half of the server's network. The addresses 10.0.4.0 to 10.0.4.127 are in this half. No filter on r1 refuses it.

The command, on the pc:

```sh
traceroute -n -w 1 10.0.4.10
```

### Prediction

**Line 1 is r1. Which router is on line 2?** (The times are left out.)

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `2  10.0.12.2` | "The highest local preference wins, as in 19.3." |
| B | `2  10.0.14.4` | "The way straight to the owner is the shortest one, as in 19.2." |
| C (answer) | `2  10.0.13.3` | — |

Feedback after the run:

- **A:** Not right. The local preference compares ways to the same network, and 10.0.4.0/25 is another network than 10.0.4.0/24. Only r3 announces it. Both routes fit the server's address, and the longest prefix wins.
- **B:** Not right. The length of the path compares ways to the same network, and 10.0.4.0/25 is another network than 10.0.4.0/24. Only r3 announces it. Both routes fit the server's address, and the longest prefix wins.
- **C:** Right. 10.0.4.0/25 is another network than 10.0.4.0/24, and only r3 announces it. Both routes fit the server's address, and the longest prefix wins, whatever the numbers and the paths are.
- **No guess:** Answer: C. 10.0.4.0/25 is another network than 10.0.4.0/24, and only r3 announces it. Both routes fit the server's address, and the longest prefix wins, whatever the numbers and the paths are.

### What happened

Output (verified):

```text
traceroute to 10.0.4.10 (10.0.4.10), 30 hops max, 60 byte packets
 1  10.0.1.1  1.500 ms  0.567 ms  0.850 ms
 2  10.0.13.3  0.999 ms  1.000 ms  0.974 ms
 3  10.0.34.4  1.034 ms  1.299 ms  1.100 ms
 4  10.0.4.10  1.600 ms  2.880 ms  1.360 ms
```

> Without anything after it, this command shows all routes that BIRD has. On r1:
>
> ```sh
> birdc show route
> ```
>
> ```text
> BIRD 2.0.12 ready.
> Table master4:
> 10.0.4.0/25          unicast [r3 05:13:04.429] * (100) [AS65003i]
> 	via 10.0.13.3 on eth2
> 10.0.4.0/24          unicast [r2 05:13:04.344] * (100) [AS65004i]
> 	via 10.0.12.2 on eth1
>                      unicast [r4 05:13:04.344] (100) [AS65004i]
> 	via 10.0.14.4 on eth3
>                      unicast [r3 05:13:04.429] (100) [AS65004i]
> 	via 10.0.13.3 on eth2
> 10.0.1.0/24          unicast [direct1 05:13:03.517] * (240)
> 	dev eth0
> ```
>
> The networks come in no fixed order.
>
> **Two decisions, one after the other:**
>
> 1. BGP chooses the best way for each network. For 10.0.4.0/24 there are three, and r2 wins with its 200. For 10.0.4.0/25 there is only one.
> 2. Linux gets both networks. For each packet, it takes the route with the longest prefix that fits (6.1). For 10.0.4.10 that is the /25 of r3.
>
> **The last number of the path tells who announces.** In the square brackets, the /24 comes from AS 65004, its owner. The /25 comes from AS 65003, which does not own it.
>
> **This is called a hijack:** a network announces addresses that belong to somebody else, and gets their packets. Often it is a mistake, such as a wrong number, or a test that got out. Sometimes it is on purpose. Here r3 passes the packets on, so the pc notices nothing. It could as well throw them away, or read them.
>
> **What operators do against it:**
>
> - *Filters.* A provider takes from a customer only the networks that belong to this customer, as in 20.1. And each network should refuse its own networks from outside. r4 does this for all its neighbours:
>
>   ```text
>   if net ~ 10.0.4.0/24 then reject;
>   accept;
>   ```
>
>   With *=*, a rule fits exactly one network. With *~*, it fits this network and every part of it.
> - *Signed origins.* The owner of a network signs which AS may announce it, and how long the prefix may be. This is called **RPKI**. A router can compare each route with these signatures, and refuse the ones that do not fit.
>
> Watch for: r4 cannot see the hijack in its own packets. Its filter keeps the false route away from r4, and not from r1. So owners let somebody outside watch their networks, too.
>
> Remember: numbers and paths compare ways to one network. A smaller part is another network, so its route gets the packets, whatever the numbers and the paths are.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On r1, ask for the upper half of the server's network. Which neighbour gets packets for 10.0.4.200?
>
>    ```sh
>    birdc show route for 10.0.4.200
>    ```
>
> 2. On r1, take nothing from r3 any more:
>
>    ```sh
>    sed -i s/all/none/ /etc/bird/r3.conf
>    ```
>
>    ```sh
>    birdc configure
>    ```
>
> 3. Count to three. Which way do the packets of the pc take now?
>
>    ```sh
>    traceroute -n -q 1 -w 1 10.0.4.10
>    ```

For the reviewer: in 1 the /24 answers, with r2 first. In 2 only *import all* changes, because `sed` changes the first match in a line. In 3 the packets go through 10.0.12.2, which has 200. The page offers to put the network back before another run.

### Fix the network and check it (scenario `bgp-stranger`, fault `taken`)

```text
           r2 ───────── r4 ──── server
          /  AS 65020    AS 65040  10.7.4.10
pc ──── r1
10.7.1.10 \  AS 65030    AS 65050
 AS 65010  r3 ───────── r5 ──── 10.7.5.0/24
                         10.7.35.5
```

> You run r1. Since this morning, the pc gets no reply from the server. All sessions are up, and nobody has touched r1. The picture shows who owns which network.
>
> The files about r2 and r3 on r1 each have a filter with one rule that refuses a network. For now it names 10.7.0.0/24, which nobody uses.
>
> **Should work:** r1 refuses the false announcement, and still takes the other routes. The pc gets a reply from 10.7.4.10.
>
> 1. On the pc, ping the server. Which router answers?
>
>    ```sh
>    ping -c 1 10.7.4.10
>    ```
>
> 2. On r1, look at all routes, and compare their owners with the picture. Which announcement is false, and which neighbour passes it on?
>
>    ```sh
>    birdc show route
>    ```
>
> 3. On r1, let the filter for this neighbour refuse the network of the server, with all its parts:
>
>    ```text
>    cat -n /etc/bird/NAME.conf
>    sed -i Ns/OLD/NEW/ /etc/bird/NAME.conf
>    birdc configure
>    ```
>
> N is the number of the line. The part after the slash can stay, so give `sed` only the numbers before it, such as 7.0.0. A slash in OLD or NEW would confuse `sed`.
>
> Then choose **Check**.

The terminal starts on the pc.

| Check | Must |
|---|---|
| `r1-refuses-the-false-route`, `pc-reaches-server` | pass |
| `r1-keeps-the-true-route`, `r1-keeps-the-network-of-r5`, `nobody-typed-a-route-on-r1` | pass (they were right) |
| `r3-file-names-it`, `r2-file-is-unchanged`, `r1-files-have-no-mistake`, `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird`, `r4-runs-bird`, `r5-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird`, `r4-runs-bird` or `r5-runs-bird` fails | BIRD does not run on every router any more. This prints nothing where it is missing: `pgrep -a bird`. Start it there: type `bird`. If that prints *syntax error*, there is a mistake in a file, so choose **Reset network**. |
| `nobody-typed-a-route-on-r1` fails | r1 has a route that somebody typed. It would hide the false one, and not stop it. Choose **Reset network**, and change only the filter. |
| `r1-files-have-no-mistake` fails | BIRD cannot read a file on r1 any more. Choose **Reset network**, and change only the address in the rule. |
| `r2-file-is-unchanged` fails | The file about r2 has changed. But r2 passes on the true announcement, of AS 65040, and r1 needs it. The false one comes from the other neighbour. Choose **Reset network**, and look at the first square brackets of each route: they name the neighbour that it comes from. |
| `r3-file-names-it` passes | The filter for r3 names the right network now. But BIRD reads a file only when you tell it to. On r1, run this: `birdc configure`. If you have done that, count to five and choose **Check** again. If that does not help, choose **Reset network**. |
| `r1-refuses-the-false-route` passes | The false route is gone from r1. But the filter for r3 is not right yet. It should refuse the network of the server with all its parts, and take everything else, such as 10.7.5.0/24. Choose **Reset network**, and change only the address in the rule. |
| Any other result, first or second wrong check | At the start, two routes on r1 fit the address of the server. In the square brackets at the end of each stands who announces it. The picture says who owns this network. |
| Any other result, later wrong checks | The false route is 10.7.4.0/25. It comes from AS 65050, and r3 passes it on. So the rule in `/etc/bird/r3.conf` on r1 has to name 10.7.4.0/24. With the *~*, it then fits the half too. |

Done: "Lesson 20.3 done. r1 refuses the false announcement. Now tell the owner of r5, and the one of r3, who should have refused it too."

Answer (shown after three wrong checks):

> r5, with AS 65050, announces half of the server's network, and r3 passes this on. On r1:
>
> ```sh
> sed -i 4s/7.0.0/7.4.0/ /etc/bird/r3.conf
> birdc configure
> ```

Why this fix step is not the example: with the example's commands, r1 would take nothing from r3. Here the file about r3 has no *import all*, so its `sed` changes nothing that matters: it makes *export none*, and r1 still takes the false route.

### Decisions for 20.3

1. **From the side of the one who finds it.** The plan's fix step is "Find the hijack". The example is ready, and no step shows how to announce somebody else's network. The learner reads who announces what, and refuses it.
2. **The title.** The plan's "Taking over someone's prefix" says who gets the packets. This one says only what is announced.
3. **Three ways again, as in 19.3.** The learner has just learned that the number and then the path decide. Each of the two has a choice of its own, and both are wrong here.
4. **r3 passes the packets on in the example,** and in the fix step r5 does not. The first shows that a hijack can go unnoticed, and the second is what most of them look like.
5. **The rule is there, and names an unused network.** The learner's work is to find out which neighbour, and which network. To write a whole rule on a phone would add only typing.
6. **The filter stands on r1,** which is not the best place: r3 should refuse it for everybody. But r1 is the router that the learner runs, and the page says so at the end.
7. **RPKI in two sentences.** BIRD can compare routes with a list of who may announce what. An example with it would be a lesson of its own.

---

## Chapter 20 task: A policy for two providers

### The network (scenario `bgp-policy-task`, fault `not-joined-yet`)

```text
               r2  AS 65020, expensive
             /    \            ┌── server 10.7.4.10
pc ──── r1         r4 ─────────┤
10.7.1.10    \    /  AS 65040  └── backup 10.7.5.10
 AS 65010      r3  AS 65030, cheap
```

Picture: yes.

> A firm, with r1, gets two providers. The line to r3 is cheap, and the line to r2 is expensive. The owner of the firm has written down the policy:
>
> 1. r1 announces the firm's network, 10.7.1.0/24, to both providers, and nothing else.
> 2. The firm's packets leave by the cheap line, through r3.
> 3. Only packets to 10.7.5.0/24, the network of the backup, leave by the expensive line, through r2. The nightly copies would fill the cheap one.
> 4. When one line fails, the other one takes over. So r1 takes the routes of both providers.
>
> BIRD does not run on r1 yet. The file about r2 is still a form: put the right words and numbers in the place of the words in capitals. The file about r3 is ready, says a colleague. It gives the routes from r3 the number 100. Nobody has checked it.

The terminal starts on r1. The task has two parts. This is the form, `/etc/bird/r2.conf`:

```text
     1	local as 65010;
     2	neighbor 10.7.12.2 as 65020;
     3	ipv4 { import filter {
     4	  bgp_local_pref = NORMAL;
     5	  if net = 10.7.5.0/24 then bgp_local_pref = SPECIAL;
     6	  accept;
     7	}; export filter {
     8	  if net = 10.7.1.0/24 then OWN;
     9	  REST;
    10	}; };
```

**Part 1: write the policy**

> **Done when:** r1 does what the four points say, and has both networks from both providers.
>
> When you change a file while BIRD runs, let it read the file again: `birdc configure`
>
> Where to look: rules, line numbers and a number for one network are in 20.1, what a firm announces is in 20.2, and which number wins is in 19.3. If you want to begin again, choose **Reset network**.

| Check | Must |
|---|---|
| `both-ways-are-ready`, `server-goes-by-r3`, `backup-goes-by-r2`, `r1-tells-r2-only-its-own`, `r1-tells-r3-only-its-own` | pass |
| `nobody-typed-a-route-on-r1` | pass (it was right) |
| `r2-form-is-filled`, `r1-files-have-no-mistake`, `r1-takes-from-both`, `r2-file-lets-only-its-own-out`, `normal-is-lower`, `special-is-higher`, `r3-file-lets-only-its-own-out`, `r1-runs-bird`, `r2-runs-bird`, `r3-runs-bird`, `r4-runs-bird` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `nobody-typed-a-route-on-r1` fails | r1 has a route that somebody typed. The filters should do the work. Choose **Reset network**, and begin again. |
| `r2-runs-bird`, `r3-runs-bird` or `r4-runs-bird` fails | BIRD does not run on r2, r3 and r4 any more, and at first it did. These routers belong to others. Choose **Reset network**, and work only on r1. |
| `r2-form-is-filled` fails | In the form on r1, there is still a word in capitals. OWN and REST become *accept* or *reject*. NORMAL and SPECIAL become numbers. |
| `r1-files-have-no-mistake` fails | BIRD cannot read a file on r1. When you start BIRD, or let it read the file again, its message names the file and the line: *r2.conf:4* is line 4 of the file about r2. If you do not find the mistake, choose **Reset network**. |
| `r1-takes-from-both` fails | In one of the files, the import filter does not end with *accept* any more, so r1 does not take the routes of this provider. Point 4 of the policy needs both. Without a number, `sed` changes every line that has the word. Choose **Reset network**, and put the number of one line before the *s*. |
| `r2-file-lets-only-its-own-out` fails | Look at the export filter in the file about r2, and at point 1 of the policy. What happens to the firm's own network, and what to every other one? |
| `normal-is-lower` fails | The highest number wins, and normally that should be the one of r3. At the start, it was 100. So the number in place of NORMAL has to be lower than the one of r3. With equal numbers, r2 would win here, because it has the lower router ID. |
| `special-is-higher` fails | For the network of the backup, r2 should win. So the number in place of SPECIAL has to be higher than the one of r3, which was 100 at the start. |
| `r3-file-lets-only-its-own-out` fails | The file about r2 is right now. But your colleague's file about r3 is not. Compare its export filter, rule by rule, with point 1 of the policy. |
| `r1-runs-bird` fails | Both files are right now. But no BIRD runs on r1 to read them. Start it there: type `bird`. |
| Any other result | Both files are right now. But BIRD reads a file only when you tell it to. On r1, run this: `birdc configure`. If you have done that, count to five and choose **Check** again. If that does not help, choose **Reset network**. |

Passed: "Right. Part 1 is done. The policy of the firm is in its two files, and r1 follows it."

Answer (shown after three wrong checks):

> On r1, fill in the form. Any number below 100 is right for NORMAL, and any number above 100 for SPECIAL:
>
> ```sh
> sed -i s/NORMAL/50/ /etc/bird/r2.conf
> sed -i s/SPECIAL/200/ /etc/bird/r2.conf
> sed -i s/OWN/accept/ /etc/bird/r2.conf
> sed -i s/REST/reject/ /etc/bird/r2.conf
> ```
>
> In the file about r3, the last rule lets everything out:
>
> ```sh
> sed -i 8s/accept/reject/ /etc/bird/r3.conf
> bird
> ```
>
> If BIRD runs on r1 already, use this in place of the last line: `birdc configure`. If you have changed something else before, choose **Reset network** first.

**Part 2: find an option in the manual**

> Once part 1 is done, you want to try the line to the backup from r1. But a plain ping from there to 10.7.5.10 gets no reply. r1 sends it with its address on the line, 10.7.12.1. Nobody announces the network of the line, so r4 has no way back to it.
>
> r1 has another address, 10.7.1.1, in the network that the firm announces. **Which option of ping sends the pings with an address that you choose?** Type it as the manual writes it.
>
> The answer is in the manual page of ping, under `OPTIONS`:
>
> ```sh
> man ping
> ```

The learner types the option. The page takes `-I`, also in quotation marks, with an address or an interface after it, and in a whole command with `ping`.

| Typed | Reply |
|---|---|
| `I`, `ping I` | Almost. An option begins with a dash. |
| `-i` | Almost. Capitals matter here. The small one sets how long ping waits between two pings. |
| `-S`, `-s` | Not this one. It is about a size, and not about an address. |
| `-c`, `-w`, `-W` | Not this one. It is about how many pings there are, or how long ping waits. |
| `-n` | Not this one. It is about the names of hosts. |
| `-B` | Not this one. It keeps the address that ping has chosen. You want to choose it yourself. |
| Any other option that begins with a dash | Not this one. Look for an option whose text speaks of the source address. |
| Anything else | Not this one. Look in the section `OPTIONS` for an option whose text speaks of the source address. |

Right: "**Right: `-I`.** Once part 1 is done, try it on r1:", with `ping -c 1 -I 10.7.1.1 10.7.5.10` in a block. "Without it, a router can seem to be cut off when only its own pings are. The option also takes the name of an interface, and then ping sends out of this one."

Answer (shown after three wrong tries): "The option is `-I`."

Done: "Chapter 20 done. You can write down what a network takes, announces and prefers, and you can find a false announcement."

### Decisions for the task

1. **The plan's task,** "Write the policy for a network with two providers". The learner fills in the words that decide, and does not type a whole filter: the terminal has one line and no editor.
2. **Two files.** The form is about writing, and the colleague's file about reading. Its mistake is the leak of 20.2, which nobody in the firm would notice: all pings work.
3. **Any two numbers are right** as long as r3 stands between them.
4. **What comes in is not in the policy.** The providers decide which way they send. To ask them for another way needs a longer path, and this chapter leaves it out.
5. **BIRD starts last,** as in the task of chapter 18. So every value can be right before anybody outside hears of it.
6. **The manual question** comes from the policy itself: because the firm announces only its own network, the pings of r1 get no replies. The option is used on real routers every day.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `birdc` | Talks to BIRD while BIRD runs. | `man bird` | [bird(8)](https://manpages.debian.org/bookworm/bird2/bird.8.en.html) |
| `traceroute -n -q 1 -w 1 ADDRESS` | Shows the routers on the way, with one packet for each, and at most a second for each reply. | `man traceroute` | [traceroute(1)](https://manpages.debian.org/bookworm/traceroute/traceroute.1.en.html) |
| `ping -c 1 ADDRESS` | Sends one ping. | `man ping` | [ping(8)](https://manpages.debian.org/bookworm/iputils-ping/ping.8.en.html) |

The course has these pages already. The page of BIRD says nothing about filters, and sends the reader to the website of BIRD, so the lessons explain every word of theirs. Before the guess, no note says in which order the rules are read (20.1), what an announcement does (20.2), or which prefix wins (20.3). In the task, no note names the option.

---

## In the guest

- **No new program and no new module.**
- **BIRD's own file** `/etc/bird/bird.conf` is in each scenario, as in chapter 19, and no lesson shows it. The false networks of 20.1 and 20.3 are in it, as `protocol static`. BIRD announces them, and does not give them to Linux on the router that announces them.
- **r5 and the r2 of 20.1 refuse the true route,** so they have no way to the server, and say *Destination Net Unreachable*. With the true route, r3 and r5 would send a packet back and forth.
- **The hosts at the ends answer every packet of a trace.** Linux limits such answers, and a trace right after another one could show a `*` for them. So every host has `net.ipv4.icmp_ratelimit` set to 0, as in chapter 19.
- **r4 refuses its own network from outside** in 20.3. Without this, r4 itself would believe in the half, and send the server's packets away.
- **Linux limits how often a router says that it has no route,** and traceroute then prints `*` for r5. So the fix steps of 20.1 and 20.3 use ping.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), with `spike/v86/bench/bgp-policy-steps.mjs`:

- **The outputs** of every quoted command, each fix, each wrong answer that a hint names, and other right answers. Times change from run to run.
- **The example is not the answer (issue #20).** The commands of each example and of its Try it ran on the hosts of the network to fix, and did not mend it.
- **20.1** Refused: the file alone; both rules changed by a `sed` without a line number; a higher preference for r3, though the ping then works; a route typed by hand. The three rules with a number for one network gave 200 to 10.0.2.0/24, and 50 to the other two.
- **20.2** Refused: all rules changed; lower numbers on r2; a changed file about r3; nothing taken from r3, though the strangers then stay away.
- **20.3** Refused: the rule in the file about r2; *reject* as the last rule for r3, though the ping then works. Accepted: the rule with the half, 10.7.4.0/25.
- **Task** Accepted: other numbers, and `birdc configure` after BIRD was started too early. Refused: each part left out; a file about r3 in which `sed` has changed every *accept*; and 100 for NORMAL, where r2 wins with the lower router ID.
- **Memory.** With five routers and two hosts up, `free` shows 23 of 95 MB available.

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org.
- RPKI: nothing in the lab uses it.
- What leaks and hijacks have done on the internet is general knowledge, and not from a source that this document names.
- Nothing was run on a real phone. No learner has tried the text.

---

## What I left out

- **Making a path longer on purpose,** by putting one's own number into it more than once. It is how a network asks others to use another way in. Issue #80.
- **RPKI in the lab,** and **communities,** the marks that a network can put on a route for others. The plan of Part 4 does not have them. Issue #81.
- **Filters with a name,** and lists of networks in one rule.
