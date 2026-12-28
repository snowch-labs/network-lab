# A course on load balancing: plan

**The course has its own repository since 2026-12-28:** [load-balancing-lab](https://github.com/snowch-labs/load-balancing-lab), with a longer plan of 21 chapters.
What follows is the earlier plan, kept for its reasons. The measurements stay in `spike/proxy/`.

On 2026-12-28 the owner chose this course over separate courses on nginx and HAProxy, and asked for services other
than web pages, such as NFS and S3. This plan rests on measurements in the browser guest:
[spike/proxy/README.md](../spike/proxy/README.md). The first version of the plan, for nginx and HAProxy, is in this file's history.

**The course in one sentence:** several servers do the work of one, and the visitor does not notice when one is slow, full,
being replaced or gone.

It is for someone who can use a terminal and knows the basics of networks. HAProxy does most of the work. nginx is the web
server behind it, and other programs come in where they fit better. Each lesson has Network Lab's form: guess, run, see
why, fix one fault.

## Contents

Topics marked * have not been tried in the guest. The others have.

### Part 1: Share the work

| Chapter | Lessons |
|---|---|
| 1. More than one server | What a balancer does · Your first balancer · Read its log and its statistics |
| 2. Sharing by name | One name, several addresses · One address is dead: some visitors wait 4 s · Why a change of DNS is slow* |
| 3. Connections or requests | Pass on bytes (layer 4) · Read the request (layer 7) · Send a path or a name to its own servers* |
| 4. Choose a server | In turn, and by weight · Fewest connections, with one slow server · By hash, and what moves when a server goes |

### Part 2: Keep it running

| Chapter | Lessons |
|---|---|
| 5. Who is healthy? | A server stops · A check that asks the right question* · False alarms* · Try another server |
| 6. Too much work | A queue · A limit for each visitor · Retries that make it worse* |
| 7. Change the servers | Take one out without losing a visitor · Release a new version to a few visitors first · Change the settings without a break |
| 8. When the balancer fails | A second one takes over · The program dies but the machine lives · Both think they are in charge* |

### Part 3: Not every service is a web page

| Chapter | Lessons |
|---|---|
| 9. HTTPS and the visitor's address | End HTTPS at the balancer · Pass it through unopened* · Tell the server who the visitor is* |
| 10. Services that remember | Keep a visitor on one server with a cookie · Many visitors behind one address* · Do without: keep the memory elsewhere* |
| 11. Connections that stay open | One connection, many commands (Redis) · New servers that get no work* · A quiet connection is cut off* · Writes go to one server, reads to several* |
| 12. Storage | S3: a request signed for one name · S3: large files through the balancer* · NFS: a file that is gone after a failure · Why storage needs more than a balancer |
| 13. DNS and UDP | No connection to follow · Balance DNS servers · A check for a service without connections* |

### Part 4: Inside Linux and beyond (optional)

| Chapter | Lessons |
|---|---|
| 14. Balancing in the kernel | IPVS · nftables, and what a Kubernetes Service does · Nobody checks the servers |
| 15. Two layers | Kernel in front, HAProxy behind* · One address on several balancers* · Two sites* |

That is 15 chapters and 48 lessons. Each part ends with a project: a shop that stays online, a release under load, a shared
store with its databases, and a small Kubernetes Service by hand.

## Which protocols, and why these

Naming every protocol would make a list, not a course. Each one here behaves in a way that breaks a simple balancer:

| What is different | Taught with | The same with |
|---|---|---|
| One connection carries many requests, so the server is chosen only once | Redis | databases, WebSocket, gRPC, message queues |
| The request is signed, and the signature covers the host name | S3 | other APIs that sign requests |
| The server keeps the files and the client's state | NFS | SMB, and any service with a local disk |
| There is no connection | DNS over UDP | logs, games, voice, HTTP/3 |

Each of these lessons ends with a short table, "Where you meet this again", as Network Lab's lesson 16.6 has.

**What the guest showed.** With Redis, six commands on one connection all went to the same server. nginx changed the
signed host name by default (`proxy_pass` sends its own), which a real S3 server would refuse. NFS moved to another server
after a failure in about 4 s, and the file that the visitor had written was gone. HAProxy does not balance UDP in general, so
DNS uses the kernel's IPVS.

**Not settled for S3:** the guest needs a small server that checks signatures. We have none yet: find one, or write one.

## Network Lab keeps its lessons

They are short, and look at the subject from the network's side. This course goes on from them.

| Network Lab | This course |
|---|---|
| 16.4: what a reverse proxy is, in one lesson | Assumes it, and starts with several servers |
| 21.4: two routers share a gateway address (VRRP) | Two balancers share an address, and a dead program must count as a failure (chapter 8) |
| 29: routers choose the nearest server | Uses it in one lesson of chapter 15, and does not teach routing |
| Project "One address, many programs" | Chapter 14 is close to it. Whichever is written second links to the first |
| Project "One address, three servers" | No overlap: it is about ARP and BGP |

Chapter 29 is called "Anycast and load balancing". "Anycast" alone would be clearer. That is a change to Network Lab's plan, for its owner to decide.

**It relies on** Network Lab's chapters 1, 8 (DNS), 12, 13 and 16. Only chapter 1 is written. The first lesson of each chapter says
which one it needs.

## Does it run on a phone?

**It fits in 128 MB, with one change to the guest.** Two balancers, three web servers, Redis, DNS and NFS ran together with 33 MB free.
For that the guest's files stay compressed in memory until they are read. Without the change, the full set does not fit.

- **Download:** 44 MB with everything, against 25 MB for Network Lab. Dropping unused programs, or one machine for Parts 1 and 2
  and another for the rest, would make it smaller. Not tried.
- **Speed:** estimated for a phone, by slowing the browser. HAProxy sees a stopped server in about 4 s, and the second
  balancer takes over in 4 to 8 s.
- **No real phone has been tried.**

## Editing on a phone

As before: the shared editor that C Foundry uses, with **Check** and **Reload** buttons that show the real command and its output.
It needs a plain mode, because it is made for C. Many fixes here need no editor: they are one command to HAProxy
while it runs.

This course also needs **something to watch**: a strip under the picture that shows which server answered each visitor, one mark for
each request. The terminal runs one command at a time, so without the strip the learner cannot see visitors while changing something.

## Build one trial lesson first

**5.1, "A server stops".** Built on 2026-12-28, in [`prototype/a-server-stops`](../prototype/a-server-stops/README.md), for the owner to
try on a phone. Three servers share the work, and one stops. One or two visitors wait 3 s and get an error, and then only the
other two servers are used. In the fix step, the balancer goes on sending visitors to a dead server, because its line has no `check`.

It tries the two new parts, the editor and the strip, and measures its times on the phone. If editing is unpleasant, or a reload takes
more than about 5 s, think again before writing more.

## Decisions for the owner

1. **The trial lesson:** is it comfortable on a phone, and does it teach?
2. **The size and order above:** right, too much, or something missing?
3. **When to write the rest:** after Network Lab's chapters 12, 13 and 16, as I recommend?
4. **Its own repository, name and site,** with Network Lab's exception to the v64 rule?

Before anything is published, each restored guest needs fresh random numbers, or learners can get the same private key.

**Checked:** HAProxy 2.6.12, nginx 1.22.1, keepalived 2.2.7, Redis 7.0.15, dnsmasq 2.90 and the Linux 6.1 NFS server, all from
Debian 12, in the guest; HAProxy's manual from Debian's package for that version.
