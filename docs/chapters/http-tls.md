# Chapter 16: HTTP and TLS

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 9](nat.md). The networks are scenarios in the shared format, in `scenarios/http-*`, `tls-*`, `proxy-*`, `redirect-*` and `ws-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** names and addresses of a host (1.2), reading a manual page (2.1), the envelope and `tcpdump` (2.2), `ip neigh` (2.3), switches (4.1), the gateway and the hardware addresses along a way (5.2), `Network is unreachable` (5.2), `cat`, `sed -i` and `pkill` (8.2), a name server, `/etc/resolv.conf` and `echo LINE > FILE` (8.3),
address translation (9.1), `tcpdump -i any` (9.2), `wget`, a port forward and private addresses (9.3), `nft list ruleset` (9.1), ports, *to listen* and `echo TEXT |` (12.1, 12.2), `ss -ltn` (12.2), tcpdump's filter words (12.4), a TCP connection and tcpdump's flags (13.1), keepalive (13.5). Nothing here relies on chapters 14 and 15.

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 16.1 Two web sites, one address | Yes, 3 choices | The server knows only the address that was asked | A display asks for a name that no site has |
| 16.2 One request, four layers | Yes, 3 choices | The text is all that travels, or each layer sends its own copy | The web server listens at another port |
| 16.3 Is this the bank? | Yes, 3 choices | A right name in a certificate, or HTTPS itself, is proof | The server sends a certificate that nobody has signed for it |
| 16.4 When the check fails | Yes, 3 choices | The same server and certificate are good for any of its names | A certificate has ended |
| 16.5 A proxy in front of the server | Yes, 3 choices | A proxy passes packets on, as a port forward does | One of two servers behind a proxy is off |
| 16.6 A proxy on the client's side | Yes, 3 choices | If the web works, ping works | The client sends requests for its own network to the proxy too |
| 16.7 The visitor is sent on | Yes, 3 choices | Address translation also changes addresses in the text | A server gives out an address that only its own network knows |
| 16.8 A connection that stays open | Yes, 3 choices | Each piece of news needs a request, or the server opens the connection | A proxy leaves out the lines that ask for a WebSocket |
| 16.9 The live page goes quiet | Yes, 3 choices | A connection stays open until one of its two ends closes it | Two proxies cut a silent connection, and one of them is somebody else's |
| Chapter 16 task | No (checked task) | — | A web server without a certificate |

Commands this chapter teaches, in order: `curl ADDRESS`, `curl -v`, `curl -H LINE` (16.1), `tcpdump -e` in one line with HTTP, `tcpdump -A`, the filter word `greater`, `nginx -s reload`, and in hints `nginx -t` and `nginx` (16.2), `curl -k`, `openssl s_client -connect NAME:443`, `openssl x509 -noout -subject -issuer -in FILE`, `ls FOLDER` (16.3), `openssl req -new`, `openssl x509 -req`, `openssl x509 -dates`, `date` (16.4), `noproxy` in `.curlrc`, `echo LINE >> FILE` (16.6), `curl -L` (16.7), `lab-ws` with `-v`, `-c` and `-s` (16.8) and with `-p` (16.9), `openssl ecparam -genkey`, `openssl req -x509`, `cp` (task).
New words: **HTTP**, **request**, **response**, **header line**, **status** (16.1), **layer**, **OSI model** (16.2), **certificate**, **TLS**, **HTTPS**, **key**, **certificate authority** or CA, **chain**, **self-signed** (16.3), **proxy**, **reverse proxy**, **layer 7 load balancer** (16.5), **forward proxy** (16.6), **redirect** (16.7), **WebSocket**, **protocol**, **message** (16.8), **tunnel**, **ping** and **pong** of a WebSocket (16.9). Statuses: 200, 301, 404, 500 to 599 (16.1), 502, 503 and 504 (16.5), 101, 400 and 426 (16.8), 403 (16.9). The word of the task's manual question is `-checkend`.
New messages: `(60) SSL certificate problem: self-signed certificate` (16.3), the same with `certificate has expired`, and `(60) SSL: no alternative certificate subject name matches target host name` (16.4), `502 Bad Gateway` (16.5), `500 Unable to connect` of tinyproxy (16.6), `(7) Failed to connect to ADDRESS port PORT` (16.7), `no WebSocket. The answer is not 101, but STATUS` (16.8), `the connection was cut after N s, without a goodbye` and `the proxy opens no tunnel to port 80: 403 Access violation` (16.9), and `signal process started` of nginx (16.2).

Each lesson's idea in one sentence:

- **16.1** The address finds the web server, and the line *Host* in the request finds the site.
- **16.2** A web request is HTTP inside TCP inside IP inside a frame, and each layer says who it is for.
- **16.3** A certificate proves a name only if somebody that you trust has signed it.
- **16.4** A certificate has to be signed by somebody you trust, good today, and for the name you asked for.
- **16.5** A reverse proxy makes a connection of its own, so the server sees the proxy's address.
- **16.6** Only programs that know about a forward proxy can use it.
- **16.7** Address translation changes the packets and not the message.
- **16.8** A WebSocket begins as one web request, and after status 101 both sides can speak at any time.
- **16.9** A proxy on the way ends a connection that is silent for too long.

How to read this draft: quoted text (`>`) is what the learner reads. In the tables a command stands inside the sentence to save space; on the page, a command with arguments gets a block of its own, as the shared
guide asks. Hints are tried from the top, and the first one that fits is shown.

**The names.** Every name ends in *.test*, which is kept for tests. The hosts have them in `/etc/hosts`, and in 16.3 from a name server.

**The keys.** No key stands in this repository. `lab-cert`, a small script in the guest, makes every key and certificate when a network is built. The labs' CA signs for whoever builds a lab, so nothing here is a secret.

---

## 16.1 Two web sites, one address

### The example network (scenario `http-two-sites`, no fault)

```text
pc ──── lan ──── web
10.0.1.10        10.0.1.80
                 www.cafe.test, www.books.test
```

Picture: yes. It has the names and addresses above.

Text before the choices:

> web is one web server with two sites, a cafe and a bookshop. Each site has a name of its own, and both names lead to 10.0.1.80. nginx, the web server program, reads the cafe's settings first.
>
> The program `curl` fetches a page, as `wget` does. With `-v` it also shows what the two programs say to each other. The page itself is one line.

The command, on pc:

```sh
curl -v http://www.books.test
```

### Prediction

**Which page does curl print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `Welcome to the cafe.` | "The names only lead to an address. web sees no name, so it gives its first site." |
| B (answer) | `Welcome to the bookshop.` | — |
| C | `Welcome to the cafe.` and `Welcome to the bookshop.` | "Both sites are at this address, so both come." |

Feedback after the run:

- **A:** Not right. The address alone would not tell the two sites apart, that is so. But curl also writes the name into its request, in the line that begins with *Host*.
- **B:** Right. The address leads to the web server. The name of the site stands in the request, in the line that begins with *Host*.
- **C:** Not right. One request gets one page. curl writes into its request which site it wants, in the line that begins with *Host*.
- **No guess:** Answer: B. The address leads to the web server. The name of the site stands in the request, in the line that begins with *Host*.

### What happened

Output (verified):

```text
*   Trying 10.0.1.80:80...
* Connected to www.books.test (10.0.1.80) port 80 (#0)
> GET / HTTP/1.1
> Host: www.books.test
> User-Agent: curl/7.88.1
> Accept: */*
> 
< HTTP/1.1 200 OK
< Server: nginx/1.22.1
< Date: Tue, 29 Dec 2026 08:45:53 GMT
< Content-Type: text/html
< Content-Length: 25
< Last-Modified: Tue, 29 Dec 2026 08:45:46 GMT
< Connection: keep-alive
< Accept-Ranges: bytes
< 
Welcome to the bookshop.
* Connection #0 to host www.books.test left intact
```

> **A web request is text.** The language is called **HTTP**. (Newer versions of it pack the same lines into a shorter form.) curl opens a TCP connection to port 80 (chapter 13), and then writes a few lines. The first sign of each line that curl prints says who speaks:
>
> | Sign | Meaning |
> |---|---|
> | `*` | curl tells you what it does |
> | `>` | curl sends this line: the **request** |
> | `<` | web sends this line: the **response** |
> | none | The page |
>
> **The request** begins with what curl wants:
>
> ```text
> GET / HTTP/1.1
> Host: www.books.test
> ```
>
> *GET* asks for a page, and `/` is the page at the top of the site. For the address `http://www.books.test/prices.html` this line has *GET /prices.html*. The next line names the site. A line like this, with a name, a colon and a value, is a **header line**. An empty line ends the request.
>
> **The response** begins with a number, the **status**:
>
> | Status | Meaning |
> |---|---|
> | 200 | Here is the page |
> | 301 | The page is somewhere else. 16.7 is about that |
> | 404 | There is no such page here |
> | 500 to 599 | The server itself has a problem |
>
> After the header lines comes an empty line, and then the page.
>
> **One address, many sites.** On web, a file has one part for each site:
>
> ```text
> server {
>   listen 80;
>   server_name www.cafe.test;
>   root /srv/cafe;
> }
> server {
>   listen 80;
>   server_name www.books.test;
>   root /srv/books;
> }
> ```
>
> nginx compares the line *Host* with each `server_name`. In `root` stands the folder with the pages of the site. If no site has the name, nginx takes the first one, without a warning.
>
> ### Watch for
>
> - A page that you did not expect often means that the request had another name in it. The network is fine then.
> - *Date* is the clock of the lab. It stands still while nobody uses the lab, so it is often behind.
>
> **Remember:** the address finds the web server, and the line *Host* in the request finds the site.

> **What do the other words mean?** (closed on the page)
>
> | Part | Meaning |
> |---|---|
> | `GET / HTTP/1.1` | What curl wants, and the version of HTTP that it speaks. |
> | `User-Agent` | The program that asks. |
> | `Accept: */*` | curl takes every kind of file. |
> | `Server` | The program that answers. |
> | `Content-Type` | The kind of file. *text/html* is a web page. |
> | `Content-Length` | The size of the page in bytes. |
> | `Last-Modified` | When the file on the server last changed. |
> | `Connection: keep-alive` | The TCP connection stays open for the next request. The last line of curl says the same. |
> | `Accept-Ranges` | The client may ask for a part of the file. |
> | `#0` | The number that curl gives to this connection. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, ask for the other site:
>
>    ```sh
>    curl http://www.cafe.test
>    ```
>
> 2. On the pc, ask at the address, with no name. Which site do you get?
>
>    ```sh
>    curl http://10.0.1.80
>    ```
>
> 3. Ask at the address once more. With `-H` you write a header line yourself:
>
>    ```sh
>    curl -H Host:www.books.test http://10.0.1.80
>    ```
>
> 4. Ask for a page that is not there. What is the status?
>
>    ```sh
>    curl -v http://www.books.test/prices.html
>    ```

For the reviewer: 1 and 2 print *Welcome to the cafe.* 3 prints *Welcome to the bookshop.* 4 has the status 404, and nginx's own page that says so.

### Fix the network and check it (scenario `http-wrong-name`, fault `asks-for-another-name`)

```text
board ──── station ──── web
10.7.1.20               10.7.1.80
```

> **This is another network.** A railway station has a display in its hall, board. It fetches a page from web every two seconds and shows it. What it shows is in the file `/srv/screen.txt` on board. Today it shows what there is to eat in the canteen.
>
> **Should work:** the display shows the next train, *10:15 Aberdeen, platform 3*. web has other visitors too, so leave it as it is.
>
> 1. On board, look at what it shows, and at its settings:
>
>    ```sh
>    cat /srv/screen.txt
>    cat /etc/board/board.conf
>    ```
>
> 2. On web, look at the sites. Which one has the trains?
>
>    ```sh
>    cat /etc/nginx/conf.d/sites.conf
>    ```
>
> 3. On board, put the right name into the settings:
>
>    ```text
>    sed -i s/OLD/NEW/ FILE
>    ```
>
> The display reads its settings before each request, so you need not start anything again.
>
> Then choose **Check**.

The terminal starts on board.

| Check | Must |
|---|---|
| `screen-shows-the-trains`, `display-asks`, `sites-as-they-were` | pass |
| `file-has-a-page`, `file-has-one-page`, `file-as-it-was`, `file-names-the-trains` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `display-asks` fails | The program of the display does not run any more, and at first it did. Choose **Reset network**, and change only the settings of board. |
| `sites-as-they-were` fails | web does not give its sites as it did at first, and other visitors need them. Choose **Reset network**, and change only the settings of board. |
| `file-has-a-page` fails | The settings of board have no page any more. They need one line, with *url=http://* and the name of a site. If the file is lost, choose **Reset network**. |
| `file-has-one-page` fails | The settings of board have more than one line with *url=* now. The display reads only the first one, so the right name has to stand there. Change this line, or choose **Reset network**. |
| `file-names-the-trains` passes | The settings name the right site now, but the display does not show it yet. Wait a few seconds, and choose **Check** again. If it stays so, choose **Reset network**, and change only this name. |
| `file-as-it-was` passes, first or second wrong check | On web, each site has its name after *server_name*. Is the name in the settings of board one of them? |
| The same, later wrong checks | No site on web has the name www.station.test. So nginx gives its first site, and that is the canteen. The site with the trains is trains.station.test. |
| Any other result | The settings of board have changed, but they do not name the site with the trains. On web, this name stands after *server_name*. On board it stands after *http://*, and a slash at the end is all that may follow. |

Done: "Lesson 16.1 done. The display asks for the right name, and shows the next train."

Answer (shown after three wrong checks):

> The display asked for www.station.test. No site on web has this name, so nginx gave its first site. On board:
>
> ```sh
> sed -i s/www.station.test/trains.station.test/ /etc/board/board.conf
> ```

Why this fix step is not the example: the example only asks. Here a program asks again and again, and the learner finds its name in one file and the right one in another.

### Decisions for 16.1

1. **The title.** "A web request by hand" says what the learner does, and not what is in doubt. The new title is the puzzle.
2. **`curl -v` is the run itself.** The line with *Host* is on the screen when the guess is marked, so the learner sees the reason and need not take it on trust.
3. **The wrong name is one that leads to web.** With a name that leads nowhere, curl says so, and the lesson is about DNS (chapter 8). This one shows a page, only the wrong one.
4. **The page is one line of text,** and not HTML, so that nothing hides the request. nginx still calls it *text/html*, by the end of the file's name.
5. **nginx's *ETag* is off** in the labs. It is one more header line that no lesson needs.

---

## 16.2 One request, four layers

### The example network (scenario `http-four-layers`, no fault)

```text
pc ──── lan ──── r1 ──── servers ──── web
10.0.1.10    10.0.1.1  10.0.2.1       10.0.2.80
```

Picture: yes. It has the names and addresses above.

Text before the choices:

> The pc asks web for a page every three seconds. One of these requests has 77 bytes of text, and it travels in one frame.
>
> tcpdump on web shows one such frame. With `-e` it prints the hardware addresses too, and right after them the length of the whole frame. The last words, *greater 60*, leave out the short packets that only open and close the connection.

The command, on web:

```sh
tcpdump -n -e -c 1 dst port 80 and greater 60
```

### Prediction

**How long is the frame that carries the 77 bytes?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `length 77` | "The text is what travels." |
| B | `length 308` | "There are four layers, and each one sends the text again." |
| C (answer) | `length 131` | — |

Feedback after the run:

- **A:** Not right. The text alone would not find its way. TCP, IP and Ethernet each put a header in front of it, and together these have 54 bytes.
- **B:** Not right. The text is in the frame only once. TCP, IP and Ethernet each put a short header in front of it, and together these have 54 bytes.
- **C:** Right. TCP, IP and Ethernet each put a header in front of the text, and together these have 54 bytes.
- **No guess:** Answer: C. TCP, IP and Ethernet each put a header in front of the text, and together these have 54 bytes.

### What happened

Output (verified):

```text
08:55:41.395600 fe:16:c6:44:e6:b7 > 32:cd:5b:33:5a:19, ethertype IPv4 (0x0800), length 131: 10.0.1.10.40486 > 10.0.2.80.80: Flags [P.], seq 1953759013:1953759090, ack 2246779729, win 64240, length 77: HTTP: GET / HTTP/1.1
```

> The first *length* is that of the frame, and the second is that of the text. The line shows all four layers, from the outside to the inside. tcpdump prints a few more lines around it, on how it listens and how many packets it saw.
>
> **It goes on from the envelope of 2.2.** There, an IP packet was the letter in the envelope of a frame. Now there is a letter in the letter in the letter. Each **layer** puts what it gets from the one above into an envelope of its own, with a header on it:
>
> | Layer | What it adds | Who it is for | In this line |
> |---|---|---|---|
> | 7, HTTP | The text, 77 bytes | A site, by its name | *GET / HTTP/1.1* |
> | 4, TCP | 20 bytes | A program, by its port | *40486* and *80* |
> | 3, IP | 20 bytes | A host, by its IP address | *10.0.1.10* and *10.0.2.80* |
> | 2, Ethernet | 14 bytes | The next card, by its hardware address | *fe:16:…* and *32:cd:…* |
>
> 77 and 20 and 20 and 14 make 131.
>
> **Each device opens only the envelopes that it needs.** A switch reads layer 2. A router takes the packet out of its frame, reads layer 3, and puts the packet into a new frame. So the first hardware address here is r1's, and not the pc's (5.2). TCP and HTTP are for the two ends.
>
> **Where the numbers come from.** The **OSI model** describes a network in seven layers, and people still use its numbers. On the Internet, nobody needs 5 and 6 as layers of their own. Layer 1 is the cable or the radio.
>
> **Three words that you will meet:**
>
> | Word | What it reads |
> |---|---|
> | Layer 2 switch | Hardware addresses. It is the switch of chapter 4 |
> | Layer 3 switch | IP addresses too: a switch and a router in one box |
> | Layer 7 load balancer | The web request itself. It is the proxy of 16.5 |
>
> **When something does not work, go up from the bottom.** Each layer needs the one below it, so the first one that fails is the one to mend:
>
> | Layer | Question | Command |
> |---|---|---|
> | 2 | Does the neighbour answer? | *ip neigh* |
> | 3 | Does the host answer? | *ping* |
> | 4 | Does a program listen at the port? | *ss -ltn* on the server, or an error of curl |
> | 7 | Is it the right page? | *curl -v* |
>
> ### Watch for
>
> - The headers can be longer. TCP often adds extras, and in this lab they are off, as in chapter 13.
>
> **Remember:** a web request is HTTP inside TCP inside IP inside a frame, and each layer says in its own way who it is for.

> **What do the other words mean?** (closed on the page)
>
> | Part | Meaning |
> |---|---|
> | `ethertype IPv4 (0x0800)` | What is in the frame: an IPv4 packet. The number says the same (2.2). |
> | `Flags [P.]` | A packet with text. Chapter 13 has the flags. |
> | `seq and ack` | How TCP counts its bytes. Chapter 13 explains them. |
> | `win` | How many bytes the sender of this packet has room for (chapter 13). |
> | `greater 60` | In the filter: only packets of 60 bytes or more. |
> | `dst port 80` | In the filter: only packets to port 80 (12.4). |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On web, let tcpdump print the packet as text. The signs before *GET* are the headers of IP and TCP, read as if they were letters:
>
>    ```sh
>    tcpdump -n -A -c 1 dst port 80 and greater 60
>    ```
>
> 2. On r1, look at a request that comes in, and then at one that goes out. Which addresses change on the way, and which stay?
>
>    ```sh
>    tcpdump -n -e -i eth0 -c 1 dst port 80 and greater 60
>    tcpdump -n -e -i eth1 -c 1 dst port 80 and greater 60
>    ```
>
> 3. On the pc, look at the neighbours. Is web one of them?
>
>    ```sh
>    ip neigh
>    ```

For the reviewer: 1 shows the four lines of the request. 2 shows a request on each side: both hardware addresses change, and the IP addresses and port 80 stay. 3 has only 10.0.1.1.

### Fix the network and check it (scenario `http-page-not-loading`, fault `listens-at-8080`)

```text
pc ──── school ──── r1 ──── servers ──── web
10.7.1.10      10.7.1.1  10.7.2.1       10.7.2.80
```

> **This is another network.** A school has a web server, web. The pc does not get its page. Go up from the bottom, and mend the first layer that fails.
>
> **Should work:** on the pc, this prints *Welcome to the school.*
>
> ```sh
> curl http://www.school.test
> ```
>
> 1. On the pc, look at layer 2 and layer 3:
>
>    ```sh
>    ping -c 1 www.school.test
>    ip neigh
>    ```
>
> 2. On the pc, ask for the page. Then look on web which ports have a program:
>
>    ```sh
>    curl http://www.school.test
>    ss -ltn
>    ```
>
> 3. On web, look at the settings of the web server, and change what is wrong:
>
>    ```text
>    cat /etc/nginx/conf.d/school.conf
>    sed -i s/OLD/NEW/ FILE
>    ```
>
> 4. nginx reads its settings only when it starts, or when you tell it to:
>
>    ```sh
>    nginx -s reload
>    ```
>
> It then prints a line with *signal process started*. That is no error.
>
> Then choose **Check**.

The terminal starts on pc.

| Check | Must |
|---|---|
| `pc-gets-the-page`, `pc-reaches-web` | pass |
| `web-listens-at-80`, `a-web-server-runs`, `file-has-80`, `file-is-right`, `settings-are-there` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `pc-reaches-web` fails | The pc does not even get a reply to its ping, and at first it did. Choose **Reset network**, and change only the settings of the web server. |
| `file-is-right` fails | nginx cannot read its settings now. This command names the line. If the file is lost, choose **Reset network**. `nginx -t` |
| `settings-are-there` fails | The settings of nginx on web have no line with *listen* any more. Without it, nginx serves nothing. Choose **Reset network**, and change only the port. |
| `a-web-server-runs` fails | nginx does not run on web any more. Start it: `nginx` |
| `file-has-80` passes, `web-listens-at-80` fails | The settings are right now, but nginx still has the old ones. Tell it to read them again: `nginx -s reload` |
| `web-listens-at-80` passes | A program listens at port 80 of web now, and still the page does not come. Something else changed. Choose **Reset network**, and change only the port in the settings. |
| `web-listens-at-80` fails, first or second wrong check | The ping works, so layers 2 and 3 are fine. Next is layer 4. curl asks at port 80 when you name no other. Which port does ss show on web? `ss -ltn` |
| The same, later wrong checks | The pc asks at port 80, and no program on web listens there for others. In the settings, the port stands alone after *listen*. It has to be 80. Then let nginx read the file again. |

Done: "Lesson 16.2 done. The fault was in layer 4, and the page loads again."

Answer (shown after three wrong checks):

> nginx listened at port 8080, and the pc asks at port 80. On web:
>
> ```sh
> sed -i s/8080/80/ /etc/nginx/conf.d/school.conf
> nginx -s reload
> ```

Why this fix step is not the example: the example only looks. Here the learner goes up the layers with a command for each, and changes a setting.

### Decisions for 16.2

1. **The question is about a length.** "Which layers are there?" would ask for words that the learner does not have yet. A length can be reasoned out, and the answer shows that something is added.
2. **One tcpdump line has all four layers:** `-e` adds layer 2, and tcpdump names HTTP by itself. With `-q` the line is shorter, but the HTTP part is gone.
3. **Three extras of TCP are off,** as in chapter 13. The header then has 20 bytes, and the sum is easy.
4. **`nginx -s reload`** is new here, and 16.3 and 16.4 use it. It checks the settings first and keeps the old ones when the new ones are wrong.

---

## 16.3 Is this the bank?

### The example network (scenario `tls-impostor`, no fault)

```text
pc      10.0.1.10 ──┐
thief   10.0.1.66 ──┼── cafe
bank    10.0.1.80 ──┤
ns      10.0.1.53 ──┘
```

Picture: yes. It has the names and addresses above.

Text before the choices:

> A pc in a cafe. thief pretends to be the bank: it answers the pc's questions about names, and says that www.bank.test is at 10.0.1.66, its own address. There it has a page that looks like the bank's.
>
> An address with *https* uses HTTP too, over a connection that nobody on the way can read. The server first shows a **certificate**, a file that says which name it is for. thief has made one itself, for the name www.bank.test.

The command, on pc:

```sh
curl https://www.bank.test
```

### Prediction

**What does curl print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `Welcome to the bank. Please send us your password.` | "The name in the certificate is right, and the connection is encrypted." |
| B (answer) | `curl: (60) SSL certificate problem: self-signed certificate` | — |
| C | `Welcome to the bank.` | "HTTPS finds the real server." |

Feedback after the run:

- **A:** Not right. Everybody can write any name into a certificate. So curl also asks who signed it, and thief has signed it itself.
- **B:** Right. Everybody can write any name into a certificate. So curl also asks who signed it, and thief has signed it itself.
- **C:** Not right. HTTPS does not look for another server. curl goes where the name leads, and that is thief. But it does not trust thief's certificate, because thief has signed it itself.
- **No guess:** Answer: B. Everybody can write any name into a certificate. So curl also asks who signed it, and thief has signed it itself.

### What happened

Output (verified):

```text
curl: (60) SSL certificate problem: self-signed certificate
```

> Below its error, curl prints a few lines on where to read more. They are the same each time, so the course leaves them out.
>
> **HTTPS is HTTP inside TLS,** and its port is 443. TLS stands between TCP and HTTP. It does three things: nobody on the way can read the text, nobody can change it without being noticed, and the server proves its name. The name is what this lesson is about. A secret talk with a thief is of no use.
>
> **A key that never leaves the server.** The server has a **key**, a secret number in a file. The certificate has the public half of this key. With it, curl can test whether the server has the secret half, and never sees that half itself. So whoever copies the bank's certificate cannot use it.
>
> **Who signs?** A **certificate authority**, or CA, tests that somebody really runs www.bank.test, and then signs a certificate for this name. Nobody else can make that signature. Your computer has a list of the CAs that it trusts. On Debian it is this file:
>
> ```text
> /etc/ssl/certs/ca-certificates.crt
> ```
>
> **From the server to the list, step by step.** Most servers have a certificate from a CA that another CA has signed. Such a row is a **chain**. This shows the one of the real bank, when the pc has the right address:
>
> ```sh
> echo | openssl s_client -connect www.bank.test:443
> ```
>
> ```text
> Certificate chain
>  0 s:CN = www.bank.test
>    i:CN = Harbour Issuing
>  1 s:CN = Harbour Issuing
>    i:CN = Harbour Root
> ```
>
> This is a part of the output, without the lines that begin with *a* and *v*: they have the kind of key, and the days. Behind *s*, for *subject*, stands who the certificate is for. Behind *i*, for *issuer*, stands who signed it. The bank sends both certificates. *Harbour Root* is on the pc's list, so the chain ends at somebody that the pc trusts.
>
> **The certificate of thief** has the same name as subject and as issuer: www.bank.test. It is **self-signed**. Anybody can make one in a second, so it proves nothing.
>
> ### Watch for
>
> - With `-k`, curl turns this test off, and the *Go on anyway* of a browser does the same. Then you talk to whoever is there.
> - A certificate proves the name, and not that the people behind it are honest. A thief can get a real one for a name of their own, such as www.bank-help.test.
>
> **Remember:** a certificate proves a name only if somebody that you trust has signed it.

> **What does curl -v show of a certificate?** (closed on the page)
>
> | Part | Meaning |
> |---|---|
> | `subject` | Who it is for. *CN* is short for *common name*. |
> | `start date and expire date` | From when until when it is good. |
> | `subjectAltName` | The names that it is good for. This is what curl compares. |
> | `issuer` | Who signed it. |
> | `SSL certificate verify ok.` | All tests have passed. |
> | `ALPN` | The two ends agree on a version of HTTP. |
> | `TLS handshake` | Lines with these words show how the two ends agree on a secret for this connection. The course does not go through them. |

> **What do the parts of the openssl command mean?** (closed on the page)
>
> | Part | Meaning |
> |---|---|
> | `echo` | Sends an empty line, so that openssl ends and does not wait for you. |
> | `openssl` | A program with many tools for keys and certificates. The next word names the tool. |
> | `s_client` | The tool that connects to a server and shows its side of TLS. |
> | `-connect` | The name or address of the server, a colon, and the port. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, turn the test off with `-k`, and see what a user in a hurry gets:
>
>    ```sh
>    curl -k https://www.bank.test
>    ```
>
> 2. On the pc, ask the honest name server from now on, and try again:
>
>    ```sh
>    echo nameserver 10.0.1.53 > /etc/resolv.conf
>    curl https://www.bank.test
>    ```
>
> 3. On the pc, look at the chain of the real bank. It stands near the top of a long output. You need only the part *Certificate chain*: the rest describes the connection, and the course does not go through it:
>
>    ```sh
>    echo | openssl s_client -connect www.bank.test:443
>    ```

For the reviewer: 1 prints thief's page. 2 prints *Welcome to the bank.* 3 has the chain above. After 2, a second run of the example offers to put the network back.

### Fix the network and check it (scenario `tls-wrong-certificate`, fault `sends-the-test-certificate`)

```text
pc ──── net ──── web
10.7.1.10        10.7.1.80
```

> **This is another network.** A shop has a new web server, web. Its customers do not get the page. web has three certificates for its key, in the folder `/etc/nginx/tls`, and it sends one of them.
>
> **Should work:** on the pc, this prints *Welcome to the shop.* The pc belongs to a customer, so leave it as it is.
>
> ```sh
> curl https://www.shop.test
> ```
>
> 1. On the pc, ask for the page. On web, see which certificate the settings name. It stands after *ssl_certificate*:
>
>    ```sh
>    curl https://www.shop.test
>    cat /etc/nginx/conf.d/shop.conf
>    ```
>
> 2. On web, look at each certificate. Who is it for, and who signed it?
>
>    ```sh
>    ls /etc/nginx/tls
>    openssl x509 -noout -subject -issuer -in /etc/nginx/tls/test.crt
>    ```
>
> 3. Put the right file into the settings, and let nginx read them again:
>
>    ```text
>    sed -i s/OLD/NEW/ FILE
>    nginx -s reload
>    ```
>
> `ls` prints the files in a folder. The openssl tool `x509` reads a certificate, and `-noout` leaves out the certificate itself.
>
> Then choose **Check**.

The terminal starts on pc.

| Check | Must |
|---|---|
| `pc-gets-the-page`, `pc-trusts-only-the-ca` | pass |
| `web-listens`, `settings-are-there`, `settings-are-right`, `file-names-test`, `test-signs-itself`, `file-names-mail`, `file-names-www` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `pc-trusts-only-the-ca` fails | The list of CAs on the pc changed. The shop cannot do that for all its customers. Choose **Reset network**, and change only web. |
| `settings-are-right` fails | nginx cannot use its settings now. This command says why. Often a file has another name than the settings say. `nginx -t` |
| `settings-are-there` fails | The settings of nginx on web have no line with *listen* any more. Without it, nginx serves nothing. Choose **Reset network**, and change only the name of the certificate. |
| `web-listens` fails | No program listens at port 443 of web. Start nginx. If that does not help, choose **Reset network**. `nginx` |
| `file-names-www` passes | The settings name the right certificate now, but nginx may still send the old one. Tell it to read its settings again. If that does not help, choose **Reset network**. `nginx -s reload` |
| `file-names-mail` passes | A CA has signed this certificate, but it is for the name mail.shop.test. The customers ask for www.shop.test. |
| `file-names-test` passes, `test-signs-itself` fails | There is another certificate in test.crt now. nginx may still send the old one: let it read its files again. If that does not help, choose **Reset network**, and put the right file into the settings. `nginx -s reload` |
| `file-names-test` passes, first or second wrong check | The settings name test.crt. On web, compare its subject with its issuer. Then look at the other two certificates in the same way. |
| The same, later wrong checks | Somebody made test.crt for a test: its key has signed it itself. www.crt has the name of the shop too, and a CA has signed it. Put it into the settings, and let nginx read them again. |
| Any other result | The settings name none of the three certificates now. After *ssl_certificate* stands the folder with one of the files in it. If the file is lost, choose **Reset network**. |

Done: "Lesson 16.3 done. web sends the certificate that a CA has signed for its name."

Answer (shown after three wrong checks):

> web sent test.crt, which its own key has signed. On web:
>
> ```sh
> sed -i s/test.crt/www.crt/ /etc/nginx/conf.d/shop.conf
> nginx -s reload
> ```

Why this fix step is not the example: in the example the certificate is wrong because the host is wrong. Here the host is right, and the learner has to read who signed what. The example's commands change nothing on web.

### Decisions for 16.3

1. **The title.** "A certificate proves a name" is the answer, and even a wrong one, as thief shows. The new title is what the user wants to know.
2. **A thief, and not a mistake.** Self-signed certificates are mostly met at work, where people turn the test off. This example shows what the test is for.
3. **thief is also the name server of the pc.** So the learner has met every step before, in chapter 8: a host that somebody else runs says where a name leads, and the pc believes it.
4. **One key for the three certificates** in the fix step, so that the learner changes one line and not two.
5. **The third certificate, mail.crt,** has a good signature and another name. Without it, looking at the issuer alone would be enough.
6. **The handshake is left out.** How two ends agree on a secret is a course of its own. The closed list says what those lines are.

---

## 16.4 When the check fails

### The example network (scenario `tls-other-name`, no fault)

```text
pc ──── net ──── web
10.0.1.10        10.0.1.80
                 www.museum.test, museum.test
```

Picture: yes. It has the names and addresses above.

Text before the choices:

> Two names lead to the museum's web server, www.museum.test and museum.test. Its certificate is for www.museum.test. A CA that the pc trusts has signed it, and it is good for 60 more days.
>
> With *www* in front, curl prints *Welcome to the museum.* This visitor leaves it out.

The command, on pc:

```sh
curl https://museum.test
```

### Prediction

**What does curl print first?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `Welcome to the museum.` | "It is the same server and the same certificate, so it is safe." |
| B | `curl: (60) SSL certificate problem: self-signed certificate` | "Whatever is wrong with a certificate, the error is the one that I know." |
| C (answer) | `curl: (60) SSL: no alternative certificate subject name matches target host name 'museum.test'` | — |

Feedback after the run:

- **A:** Not right. curl cannot know that both names belong to the same people. The certificate says www.museum.test, and the visitor asked for museum.test.
- **B:** Not right. The signature is good here. What does not fit is the name: the certificate says www.museum.test, and the visitor asked for museum.test.
- **C:** Right. The certificate says www.museum.test, and the visitor asked for museum.test. curl cannot know that both belong to the same people.
- **No guess:** Answer: C. The certificate says www.museum.test, and the visitor asked for museum.test. curl cannot know that both belong to the same people.

### What happened

Output (verified):

```text
curl: (60) SSL: no alternative certificate subject name matches target host name 'museum.test'
```

> Below its error, curl prints a few lines on where to read more. They are the same each time, so the course leaves them out.
>
> **curl tests three things, and its error says which one failed.** *Subject alternative names* are the names in a certificate. So this error says: none of them is museum.test.
>
> | Question | Error of curl | Where to mend it |
> |---|---|---|
> | Has somebody that I trust signed it? | *self-signed certificate*, or *unable to get local issuer certificate* | The server sends the wrong certificate, or not the whole chain. Or a CA is missing on your list |
> | Is it good today? | *certificate has expired* | The server needs a new one |
> | Is it for this name? | *no alternative certificate subject name matches* | A certificate with this name, or the right name in the address |
>
> All three have the number 60, so read the words. A browser says the same in other words.
>
> **The remedy here** is a certificate with both names. The owner of the server makes it in two steps. First comes a **request**: a file with the names and the public half of the server's key.
>
> ```sh
> openssl req -new -key /etc/nginx/tls/web.key -subj /CN=museum.test -addext subjectAltName=DNS:museum.test,DNS:www.museum.test -out /etc/nginx/tls/web.csr
> ```
>
> Then the CA signs it, with its own key. What comes out is the certificate, for 90 days:
>
> ```sh
> openssl x509 -req -in /etc/nginx/tls/web.csr -CA /ca/ca.crt -CAkey /ca/ca.key -copy_extensions copy -days 90 -out /etc/nginx/tls/web.crt
> ```
>
> **Certificates end on purpose.** If a key gets stolen, the harm ends with the certificate. Many are good for 90 days, and a program on the server gets a new one in time. An expired certificate often means that this program stopped, and that nobody noticed.
>
> **And who signs the last CA in a chain,** such as *Harbour Root*? It signs itself. Its certificate is good only because it is on your list. That is how a CA begins, and the task of this chapter makes one.
>
> ### Watch for
>
> - A wrong clock on your own computer has the same effect. If every site has expired, look at your date first.
> - Here the files of the CA are on the web server, so that you can use them. A real CA keeps its key on a computer of its own. Whoever has this key can sign any name.
>
> **Remember:** a certificate has to be signed by somebody you trust, good today, and for the name you asked for, and the error says which of the three failed.

> **What do the parts of the two commands mean?** (closed on the page)
>
> | Part | Meaning |
> |---|---|
> | `req -new` | Make a request. |
> | `-key` | The file with the server's own key. Only its public half goes into the request. |
> | `-subj` | The subject. *CN* is one name. |
> | `-addext` | Add a part. *subjectAltName* has all the names, each with *DNS:* in front, and a comma between them. |
> | `-out` | The file to write. |
> | `x509 -req` | Turn a request into a certificate. |
> | `-in` | The file to read, here the request. |
> | `-CA and -CAkey` | The certificate and the key of the CA that signs. |
> | `-copy_extensions copy` | Take the names over from the request. |
> | `-days` | For how long it is good, from now on. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On web, make a request with both names:
>
>    ```sh
>    openssl req -new -key /etc/nginx/tls/web.key -subj /CN=museum.test -addext subjectAltName=DNS:museum.test,DNS:www.museum.test -out /etc/nginx/tls/web.csr
>    ```
>
> 2. On web, sign it with the CA's key, and let nginx read the new certificate:
>
>    ```sh
>    openssl x509 -req -in /etc/nginx/tls/web.csr -CA /ca/ca.crt -CAkey /ca/ca.key -copy_extensions copy -days 90 -out /etc/nginx/tls/web.crt
>    nginx -s reload
>    ```
>
> 3. On the pc, try both names:
>
>    ```sh
>    curl https://museum.test
>    curl https://www.museum.test
>    ```

For the reviewer: 2 prints *Certificate request self-signature ok* and the subject. 3 prints *Welcome to the museum.* twice. After that, a second run of the example offers to put the network back.

### Fix the network and check it (scenario `tls-ended`, fault `certificate-has-ended`)

```text
pc ──── net ──── web
10.7.1.10        10.7.1.80
```

> **This is another network.** A zoo sells tickets on web. The page worked for a long time, and nobody changed anything. Now the customers get an error.
>
> **Should work:** on the pc, this prints *Two tickets for the zoo?* The pc belongs to a customer, so leave it as it is.
>
> ```sh
> curl https://tickets.zoo.test
> ```
>
> 1. On the pc, ask for the page. Which of the three tests fails?
>
>    ```sh
>    curl https://tickets.zoo.test
>    ```
>
> 2. On web, look at the certificate. `date` prints today's date in the lab:
>
>    ```sh
>    openssl x509 -noout -subject -issuer -dates -in /etc/nginx/tls/tickets.crt
>    date
>    ```
>
> 3. On web, do what this error needs. The files of the CA are in `/ca`, and the request from the first time is still there, as `/etc/nginx/tls/tickets.csr`:
>
>    ```text
>    openssl x509 -req -in REQUEST -CA /ca/ca.crt -CAkey /ca/ca.key -copy_extensions copy -days DAYS -out CERTIFICATE
>    ```
>
> Then choose **Check**.

The terminal starts on pc.

| Check | Must |
|---|---|
| `pc-gets-the-page`, `pc-trusts-only-the-ca`, `sent-with-the-name` | pass |
| `clock-is-right`, `web-listens`, `settings-are-there`, `settings-name-the-file`, `request-is-there`, `file-is-a-certificate`, `file-has-days-left`, `file-has-the-name`, `file-is-signed` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `pc-trusts-only-the-ca` fails | The list of CAs on the pc changed. The zoo cannot do that for all its customers. Choose **Reset network**, and change only web. |
| `clock-is-right` fails | Somebody has set the clock of the lab, and all its hosts have the same one. No certificate can pass now. Load this page again: then the clock is right. |
| `settings-name-the-file` fails | The settings of nginx name another certificate than tickets.crt now. Perhaps nginx has not read them yet. If this does not help, choose **Reset network**, and write the new certificate into tickets.crt. `nginx -s reload` |
| `request-is-there` fails, and tickets.crt has no right certificate | The request tickets.csr does not fit the key and the name of web any more. One of the files was overwritten. Choose **Reset network**. Then read the request from tickets.csr, and write the certificate into tickets.crt. |
| `file-is-a-certificate` fails | The file tickets.crt has no certificate for the key of web now. Sign the request tickets.csr again, and write the result into tickets.crt. If a key is lost, choose **Reset network**. |
| `file-is-signed` fails | The CA in the folder `/ca` has not signed what is in tickets.crt now. Sign the request again, with the certificate and the key of this CA. |
| `file-has-days-left` fails, first or second wrong check | The error on the pc says which test failed. On web, compare the line *notAfter* with today's date. |
| The same, later wrong checks | The certificate ended on 1 April 2025. web needs a new one. Its request is still there, so let the CA sign it once more. The result has to go into the file that nginx uses, tickets.crt. |
| `file-has-the-name` fails | The new certificate does not have the name tickets.zoo.test under *Subject Alternative Name*. The request tickets.csr has it. Sign this one, with *-copy_extensions copy*, and let nginx read the new certificate. |
| `settings-are-there` fails | The settings of nginx on web have no line with *listen* any more. Without it, nginx serves nothing. Choose **Reset network**, and change only the certificate. |
| `web-listens` fails | The new certificate is there, but no program listens at port 443 of web. Start nginx. If that does not help, choose **Reset network**. `nginx` |
| Any other result | The new certificate is there, but nginx has read the old one, and still sends it. Tell it to read its files again. If that does not help, choose **Reset network**. `nginx -s reload` |

Done: "Lesson 16.4 done. web sends a new certificate. This one ends too, so a program should renew it in time."

Answer (shown after three wrong checks):

> The certificate ended on 1 April 2025. If you have changed a file already, choose **Reset network** first. On web:
>
> ```sh
> openssl x509 -req -in /etc/nginx/tls/tickets.csr -CA /ca/ca.crt -CAkey /ca/ca.key -copy_extensions copy -days 90 -out /etc/nginx/tls/tickets.crt
> nginx -s reload
> ```

Why this fix step is not the example: another test fails here. A new request with other names, as in Try it, does not help: the name is right, and the days are over.

### Decisions for 16.4

1. **The wrong name in the example, the wrong date in the fix step.** So each is met once, and the errors stand side by side in the table.
2. **The learner renews the certificate.** The plan asks to read which test failed. Reading alone changes nothing, so the check could not see it.
3. **A new certificate does nothing until nginx reads it.** That is a common reason for an expired certificate on a server that has a good one in its folder. One hint is for it.
4. **1 April 2025.** The lab's clock begins at the time when the machine was saved, so any day before that has passed. Good certificates are made when the network is built, so they are good on any day.
5. **A certificate without *subjectAltName* is refused,** although curl takes it: without these names, curl looks at the one after *CN*. Browsers do not.

---

## 16.5 A proxy in front of the server

### The example network (scenario `proxy-two-servers`, no fault)

```text
visitor ──── internet ──── proxy ──── inside ──┬── web-1  10.0.1.81
203.0.113.50     203.0.113.80  10.0.1.1       └── web-2  10.0.1.82
```

Picture: yes. It has the names and addresses above.

Text before the choices:

> A shop has a **proxy** in front of its web servers. The name www.shop.test leads to the proxy. The proxy takes each request, gets the answer from a server behind it, and hands it back.
>
> Here each web server greets whoever asks it, by the address that the request comes from.

The command, on visitor:

```sh
curl http://www.shop.test
```

### Prediction

**Which address does the web server greet?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `Hello, 203.0.113.50. This is web-1.` | "The visitor asks, and the proxy only passes the packets on, as the port forward in 9.3 did." |
| B (answer) | `Hello, 10.0.1.1. This is web-1.` | — |
| C | `Hello, 203.0.113.80. This is web-1.` | "The proxy asks, and its address is the one that everybody uses." |

Feedback after the run:

- **A:** Not right. The visitor's connection ends at the proxy. The proxy opens another one to the web server, and that one comes from its own address inside, 10.0.1.1.
- **B:** Right. The visitor's connection ends at the proxy. The proxy opens another one to the web server, from its own address inside.
- **C:** Not right. It is the proxy that asks, that is so. But it asks on the inner network, and there its address is 10.0.1.1.
- **No guess:** Answer: B. The visitor's connection ends at the proxy. The proxy opens another one to the web server, from its own address inside.

### What happened

Output (verified):

```text
Hello, 10.0.1.1. This is web-1.
```

> **There are two connections.** One goes from the visitor to the proxy, and the other from the proxy to a web server. The port forward in 9.3 was another thing: there it was one connection, the router changed an address in its packets, and the server still saw the visitor's address.
>
> This kind of proxy is called a **reverse proxy**. It stands in front of servers and works for them. Here it is nginx again, with these settings:
>
> ```text
> upstream shop {
>   server 10.0.1.81 max_fails=0;
>   server 10.0.1.82 max_fails=0;
> }
> server {
>   listen 80;
>   server_name www.shop.test;
>   location / {
>     proxy_pass http://shop;
>     proxy_next_upstream off;
>     proxy_set_header Host $host;
>     proxy_set_header X-Forwarded-For $remote_addr;
>   }
> }
> ```
>
> The part *upstream* has the servers behind it, and `proxy_pass` hands the requests to them.
>
> **It shares the work.** The proxy gives the requests to web-1 and web-2 in turn. It reads the request, which is layer 7, and can choose by the site or the page. So people also call it a **layer 7 load balancer** (16.2).
>
> **Who was the visitor?** The web server sees only the proxy. So the proxy writes the visitor's address into the request, in a header line of its own. This is what web-1 gets:
>
> ```text
> GET / HTTP/1.0
> Host: www.shop.test
> X-Forwarded-For: 203.0.113.50
> Connection: close
> User-Agent: curl/7.88.1
> Accept: */*
> ```
>
> A visitor can write such a line too. So a server believes it only when the request comes from its own proxy.
>
> **When a server behind it does not answer,** the visitor still gets an answer, from the proxy: status **502**, *Bad Gateway*. The proxy works, and what is behind it does not. Another status, 503 or 504, can come from a proxy too, when it has no server to ask or waits too long.
>
> ### Watch for
>
> - These settings are strict, so that you see each fault. As nginx comes, it tries the next server when one does not answer. And when a server has failed, nginx leaves it out for ten seconds. Then a server can be off for weeks, and nobody notices.
>
> **Remember:** a reverse proxy takes the visitor's connection and makes one of its own, so the server sees the proxy's address.

> **What do the other words in the settings mean?** (closed on the page)
>
> | Part | Meaning |
> |---|---|
> | `max_fails=0` | Do not leave out a server because it failed. |
> | `proxy_next_upstream off` | Do not try the next server when one fails. |
> | `proxy_set_header` | Write this header line into the request to the server. |
> | `$host` | The name in the request of the visitor. |
> | `$remote_addr` | The address at the other end of the connection. |
> | `location /` | What follows is for every page of the site. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the visitor, ask twice more. Who answers?
>
>    ```sh
>    curl http://www.shop.test
>    curl http://www.shop.test
>    ```
>
> 2. On web-1, look at the list of its requests. Each line has the address that asked, the request and the status:
>
>    ```sh
>    cat /var/log/nginx/access.log
>    ```
>
> 3. On the proxy, look at the same list. Whose address stands there?
>
>    ```sh
>    cat /var/log/nginx/access.log
>    ```

For the reviewer: 1 names web-1 and web-2 in turn. 2 has only 10.0.1.1. 3 has 203.0.113.50.

### Fix the network and check it (scenario `proxy-every-second`, fault `one-server-is-off`)

```text
visitor ──── internet ──── proxy ──── inside ──┬── web-1  10.7.1.81
203.0.113.50     203.0.113.7   10.7.1.1       └── web-2  10.7.1.82
```

> **This is another network.** A shop for concert tickets, with a proxy and two servers. Visitors say that the page fails, and works when they try again.
>
> **Should work:** on the visitor, this prints *Tickets for tonight* every time, and both servers share the work.
>
> ```sh
> curl http://www.tickets.test
> ```
>
> 1. On the visitor, ask a few times. What comes, and who sends it?
>
>    ```sh
>    curl http://www.tickets.test
>    ```
>
> 2. On the proxy, see which servers it asks. Then ask each of them yourself, from the proxy:
>
>    ```text
>    cat /etc/nginx/conf.d/proxy.conf
>    curl http://ADDRESS
>    ```
>
> 3. On the server that does not answer, see whether a program listens, and mend it:
>
>    ```sh
>    ss -ltn
>    ```
>
> Then choose **Check**.

The terminal starts on visitor.

| Check | Must |
|---|---|
| `every-request-is-answered`, `both-share-the-work`, `proxy-names-both` | pass |
| `proxy-listens`, `web-1-answers`, `web-2-answers` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `proxy-names-both` fails | The settings of the proxy do not name both servers any more. Choose **Reset network**, and leave the proxy as it is. |
| `proxy-listens` fails | The proxy itself does not listen at port 80 any more, and at first it did. Start nginx there. If that does not help, choose **Reset network**: `nginx` |
| `web-1-answers` fails | web-1 does not answer the proxy, and at first it did. Choose **Reset network**, and leave web-1 as it is. |
| `web-2-answers` fails, first or second wrong check | The proxy sends the error, so the proxy works. Ask both servers from the proxy, at 10.7.1.81 and at 10.7.1.82. Which one does not answer? |
| The same, later wrong checks | web-2 does not answer. On web-2, ss shows no program at port 80. The web server there is nginx, as on the other hosts, and its name is also the command that starts it. If that does not help, choose **Reset network**. |
| Any other result | Both servers answer the proxy now, but something on the way changed. Choose **Reset network**, and change only the server that does not answer. |

Done: "Lesson 16.5 done. Both servers answer, and the proxy shares the work between them."

Answer (shown after three wrong checks):

> No program listened on web-2, so every second request failed. On web-2:
>
> ```sh
> nginx
> ```

Why this fix step is not the example: in the example both servers work, and the question is whose address they see. Here the learner looks behind the proxy.

### Decisions for 16.5

1. **nginx for both jobs.** It is the web server and the proxy, so there is one program and one kind of settings. The forward proxy of 16.6 is another program, because nginx does not take *CONNECT*.
2. **The proxy does not hide a fault.** `proxy_next_upstream off` and `max_fails=0` are in the settings that the learner reads, and *Watch for* says what nginx does without them.
3. **A server left out is refused.** With web-2 taken out of the proxy's list, every request is answered, by web-1 alone. The goal says that both share the work.
4. **The error is 502** here: nginx cannot open the connection. 503 and 504 are named in one sentence.

---

## 16.6 A proxy on the client's side

### The example network (scenario `proxy-only-way-out`, no fault)

```text
pc ──── office ──── proxy ──── internet ──── web
10.0.1.10      10.0.1.3  203.0.113.3         203.0.113.80
```

Picture: yes. It has the names and addresses above.

Text before the choices:

> In this office no pc has a way to the internet: the pc has no gateway. But it is told to give its web requests to the proxy, which makes them in its place. This line is in the file `/root/.curlrc`, which curl reads each time:
>
> ```text
> proxy = http://10.0.1.3:8080
> ```
>
> So curl gets the page of www.news.test, which is on web, 203.0.113.80. Now the pc pings web.

The command, on pc:

```sh
ping -c 1 203.0.113.80
```

### Prediction

**What does ping print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `64 bytes from 203.0.113.80: icmp_seq=1 ttl=63 …` | "The internet works on this pc, so ping works too." |
| B (answer) | `ping: connect: Network is unreachable` | — |
| C | `1 packets transmitted, 0 received, 100% packet loss` | "The ping goes out, and the proxy does not let it through." |

Feedback after the run:

- **A:** Not right. Only curl knows about the proxy. ping sends packets itself, and the pc has no route to 203.0.113.80.
- **B:** Right. Only curl knows about the proxy. ping sends packets itself, and the pc has no route to 203.0.113.80.
- **C:** Not right. The ping does not get as far as the proxy. ping does not know about it, and the pc has no route to 203.0.113.80. So nothing leaves the pc.
- **No guess:** Answer: B. Only curl knows about the proxy. ping sends packets itself, and the pc has no route to 203.0.113.80.

### What happened

Output (verified):

```text
ping: connect: Network is unreachable
```

> **This is a forward proxy.** It works for the clients, and each program has to know about it. With `-v`, curl shows what it does:
>
> ```text
> * Connected to 10.0.1.3 (10.0.1.3) port 8080 (#0)
> > GET http://www.news.test/ HTTP/1.1
> > Host: www.news.test
> ```
>
> curl connects to the proxy, and not to web. The first line of the request now has the whole address, because the proxy has to know where to go. The pc need not even know which address www.news.test has: the proxy looks that up.
>
> **So one program works and another does not.** ping has no use for a web proxy. Other programs have settings of their own for it, or none. Many read the variable `https_proxy`, and curl does too. When the web works and everything else fails, think of a proxy.
>
> **With HTTPS, the proxy must not read along.** So the client asks it to open a connection, and says no more than the name and the port:
>
> ```text
> > CONNECT www.news.test:443 HTTP/1.1
> < HTTP/1.0 200 Connection established
> ```
>
> From then on the proxy passes on bytes that it cannot read. The certificate comes from www.news.test itself, and the client tests it as in 16.3.
>
> **Three things that stand between a client and a server:**
>
> | | Works for | Does the client know? |
> |---|---|---|
> | NAT (9.1) | The client's network | No. A router changes the packets |
> | Forward proxy | The client | Yes. It sends its request there |
> | Reverse proxy (16.5) | The server | No. The name leads to it |
>
> In all three, the server does not see the client's own address. It sees the one of the router or of the proxy.
>
> ### Watch for
>
> - An error page can come from the proxy, and not from the server. Look who answers: with `-v`, curl shows it in the line *Server*.
>
> **Remember:** a forward proxy makes web requests for its clients, and only programs that know about it can use it.

> **What do the other words mean?** (closed on the page)
>
> | Part | Meaning |
> |---|---|
> | `/root/.curlrc` | The settings of curl for this user. *rc* is an old ending for files with settings. |
> | `8080` | The port of the proxy. Many proxies use it, and it has no fixed one. |
> | `https_proxy` | A variable: a value with a name that the programs started from one terminal can read. In this course each command has a terminal of its own, so a file serves better. |
> | `Proxy-Connection` | In the full output: the client asks to keep the connection to the proxy. |
> | `Via` | In the full output: the proxy adds its name to the response. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, fetch the page, and see to whom curl connects:
>
>    ```sh
>    curl http://www.news.test
>    curl -v http://www.news.test
>    ```
>
> 2. On the pc, look at the routes. Is there one to web?
>
>    ```sh
>    ip route
>    ```
>
> 3. On web, see who asked:
>
>    ```sh
>    cat /var/log/nginx/access.log
>    ```

For the reviewer: 1 prints *News: the bridge is open again.* and shows 10.0.1.3. 2 has only the office's network. 3 has 203.0.113.3.

### Fix the network and check it (scenario `proxy-for-everything`, fault `no-exception`)

```text
pc    10.7.1.10 ──┐
                  ├── office ──── proxy ──── internet ──── web
files 10.7.1.80 ──┘         10.7.1.3  203.0.113.3         203.0.113.80
```

> **This is another network.** Another office with a proxy, which belongs to the internet provider. The office also has a web server of its own, files. On the pc, the pages of the internet come, and the page of files does not.
>
> **Should work:** on the pc, the first command prints *The files of the office.* and asks files itself, not through the proxy. The second one still prints *Tomorrow: rain.*
>
> ```sh
> curl http://files.office.test
> curl http://www.weather.test
> ```
>
> 1. On the pc, ask for the page of files. Who sends the error?
>
>    ```sh
>    curl http://files.office.test
>    curl -v http://files.office.test
>    ```
>
> 2. On the pc, look at the settings of curl, and test whether files is there:
>
>    ```sh
>    cat /root/.curlrc
>    ping -c 1 files.office.test
>    ```
>
> 3. Tell curl which name it should ask itself, without the proxy. The sign `>>` adds a line at the end of a file, and `>` would write the file anew:
>
>    ```text
>    echo noproxy = NAME >> /root/.curlrc
>    ```
>
> Then choose **Check**.

The terminal starts on pc.

| Check | Must |
|---|---|
| `pc-gets-the-files`, `pc-asks-files-itself`, `pc-gets-the-weather` | pass |
| `file-names-the-proxy`, `file-has-an-exception`, `proxy-runs`, `files-listens` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `proxy-runs` or `files-listens` fails | The program on the proxy or on files does not run any more, and both did. Choose **Reset network**, and change only the settings of curl on the pc. |
| `file-names-the-proxy` fails | The settings of curl do not name the proxy any more, and the pc has no other way to the internet. The sign `>` writes a file anew, and `>>` adds a line. Choose **Reset network**, and add the line. |
| `pc-gets-the-weather` fails | The page from the internet does not come any more. The line with *noproxy* fits too much, or something else changed. Choose **Reset network**, and name only the office's own server. |
| `pc-gets-the-files` passes, `pc-asks-files-itself` fails | The page comes now, but it still goes through the proxy. The proxy belongs to the provider, and what stays in the office is not its business. Choose **Reset network**, and mend it on the pc. |
| `file-has-an-exception` fails, first or second wrong check | The last line of the error says who sent it. With `-v`, curl shows to which address it connects. Is that files? |
| The same, later wrong checks | curl gives every request to the proxy, and the proxy does not know the name files.office.test. The settings of curl need one more line, with *noproxy* and this name. |
| Any other result | There is a line with *noproxy* now, but curl does not ask files itself. The line needs the name as it stands in the address, files.office.test. If that does not help, choose **Reset network**. |

Done: "Lesson 16.6 done. curl asks the office's own server itself, and gives the rest to the proxy."

Answer (shown after three wrong checks):

> curl sent this request to the proxy too, and the proxy does not know the office's own names. On the pc:
>
> ```sh
> echo noproxy = files.office.test >> /root/.curlrc
> ```

Why this fix step is not the example: in the example the proxy is the only way, and here it is the wrong way. The example's commands change no settings.

### Decisions for 16.6

1. **tinyproxy** is the forward proxy, because nginx and HAProxy take no *CONNECT*. It needs under 1 MB. Its error page is one that the labs bring, of two lines, and the second says who wrote it.
2. **The setting is in curl's own file.** Each command of the terminal has a shell of its own, so a variable set with *export* is gone at the next one.
3. **The proxy cannot reach files because it does not know the name.** In an office with a provider's proxy this is the usual reason. The proxy says the same when a firewall stops it.
4. **A mend on the proxy is refused.** With the name in the proxy's list the page comes, but the office's own pages then travel through somebody else's host.
5. **`noproxy` with a dot in front,** such as `.office.test`, is taken too.

---

## 16.7 The visitor is sent on

### The example network (scenario `redirect-inside-address`, no fault)

```text
web ──── shop ──── r1 ──── internet ──── visitor
10.0.1.80    10.0.1.1  203.0.113.2       203.0.113.50
```

Picture: yes. It has the names and addresses above.

Text before the choices:

> A flower shop has a port forward, as in 9.3: r1 sends what comes to port 8080 on to port 80 of web. The visitor has no route to the network of the shop.
>
> web has no start page. It answers with the address of its page for today, and the browser should go there. This is a **redirect**, and web has this line for it:
>
> ```text
> return 301 http://10.0.1.80/flowers/;
> ```
>
> With `-L`, curl follows a redirect.

The command, on visitor:

```sh
curl -L http://203.0.113.2:8080
```

### Prediction

**What does curl print?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | `Today: tulips.` | "r1 changes the addresses, so the visitor gets the page." |
| B (answer) | `curl: (7) Failed to connect to 10.0.1.80 port 80 after 0 ms: Couldn't connect to server` | — |
| C | `curl: (7) Failed to connect to 203.0.113.2 port 8080 after 0 ms: Couldn't connect to server` | "The shop's addresses are private, so nothing of it works from outside." |

Feedback after the run:

- **A:** Not right. r1 changes the addresses on the packets, and does not read what is in them. So 10.0.1.80 reaches the visitor as web wrote it, and the visitor has no route there.
- **B:** Right. r1 changes the addresses on the packets, and does not read what is in them. So 10.0.1.80 reaches the visitor as web wrote it, and the visitor has no route there.
- **C:** Not right. The first request works: the port forward takes it to web. web's answer then sends the visitor to 10.0.1.80, and the visitor has no route there.
- **No guess:** Answer: B. r1 changes the addresses on the packets, and does not read what is in them. So 10.0.1.80 reaches the visitor as web wrote it, and the visitor has no route there.

### What happened

Output (verified):

```text
curl: (7) Failed to connect to 10.0.1.80 port 80 after 0 ms: Couldn't connect to server
```

> The number of milliseconds can be another one.
>
> **The error names an address that the visitor never typed.** It came with the answer of web. With `-v` in place of `-L`, curl shows it:
>
> ```text
> > GET / HTTP/1.1
> > Host: 203.0.113.2:8080
> < HTTP/1.1 301 Moved Permanently
> < Location: http://10.0.1.80/flowers/
> ```
>
> Status 301 says that the page is somewhere else, and the line *Location* says where.
>
> **A port forward changes the envelope, and not the letter.** r1 puts another address on the packet, in layer 3, and another port, in layer 4. The line *Location* is text in layer 7, and r1 does not read that.
>
> web does not know what it is called outside. It has only ever seen its own address, 10.0.1.80. So somebody has to tell it.
>
> **There are two ways to mend it:**
>
> - The server gives out an address that the client can reach.
> - A proxy that understands the messages stands in between, and writes the right address into them. nginx does that for redirects.
>
> ### Where you meet this again
>
> You recognise it like this: **the first connection works, and then the client fails at an address that nobody typed.** Many services give their clients another address to go to. You need not know them now. Each has a setting for the address that it gives out:
>
> | Service, and what it tells the client | Setting |
> |---|---|
> | **Kafka:** the address of every broker | `advertised.listeners` |
> | **Redis Cluster:** the node that has the key | `cluster-announce-ip` |
> | **MongoDB replica set:** the addresses of all members | `host` of each member |
> | **Cassandra:** the addresses of the other nodes | `broadcast_rpc_address` |
> | **FTP, passive mode:** where to open the second connection | `pasv_address` of vsftpd |
> | **A web app behind a proxy, such as Grafana:** redirects and links | `root_url` |
>
> The manual of each: [Kafka](https://kafka.apache.org/44/configuration/broker-configs/#brokerconfigs_advertised.listeners), [Redis Cluster](https://github.com/redis/redis/blob/8.0/redis.conf) (its settings file), [MongoDB replica set](https://www.mongodb.com/docs/manual/reference/replica-configuration/#mongodb-rsconf-rsconf.members-n-.host), [Cassandra](https://cassandra.apache.org/doc/latest/cassandra/managing/configuration/cass_yaml_file.html#broadcast_rpc_address), [FTP](https://manpages.debian.org/bookworm/vsftpd/vsftpd.conf.5.en.html), [A web app behind a proxy](https://grafana.com/docs/grafana/latest/setup-grafana/configure-grafana/#root_url).
>
> For FTP, many routers do more: they know its messages, and change the address in the text too.
>
> ### Watch for
>
> - On the shop's own network everything works, so whoever set it up does not notice.
>
> **Remember:** address translation changes the packets and not the message, so a server has to know the address that its clients use.

> **What do the other words mean?** (closed on the page)
>
> | Part | Meaning |
> |---|---|
> | `return 301` | nginx answers with this status, and with the address behind it. |
> | `Moved Permanently` | The words for 301. The browser may remember the new address. |
> | `(7)` | The number that curl gives to this error: it could not open a connection. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the visitor, see the answer itself:
>
>    ```sh
>    curl -v http://203.0.113.2:8080
>    ```
>
> 2. On the visitor, ask for the page at the address that works. The page is there all the time:
>
>    ```sh
>    curl http://203.0.113.2:8080/flowers/
>    ```
>
> 3. On r1, look at the rule of the port forward:
>
>    ```sh
>    nft list ruleset
>    ```

For the reviewer: 1 has the lines above, and a small page of nginx's own that says the same. 2 prints *Today: tulips.*

### Fix the network and check it (scenario `redirect-to-inside`, fault `names-its-own-address`)

```text
web ──── museum ──── r1 ──── internet ──── visitor
10.7.1.80      10.7.1.1  203.0.113.7       203.0.113.50
```

> **This is another network.** A museum has the same trouble. r1 sends port 8080 on to web, and web sends its visitors on to the page with the tickets. They do not get there.
>
> **Should work:** on the visitor, this prints *Tickets for the museum: 6 euros.* The rules of r1 and the routes of the visitor are right, so leave them.
>
> ```sh
> curl -L http://203.0.113.7:8080
> ```
>
> 1. On the visitor, see where web sends you:
>
>    ```sh
>    curl -v http://203.0.113.7:8080
>    ```
>
> 2. On web, find this address in the settings:
>
>    ```sh
>    cat /etc/nginx/conf.d/museum.conf
>    ```
>
> 3. Which address and which port did the visitor use? Put these there, and let nginx read its settings again:
>
>    ```text
>    sed -i s/OLD/NEW/ FILE
>    nginx -s reload
>    ```
>
> Then choose **Check**.

The terminal starts on visitor.

| Check | Must |
|---|---|
| `visitor-gets-the-tickets`, `start-page-sends-on`, `r1-as-it-was`, `visitor-as-it-was` | pass |
| `web-answers`, `a-web-server-runs`, `settings-are-there`, `settings-are-right`, `sends-to-the-inside`, `file-names-the-inside`, `sends-to-r1`, `sends-to-port-8080` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `r1-as-it-was` or `visitor-as-it-was` fails | The rules on r1 or the routes on the visitor changed, and they were right. Choose **Reset network**, and change only the settings of web. |
| `settings-are-right` fails | nginx cannot read its settings now. This command names the line. If the file is lost, choose **Reset network**. `nginx -t` |
| `settings-are-there` fails | The settings of nginx on web have no line with *listen* any more. Without it, nginx serves nothing. Choose **Reset network**, and change only the address. |
| `web-answers` fails, `a-web-server-runs` passes | nginx runs on web, but visitors get no answer. r1 sends them to port 80 of web, so nginx has to listen there. Choose **Reset network**, and change only the address in the line with *return*. |
| `web-answers` fails | web does not answer visitors any more, and at first it did. Start nginx there: `nginx` |
| `start-page-sends-on` fails | The start page does not send visitors to */tickets/* any more. Choose **Reset network**, and change only the address in this line. |
| `sends-to-the-inside` passes, `file-names-the-inside` fails | The settings changed, but nginx still has the old ones. Tell it to read them again: `nginx -s reload` |
| `sends-to-the-inside` passes, first or second wrong check | On the visitor, look at the line *Location* that curl shows with `-v`. In which network is this address? Has the visitor a route there? |
| The same, later wrong checks | web still names an address of the museum's own network. The visitor reaches web at 203.0.113.7, port 8080. Exactly that has to stand in the line with *return*, with a colon before the port. |
| `sends-to-r1` passes, `sends-to-port-8080` fails | The address is right now, and the port is not. When an address has no port, curl asks at port 80. r1 sends on only port 8080. If the settings have it already, let nginx read them again. |
| Any other result | web gives out another address now, but not the one that the visitor used: 203.0.113.7, a colon, and 8080. Put it into the line with *return*, and let nginx read its settings again. If that does not help, choose **Reset network**. |

Done: "Lesson 16.7 done. web gives out the address that its visitors use."

Answer (shown after three wrong checks):

> web sent its visitors to 10.7.1.80, its own address in the museum. If you have changed the file already, choose **Reset network** first. On web:
>
> ```sh
> sed -i s/10.7.1.80/203.0.113.7:8080/ /etc/nginx/conf.d/museum.conf
> nginx -s reload
> ```

Why this fix step is not the example: the example asks for an explanation, and changes nothing. The example's address and port are of another router.

### Decisions for 16.7

1. **The title.** "An address inside the message" is the answer. The new title says what happens to the visitor.
2. **The line with the redirect stands before the guess.** Without it nobody could know that a second address is there. The question is whether r1 changes it on the way.
3. **The visitor has no route to the shop,** so the error comes at once. On the real internet it often takes minutes, because packets to a private address get lost.
4. **A redirect with a path only,** such as *return 301 /tickets/*, does not pass as it is: nginx makes a full address of it, and leaves out port 8080. The hint about the port is true for it too.
5. **The table came last.** No question and no check uses it.

---

## 16.8 A connection that stays open

### The example network (scenario `ws-live-score`, no fault)

```text
pc ──── net ──── web
10.0.1.10        10.0.1.80
                 www.match.test
```

Picture: yes. It has the names and addresses above.

Text before the choices:

> The page of a football match shows the score. When somebody scores, the page should show it at once.
>
> web can do that with a **WebSocket**, a connection for messages. Its address begins with *ws://*, as that of a page begins with *http://*. The small program `lab-ws` belongs to this course, and opens one. With `-v` it also shows what the two programs say to each other, with the signs of curl: `>` for what the pc sends, and `<` for what web sends. The number after `-c` says how many messages it waits for.

The command, on pc:

```sh
lab-ws -v -c 3 ws://www.match.test/live
```

### Prediction

**Three scores come, one after the other. Who asks for them?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | The pc asks for each score. `> GET` before each of the three lines | "A web server only answers. So each score needs a request." |
| B (answer) | The pc asks once. `> GET`, and then the three lines | — |
| C | web asks the pc, when it has news. `< GET`, and then the three lines | "web has the news, so web opens the connection." |

Feedback after the run:

- **A:** Not right. That is how a page works: one answer for each request. Here the pc asks once, and in this request it asks for something other than a page. After that, web sends a score whenever it has one.
- **B:** Right. The pc asks once, and in this request it asks for something other than a page. After that, web sends a score whenever it has one.
- **C:** Not right. The pc begins, as it does for every page. But one request is enough here. After it, web sends a score whenever it has one.
- **No guess:** Answer: B. The pc asks once, and in this request it asks for something other than a page. After that, web sends a score whenever it has one.

### What happened

Output (verified):

```text
* Connected to www.match.test, port 80
> GET /live HTTP/1.1
> Host: www.match.test
> Upgrade: websocket
> Connection: Upgrade
> Sec-WebSocket-Key: JbmDkLOg4NFjSOkGl5/t6g==
> Sec-WebSocket-Version: 13
> 
< HTTP/1.1 101 Switching Protocols
< Upgrade: websocket
< Connection: Upgrade
< Sec-WebSocket-Accept: TOXVUvJK4PRtBxg+6LfTws8LaNU=
< 
  0 s  Kick-off. 0:0
  2 s  Goal! 1:0
  4 s  Goal! 1:1
* 3 messages: lab-ws says goodbye
```

> The two long texts of letters and digits are new each time. A line without a sign is a message. In front of it stand the seconds since the switch.
>
> **It begins as a normal web request.** You know *GET* and *Host* from 16.1. Two lines are new:
>
> | Line | What the pc says with it |
> |---|---|
> | `Upgrade: websocket` | I want to go on with WebSocket on this connection |
> | `Connection: Upgrade` | The line *Upgrade* is only for the program at the other end of this connection |
>
> **web agrees with status 101,** *Switching Protocols*. A **protocol** is a language that two programs speak. After the empty line, nobody on this connection speaks HTTP any more. The two send **messages**: short pieces, each with a small header of its own. The TCP connection is still the same one.
>
> **Now both sides can speak at any time.** That is the difference from a page, over HTTP or over HTTPS:
>
> | | A page | A WebSocket |
> |---|---|---|
> | Who begins | The client | The client |
> | Who speaks then | The server, once for each request | Both, at any time |
> | Addresses, and usual ports | *http://*, 80, and *https://*, 443 | *ws://*, 80, and *wss://*, 443 |
>
> *wss://* is a WebSocket inside TLS, as *https://* is a page inside TLS.
>
> Without a WebSocket, many pages ask again and again, and most answers say that nothing is new. web cannot call the pc: at home or in an office, address translation lets no new connection in (9.3). So the pc opens the connection, and keeps it open.
>
> You meet this in chats, in games, on maps with moving buses, and in documents that several people write at once.
>
> ### Watch for
>
> - Any status other than 101 means that there is no WebSocket. Which one you get depends on the server: 400, 404 and 426 are usual, and some servers send a page with status 200.
> - *lab-ws*, and the program on web, are made for this course only. Elsewhere people use websocat or wscat for this, or the tools for developers in a browser.
>
> **Remember:** a WebSocket begins as one web request, and after status 101 both sides can speak at any time.

> **What do the other words mean?** (closed on the page)
>
> | Part | Meaning |
> |---|---|
> | `/live` | The page of the match says that the score is there. Any name would do. |
> | `Sec-WebSocket-Key` | A random text. It keeps nothing secret, although it is called a key. |
> | `Sec-WebSocket-Accept` | web works this out from the random text. So the pc sees that web has understood this request, and that it is no old answer. |
> | `Sec-WebSocket-Version: 13` | The version of WebSocket. All programs use this one. |
> | `426 Upgrade Required` | In *Try it*: there is no page at this address, only a WebSocket. |
> | `400 Bad Request` | The server cannot use the request as it is. The text below the status says why. |
> | `Connection: close` | The connection ends after this answer. nginx writes it to web too, if its settings say nothing else. |
> | `says goodbye` | The side that has finished sends a last message for this, and then the connection ends. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, get the page of the match. Then ask for the score as if it were a page. What is the status?
>
>    ```sh
>    curl http://www.match.test
>    curl -v http://www.match.test/live
>    ```
>
> 2. The pc can speak too. With `-s` it sends a message of its own first. web gives it to all who listen, after the scores:
>
>    ```sh
>    lab-ws -v -s Hello -c 4 ws://www.match.test/live
>    ```
>
> 3. On web, look at the file with the lines that web sends. Where is your message?
>
>    ```sh
>    cat /srv/site/live.txt
>    ```

For the reviewer: 1 has the status 426 *Upgrade Required*, and the text *Only WebSocket here, and this request does not ask for one.* 2 shows *A visitor says: Hello* as the fourth message, 6 seconds after the switch. 3 has it as the last line.

### Fix the network and check it (scenario `ws-behind-a-proxy`, fault `no-switch`)

```text
visitor ──── internet ──── proxy ──── inside ──── web
203.0.113.50     203.0.113.7  10.7.1.1        10.7.1.80
```

> **This is another network.** A ferry company has a proxy in front of its web server, as in 16.5. The page loads. The live times of the ferries never start.
>
> **Should work:** on the visitor, this prints *09:10 to Skye, on time* and one more line. The program on web is right, so leave web as it is.
>
> ```sh
> lab-ws -c 2 ws://www.ferry.test/live
> ```
>
> 1. On the visitor, get the page, and then the live times. What does the visitor ask for, and what comes back?
>
>    ```sh
>    curl http://www.ferry.test
>    lab-ws -v ws://www.ferry.test/live
>    ```
>
> 2. In this lab, web writes down the newest request for the live times, as it arrived. On web, compare it with what the visitor sent:
>
>    ```sh
>    cat /srv/site/request.txt
>    ```
>
> 3. On the proxy, look at the settings. A line that begins with `#` is off: nginx does not read it.
>
>    ```sh
>    cat /etc/nginx/conf.d/proxy.conf
>    ```
>
> 4. Turn on the lines that are needed. Then let nginx read its settings again:
>
>    ```text
>    sed -i s/#WORD/WORD/ FILE
>    nginx -s reload
>    ```
>
> Then choose **Check**.

> **What do the lines with # mean?** (closed on the page)
>
> | Part | Meaning |
> |---|---|
> | `proxy_buffering off` | Hand on a long answer piece by piece, and do not collect it first. |
> | `client_max_body_size 5m` | A visitor may send at most 5 megabytes in a request. |
> | `proxy_http_version 1.1` | Ask web in version 1.1 of HTTP. Without this line, this nginx uses version 1.0. |
> | `proxy_set_header Upgrade $http_upgrade` | Write a line *Upgrade* into the request to web, with what the visitor wrote there. |
> | `proxy_set_header Connection upgrade` | Write a line *Connection* with the word *upgrade*. |

The terminal starts on visitor.

| Check | Must |
|---|---|
| `visitor-gets-the-times`, `visitor-gets-the-page`, `web-as-it-was` | pass |
| `settings-are-right`, `settings-are-there`, `proxy-listens`, `file-has-upgrade`, `file-has-connection`, `file-has-version` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `web-as-it-was` fails | The program on web, or its list of ferries, is not as it was at first, and both were right. Choose **Reset network**, and change only the settings of the proxy. |
| `settings-are-right` fails | nginx cannot read its settings now. This command, on the proxy, names the line. If the file is lost, choose **Reset network**. `nginx -t` |
| `settings-are-there` fails | The settings of the proxy have lost the line with *listen* or the one with *proxy_pass*. The page needs both. Choose **Reset network**, and take away only the sign `#`. |
| `proxy-listens` fails | nginx does not listen at port 80 of the proxy any more, and at first it did. Start it there. If that does not help, choose **Reset network**. `nginx` |
| `visitor-gets-the-page` fails | The visitor does not get the page any more, and at first it came. Choose **Reset network**, and take away only the sign `#`. |
| All three `file-has-` pass | The three lines are on now, but nginx may still have the old settings. Tell it to read them again. If that does not help, choose **Reset network**. `nginx -s reload` |
| None of the three passes, first or second wrong check | The page comes, so the way to web is open. The visitor sends *Upgrade: websocket*. Is this line in the request that arrived on web? |
| `file-has-upgrade` fails | web never hears that the visitor wants to switch: the proxy leaves out the line *Upgrade*. Turn on the setting that writes it. |
| `file-has-connection` fails | The setting for the line *Upgrade* is on now. web needs the line *Connection* with the word *upgrade* too, and the proxy still writes *close* there. Turn on that setting. |
| Any other result: `file-has-version` fails | The settings for the lines *Upgrade* and *Connection* are on now. But the proxy still asks web in version 1.0 of HTTP, and a WebSocket needs 1.1. Turn on that setting. |

Done: "Lesson 16.8 done. The live times come through the proxy. The line *Upgrade* is only for the next program on the way, so a proxy leaves it out, unless its settings say otherwise."

Answer (shown after three wrong checks):

> The proxy makes a request of its own (16.5), and left out the lines that ask for the switch. If you have changed the file in another way, choose **Reset network** first. On the proxy:
>
> ```sh
> sed -i s/#proxy_http/proxy_http/ /etc/nginx/conf.d/proxy.conf
> sed -i s/#proxy_set/proxy_set/ /etc/nginx/conf.d/proxy.conf
> nginx -s reload
> ```

Why this fix step is not the example: in the example nothing stands between the two. Here a proxy does, and the same request does not arrive as it was sent.

### Decisions for 16.8

1. **The title** is the one that the owner approved. It fits choices A and B, because a page can keep its connection open too (16.1). The question is who speaks.
2. **Programs of the course's own.** nginx cannot be a WebSocket server, and curl 7.88 can only make the first request. Of what Debian 12 has, websocketd needs 5 MB and is only a server, and the test programs of libwebsockets speak a protocol of their own. So `lab-ws` and `lab-live` are two short programs in C, 12 KB together: `spike/v86/guest/ws/`. They are in `site/ws-tools/`, and only the pages of 16.8 and 16.9 load them.
3. **The signs of curl** in the output, so that the learner reads it as in 16.1.
4. **web keeps the newest request** in a file. The learner sees what the proxy left out, and need not take it on trust. The page says that only this lab does so.
5. **The settings are there, and off.** The page's terminal has no editor, and three lines with `$` and semicolons are hard to type on a phone. Two more lines are off, so that the learner chooses. Turning on all five is right too.
6. **426 comes from `lab-live`.** RFC 6455 asks for *an appropriate error code (such as 400 Bad Request)*. So *Watch for* says that the status depends on the server.
7. **The manual of nginx has *map*** for a proxy with pages and WebSockets under one address, so that a page does not get *Connection: upgrade*. Here that does no harm, and the lesson leaves it out.

---

## 16.9 The live page goes quiet

### The example network (scenario `ws-half-time`, no fault)

```text
pc ──── office ──── proxy ──── internet ──── web
10.0.1.10      10.0.1.3  203.0.113.3         203.0.113.80
                                             www.match.test
```

Picture: yes. It has the names and addresses above.

Text before the choices:

> The pc is in an office whose only way out is a proxy, as in 16.6. It follows the match of 16.8, now with *wss://*: a WebSocket inside TLS.
>
> It is half-time. web sends the score once, and then has nothing to say for 30 seconds. These lines are in the settings of the proxy:
>
> ```text
> Port 8080
> ConnectPort 443
> Timeout 10
> ```
>
> As curl does, `lab-ws` reads the file `/root/.curlrc` to find the proxy. Without `-c` it waits for messages until the connection ends.

The command, on pc:

```sh
lab-ws wss://www.match.test/live
```

### Prediction

**What does the pc show?**

| Choice | Shown as output | Real mistake it names |
|---|---|---|
| A | The score at 0 s, and at 30 s `The second half begins.` | "The connection stays open until one of the two ends it." |
| B (answer) | The score at 0 s, and then `lab-ws: the connection was cut after 10 s, without a goodbye` | — |
| C | `lab-ws: the proxy opens no tunnel to port 443: 403 Access violation` | "The proxy knows only web pages, so it does not let a WebSocket through." |

Feedback after the run:

- **A:** Not right. The pc and web would both have waited. But the connection goes through the proxy, and the proxy ends it when nothing has moved for 10 seconds.
- **B:** Right. The pc and web would both have waited. But the connection goes through the proxy, and the proxy ends it when nothing has moved for 10 seconds.
- **C:** Not right. The proxy opens a tunnel to port 443, as it does for a page over HTTPS, and does not see what is in it. But it ends a connection when nothing has moved for 10 seconds.
- **No guess:** Answer: B. The pc and web would both have waited. But the connection goes through the proxy, and the proxy ends it when nothing has moved for 10 seconds.

### What happened

Output (verified):

```text
  0 s  Half-time. 1:1
lab-ws: the connection was cut after 10 s, without a goodbye
```

> The time can be a second more or less.
>
> **The one in the middle ended it.** With *Timeout 10*, the proxy closes a connection on which nothing has moved for 10 seconds. The lab has such a short limit so that you need not wait. One minute or some minutes are usual: nginx takes 60 seconds if nothing is set.
>
> **Why does a proxy do that?** Each open connection costs it some memory. And when a laptop goes to sleep or loses its network, it says no goodbye. For the proxy, such a dead connection looks the same as a silent one. So it waits for a time, and then gives up. Firewalls and home routers forget silent connections too (13.5).
>
> **Why does a page seldom have this trouble?** Most pages come within a moment, and nothing waits after that. If the proxy closes the connection, the browser opens a new one for the next page. With a WebSocket, only web knows that there is news, and web cannot call the pc.
>
> **What does the proxy see?** Here are four addresses, all through the same proxy:
>
> | Address on the pc | What the proxy gets | What it does here |
> |---|---|---|
> | *http://* | *GET* with the whole address | Fetches the page |
> | *https://* | *CONNECT* to port 443 | Opens a tunnel |
> | *ws://* | *CONNECT* to port 80 | Refuses: status 403 |
> | *wss://* | *CONNECT* to port 443 | Opens a tunnel |
>
> A **tunnel** is what 16.6 showed for HTTPS: the proxy passes on bytes, and cannot read them. With *ConnectPort 443*, the proxy opens tunnels to this port only, and many companies set their proxy like this. So *wss://* often gets through where *ws://* does not: for the proxy, it looks like any page over HTTPS.
>
> RFC 6455, the description of WebSocket, says that a client asks for a tunnel for *ws://* too, and `lab-ws` does that. Some clients may send a *GET* to the proxy instead. That fails here as well, because tinyproxy leaves out the line *Upgrade*.
>
> **Two things help against silence:**
>
> - **A longer limit** in the settings of the proxy.
> - **A ping** every few seconds. WebSocket has a small message for this, and the other side has to answer it with a **pong**. It is not the ping of 1.2, but the idea is the same. Either side may send it. The program in a web page cannot, so the server usually does it. A ping keeps bytes moving, and it also shows whether the other side is still there.
>
> The keepalive of 13.5 does not help here. It goes only as far as the proxy, and the proxy passes nothing on for it.
>
> ### Watch for
>
> - A browser shows no error when this happens. The page stays as it was, and is out of date. Only the program in the page is told, with the number 1006: closed without a goodbye. A good page then connects again.
> - Some companies have a proxy that opens TLS and reads what is inside. The pc then gets a certificate from the company's own CA. Such a proxy sees the request itself. If it does not know WebSocket, it leaves out the line *Upgrade*, as in 16.8. Then *wss://* fails too, and pages still work.
>
> **Remember:** a proxy on the way ends a connection that is silent for too long, even when both ends want to keep it. Inside a tunnel it sees only that bytes move, and not what they are.

> **What do the other words mean?** (closed on the page)
>
> | Part | Meaning |
> |---|---|
> | `Port 8080` | The port at which the proxy listens. |
> | `ConnectPort` | A port to which the proxy opens tunnels. Without such a line, tinyproxy opens tunnels to every port. |
> | `Timeout` | How many seconds a connection may be silent. |
> | `Proxy-agent` | With `-v`: the program that opened the tunnel. |
> | `without a goodbye` | The connection ended, and no side had sent the last message of a WebSocket. |
> | `403 Access violation` | The proxy's own answer: it does not do this. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, try the other three addresses of the table:
>
>    ```sh
>    curl http://www.match.test
>    curl https://www.match.test
>    lab-ws -v ws://www.match.test/live
>    ```
>
> 2. On the pc, send a ping every 4 seconds: that is the number after `-p`. This takes half a minute. Does the second half begin?
>
>    ```sh
>    lab-ws -v -p 4 -c 2 wss://www.match.test/live
>    ```

For the reviewer: 1 prints the page twice, and then the 403 of tinyproxy. 2 shows a ping and a pong every 4 seconds, and *The second half begins.* after about 30.

### Fix the network and check it (scenario `ws-auction`, fault `no-pings`)

```text
pc ──── company ──── gate ──── internet ──── proxy ──── inside ──── web
10.7.1.10     10.7.1.3  203.0.113.3   203.0.113.80  10.7.2.1    10.7.2.80
```

> **This is another network.** An auction house sends its bids live. proxy and web belong to it, and you look after both. A bidder sits at the pc, in a company with a proxy of its own, gate. The bidder sees the first line, and then nothing more.
>
> **Should work:** on the pc, this prints the second line too, *40 from the lady in red.* It comes after 20 seconds of silence, and that is right: nobody hurries an auction. The pc and gate belong to the company, so leave them as they are. The bidder's program sends no pings, and you cannot change that.
>
> ```sh
> lab-ws -c 2 wss://www.auction.test/live
> ```
>
> 1. On the pc, see when the connection ends:
>
>    ```sh
>    lab-ws wss://www.auction.test/live
>    ```
>
> 2. Look at the settings of the two proxies, first on gate, and then on proxy. On proxy, the line with `proxy_read_timeout` says how long nginx waits for more from web:
>
>    ```sh
>    cat /etc/tinyproxy/tinyproxy.conf
>    cat /etc/nginx/conf.d/proxy.conf
>    ```
>
> 3. On web, look at the settings of the live program. The time between two bids is `pause`, and the time between two pings is `ping`, both in seconds. 0 means that it sends no ping:
>
>    ```sh
>    cat /etc/live/live.conf
>    ```
>
> 4. Change what helps this bidder:
>
>    ```text
>    sed -i s/OLD/NEW/ FILE
>    ```
>
> The live program reads its settings for each new connection. nginx reads its settings after *nginx -s reload*.
>
> Then choose **Check**. It waits for the second line, so it takes about half a minute.

> **What do the other lines mean?** (closed on the page)
>
> | Part | Meaning |
> |---|---|
> | `MaxClients` | On gate: how many connections it takes at the same time. |
> | `User`, `Group` | On gate: the program runs with the few rights of this user. |
> | `DefaultErrorFile` | On gate: the page that it sends with an error. |
> | `listen 443 ssl` | On proxy: TLS ends here. Between proxy and web goes plain HTTP. |
> | `proxy_http_version`, `proxy_set_header` | On proxy: these lines pass on the request for a WebSocket, as in 16.8. |

The terminal starts on pc.

| Check | Must |
|---|---|
| `pc-hears-the-next-bid`, `ping-leaves-room`, `gate-as-it-was`, `pc-as-it-was`, `auction-as-it-was`, `proxy-names-web` | pass |
| `pc-gets-the-page`, `web-sends-pings`, `proxy-is-patient` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `gate-as-it-was` fails | gate has other settings than at first, or its program does not run. It belongs to the company, and the auction house cannot change it. Choose **Reset network**, and mend it on proxy or web. |
| `pc-as-it-was` fails | The settings on the pc have changed. The auction house cannot do that for its bidders. Choose **Reset network**, and mend it on proxy or web. |
| `auction-as-it-was` fails | The bids, or the time between them, are not as at first. The auction is right, and the silence belongs to it. Choose **Reset network**. The line with *pause* has to stay. |
| `proxy-names-web` fails | The settings of proxy have lost the address of web. Choose **Reset network**, and change only times. |
| `pc-gets-the-page` fails | The pc does not even get the page of the auction house now, and at first it did. Choose **Reset network**, and change only times in the settings. |
| `web-sends-pings` fails, `proxy-is-patient` passes | The settings of your proxy have a longer limit now. But there is a second proxy on the way, gate, and its limit is still 10 seconds. You cannot change that one. What could web do, so that neither of them sees silence? |
| `web-sends-pings` fails, first or second wrong check | The connection ends after 10 seconds. On the way to web there are two proxies. What is the limit of each? And which of the two can you change? |
| The same, later wrong checks | gate ends a connection that is silent for 10 seconds, and gate is not yours. So something has to move before that. web can send a ping, and its settings have none now: the line has to be *ping=* and a number of seconds. |
| `ping-leaves-room` fails | web sends pings now, but not often enough. gate ends a connection after 10 seconds of silence. A ping has to come well before that, also when a network is slow: every 8 seconds or more often. |
| Any other result | web sends pings often enough now, and the second line still does not come. Something else changed. Choose **Reset network**, and change only the line with *ping* on web. |

Done: "Lesson 16.9 done. A ping keeps bytes moving through every proxy on the way. A longer limit helps only at a proxy that you can change, and here gate was not yours."

Answer (shown after three wrong checks):

> Two proxies end a connection that is silent for 10 seconds, and gate belongs to somebody else. If you have changed a file already, choose **Reset network** first. On web:
>
> ```sh
> sed -i s/ping=0/ping=3/ /etc/live/live.conf
> ```

Why this fix step is not the example: in the example one proxy ends the connection, and the learner only watches. Here there are two, one of them out of reach, and the learner has to choose between the longer limit and the ping.

### Decisions for 16.9

1. **One idea: the one in the middle sees only whether bytes move.** So it cannot tell a silent connection from a dead one, and cannot tell what is in a tunnel. That it refuses *ws://* is a setting for ports, and belongs to the comparison with pages that the owner asked for: one table, through the same proxy. There is no third lesson.
2. **10 seconds.** A lesson cannot wait for a minute. The page says that the limit is short. A ping every 3 or 4 seconds leaves room on a slow phone. Check refuses more than 8, so that a ping at the last moment does not pass by luck.
3. **The guess shows the settings of the proxy,** as 16.7 shows the redirect. Without them nobody could know that there is a limit.
4. **The company's proxy cannot be changed.** With one proxy alone, the longer limit would be as good as the ping, and there would be nothing to compare. A learner who sets a longer limit on proxy gets a hint of its own, and need not take it back.
5. **`lab-ws` asks for a tunnel for *ws://* too,** as RFC 6455 says in section 4.1.
6. **The proxy that opens TLS is only described.** The labs have no program for it.
7. **The match has a recording.** Each visitor sees it from the start, so the example is the same at each run.

---

## Chapter 16 task: A page over HTTPS

### The network (scenario `tls-own-ca`, fault `no-certificate-yet`)

```text
pc ──── club ──── web
10.7.1.10         10.7.1.80
```

Picture: yes. It has both hosts with their addresses.

> A chess club wants its page over HTTPS, for its own computers only. So it needs no CA that the whole world trusts: it makes its own. You run the club's network, and the pc is yours.

The terminal starts on the pc. The task has two parts.

**Part 1: a certificate of your own**

> - web has its key, `/etc/nginx/tls/www.key`, and settings for www.club.test. They name the certificate `/etc/nginx/tls/www.crt`, and this file is missing. So nginx does not start.
> - The CA lives on the pc, in the folder `/ca`, which is empty. Its key is to be `/ca/ca.key`, and its certificate `/ca/ca.crt`.
> - The folder `/stick` is a USB stick that both hosts can read. A key never goes there. A request and a certificate may.
>
> **Done when:** on the pc, this prints *Welcome to the chess club.*
>
> ```sh
> curl https://www.club.test
> ```
>
> Leave the settings of nginx as they are.
>
> **The way there**
>
> 1. On the pc, make the key of the CA. *prime256v1* is a common kind of key, and a quick one:
>
>    ```sh
>    openssl ecparam -name prime256v1 -genkey -noout -out /ca/ca.key
>    ```
>
> 2. On the pc, make the certificate of the CA. With `-x509` the tool `req` signs it itself:
>
>    ```sh
>    openssl req -x509 -key /ca/ca.key -subj /CN=Club-CA -days 365 -out /ca/ca.crt
>    ```
>
> 3. On web, make a request for www.club.test, as in 16.4, and write it to the stick.
>
> 4. On the pc, sign it, as in 16.4, and write the certificate to the stick.
>
> 5. On web, copy the certificate to its place, and start nginx:
>
>    ```text
>    cp FROM TO
>    nginx
>    ```
>
> 6. On the pc, put the CA on the list of those that it trusts:
>
>    ```sh
>    cat /ca/ca.crt >> /etc/ssl/certs/ca-certificates.crt
>    ```

> **Where to look**
>
> - A request, and a certificate from it: 16.4 When the check fails
> - What the list of CAs is for: 16.3 Is this the bank?

| Check | Must |
|---|---|
| `pc-gets-the-page`, `ca-signed-it`, `sent-with-the-name`, `ca-key-stays`, `web-key-stays` | pass |
| `ca-has-a-key`, `ca-has-a-certificate`, `a-request-is-there`, `a-certificate-is-there`, `web-has-its-certificate`, `certificate-has-the-name`, `settings-are-there`, `web-listens`, `pc-trusts-the-ca` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `web-key-stays` fails | The key of web is not in its place any more, or a copy of it is on the stick. A key never leaves its host. Choose **Reset network**, and send only the request. |
| `ca-key-stays` fails | The key of the CA is on the stick. Whoever finds the stick can sign any name. Take the file away with `rm` and its name, or choose **Reset network**. |
| `ca-has-a-key` fails | There is no key in `/ca/ca.key` on the pc. A CA begins with its key: that is the first command. |
| `ca-has-a-certificate` fails | The CA has a key, but `/ca/ca.crt` has no certificate for it. Make it with the second command, on the pc. |
| No request, and no certificate for web | The CA is ready. There is no request for the key of web on the stick yet. Make it on web, with `/etc/nginx/tls/www.key`, and write it to a file in `/stick`. |
| A request, and no certificate | The request is on the stick. On the pc, let the CA sign it, and write the certificate to the stick. |
| A certificate on the stick, and `web-has-its-certificate` fails | The certificate is on the stick. nginx looks for it in `/etc/nginx/tls/www.crt`. Copy it there, on web. |
| `certificate-has-the-name` fails | The certificate on web does not have the name www.club.test under *subjectAltName*. The request needs *-addext* with it, and the CA has to sign with *-copy_extensions copy*. Then copy the new certificate to web, and let nginx read it. |
| `settings-are-there` fails | The settings of nginx on web have no line with *listen* any more. Without it, nginx serves nothing. Choose **Reset network**, and change only what the steps say. |
| `web-listens` fails | The certificate is in its place, but no program listens at port 443 of web. Start nginx. If that does not help, choose **Reset network**. `nginx` |
| `ca-signed-it` fails | web sends a certificate that the CA in `/ca` has not signed. Perhaps the CA got a new key later, or nginx still has an older file. Sign the request again, copy the certificate to web, and let nginx read it: `nginx -s reload` |
| `pc-trusts-the-ca` fails | web sends its certificate, but the pc does not trust the CA that signed it. Put the CA on the list of the pc, with the last command. |
| Any other result | Every file is in its place. nginx may still have an older certificate: let it read its files again. If that does not help, choose **Reset network**, and do the steps in their order. `nginx -s reload` |

Passed: "Right. Part 1 is done. The club's page comes over HTTPS, with a certificate from its own CA."

Answer (shown after three wrong checks):

> On the pc:
>
> ```sh
> openssl ecparam -name prime256v1 -genkey -noout -out /ca/ca.key
> openssl req -x509 -key /ca/ca.key -subj /CN=Club-CA -days 365 -out /ca/ca.crt
> ```
>
> On web:
>
> ```sh
> openssl req -new -key /etc/nginx/tls/www.key -subj /CN=www.club.test -addext subjectAltName=DNS:www.club.test -out /stick/www.csr
> ```
>
> On the pc:
>
> ```sh
> openssl x509 -req -in /stick/www.csr -CA /ca/ca.crt -CAkey /ca/ca.key -copy_extensions copy -days 90 -out /stick/www.crt
> ```
>
> On web:
>
> ```sh
> cp /stick/www.crt /etc/nginx/tls/www.crt
> nginx
> ```
>
> On the pc:
>
> ```sh
> cat /ca/ca.crt >> /etc/ssl/certs/ca-certificates.crt
> ```

**Part 2: find an option in the manual**

> The certificate ends in 90 days, and nobody should have to remember that. A program could ask every night whether the certificate is still good for another week.
>
> **Which option of the openssl tool `x509` tests whether a certificate ends within a number of seconds?** Type it as the manual writes it.
>
> The answer is in the manual page for x509. Search it for `expires`:
>
> ```sh
> man x509
> ```

The page takes `-checkend`, also without the dash or with two, in capitals, with a number behind it, and in a whole command.

| Typed | Reply |
|---|---|
| `-checkend` with other words around it, not a command | **Almost.** The right option is in there. Type it alone. |
| `-enddate`, `-dates`, `-startdate` | **Not this one.** It prints a date, and a program would have to work out the rest. Look for the option that takes a number of seconds. |
| `-days` | **Not this one.** It says how long a new certificate is good. Look among the options that check a certificate. |
| `-checkhost`, `-checkemail`, `-checkip` | **Not this one.** It tests a name or an address in the certificate. The right one stands right beside it. |
| `expires`, `seconds` | **Not this one.** This word is in the explanation. The option stands above it, and begins with a dash. |
| Anything else | **Not this one.** The page has a section with options that only check a certificate. The first of them is about time. |

Right:

> **Right: -checkend.** A week has 604800 seconds. When part 1 is done, run this on web:
>
> ```sh
> openssl x509 -noout -checkend 604800 -in /etc/nginx/tls/www.crt
> ```
>
> One more thing about part 1: on a real Debian, the program *update-ca-certificates* writes the list of CAs from a folder, and would take your line out again. There you put the certificate into the folder, and run this program.

Answer (shown after three wrong tries): "The option is `-checkend`."

Done: "Chapter 16 done. You made a certificate authority, and a certificate that proves a name."

### Decisions for the task

1. **The CA on the pc, the key of the server on the server.** Only a request and a certificate travel. That is how it is done with a real CA, and it is the reason for a request.
2. **A stick that both hosts see.** A way to copy files between hosts comes with SSH in chapter 24. `/stick` is one folder on both hosts, and the page says so.
3. **The commands that the lessons did not have stand on the page.** The learner looks up the other two in 16.4, and changes the names in them.
4. **The list of CAs gets a line by hand.** On a real Debian, the program *update-ca-certificates* writes this file from a folder, and would take the line out again. The page says so when the task is done.
5. **A certificate that trusts only itself is refused:** the CA in `/ca` must have signed what web sends.

---

## What I verified

Every command and output above was run in the guest on 29 December 2026, with `spike/v86/bench/http-tls-steps.mjs`. The pages were run in Chromium at 390 px and at 1200 px with `tests/chapter16-browser.cjs`. For each fix step the steps file also runs the commands of the example and of Try it on
every host, and the network is still broken afterwards.

- **16.1** The canteen for www.station.test, for the address, and for no name. Accepted: the name with a port and a page behind it. Refused: another site, a name that nobody knows, *https*, and web changed. Check waits for two new pages, because the display may still show the one before.
- **16.2** 131 bytes for the frame and 77 for the text, on both sides of r1. Refused: a port that only web itself can reach, and settings that nginx cannot read. A reload with wrong settings keeps the old ones.
- **16.3** thief's page only with `-k`, and the bank's after the change of the name server. Refused: mail.crt, a file that is not there, and the pc's list changed.
- **16.4** The error for the name, and the page at both names after Try it. In the fix step, refused: a new certificate before nginx reads it, one with another name, one without *subjectAltName*, one that its own key signs. Check asks web for its certificate, so a good file that nginx has not read does not pass. The error *unable to get local issuer certificate* came from a list without the right CA.
- **16.5** web-1 and web-2 in turn, and 502 for every second request. Refused: web-2 taken out of the proxy's list.
- **16.6** `Network is unreachable`, the page through the proxy, *CONNECT* with HTTPS, and `https_proxy` as a variable. Accepted: *.office.test* too. Refused: the proxy's line lost, `*`, *files* alone, and the name told to the proxy.
- **16.7** The error at 10.0.1.80, and the page at the address with */flowers/*. Refused: no port, another address, a path alone, no redirect, a route on the visitor, and a second forward on r1.
- **16.8** One request and three messages, and the page and the status 426 with curl. `lab-live` gives the answer that RFC 6455 has in section 1.3 for its key. In the fix step, each of the three lines alone and in pairs, with the hint for that state. Accepted: all five lines on. Refused: a file that nginx has not read, words that nginx does not know, *proxy_pass* lost, nginx or the program on web off.
- **16.9** The cut after 10 seconds, all four addresses through one proxy, and a ping every 4 seconds through 30 seconds of silence. In the fix step, accepted: a ping every 3 seconds, and every 8 with a longer limit on proxy. Refused: the longer limit alone, a ping every 15 seconds, gate or the address of web changed, also by one more line, and an auction that goes faster.
- **Task** The eight commands in their order, with Check after each: every hint fits its state. Refused: the CA's key or web's key on the stick, and a certificate that web signs itself. A new key of the CA gets a hint of its own.

**Memory and time.** With the networks of this chapter up, `free` shows 24 to 28 of 95 MB available. A network takes 6 to 12 seconds to build on this computer, and longer beside others. The slowest, the example of 16.3, took 49 seconds with the browser slowed to a quarter. curl gets a page in 0.3 seconds over HTTP and in 0.5 over HTTPS; with the browser slowed to a quarter, in 0.9 and 2.3. A key takes 0.3 to
0.6 seconds, and a certificate 0.4. These are elliptic-curve keys: an RSA key of 2048 bits took 24 seconds.

**The programs.** curl 7.88.1, openssl 3.0.22, nginx 1.22.1 (nginx-light) and tinyproxy 1.11.1 (tinyproxy-bin), from Debian 12. On chapter 12's machine they made the saved state 2.8 MB larger. All steps were run again on the machine that chapters 11 to 24 share.

**The settings in the table of 16.7,** and what was read for each:

- Kafka: its broker settings say of `advertised.listeners` that brokers "will advertise to clients and other brokers" these addresses.
- Redis: the settings file of Debian's package redis-server lists `cluster-announce-ip` for addresses "NAT-ted" or ports that "are forwarded".
- vsftpd: Debian's vsftpd.conf(5) says of `pasv_address`: "override the IP address that vsftpd will advertise in response to the PASV command".
- MongoDB: the page of `members[n].host` says that it is the host name and port of the member. The page of the command `hello` says that drivers use it "to discover additional members of a replica set".
- Cassandra: its page says of `broadcast_rpc_address`: "RPC address to broadcast to drivers and other Cassandra nodes."
- Grafana: its page says that `root_url` is "the full URL used to access Grafana from a web browser", and that it is important behind a reverse proxy.
- All six links were opened on 2026-12-30 (issue #93). Kafka's old link led to its introduction, Redis' page did not name the setting, and Cassandra's was for version 4.0, so these three are new ones. Kafka's names its version, 4.4, because the address without one does not lead to a setting.

**Lessons 16.8 and 16.9** came on 30 December 2026. Their steps are in `spike/v86/bench/websocket-steps.mjs`. The facts, and where they were read, all in packages of Debian 12:

- RFC 6455 (package doc-rfc-std-proposed): the request and the answer 101 (4.1, 4.2), *an appropriate error code (such as 400 Bad Request)* for a request that does not fit (4.2.1), a ping must be answered with a pong and *may serve either as a keepalive or as a means to verify that the remote endpoint is still responsive* (5.5.2), 1006 (7.4.1). With a proxy, a client *SHOULD connect to that proxy and ask it to open a TCP connection*, with *CONNECT example.com:80* as the example (4.1).
- RFC 9110 (package doc-rfc-std): *Upgrade* is for the next program on the way only, and one that passes a request on takes it out (7.6.1). 426 (15.5.22).
- nginx 1.22.1, its source: it asks in HTTP/1.0, sets *Connection: close* and leaves out *Upgrade*, if the settings do not say otherwise. The limit is 60 seconds. A web search of nginx.org showed the same for the limit, and that its page on WebSocket names the longer limit and the pings.
- tinyproxy 1.11.1: its manual page tinyproxy.conf(5) for `ConnectPort` and `Timeout`, and its source, which takes *Upgrade* out of a request. Its example file has a limit of 600 seconds.
- Squid 5.7: its settings file allows tunnels only to port 443.

**The manual page.** openssl-x509(1) says of `-checkend`: "Checks if the certificate expires within the next *arg* seconds".

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above. Two reviewers who did not write the chapter read the text, one after the other, and tried it in the guest; what they found is mended.

**Not verified**

- The links to manpages.debian.org, except the one for vsftpd: they were not opened.
- That many certificates are good for 90 days, what browsers and home routers do, and what is usual in offices: common knowledge, not measurements.
- The pages rfc-editor.org and nginx.org themselves: this session's network does not allow them.
- What browsers do with *ws://* and a proxy. A report to WebKit of 2023 says that Firefox and Chrome ask with *CONNECT*, and older reports say otherwise for Firefox. So the page says only what the RFC and `lab-ws` do.
- Which status other servers send in place of 101, that home routers forget silent connections, and what a proxy that opens TLS does with a WebSocket: common knowledge, not measurements.
- Nothing was run on a real phone. No learner has tried the text.
