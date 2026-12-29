# Chapter 10: Firewalls

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 9](nat.md). The networks are scenarios in the shared format, in `scenarios/fw-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** loopback and 127.0.0.1 (1.3), ping and its output (1.2), reading a manual page (2.1), tcpdump and its output (2.2, 2.4), a prefix (3.1), a router that passes packets on (5.4), a narrow link and the message *Frag needed* (7.3, 7.4),
a firewall with its table, chain and rule, `nft list ruleset` and `nft delete table` (7.4), `nft add rule` and `nft flush chain` (9.1), `tcpdump -i any`, `ip saddr ADDRESS accept`, and the note that a router keeps about each conversation (9.2), `wget -qO - ADDRESS`, ports, and
*Connection refused* and *Connection timed out* (9.3).

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 10.1 A firewall on the way | Yes, 3 choices | A firewall on the way stops whatever its rules name, in any list | A rule drops the port of the page for everybody, and not that of the page for the staff |
| 10.2 Two rules for one host | Yes, 3 choices | The more exact rule wins, or the one that drops, or the newest | The rule for the office stands below the one that drops the port |
| 10.3 An office that lets nobody in | Yes, 3 choices | A reply belongs to the request, so it may pass too | A shop's own firewall drops the answers that the shop asked for |
| 10.4 Only what is on the list | Yes, 3 choices | A firewall is for what comes from other hosts | A router's list does not name the pings of a monitor |
| Chapter 10 task | No (checked task) | — | A server that lets in only itself |

Commands this chapter teaches, in order: `nft add rule ip TABLE CHAIN tcp dport PORT drop`, `nft -a list ruleset` and `nft delete rule ip TABLE CHAIN handle NUMBER` (10.1), `nft insert rule ip TABLE CHAIN RULE`, also with `handle NUMBER` (10.2),
`ct state established,related accept` (10.3), `iifname lo accept` and `icmp type echo-request accept` (10.4). Shown in a closed list, and not needed later: `nft add table` and `nft add chain` (10.1).
New words: **handle** (10.1), **connection tracking** and **state** (10.3), **default drop** (10.4). In the lists of nft: `hook output` (10.1), `ct state`, `established`, `related` and `new` (10.3), `icmp type echo-request` (10.4). No new messages. The option of the task's manual question is `-c`.

Each lesson's idea in one sentence:

- **10.1** A firewall has a list for packets to the host itself and another one for packets that it passes on.
- **10.2** nft reads a list from the top, and the first rule that accepts or drops the packet decides.
- **10.3** A reply is a packet of its own, and a rule for the state of its conversation lets it in.
- **10.4** With default drop, everything that should work needs a rule, also what a host sends to itself.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables and the "Should work" lines, a command
stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

**The learner types no braces.** A rule fits on the one line of the page's terminal. A new list needs braces, semicolons and quotation marks, which are hard to type on a phone. So the networks bring the tables and the lists, 10.1
shows in a closed part how one is made, and the task says where a server keeps them.

---

## 10.1 A firewall on the way

### The example network (scenario `fw-on-the-way`, no fault)

```text
visitor ──── outside ──── r1 ──── inside ──── web
10.0.1.50        10.0.1.1  10.0.2.1        10.0.2.80
```

Picture: yes. It shows that r1 stands between the visitor and web.

Text before the choices:

> r1 has a firewall. On r1, `nft list ruleset` prints this:
>
> ```text
> table ip guard {
> 	chain incoming {
> 		type filter hook input priority filter; policy accept;
> 		tcp dport 80 drop
> 	}
>
> 	chain passing {
> 		type filter hook forward priority filter; policy accept;
> 	}
> }
> ```
>
> The rule in the first list drops packets to port 80, where web servers wait. The second list is empty.
>
> The visitor asks web for its page.

The command, on the visitor:

```sh
wget -qO - 10.0.2.80
```

### Prediction

**What does wget print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `wget: can't connect to remote host (10.0.2.80): Connection timed out` | "The packet goes through r1, and r1 drops port 80." |
| B | `wget: can't connect to remote host (10.0.2.80): Connection refused` | "r1 says no in web's place." |
| C (answer) | `Welcome to the library.` | — |

Feedback after the run:

- **A:** Not right. The rule is in the list with *hook input*, and that one is for packets to r1 itself. The visitor's packets only pass through r1, so they never meet this rule.
- **B:** Not right. No rule here says no: *drop* is silent. And this rule is in the list with *hook input*, for packets to r1 itself. The visitor's packets only pass through r1, so they never meet it.
- **C:** Right. The rule is in the list with *hook input*, and that one is for packets to r1 itself. The visitor's packets only pass through r1.
- **No guess:** Answer: C. The rule is in the list with *hook input*, and that one is for packets to r1 itself. The visitor's packets only pass through r1.

### What happened

Output (verified):

```text
Welcome to the library.
```

> **A list is for one kind of packet.** The word after *hook* says which:
>
> | Word | The list is for |
> |---|---|
> | `hook input` | Packets to this host itself |
> | `hook forward` | Packets that this host passes on, as a router does |
> | `hook output` | Packets that programs on this host send |
>
> The names *incoming* and *passing* are free: whoever made the lists chose them. Only the hook counts.
>
> So a firewall on a router has to use *hook forward* to protect the hosts behind it. With *hook input* it protects only the router.
>
> **To drop port 80 for web.** Add the rule to the other list:
>
> ```sh
> nft add rule ip guard passing tcp dport 80 drop
> ```
>
> After `nft add rule` stand the table and the list, and then the rule itself: which packets, and what to do with them. *dport* is the port that a packet goes to, as in 9.3.
>
> **To take one rule away.** You need its number. The option `-a` prints it:
>
> ```sh
> nft -a list ruleset
> ```
>
> ```text
> table ip guard { # handle 1
> 	chain incoming { # handle 1
> 		type filter hook input priority filter; policy accept;
> 		tcp dport 80 drop # handle 2
> 	}
>
> 	chain passing { # handle 3
> 		type filter hook forward priority filter; policy accept;
> 		tcp dport 80 drop # handle 4
> 	}
> }
> ```
>
> The number is called the **handle**. The table and the lists have one too: use the one in the line of the rule. This takes the last rule away:
>
> ```sh
> nft delete rule ip guard passing handle 4
> ```
>
> Emptying the whole list, as in 9.1, would take the good rules away too.
>
> Watch for: a rule in the wrong list does nothing, and nft does not warn you. So test from the host that you want to keep out.
>
> Remember: *hook input* is for packets to the host itself, and *hook forward* for packets that it passes on.

> **What do the other words mean?** (closed on the page)
>
> | Word | Meaning |
> |---|---|
> | `type filter` | The rules in this list let packets pass or drop them. A list of *type nat* changes addresses, as in 9.1. |
> | `priority filter` | The place among other lists for the same hook. *filter* stands for the number 0, and lower numbers come first. |
> | `policy accept` | A packet that no rule in the list decides about may pass. |

> **How is a list made?** (closed on the page)
>
> In this course the networks bring their tables and lists. On a machine of your own, you make the table first, and then a list in it:
>
> ```text
> nft add table ip guard
> nft add chain ip guard passing '{ type filter hook forward priority filter; policy accept; }'
> ```
>
> The quotation marks are there because the shell would end the command at the first semicolon.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. r1 has a web page too. Ask for it from the visitor. Does the rule fit now?
>
>    ```sh
>    wget -qO - 10.0.1.1
>    ```
>
> 2. On r1, add the rule to the other list. Then ask web again from the visitor.
>
>    ```sh
>    nft add rule ip guard passing tcp dport 80 drop
>    ```
>
>    ```sh
>    wget -qO - 10.0.2.80
>    ```
>
> 3. On r1, find the number of the new rule, and take the rule away:
>
>    ```sh
>    nft -a list ruleset
>    ```
>
>    ```text
>    nft delete rule ip guard passing handle NUMBER
>    ```

For the reviewer: 1 prints *Connection timed out*, and so does wget in 2. The number in 3 is 4 when the rule was added once. After 3 the visitor gets the page again.

### Fix the network and check it (scenario `fw-wrong-port`, fault `drops-the-page`)

```text
visitor ───┐
10.7.1.50  ├── outside ──── r1 ──── inside ──── web
stranger ──┘         10.7.1.1  10.7.2.1        10.7.2.80
10.7.1.66
```

> web has two pages: one for everybody at port 80, and one for its staff at port 8080. r1 should keep people outside away from the page for the staff. It also drops everything from the stranger, who has sent web far too many requests.
>
> Now the visitor gets the wrong one of the two pages.
>
> **Should work:** the visitor gets *Welcome to the theatre.* from 10.7.2.80, and nothing from 10.7.2.80:8080. The stranger stays out.
>
> 1. On r1, look at the rules and their numbers:
>
>    ```sh
>    nft -a list ruleset
>    ```
>
> 2. Take the wrong rule away:
>
>    ```text
>    nft delete rule ip TABLE CHAIN handle NUMBER
>    ```
>
> 3. Add the right one:
>
>    ```text
>    nft add rule ip TABLE CHAIN tcp dport PORT drop
>    ```
>
> Then choose **Check**.

The terminal starts on r1.

| Check | Must |
|---|---|
| `visitor-gets-the-page`, `staff-page-is-closed` | pass |
| `stranger-stays-out`, `web-has-its-page`, `web-has-its-staff-page`, `list-is-there` | pass (they were right) |
| `rule-drops-80`, `rule-drops-8080` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `web-has-its-page` or `web-has-its-staff-page` fails | web does not give both of its pages inside any more, and at first it did. Choose **Reset network**, and change only the list on r1. |
| `list-is-there` fails | r1 has no list *transit* in a table *shield* any more. Choose **Reset network**, and take away only one rule. |
| `stranger-stays-out` fails | The stranger gets in now. The rule that drops everything from 10.7.1.66 was right. Choose **Reset network**, and take away only the other rule, by its number. |
| `visitor-gets-the-page` fails, `rule-drops-80` passes, first or second wrong check | The visitor does not get the page for everybody, because a rule on r1 still drops its port. On r1, run `nft -a list ruleset`. Which rule names the port of the page for everybody? |
| The same, later wrong checks | The rule *tcp dport 80 drop* is the wrong one. The number after *handle* in its own line is the one to take it away with. |
| `visitor-gets-the-page` fails | No rule drops only port 80 any more, but the page for everybody still does not get through. Another rule drops too much. Choose **Reset network**, and take away only the wrong rule. |
| `rule-drops-8080` fails | The visitor gets the page for everybody now, and the page for the staff too. No rule drops port 8080 yet. Add one to the list *transit* in the table *shield*. |
| Any other result | There is a rule for port 8080, but it does not stop the visitor. It may name the wrong interface or address, or stand below a rule that accepts. Choose **Reset network**, and add only `tcp dport 8080 drop`. |

Done: "Lesson 10.1 done. Visitors get their page, and the page for the staff is closed to them."

Answer (shown after three wrong checks):

> The rule *tcp dport 80 drop* stopped the page for everybody. On r1, find its number:
>
> ```sh
> nft -a list ruleset
> ```
>
> Take it away with this number, and add the right rule:
>
> ```text
> nft delete rule ip shield transit handle NUMBER
> nft add rule ip shield transit tcp dport 8080 drop
> ```

Why this fix step is not the example: the rule that the example adds is the very fault here, and the table and the list have other names.

### Decisions for 10.1

1. **The title.** "A rule that drops" is a hint: a learner who reads it expects that something is dropped. The new title says only where the firewall stands.
2. **The hook is the question.** What *drop* does was shown in 9.2. What people get wrong in practice is the list: a rule in *input* on a router protects nobody behind it.
3. **The rules are in the text before the guess.** Reading them is the skill. The learner has met *hook forward* in 7.4 and *hook input* in 9.2.
4. **A second rule that is right** in the network to fix. It gives a reason to take away one rule by its number, and not to empty the list.
5. **`reject` works in the guest, and no text names it.** A learner who finds it in the manual may use it, and the check takes it. Chapter 13 teaches it (13.4).

---

## 10.2 Two rules for one host

### The example network (scenario `fw-two-rules`, no fault)

```text
pc ─────┐
10.0.1.10├── lan ──── web
kiosk ──┘            10.0.1.80
10.0.1.66
```

Picture: yes. It has the address of the kiosk, which one of the rules names.

Text before the choices:

> web has a firewall of its own, with one list for packets to web itself. Its first rule was made for all visitors of the page. Today somebody added the second one, to keep out the kiosk, 10.0.1.66:
>
> ```text
> table ip guard {
> 	chain incoming {
> 		type filter hook input priority filter; policy accept;
> 		tcp dport 80 accept
> 		ip saddr 10.0.1.66 drop
> 	}
> }
> ```
>
> The kiosk asks for the page.

The command, on the kiosk:

```sh
wget -qO - 10.0.1.80
```

### Prediction

**What does wget print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `wget: can't connect to remote host (10.0.1.80): Connection timed out` | "The rule for the one host is more exact", or "a rule that drops always wins", or "the newest rule counts." |
| B (answer) | `Welcome to the museum.` | — |
| C | `wget: can't connect to remote host (10.0.1.80): Connection refused` | "A host that is locked out is told so." |

Feedback after the run:

- **A:** Not right. Both rules fit this packet. nft reads the list from the top, and the first rule accepts the packet. So nft never comes to the second one.
- **B:** Right. Both rules fit this packet. nft reads the list from the top, and the first rule accepts the packet. So nft never comes to the second one.
- **C:** Not right. No rule here says no. Both rules fit this packet. nft reads the list from the top, and the first rule accepts the packet. So nft never comes to the second one.
- **No guess:** Answer: B. Both rules fit this packet. nft reads the list from the top, and the first rule accepts the packet. So nft never comes to the second one.

### What happened

Output (verified):

```text
Welcome to the museum.
```

> **The first rule that accepts or drops a packet decides.** The rest of the list is not read for this packet. It does not matter which rule is newer, or which one is more exact. With routes that was different: there the longest prefix wins, wherever it stands (6.1).
>
> **The second rule is not useless.** It drops everything from the kiosk that the first rule does not fit. A ping has no port 80, so web does not answer the kiosk's ping.
>
> **To put a rule at the top of a list.** Use `insert` in place of `add`:
>
> ```sh
> nft insert rule ip guard incoming ip saddr 10.0.1.66 drop
> ```
>
> | Command | Where the rule goes |
> |---|---|
> | `nft add rule ip guard incoming …` | To the end of the list |
> | `nft insert rule ip guard incoming …` | To the top of the list |
> | `nft insert rule ip guard incoming handle 3 …` | Just above the rule with the handle 3 |
>
> **To move a rule.** Take it away, and put it back at its new place.
>
> **From the exact to the general.** Most lists have the rules for single hosts at the top, and below them those for many.
>
> Watch for: the first rule decides only inside its own list. If a host has two tables with a list for the same hook, a packet has to pass both.
>
> Remember: nft reads a list from the top, and the first rule that accepts or drops the packet decides.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. Ping web from the kiosk. Which of the two rules decides now?
>
>    ```sh
>    ping -c 1 10.0.1.80
>    ```
>
> 2. On web, put a rule for the kiosk at the top. Then ask for the page from the kiosk again.
>
>    ```sh
>    nft insert rule ip guard incoming ip saddr 10.0.1.66 drop
>    ```
>
>    ```sh
>    wget -qO - 10.0.1.80
>    ```
>
> 3. On web, look at the list. Which rule is not needed any more?
>
>    ```sh
>    nft -a list ruleset
>    ```

For the reviewer: 1 prints no reply, because the second rule drops the ping. wget in 2 prints *Connection timed out*. In 3 the rule for the kiosk stands at the top and at the end, and the one at the end never decides.

### Fix the network and check it (scenario `fw-late-rule`, fault `office-comes-last`)

```text
pc ───────┐                             ┌─── web        10.7.2.80
10.7.1.10 ├── office ──── r1 ──── hall ─┤
laptop ───┘       10.7.1.1  10.7.2.1    └─── visitor    10.7.2.50
10.7.1.66
```

> A town hall. web has a page for everybody at port 80, and one for the office at port 8080. The laptop was stolen, and it still has an address of the office. So web drops everything that comes from it.
>
> Now nobody in the office gets the page at port 8080.
>
> **Should work:** the pc gets *For the office only.* from 10.7.2.80:8080. The laptop gets nothing from web, and the visitor gets only the page for everybody.
>
> 1. On web, look at the rules. For a packet from the pc to port 8080, which rule is the first that fits?
>
>    ```sh
>    nft -a list ruleset
>    ```
>
> 2. Move a rule, so that each packet meets the right one first. Take it away, and put it back at its new place:
>
>    ```text
>    nft delete rule ip TABLE CHAIN handle NUMBER
>    nft add rule ip TABLE CHAIN RULE
>    nft insert rule ip TABLE CHAIN RULE
>    nft insert rule ip TABLE CHAIN handle NUMBER RULE
>    ```
>
> Then choose **Check**.

The terminal starts on web.

| Check | Must |
|---|---|
| `pc-gets-the-office-page` | pass |
| `laptop-stays-out`, `visitor-stays-out`, `visitor-gets-the-page`, `web-has-both-pages`, `list-is-there` | pass (they were right) |
| `rule-for-the-laptop`, `rule-for-the-office`, `rule-for-the-rest` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `web-has-both-pages` fails | The program with the page for the office does not run on web any more. Choose **Reset network**, and change only the list. |
| `list-is-there` fails | web has no list *entry* in a table *door* any more. Choose **Reset network**, and move only one rule. |
| `laptop-stays-out` fails, `rule-for-the-laptop` passes | The laptop gets in now. A rule that accepts its packets stands above the one that drops the laptop. The laptop has an address of the office, so a rule for the office fits it too. The rule for the laptop has to come first. |
| `laptop-stays-out` fails | The laptop gets in now, because the rule that dropped it is gone. Choose **Reset network**, and move only one of the other two rules. |
| `visitor-stays-out` fails, `rule-for-the-rest` fails | The visitor gets the page for the office now, because no rule drops port 8080 for the rest. Put `tcp dport 8080 drop` back, below the rule for the office. |
| `visitor-stays-out` fails | The visitor gets the page for the office now. A rule that accepts more than the office stands above the one that drops port 8080. Choose **Reset network**, and move only one rule. |
| `visitor-gets-the-page` fails | The visitor does not get the page for everybody any more, and at first it did. A rule drops too much. Choose **Reset network**, and move only one rule. |
| `rule-for-the-office` fails | No rule lets the office have port 8080 now. Put it back, above the rule that drops this port: `ip saddr 10.7.1.0/24 tcp dport 8080 accept`. |
| Any other result, first or second wrong check | The pc still does not get the page. On web, read the list from the top with the pc's packet in mind: from 10.7.1.10, to port 8080. Which rule fits it first? |
| Any other result, later wrong checks | The rule *tcp dport 8080 drop* fits the pc before the rule for the office does. Take it away by its number, and add it again. Then it stands at the end. |

Done: "Lesson 10.2 done. The laptop, then the office, then the rest: each packet meets the right rule first."

Answer (shown after three wrong checks):

> The rule that drops port 8080 stood above the one for the office. If you have changed other rules, choose **Reset network** first. On web, find its number:
>
> ```sh
> nft -a list ruleset
> ```
>
> Take it away with this number, and add it again at the end:
>
> ```text
> nft delete rule ip door entry handle NUMBER
> nft add rule ip door entry tcp dport 8080 drop
> ```

Why this fix step is not the example: in the example the new rule belongs at the top. Here a rule for the office at the top lets the stolen laptop in, so the place in the middle counts.

### Decisions for 10.2

1. **The title.** "The order of rules" names the answer. The new title only says that two rules fit.
2. **The example is the mirror of the plan's fault.** A drop below an accept is what happens when somebody locks one host out with `nft add rule`. The accept below a drop stays in the fix step, as the plan has it.
3. **All three wrong ideas lead to the same output,** so they share a choice. The feedback answers them together, and the text names the longest prefix, because the learner knows it from 6.1.
4. **Three rules in the fix step.** With two, "at the top" would be a rule to learn by heart. With the laptop, the learner has to think about who meets which rule first.

---

## 10.3 An office that lets nobody in

### The example network (scenario `fw-office-out`, no fault)

```text
pc ──── office ──── r1 ──── partner ──── web
10.0.1.10     10.0.1.1  10.0.2.1         10.0.2.80
             eth0      eth1
```

Picture: yes. It has the two interfaces of r1.

Text before the choices:

> r1 stands between an office and the network of another firm. The office may use everything there. Nobody there may start anything in the office. So r1 has this list for the packets that it passes on:
>
> ```text
> table ip guard {
> 	chain passing {
> 		type filter hook forward priority filter; policy drop;
> 		iifname "eth0" accept
> 	}
> }
> ```
>
> The rule accepts what comes in through eth0, from the office. *policy drop* means that r1 drops the rest.
>
> The pc asks web, in the other network, for its page.

The command, on the pc:

```sh
wget -qO - 10.0.2.80
```

### Prediction

**What does wget print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `Welcome to the printing house.` | "The pc may ask, and the answer belongs to the question." |
| B | `wget: can't connect to remote host (10.0.2.80): Connection refused` | "r1 tells the pc that this is not allowed." |
| C (answer) | `wget: can't connect to remote host (10.0.2.80): Connection timed out` | — |

Feedback after the run:

- **A:** Not right. The pc's packet gets to web, and web answers. But the answer comes in through eth1. No rule accepts it, so r1 drops it.
- **B:** Not right. A firewall that drops says nothing. The pc's packet gets to web, and web answers. The answer comes in through eth1. No rule accepts it, so r1 drops it.
- **C:** Right. The pc's packet gets to web, and web answers. But the answer comes in through eth1. No rule accepts it, so r1 drops it.
- **No guess:** Answer: C. The pc's packet gets to web, and web answers. But the answer comes in through eth1. No rule accepts it, so r1 drops it.

### What happened

Output (verified):

```text
wget: can't connect to remote host (10.0.2.80): Connection timed out
```

> The pc also pings web every few seconds, and tcpdump on r1 shows one of these pings:
>
> ```text
> eth0  In  IP 10.0.1.10 > 10.0.2.80: ICMP echo request, id 31, seq 1, length 64
> eth1  Out IP 10.0.1.10 > 10.0.2.80: ICMP echo request, id 31, seq 1, length 64
> eth1  In  IP 10.0.2.80 > 10.0.1.10: ICMP echo reply, id 31, seq 1, length 64
> ```
>
> The reply comes in, and a fourth line is missing: it never goes out through eth0. When a packet comes in, tcpdump sees it before the firewall does. When one goes out, tcpdump sees it only after the firewall has let it pass. So a packet that you see coming in can still be dropped.
>
> **A rule for everything from eth1 would be wrong.** Then the other firm could start conversations with the office. A rule for packets that come from port 80 would be no better: a sender has a port too, and can choose which one.
>
> **r1 can tell the two apart.** For address translation it keeps a note about each conversation (9.2). A firewall can use the same notes. This is called **connection tracking**, *ct* for short. This rule asks for the **state** of the packet's conversation:
>
> ```sh
> nft add rule ip guard passing ct state established,related accept
> ```
>
> | State | The packet |
> |---|---|
> | `new` | begins a conversation |
> | `established` | belongs to one that r1 knows, as a reply does |
> | `related` | begins something that such a conversation causes. An ICMP message about one of its packets is the most common one, such as *Frag needed* in 7.4 |
>
> With this rule the office gets its answers. A packet from outside that begins something is *new*, and *policy drop* still stops it.
>
> **Almost every firewall has this rule,** and most have it at the top: nearly all packets belong to a conversation that is already there.
>
> Watch for: a firewall that drops an answer looks like a server that does not answer. In both cases wget says *Connection timed out*.
>
> Remember: a reply is a packet of its own, and a rule for the state *established* lets it in.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On r1, watch one of the pc's pings. Which packet comes in and does not go out?
>
>    ```sh
>    tcpdump -n -i any -c 3 icmp
>    ```
>
> 2. On r1, add the rule. Then ask web again from the pc.
>
>    ```sh
>    nft add rule ip guard passing ct state established,related accept
>    ```
>
>    ```sh
>    wget -qO - 10.0.2.80
>    ```
>
> 3. Now begin on the other side: ping the pc from web. Does it get a reply?
>
>    ```sh
>    ping -c 1 10.0.1.10
>    ```

For the reviewer: 1 prints the three lines above. wget in 2 prints the page. 3 prints no reply, because the ping is *new* and comes in through eth1.

### Fix the network and check it (scenario `fw-no-answers`, fault `no-answers`)

```text
shop      10.7.1.80 ──┐
supplier  10.7.1.20 ──┼── lan
customer  10.7.1.50 ──┘
```

> The shop has a firewall of its own. Customers get its page at port 80. The page for the staff is at port 8080, and nobody else may have it.
>
> The shop itself asks its supplier for the prices, and gets no answer.
>
> **Should work:** on the shop, `wget -qO - 10.7.1.20` prints the prices. The customer and the supplier get only the page at port 80, whatever port they send from.
>
> 1. The shop pings the supplier every few seconds. On the shop, watch two packets. Does the reply come back?
>
>    ```sh
>    tcpdump -n -c 2 icmp
>    ```
>
> 2. On the shop, look at the list:
>
>    ```sh
>    nft list ruleset
>    ```
>
> 3. Add a rule that lets in the answers, and nothing else:
>
>    ```text
>    nft add rule ip TABLE CHAIN RULE
>    ```
>
> Then choose **Check**.

The terminal starts on the shop.

| Check | Must |
|---|---|
| `shop-gets-the-prices` | pass |
| `rule-for-answers` | pass: a rule asks for the state, *established* or *not new*, or for the direction *reply* |
| `no-rule-for-the-supplier` | pass: no rule lets in what the supplier sends, or what comes from a port, whatever its state |
| `customer-gets-the-page`, `customer-stays-out`, `supplier-stays-out`, `port-80-opens-no-door`, `supplier-has-its-page`, `list-is-there` | pass (they were right) |

Hints:

| Result | Hint |
|---|---|
| `supplier-has-its-page` fails | The supplier does not give its page to the customer any more, and at first it did. Choose **Reset network**, and change only the list on the shop. |
| `list-is-there` fails | The shop does not drop the rest any more. Choose **Reset network**, and add one rule to the list. |
| `customer-stays-out` fails | The customer gets the page for the staff now. A rule accepts too much: the state *new*, for example, fits everybody who begins. Empty the list with `nft flush chain ip door entry`. Then add the rule for port 80, and one only for answers. |
| `supplier-stays-out` fails | The supplier gets the page for the staff now. A rule that names its address lets in everything that it sends, not only answers. Empty the list with `nft flush chain ip door entry`. Then add the rule for port 80, and one for the state. |
| `port-80-opens-no-door` fails | The prices come in, but so does everybody who sends from port 80, and a sender can choose that port. Empty the list with `nft flush chain ip door entry`. Then add the rule for port 80, and one for the state. |
| `customer-gets-the-page` fails | The customer does not get the shop's page any more. The rule for port 80 was right: add `tcp dport 80 accept` again. |
| `no-rule-for-the-supplier` fails | A rule in the list names the supplier, or the port that packets come from, and does not ask who has begun. The supplier could begin a conversation too, and get the page for the staff. Empty the list with `nft flush chain ip door entry`. Then add the rule for port 80, and one for the state. |
| `shop-gets-the-prices` passes | The prices come in, but no rule asks for the state of the conversation. So something gets in that nobody asked for. Empty the list with `nft flush chain ip door entry`. Then add the rule for port 80, and one for the state. |
| `rule-for-answers` passes | A rule for the state is there, but the answers do not get in. It names something more, which they do not have, or a rule above it drops them. Empty the list with `nft flush chain ip door entry`. Then add the rule for port 80, and one for the state. |
| Any other result, first or second wrong check | tcpdump shows that the reply comes back to the shop. The list has a rule for port 80, but an answer to the shop goes to another port. What do all answers have in common, and how does a rule ask for it? |
| Any other result, later wrong checks | The table is *door*, and the list is *entry*. The rule asks for the state *established,related*, as in the example. |

Done: "Lesson 10.3 done. The shop hears the answers that it asked for, and still nobody else gets in."

Answer (shown after three wrong checks):

> The replies come back to the shop, and its list has no rule for them. On the shop:
>
> ```sh
> nft add rule ip door entry ct state established,related accept
> ```

Why this fix step is not the example: here the host that asks has the firewall itself, in a list for *hook input*, and no router stands between. The example's command names a table that is not there.

### Decisions for 10.3

1. **The title.** "Replies and connection state" says what is wrong. The new one says what the office wants.
2. **The request passes, and the answer does not.** That a wrong rule says nothing about the answer is what surprises people. So the example accepts the request in so many words.
3. **tcpdump sees a packet that comes in before the firewall does.** Without this sentence, the learner sees the reply and looks for the fault somewhere else. The fix step uses it on the host itself.
4. **`related` is taught with *Frag needed*,** the message of 7.4. The task needs it.
5. **The two usual shortcuts are refused:** a rule for the supplier's address, and one for packets from port 80. The check asks for the staff's page from port 80, to see whether that door is open.
6. **A rule that joins both shortcuts is refused too,** also when the right rule stands beside it. The check reads the list for that: the supplier alone could use this door, and its port 80 is taken by its web server.

---

## 10.4 Only what is on the list

### The example network (scenario `fw-only-listed`, no fault)

```text
visitor ──── lan ──── web
10.0.1.50             10.0.1.80
```

Picture: yes. It shows that nothing stands between the two, so web's firewall is on web.

Text before the choices:

> web has a firewall that drops everything, except what its list names:
>
> ```text
> table ip guard {
> 	chain incoming {
> 		type filter hook input priority filter; policy drop;
> 		ct state established,related accept
> 		tcp dport 80 accept
> 	}
> }
> ```
>
> Visitors get web's page at port 80. web has a second page at port 8080, which says whether its programs run. That one is only for web itself: no visitor gets it.
>
> A program on web reads this second page, at 127.0.0.1.

The command, on web:

```sh
wget -qO - 127.0.0.1:8080
```

### Prediction

**What does wget print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `All programs run.` | "The packet never leaves web, and a firewall is for what comes from other hosts." |
| B (answer) | `wget: can't connect to remote host (127.0.0.1): Connection timed out` | — |
| C | `wget: can't connect to remote host (127.0.0.1): Connection refused` | "On the host itself, a closed port says no at once." |

Feedback after the run:

- **A:** Not right. The packet stays on web, but it goes out through lo and comes in through lo. So it meets the list for *hook input*. No rule names port 8080, and web drops its own packet.
- **B:** Right. The packet stays on web, but it goes out through lo and comes in through lo. So it meets the list for *hook input*, and no rule there names port 8080.
- **C:** Not right. A program waits at port 8080, so nobody would refuse. But the packet comes in through lo and meets the list for *hook input*. No rule names port 8080, and web drops its own packet in silence.
- **No guess:** Answer: B. The packet stays on web, but it goes out through lo and comes in through lo. So it meets the list for *hook input*, and no rule there names port 8080.

### What happened

Output (verified):

```text
wget: can't connect to remote host (127.0.0.1): Connection timed out
```

> Many programs talk to another program on their own host in this way, for example a web server to its database. A new firewall can stop them, although no visitor notices.
>
> **A list with *policy drop* is called default drop.** The policy is what happens to a packet that no rule in the list decides about. It has no place in the order: it always comes last.
>
> It is the safe way round. If you forget to close a door in a list with *policy accept*, it stays open, and you may never hear of it. If you forget to open one in a list with *policy drop*, somebody complains.
>
> **So the list has to name everything that should work.** A list for *hook input* usually begins with these rules:
>
> | Rule | What it lets in |
> |---|---|
> | `iifname lo accept` | What the host sends to itself. lo is the loopback interface of 1.3 |
> | `ct state established,related accept` | Answers, and ICMP messages about conversations that are there |
> | `icmp type echo-request accept` | Pings from others. An echo request is what ping sends (1.2) |
>
> Below them stands one rule for each service, as the one for port 80 in web's list.
>
> **Why let pings in?** Without this rule, a host that runs looks like one that is off. And if you drop all ICMP messages, also *related* ones, you lose *Frag needed*, and large packets vanish, as in 7.4.
>
> Watch for:
>
> - A default drop can lock you out. If you work on a server from far away, your own connection is one of the things that need a rule. Add the rules first, and change the policy last.
> - The rules are in the memory of the host. When it starts again, they are gone, unless a file brings them back.
>
> Remember: with default drop, everything that should work needs a rule, also what a host sends to itself.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On web, let in what comes through lo. Then ask for the second page again.
>
>    ```sh
>    nft add rule ip guard incoming iifname lo accept
>    ```
>
>    ```sh
>    wget -qO - 127.0.0.1:8080
>    ```
>
> 2. Ask for this page from the visitor too. Is it still closed?
>
>    ```sh
>    wget -qO - 10.0.1.80:8080
>    ```
>
> 3. Ping web from the visitor. Then add the rule for pings on web, and ping once more.
>
>    ```sh
>    ping -c 1 10.0.1.80
>    ```
>
>    ```sh
>    nft add rule ip guard incoming icmp type echo-request accept
>    ```

For the reviewer: wget in 1 prints *All programs run.* 2 prints *Connection timed out*. In 3 the first ping gets no reply, and the second one does.

### Fix the network and check it (scenario `fw-no-ping`, fault `no-pings`)

```text
monitor ──── net1 ──── r1 ──── net2 ──── server
10.7.1.10       10.7.1.1  10.7.2.1       10.7.2.80
              eth0        eth1
```

> The monitor pings the server every few seconds, and raises an alarm when no reply comes. Now it says that the server is off. But the server runs, and the monitor even gets its page.
>
> r1 and the server have a firewall each, and both drop what their list does not name.
>
> **Should work:** the monitor gets a reply from 10.7.2.80. The page for the staff at port 8080 stays closed to it.
>
> 1. On the server, watch for the pings. If no line with *ICMP* comes in ten seconds, choose **Stop**.
>
>    ```sh
>    tcpdump -n -c 1 icmp
>    ```
>
> 2. Do the same on r1, on all interfaces. Does a ping come in, and does it go out?
>
>    ```sh
>    tcpdump -n -i any -c 2 icmp
>    ```
>
> 3. On the host that drops the pings, look at the list, and add the missing rule:
>
>    ```text
>    nft list ruleset
>    nft add rule ip TABLE CHAIN RULE
>    ```
>
> Then choose **Check**.

The terminal starts on the server.

| Check | Must |
|---|---|
| `monitor-reaches-the-server` | pass |
| `staff-page-is-closed`, `monitor-gets-the-page`, `server-answers-r1`, `server-has-its-staff-page`, `list-is-there` | pass (they were right) |
| `rule-for-pings` | not needed to pass; it only chooses a hint |

Hints:

| Result | Hint |
|---|---|
| `server-answers-r1` or `server-has-its-staff-page` fails | Something on the server changed, and its list was right. Choose **Reset network**, and find out first where the pings are lost. |
| `list-is-there` fails | r1 does not drop the rest any more. Choose **Reset network**, and add one rule to its list. |
| `staff-page-is-closed` fails | The monitor gets the page for the staff now. A rule on r1 lets in more than pings. Choose **Reset network**, and add a rule that names only the pings. |
| `monitor-gets-the-page` fails | The page at port 80 does not get through r1 any more, and at first it did. Choose **Reset network**, and add only one rule. |
| `rule-for-pings` passes | r1 has a rule for pings now, but it does not let the monitor's ping through. This ping comes in through eth0, from 10.7.1.10. Does the rule name something else, or does one above it drop the ping? If you do not find it, choose **Reset network**, and add only the rule from the table of this lesson. |
| Any other result, first or second wrong check | Follow the ping. On the server, tcpdump shows none. On r1, each ping comes in through eth0, and there is no line for eth1. Which host drops it, and does its list have a rule that fits a ping? |
| Any other result, later wrong checks | r1 drops the pings. No rule in its list fits an echo request, which is what ping sends. The table is *shield*, the list is *transit*, and the rule for pings is in the table of this lesson. |

Done: "Lesson 10.4 done. The monitor sees the server again, and the page for the staff stays closed."

Answer (shown after three wrong checks):

> The pings come to r1 and go no further. The server's list has a rule for them, and r1's has none. On r1:
>
> ```sh
> nft add rule ip shield transit icmp type echo-request accept
> ```

Why this fix step is not the example: two hosts have a firewall, and the list that needs the rule is on the router, for *hook forward*. The same rule on the server changes nothing.

### Decisions for 10.4

1. **The title.** "Default drop" is a word that the lesson explains, and it says that something is dropped. The new title says what the owner of web had in mind.
2. **The host's own packets are the question.** That a visitor is dropped was shown in 9.2 and 10.3. That a server drops itself is what surprises people when they turn the policy round.
3. **The ping of the plan is in the fix step,** and on a router, so that the learner has to find the list first. The rule names one kind of ICMP message, because the text explains why the others matter too.
4. **The policy cannot be changed on the page.** nft has no command for it without braces. The networks bring *policy drop*, and the text says when to set it.
5. **What a restart does** is one sentence here, and the task's manual question goes on from it.

---

## Chapter 10 task: Write a firewall for a small server

### The network (scenario `fw-task`, fault `only-begun`)

```text
admin ───┐
10.7.1.10├── office ── r1 ══ line, MTU 1300 ══ r2 ── outside ──┬── visitor   10.7.3.50
server ──┘     10.7.1.1  10.7.2.1       10.7.2.2  10.7.3.1     └── stranger  10.7.3.66
10.7.1.80
```

Picture: yes. It has every address, and the narrow line.

> A small server for a bus company. Its firewall has been begun: there is a table *guard* with the list *incoming*. It drops everything, except what the server sends to itself. The rest is for you to write.

The terminal starts on the server. The task has two parts.

**Part 1: the rules**

> - **Everybody** may ping the server, and gets its pages at port 80. One of these pages is long: the timetable, `times.txt`.
> - **The admin** alone gets the page at port 8080.
> - **The stranger** has tried to break in. The server drops everything from this address.
> - **The server** gets answers when it asks others. The visitor has a page that it can ask for.
> - **Nothing else** gets in. Somebody forgot a test page at port 8000, for example.
>
> **Done when:** all of this is so. On the visitor, `wget -qO - 10.7.1.80/times.txt` prints the timetable down to *This is the last line.* On the server, `wget -qO - 10.7.3.50` prints *News of the day.* On the admin, `wget -qO - 10.7.1.80:8080` prints *For the admin only.* Change only the list on the server.
>
> If wget prints nothing and does not end, choose **Stop**.
>
> Where to look: the rules for ports are in 10.1 and 10.2, the order in 10.2, answers in 10.3, and pings in 10.4. A rule can name an address and a port, as the one for the office in 10.2 does. If you want to begin again, choose **Reset network**.

| Check | Must |
|---|---|
| `visitor-gets-the-page`, `visitor-gets-the-timetable`, `visitor-pings-the-server`, `admin-pings-the-server`, `server-gets-a-page`, `admin-gets-the-page`, `admin-gets-the-admin-page` | pass |
| `only-the-admin`, `nor-the-office`, `test-page-is-closed`, `port-80-opens-no-door`, `no-rule-for-a-sender-port`, `stranger-gets-no-page`, `stranger-gets-no-reply` | pass: they do at first, because the server lets nobody in |
| `server-reaches-itself`, `server-has-its-pages`, `list-is-there` | pass (they were right) |
| `rule-for-the-stranger` | not needed to pass; it only chooses a hint |

Hints:

| Result | Hint |
|---|---|
| `server-has-its-pages` fails | The program with the page for the admin does not run on the server any more. Choose **Reset network**, and change only the list. |
| `list-is-there` fails | The list *incoming* does not drop the rest any more. Choose **Reset network**, and add rules to the list that is there. |
| `server-reaches-itself` fails | The server does not reach itself any more. The rule `iifname lo accept` let it. Put it back, at the top, so that no rule above it drops something. |
| `stranger-gets-no-page` or `stranger-gets-no-reply` fails, `rule-for-the-stranger` passes | The stranger still gets something. A rule for this address is there, but another one above it lets the packets in. Take the rule for the stranger away, and insert it at the top. |
| `stranger-gets-no-page` or `stranger-gets-no-reply` fails | The stranger gets something from the server. Add a rule that drops everything from 10.7.3.66, and put it above the ones that let everybody in. |
| `test-page-is-closed` fails | The admin gets the test page at port 8000 too. A rule accepts more than the task says. Look for one without a port, or with too many. |
| `only-the-admin` or `nor-the-office` fails | Not only the admin gets the page at port 8080. The rule for it has to name the admin's address as well as the port. |
| `port-80-opens-no-door` or `no-rule-for-a-sender-port` fails | A rule lets in what comes from a port of the sender, whoever has begun, and a sender can choose that port. So the page at port 8080 and the test page are open too. Take the rule with *sport* away, and use one for the state, as in 10.3. |
| `visitor-gets-the-page` or `admin-gets-the-page` fails | Not everybody gets the page at port 80 yet. Which rule lets everybody in at one port? If you have it, look for one above it that drops too much. |
| `visitor-pings-the-server` or `admin-pings-the-server` fails | The page is open to everybody now. But not everybody gets a reply to a ping. The rule for pings is in 10.4, under *What happened*. |
| `admin-gets-the-admin-page` fails | The admin does not get the page at port 8080 yet. Add a rule with the admin's address and this port. If you have it, look for one above it that drops too much. |
| `server-gets-a-page` fails | Others get in now. But when the server asks the visitor for a page, the answer is dropped. Which rule lets answers in? It is in 10.3. |
| `visitor-gets-the-timetable` fails | The short page arrives, and the long one stops. The line between the routers is narrow, so r1 sends the server the message *Frag needed*, and the server drops it. Which state does such a message have? The table is in 10.3. |

The last row is the only result that is left when all others pass.

Passed: "Right. Part 1 is done. The server lets in what it should, and nothing else."

Answer (shown after three wrong checks):

> The list has its first rule already. On the server, add the others:
>
> ```sh
> nft add rule ip guard incoming ct state established,related accept
> nft add rule ip guard incoming ip saddr 10.7.3.66 drop
> nft add rule ip guard incoming icmp type echo-request accept
> nft add rule ip guard incoming tcp dport 80 accept
> nft add rule ip guard incoming ip saddr 10.7.1.10 tcp dport 8080 accept
> ```
>
> If you have added other rules before, choose **Reset network** first.

**Part 2: find an option in the manual**

> A server keeps its rules in a file, so that they come back after a restart. On Debian, the file is `/etc/nftables.conf`. With the option `-f` and the name of a file, nft reads the rules in it and puts them in place.
>
> Somebody has written a new file for this server, `/etc/nftables.d/new.conf`, and has made a mistake in it. You want nft to look through the file and to tell you about mistakes, but to change no rule.
>
> **Which option do you give nft as well?** Type it as the manual writes it.
>
> The answer is in the manual page for nft, under `OPTIONS`:
>
> ```sh
> man nft
> ```

The learner types the option. The page takes `-c` and `--check`, also in quotation marks, with a long dash, both together, and in a whole command that would only check.

| Typed | Reply |
|---|---|
| `c` or `check` without dashes | Almost. An option begins with a dash, or with two when it is a whole word. |
| `-c` or `--check` among other words, not a command | Almost. The right option is in there. Type it alone. |
| `-f`, `--file` | Not this one. It reads the file, and puts the rules in place. Look for an option that changes nothing. |
| `-o`, `--optimize` | Not this one. It makes a list of rules shorter. Look for the option just above it. |
| `-a`, `-n`, `-s`, `-j`, `-t` | Not this one. It changes how nft prints the rules. Look at the options for what nft reads. |
| Anything else | Not this one. In the section `OPTIONS`, one group is about what nft does with the rules that it reads. Look there for an option that applies nothing. |

Right: "**Right: `-c`,** or `--check`. Run this on the server:", with `nft -c -f /etc/nftables.d/new.conf` in a block. "nft prints *new.conf:8:21-21: Error: syntax error, unexpected newline*. The 8 is the line, and 21 is the place in it. *Unexpected newline* means that the line ended before nft had read a whole rule: it does not know the word *acept*. The rules of the server stay as they are. To mend the file:", with `sed -i s/acept/accept/ /etc/nftables.d/new.conf` in a block. "Then nft finds nothing, and prints nothing. Leave the `-c` there: without it, nft would put this file in place of the rules that you wrote."

Answer (shown after three wrong tries): "The option is `-c`, or `--check` in full."

Done: "Chapter 10 done. You wrote a firewall that lets in what a server needs, and drops the rest."

### Decisions for the task

1. **The list is begun, and its policy is *drop*.** So the learner writes rules, as the plan asks, and types no braces. The rule for lo is there, because five rules are enough to type on a phone.
2. **Every rule of the chapter is needed once:** a port (10.1), the order (10.2), the state (10.3), pings (10.4).
3. **The long page.** With *established* and without *related*, everything works except the timetable. This is what 7.4 showed, now caused by the learner's own firewall.
4. **The stranger makes the order count.** Without this rule, a list with *policy drop* works in any order.
5. **The question is about an option and not about a statement.** `reject`, which the plan has in 13.4, can be guessed. `-c` cannot, and whoever loads a firewall from a file needs it.
6. **The mistake in the file is real,** so that the option has something to show.

---

## Manuals panel for this chapter

| Command | What it does | In the terminal | Official page |
|---|---|---|---|
| `nft list ruleset` | Shows all tables, lists and rules on this host. | `man nft` | [nft(8)](https://manpages.debian.org/bookworm/nftables/nft.8.en.html) |
| `nft add rule ip TABLE CHAIN RULE` | Adds a rule to a list. | `man nft` | the same page |
| `nft delete rule ip TABLE CHAIN handle NUMBER` | Takes one rule away. | `man nft` | the same page |
| `tcpdump -n -i any -c 3 icmp` | Watches all interfaces, and says for each packet where it came in or went out. | `man tcpdump` | [tcpdump(8)](https://manpages.debian.org/bookworm/tcpdump/tcpdump.8.en.html) |

The course has these pages already. In 10.1 the panel does not say what a hook is for, in 10.2 not which rule decides, in 10.3 not that answers need a rule, and in 10.4 not that a host meets its own list. In the task it does not name the option.

---

## In the guest

- **One kernel module** more: `nft_reject_ipv4`, for `reject`, with the module that it needs. No text here names it. Lesson 13.4 will need it, and a learner who finds the word in the manual gets no strange error.
- **No new program.**

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), built with
`spike/v86/guest/build-min.sh` and with the scenarios compiled by `course-and-lab-shared/platform/scenario`. This runs every
command below and compares the result:

```sh
node bench/first-network.mjs --steps ./firewalls-steps.mjs
```

Each of its 371 steps says what it expects, and each gave it. Each section had a guest of its own. The outputs quoted in the lessons come from these runs or an earlier
one of the same commands in the same guest. The page leaves out the times at the front of tcpdump's lines. Numbers after *id*, handles in the networks to fix, and times change from run to run.

**The example is not the answer (issue #20).** For 10.1 to 10.4, the steps file runs the example's commands and the Try it commands on
every host of the network to fix, and then the checks. The network was still broken each time.

- **10.1** The page passes with the rule in *input*, r1's own page does not, and the rule in *forward* stops web's page and no ping. The handles are those of the text. The two commands of the closed part make a table and a list. Accepted: the right rule, also with `iifname`, with `reject`, and in
  either order. Refused: the right rule beside the wrong one, also when the stranger's rule is gone; an empty list; the right rule without the stranger's; the table deleted; web's programs stopped.
- **10.2** The kiosk gets the page and no reply to its ping. With `insert` it gets neither, and the pc still gets the page. `insert` with a handle puts a rule above that one. A drop in a second table for the same hook stops the packet. Accepted: the rule that drops port 8080 moved to the end; the rule for the office inserted above it; the rule
  for the laptop moved to the top again. Refused: the rule for the office at the top, or one for port 80; each of the three rules left out; port 8080 for everybody; a drop for everything at the end; the table deleted.
- **10.3** The three packets on r1, the page with the rule, and still no reply for web's ping. Accepted: `established,related`, `established` alone, `!= new`, and `ct direction reply`. Refused: a rule for port 80 of the sender, for the supplier's address, or for both, also with the right rule beside it; the state together with port 80; the state `new` in the rule; a rule for ICMP only; port 80 lost; the table deleted.
- **10.4** web does not reach itself at 127.0.0.1, nor at its own address, and with the rule for lo it does both. In the network to fix, the server's tcpdump shows nothing in seven seconds, and r1's shows the pings coming in through eth0 only. Accepted: the rule for pings, also only from the monitor, and one for all ICMP. Refused: the same rule on the server; `echo-reply`; a rule for pings from eth1; everything
  from the monitor or from eth0; port 80 lost; the table deleted; the server's list emptied.
- **Task** Accepted: the five rules; the stranger's rule inserted at the top; `established` with a rule for all ICMP. Refused: `established` without `related`, where the timetable does not come and everything else works; the stranger's rule at the end; port 8080 for everybody or for the office; everything from the admin; everything; no rule for answers, for pings, or for lo; pings from the visitor only; whatever comes from port 80; what comes from the visitor's port 80, also with the right rule beside it.
  `nft -c` and `nft --check` name line 8 of the file and change no rule, and print nothing when it is mended.

**Memory.** With the largest network of the chapter up (the task, with six hosts), `free` shows 27 of 95 MB available.

**The manual page.** nft(8) says of `-c, --check`: "Check commands validity without actually applying the changes."

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org: this session's network does not allow that host.
- That almost every firewall has the rule for answers, and most have it at the top, and what a new firewall often breaks, are common knowledge, not measurements.
- Nothing was run on a real phone. No learner has tried the text.
