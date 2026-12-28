# A course on nginx and HAProxy: plan

A plan for the owner to decide on, not an approved course. It rests on measurements in the course's own browser
guest: [spike/proxy/README.md](../spike/proxy/README.md).

## Is it possible?

**Yes, in the guest that Network Lab has, at 128 MB.** nginx, HAProxy and three web servers run together with about
20 MB free. The download grows from 25 MB to about 33 MB. A stopped server shows within 3 s on the cloud
machine. For a phone we have only an estimate: about 4 s for that, 3 to 4 s for a reload, and
3 to 4 s for HAProxy to check a file. That is slow but usable. A real phone has to confirm it.

One limit shapes the course: an RSA key takes 24 to 39 s to make, so the lessons use ECDSA keys, which take about 1 s.

## The course

One course for both programs, for someone who can use a terminal and wants to run a web service. Both stand between
visitors and servers, so the learner meets that idea once and then compares.
Each lesson has Network Lab's form: guess, run, see why, fix one fault. All the faults below except the three
marked * were tried in the guest.

| Chapter | Lessons | Faults to fix |
|---|---|---|
| 1. nginx as a web server | Serve a file · Change a setting and reload · Two sites on one address · Read the logs | A missing semicolon: the old settings go on · A name that leads to the wrong site · A file that nginx may not read (403)* |
| 2. nginx as a proxy | Pass requests on · Who is the visitor? · 502 and 504 · Time limits | The wrong port (502) · A server that never answers (504) · The log shows the proxy's address for every visitor* |
| 3. HTTPS | A certificate from your own authority · Renew it · Send visitors to HTTPS | An expired certificate · A renewed one that is not loaded yet · A redirect loop |
| 4. HAProxy | Frontend and backend · Share the work · Health checks · Take a server out | A stopped server: one visitor waits 3 s and gets a 503 · Take out a server without losing a request |
| 5. Harder choices | Keep answers in a cache · Limit requests · Keep a visitor on one server · Which of the two? | A limit that also stops normal visitors · Everyone in one office lands on the same server* |

This changes my first proposal in two ways. Reloading safely moves into chapter 1, because every later fix
needs it. "Which of the two?" can rest on a difference that the learner has seen: when a server stops, nginx tries the
next one for each request, and HAProxy also asks the servers all the time. In nginx, such checks are only in the paid
version. nginx's `ip_hash` uses only the first three parts of an IPv4 address, which gives chapter 5 its last fault.

## What it takes from Network Lab

- **It assumes:** addresses and ping (chapter 1), ports and who listens (12), opening a connection (13.1, 13.4), and a
  web request and certificates (16.1 to 16.3). Of these, only chapter 1 is written.
- **It does not repeat:** how TCP works, what a certificate proves, or lesson 16.4, where the learner finds the server that
  does not listen. Here the fault is in the proxy's configuration. Load balancing by address stays in chapter 29.
- **It reuses:** the site, host tabs, terminals, scenarios, manual reader and guest build. The guest needs curl, openssl,
  socat, the two programs and one kernel option.

## Editing a file on a phone

Network Lab has no editor, and its terminal cannot run one like `vi`. Typing `sed` commands would teach the wrong thing.
I suggest the shared editor that C Foundry uses, which has a row of keys for phones, with one tab for each file. Two buttons go with it:
**Check** runs `nginx -t` or `haproxy -c`, and **Reload** loads the file. Both show the real command and its output, with
the line of the error. A fix changes one to three lines of a short file. Still to do: the editor colours and
matches C code, so it needs a plain mode; and the page has to write the file into the guest.

## Build one trial lesson first

**2.3, "502 or 504?"** The proxy sends requests to a port where nothing listens. The learner guesses which error the visitor
sees, runs `curl`, reads the log, corrects the port in the editor, checks, reloads and tries again. It would prove:

1. that a learner can edit a configuration on a phone without annoyance, which is the largest open question;
2. the real times on a phone. The page also runs one HAProxy reload and one health check, and records them;
3. that the download and memory are acceptable there.

If editing is unpleasant or a reload takes more than about 5 s on the phone, stop and think again before writing more.

## When

Build the trial lesson whenever you like: it depends on nothing unwritten. Write the course after Network Lab's chapters
12, 13 and 16. Before that, it would have to teach ports, connections and certificates itself, and then Network Lab would
do it again.

## Decisions for the owner

1. **Go on?** I recommend the trial lesson only, for now.
2. **The editor** with Check and Reload, as above?
3. **A separate course, or an optional part of Network Lab?** I recommend a separate one: the learner and the tool differ, and
   Network Lab is long already. It would need its own repository, name and site. The trial can live in `prototype/` here.
4. **Wait for chapters 12, 13 and 16,** or start sooner with an extra opening chapter?
5. **The engine.** The course would need the same exception to the v64 rule that Network Lab has.

Before anything is published: the page must give each restored guest fresh random numbers, or learners can all get
the same private key; and nginx (BSD) and HAProxy (GPL) go into the notice of licences and sources.

**Checked:** nginx 1.22.1 and HAProxy 2.6.12, as Debian 12 ships them, in the guest; HAProxy's manual from Debian's package for
that version; nginx's documentation from its own repository, which describes the newest version.
