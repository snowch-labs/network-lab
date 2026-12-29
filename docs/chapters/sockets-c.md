# Chapter 26: Sockets from C

Written in the shared lesson form (read and guess, run it, what happened, fix one fault and check it), like
[chapter 13](tcp-connections.md). The networks are scenarios in the shared format, in `scenarios/c-*`. Every
command and output below was run in a real guest: see "What I verified".

**Relies on:** reading a manual page (2.1), tcpdump, its options `-n` and `-c`, and its output (2.2, 2.4), ICMP messages (7.1), `cat`, `sed -i` and `pkill` (8.2), UDP and ports (12.1), `ss -lunp`, `ss -ltnp`, 0.0.0.0 and 127.0.0.1 as the address where a program listens (12.2),
*port unreachable* (12.3), tcpdump's filter words (12.4), connections, flags and resets, `nc -v` and `nc -N` (13.1), sequence numbers and *ack* (13.2), the states of a connection (13.3). It relies on nothing of chapters 14 to 25.

## Summary

| Lesson | Prediction | Misconception targeted | Fault in the fix step |
|---|---|---|---|
| 26.1 An order from a program in C | Yes, 3 choices | Sending with UDP fails when nobody listens | The sensor's program writes a port number without `htons` |
| 26.2 A server in C | Yes, 3 choices | A server serves everybody until somebody stops it | The server binds to an address that its host does not have |
| 26.3 What the program asks the kernel | Yes, 3 choices | A socket already knows the other end, or the text meets the refusal | A program without its source says only *Sorry.*, and one of its three connections fails |
| 26.4 An order in two pieces | Yes, 3 choices | Only the number of bytes or of packets decides how long it takes | A server writes each answer in two pieces, and the second piece waits |
| Chapter 26 task | No (checked task) | — | Two programs that the learner writes |

Commands this chapter teaches, in order: `tcc -o PROGRAM FILE` and a program started by its path, such as `/srv/order` (26.1), `cat -n FILE` (26.2), `strace -e trace=network PROGRAM` (26.3), and `man 7 ip` (task).
New words: **socket**, **compiler** (26.1), **system call** (26.3), **Nagle's algorithm**, **delayed acknowledgement** (26.4). Calls in C: `socket`, `sendto`, `htons`, `inet_addr` (26.1), `bind`, `listen`, `accept`, `read`, `write`, `close`, `perror` (26.2), `connect`, `send`, `recv` (26.3), `setsockopt` with `TCP_NODELAY` (26.4).
New messages: *bind: Cannot assign requested address*, *Address already in use* (26.2), and in strace `ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `EADDRNOTAVAIL`, `EADDRINUSE`, *+++ exited with 1 +++* (26.3). The name of the task's manual question is `INADDR_ANY`.

Each lesson's idea in one sentence:

- **26.1** `sendto` hands a message to the kernel, and what it gives back says nothing about the other end.
- **26.2** `accept` gives the program one connection, and a server that wants more has to call it again.
- **26.3** A program does everything on the network through calls of the kernel, and `strace` shows each call and what came back.
- **26.4** TCP holds a small piece back while an earlier one is not acknowledged, and the receiver takes its time to acknowledge.

How to read this draft: quoted text (`>`) is what the learner reads. Hints are tried from the top, and the first one that fits is shown. In the hint table a command stands inside the sentence to save space; on the page it gets a block of its own.

**The course teaches the network and not C.** Each program has at most 35 lines, the lines that matter are explained, and [C Foundry](https://snowch-labs.github.io/c-foundry/) is there for the language.

**How the learner changes a program.** The page has a field with the file, its line numbers and a button **Save**, which writes the file on the host. The learner compiles it in the terminal. Without Save, Check says that the file is not saved, and does not count as a wrong check. What the learner writes stays in this browser.

---

## 26.1 An order from a program in C

### The example network (scenario `c-first-sender`, no fault)

```text
pc ──── lan ──── cafe
10.0.1.10        10.0.1.80
                 nobody listens at UDP port 5001
```

Picture: yes.

Text before the choices:

> So far, `nc` sent the orders. Today you see a program that does it, in C. You do not have to know C. The course explains the lines that matter for the network, and [C Foundry](https://snowch-labs.github.io/c-foundry/) teaches the language.
>
> This is the program `/srv/order.c`. It sends *soup* to port 5001 of the cafe, with UDP. With the end of the line, *\n*, that makes 5 bytes.
>
> ```c
> #include <stdio.h>
> #include <arpa/inet.h>
>
> int main(void)
> {
>   int s = socket(AF_INET,
>                  SOCK_DGRAM, 0);
>
>   struct sockaddr_in to = {0};
>   to.sin_family = AF_INET;
>   to.sin_port = htons(5001);
>   to.sin_addr.s_addr =
>     inet_addr("10.0.1.80");
>
>   int n = sendto(s, "soup\n", 5, 0,
>           (struct sockaddr *)&to,
>           sizeof to);
>   printf("sendto gave back %d\n", n);
>   return 0;
> }
> ```
>
> The program is compiled and ready to run. But nobody takes orders today: on the cafe, no program listens at port 5001.
>
> Many calls in C give back a number, and -1 means that something went wrong. The program prints the number that `sendto` gives back.

The command, on pc:

```sh
/srv/order
```

### Prediction

**Which number does the program print?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | -1 | "Nobody listens, so sending fails." |
| B | 0 | "It sent the text, but none of it was taken." |
| C (answer) | 5 | — |

Feedback after the run:

- **A:** Not right. `sendto` did its part. It gave 5 bytes to the kernel of the pc, and came back at once. At that moment nobody knew yet that no program listens.
- **B:** Not right. The number counts the bytes that the kernel of the pc took over, and not those that a program on the cafe got. The kernel took all 5.
- **C:** Right. The kernel of the pc took over all 5 bytes. More than that `sendto` does not know, and it does not say that anybody got them.
- **No guess:** Answer: C. The kernel of the pc took over all 5 bytes. More than that `sendto` does not know, and it does not say that anybody got them.

### What happened

Output (verified):

```text
sendto gave back 5
```

> **A socket is the program's way to the network**
>
> A program cannot send a packet itself. It asks the kernel. The end that it holds in its hand is called a **socket**. For the program it is only a number.
>
> | In the program | What it does |
> |---|---|
> | `socket` | Asks the kernel for a socket. *AF_INET* means IPv4, and *SOCK_DGRAM* means UDP. |
> | `sockaddr_in` | A form with the address and the port to send to. |
> | `htons` | Puts the two bytes of the port into the order of the network. |
> | `inet_addr` | Makes the four bytes of an address out of the text. |
> | `sendto` | Hands the text and the form to the kernel, and gives back how many bytes it took. |
>
> **What the program does not hear**
>
> The packet does go out. The cafe answers that the port is unreachable (12.3), but by then `sendto` has come back long ago. And Linux does not pass this message on to a program that only uses `sendto`. With UDP, a program knows that a message has arrived only when the other end writes back.
>
> **Which byte goes first?**
>
> A port number has two bytes. 5001 is 19 times 256, plus 137: the bytes 19 and 137. On the network, the 19 goes first. Most computers, this one too, keep the 137 first in their memory. `htons` turns the two round where that is needed. Its name is short for *host to network short*. When you forget it, the compiler says nothing.
>
> **From text to a program**
>
> You write C as text. A **compiler** makes a program out of it that can run. After `-o` stands the name of the new program:
>
> ```sh
> tcc -o /srv/order /srv/order.c
> ```
>
> This guest has a small compiler, tcc. On your own computer it is most likely gcc, and for these programs you use it in the same way.
>
> Watch for: when you change the text, the program stays as it was until you compile again.
>
> Remember: `sendto` tells you that the kernel took the bytes, and not that they arrived.

> **What do the other lines mean?** (closed on the page)
>
> | Line | Meaning |
> |---|---|
> | `#include` | Tells the compiler where the calls and names are described that the program uses. |
> | `main` | The program begins here. |
> | the 0 in `socket` and in `sendto` | Nothing special is wanted. |
> | *sin_family*, *sin_port*, *sin_addr.s_addr* | The boxes of the form: the kind of address, the port, and the address itself. |
> | *to = {0}* | Makes the whole form empty before it is filled in. |
> | the last two lines of `sendto` | They say where the form is (`&`) and how long it is (`sizeof`). `sendto` takes forms for other kinds of networks too, so C wants the part in brackets. |
> | *%d* | Here `printf` puts the number. |
> | *return 0* | The program ends, and all is well. |

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, change the port. On the cafe, a program *bar* listens at port 5002:
>
>    ```sh
>    sed -i s/5001/5002/ /srv/order.c
>    ```
> 2. Compile the program, and run it again:
>
>    ```sh
>    tcc -o /srv/order /srv/order.c
>    ```
>
>    ```sh
>    /srv/order
>    ```
>
>    The number is the same as before.
> 3. On the cafe, see what the bar has written down. In front of the text stand the time and the sender:
>
>    ```sh
>    cat /srv/bar.txt
>    ```

For the reviewer: After 2 the program prints *sendto gave back 5* as before, and 3 shows a line such as *08:50:16 10.0.1.10: soup*. The example prints the same when it runs again.

### Fix the network and check it (scenario `c-turned-port`, fault `without-htons`)

```text
sensor ──── greenhouse ──── station
10.7.1.10                   10.7.1.80
                            log listens at UDP port 6001
```

> A greenhouse. The sensor sends the temperature every two seconds. The station writes it into `/srv/log.txt`, but this file stays empty.
>
> The program of the sensor is new, and somebody wrote it in a hurry.
>
> **Should work:** the reports of the sensor come into the file on the station.
>
> 1. On the station, watch the reports. At which port do they come?
>
>    ```sh
>    tcpdump -n -c 2 udp
>    ```
> 2. On the station, see at which port *log* listens:
>
>    ```sh
>    ss -lunp
>    ```
> 3. Mend the program of the sensor in the field below. Then choose **Save**.
> 4. On the sensor, compile it. You do not have to start it: that happens every two seconds.
>
>    ```sh
>    tcc -o /srv/report /srv/report.c
>    ```
>
> Then choose **Check**.

The field has the file `/srv/report.c` of sensor, with a button **Save**:

```c
#include <arpa/inet.h>

int main(void)
{
  int s = socket(AF_INET,
                 SOCK_DGRAM, 0);

  struct sockaddr_in to = {0};
  to.sin_family = AF_INET;
  to.sin_port = 6001;
  to.sin_addr.s_addr =
    inet_addr("10.7.1.80");

  sendto(s, "21 degrees\n", 11, 0,
         (struct sockaddr *)&to,
         sizeof to);
  return 0;
}
```

The terminal starts on the station. Its other tab is the sensor.

| Check | Must |
|---|---|
| `station-hears`, `log-listens` | pass |
| `file-compiles`, `program-is-from-the-file`, `file-turns-four-bytes`, `file-turns-the-port` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `log-listens` fails | The program *log* does not listen at port 6001 any more, and at first it did. Choose **Reset network**, and change only the program of the sensor. |
| `file-compiles` fails | The compiler does not take the file. On the sensor, compile it and read what it says. After the name of the file stands the number of the line, and a missing `;` is often in the line before it: `tcc -o /srv/report /srv/report.c` |
| `program-is-from-the-file` fails | The file has changed, but the program is still made from an older one. Save the file, and on the sensor compile it: `tcc -o /srv/report /srv/report.c` |
| `file-turns-four-bytes` passes | `htonl` is for numbers of four bytes, such as an address. A port has two bytes, and for these the call ends with another letter. |
| `file-turns-the-port` passes | The program turns the two bytes of the port now, but no report comes to port 6001. Compare the port and the address in the program with the picture. |
| Any other result, first or second wrong check | Compare two ports: the one at which the reports come in tcpdump, and the one at which *log* listens. Then compare the line that sets the port with the same line of the program in the first step of this lesson. |
| Any other result, later wrong checks | 6001 is the bytes 23 and 113. When 113 goes first, the network reads 28951. The program has to put the bytes into the order of the network, and there is a call for that. |

Done: "Fixed. Lesson 26.1 is done. The two bytes of the port are in the order of the network, and the station hears its sensor."

Answer (shown after three wrong checks):

> The reports come to port 28951, because the two bytes of 6001 are the wrong way round. In the program of the sensor, this line has to be:
>
> ```c
> to.sin_port = htons(6001);
> ```
>
> Save it, and on the sensor compile it:
>
> ```sh
> tcc -o /srv/report /srv/report.c
> ```

Why this fix step is not the example: the program of the example is right, and there nobody listens. Here somebody listens, and the learner has to see at which port the packets come, and find the line that is to blame.

### Decisions for 26.1

1. **The question is about what comes back.** The plan's idea is `socket` and `sendto`. A learner of chapter 12 knows that UDP does not say whether anybody listens. That the call still says 5 is the surprise.
2. **The byte order is explained in step 3** with 5001, and the fault has 6001. The number 28951 stands only in the last hint and the answer.
3. **A program that needs no fix stays wrong on purpose:** 28951 written into the program without `htons` works on this computer too. The check takes it, because the packets are right.

---

## 26.2 A server in C

### The example network (scenario `c-one-client`, no fault)

```text
pc    10.0.1.10 ──┐
till  10.0.1.20 ──┼── lan
cafe  10.0.1.80 ──┘
```

Picture: yes.

Text before the choices:

> The kitchen of the cafe has a server in C, which was started once. It takes TCP connections at port 5001. This is its last part, after it has made a socket for that port:
>
> ```c
> listen(s, 5);
>
> int c = accept(s, NULL, NULL);
> char order[100];
> read(c, order, sizeof order);
> write(c, "It comes.\n", 10);
> close(c);
> return 0;
> ```
>
> `accept` waits until a client opens a connection. `read` takes the order, and `write` sends the answer.
>
> The till has ordered first, and got the answer *It comes.* Now the pc orders.

The command, on pc:

```sh
echo soup | nc -v -N 10.0.1.80 5001
```

### Prediction

**What does the pc get?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | The answer *It comes.* | "A server serves everybody until somebody stops it." |
| B (answer) | *Connection refused* | — |
| C | Nothing: it has to wait | "The server is busy with the till." |

Feedback after the run:

- **A:** Not right. The program has nothing that makes it begin again. After the first client it came to its last line, and ended.
- **B:** Right. After the first client the program came to its last line, and ended. Now nobody listens at port 5001.
- **C:** Not right. The till got its answer, and its connection was closed. Then the program came to its last line, and ended. So the kernel of the cafe refuses at once.
- **No guess:** Answer: B. After the first client the program came to its last line, and ended. Now nobody listens at port 5001.

### What happened

Output (verified):

```text
nc: connect to 10.0.1.80 port 5001 (tcp) failed: Connection refused
```

> **A program ends at its last line**
>
> This program calls `accept` once, so it serves one client. A server that stays calls it again and again, in a loop. The bar of the cafe does it like this:
>
> ```c
> for (;;) {
>   int c = accept(s, NULL, NULL);
>   char order[100];
>   read(c, order, sizeof order);
>   write(c, "Tea is ready.\n", 14);
>   close(c);
> }
> ```
>
> *for (;;)* means: do this for ever.
>
> **Four calls make a server**
>
>
> | Call | What it does |
> |---|---|
> | `bind` | Gives the socket an address and a port of this host. |
> | `listen` | From now on the kernel opens connections for this port. |
> | `accept` | Waits for a connection, and gives back a new socket for it. |
> | `close` | Closes the connection with this one client. |
>
> **Two sockets**
>
> The socket *s* only waits for clients. For each client, `accept` gives a socket of its own, *c*. The program reads and writes with *c*. The bar closes *c* after each client, and *s* goes on waiting.
>
> **The address for bind**
>
> A client fills the form with the address of the other end. A server fills it with an address of its own host. This is the column *Local Address* of ss (12.2). Here it is 0.0.0.0, which means every address that this host has.
>
> Watch for: `bind` can fail, and then nobody listens. The program has to look at what it gives back, and say so.
>
> Remember: `accept` gives one connection. For the next client, call it again.

> **Show the whole program** (closed on the page)
>
> ```c
> #include <stdio.h>
> #include <unistd.h>
> #include <arpa/inet.h>
>
> int main(void)
> {
>   int s = socket(AF_INET,
>                  SOCK_STREAM, 0);
>
>   struct sockaddr_in me = {0};
>   me.sin_family = AF_INET;
>   me.sin_port = htons(5001);
>   me.sin_addr.s_addr =
>     inet_addr("0.0.0.0");
>
>   if (bind(s, (struct sockaddr *)&me,
>            sizeof me) < 0) {
>     perror("bind");
>     return 1;
>   }
>   listen(s, 5);
>
>   int c = accept(s, NULL, NULL);
>   char order[100];
>   read(c, order, sizeof order);
>   write(c, "It comes.\n", 10);
>   close(c);
>   return 0;
> }
> ```
>
> *SOCK_STREAM* means TCP. *NULL* in `accept` means that the program does not ask who the client is. *char order[100]* makes room for 100 bytes, and `read` puts the text there. When `bind` gives back less than 0, it did not work, and `perror` prints the reason: *Cannot assign requested address* when this host does not have the address, and *Address already in use* when another program has the port.
>
> The number after *s* in `listen` says how many connections may wait until the program accepts them.
>
> On your own computer, a server that you start again in the same minute can also say *Address already in use*, because an old connection is still in *TIME-WAIT* (13.3). Servers turn that off with the option *SO_REUSEADDR* before they call `bind`. The hosts of this chapter do not wait, so the programs stay short.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, order tea at the bar, twice:
>
>    ```sh
>    echo tea | nc -N 10.0.1.80 5002
>    ```
> 2. On the cafe, look which of the two servers still listens:
>
>    ```sh
>    ss -ltnp
>    ```
> 3. On the cafe, read the program of the bar with the number of each line, and find the loop:
>
>    ```sh
>    cat -n /srv/bar.c
>    ```

For the reviewer: 1 prints *Tea is ready.* each time. 2 shows only *bar*, at port 5002. The example prints the same when it runs again, because *kitchen* has ended for good.

### Fix the network and check it (scenario `c-old-address`, fault `address-of-before`)

```text
desk ──── museum ──── server
10.7.1.10             10.7.1.80
                      tickets should listen at TCP port 6001
```

> A museum. The program *tickets* on the server says how many tickets are left. Last week the network got new addresses, and since then the desk gets only *Connection refused*.
>
> **Should work:** the desk opens a connection to port 6001 of the server, and gets the number of tickets.
>
> 1. On the server, start the program yourself, and read what it says:
>
>    ```sh
>    /srv/tickets
>    ```
> 2. Mend the program in the field below. Then choose **Save**.
> 3. On the server, compile it. A moment later it starts by itself.
>
>    ```sh
>    tcc -o /srv/tickets /srv/tickets.c
>    ```
>
>    When you compile again while it runs, stop the old one. The new one starts after a second:
>
>    ```sh
>    pkill tickets
>    ```
> 4. On the desk, ask for the tickets:
>
>    ```sh
>    echo hello | nc -v -N 10.7.1.80 6001
>    ```
>
> Then choose **Check**.

The field has the file `/srv/tickets.c` of server, with a button **Save**:

```c
#include <stdio.h>
#include <unistd.h>
#include <arpa/inet.h>

int main(void)
{
  int s = socket(AF_INET,
                 SOCK_STREAM, 0);

  struct sockaddr_in me = {0};
  me.sin_family = AF_INET;
  me.sin_port = htons(6001);
  me.sin_addr.s_addr =
    inet_addr("10.7.1.8");

  if (bind(s, (struct sockaddr *)&me,
           sizeof me) < 0) {
    perror("bind");
    return 1;
  }
  listen(s, 5);

  for (;;) {
    int c = accept(s, NULL, NULL);
    char text[100];
    read(c, text, sizeof text);
    write(c, "12 tickets left.\n", 17);
    close(c);
  }
}
```

The terminal starts on the server. Its other tab is the desk.

| Check | Must |
|---|---|
| `desk-gets-an-answer`, `server-has-its-address` | pass |
| `file-compiles`, `program-is-from-the-file`, `old-program-runs`, `listens-for-itself-only`, `listens-elsewhere`, `listens-at-the-port`, `file-has-the-old-address` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `server-has-its-address` fails | The address of the server in the picture was right, and now the server has another one, or one more. Choose **Reset network**, and mend the program. |
| `file-compiles` fails | The compiler does not take the file. On the server, compile it and read what it says. After the name of the file stands the number of the line, and a missing `;` is often in the line before it: `tcc -o /srv/tickets /srv/tickets.c` |
| `program-is-from-the-file` fails | The file has changed, but the program is still made from an older one. Save the file, and on the server compile it: `tcc -o /srv/tickets /srv/tickets.c` |
| `old-program-runs` passes | The new program is there, but the old one still runs. Stop it, and the new one starts by itself: `pkill tickets` |
| `listens-for-itself-only` passes | The program runs now, but it listens at 127.0.0.1. There only programs on the server itself reach it (12.2), and not the desk. |
| `listens-elsewhere` passes | The program listens, but at another port. The desk asks at port 6001. |
| `file-has-the-old-address` passes, later wrong checks | `bind` takes only an address that the host itself has. The program asks for 10.7.1.8, and the server has 10.7.1.80. |
| `listens-at-the-port` passes | The program listens at port 6001, but the desk does not get the line *12 tickets left.* In ss, compare *Local Address* with the address of the server. If that is right, look at what the program does after `accept`: `ss -ltnp` |
| Any other result | Nobody listens at port 6001. On the server, start the program yourself and read what it says. Which address does the program give to `bind`, and which addresses does the server have? After `bind` comes `listen`. `/srv/tickets`  `ip addr` |

Done: "Fixed. Lesson 26.2 is done. The program listens at an address that the server has, and the desk gets its answer."

Answer (shown after three wrong checks):

> The program binds to 10.7.1.8, an address that the server does not have any more. In the program, these lines have to be:
>
> ```c
> me.sin_addr.s_addr =
>   inet_addr("10.7.1.80");
> ```
>
> The address 0.0.0.0 is right too. Save it, and on the server compile it:
>
> ```sh
> tcc -o /srv/tickets /srv/tickets.c
> ```
>
> If a program *tickets* runs already, stop it, and the new one starts:
>
> ```sh
> pkill tickets
> ```

Why this fix step is not the example: in the example the program started, served, and ended. Here it stays in a loop, but never gets as far as `listen`.

### Decisions for 26.2

1. **The program in step 1 is not whole,** so that the learner can read it to its last line on a phone. The whole one is closed in step 3.
2. **Not 127.0.0.1 as the fault:** that is the fault of 12.2. It is a wrong answer here, with a hint of its own.
3. **No SO_REUSEADDR in the programs.** A server that is started again within a minute would say *Address already in use*, and the option costs two lines and an explanation in each program. The hosts keep no *TIME-WAIT* (`tcp_max_tw_buckets` is 0), and the closed part says what other computers do.

---

## 26.3 What the program asks the kernel

### The example network (scenario `c-closed-kitchen`, no fault)

```text
pc ──── lan ──── cafe
10.0.1.10        10.0.1.80
                 nobody listens at TCP port 5001
```

Picture: yes.

Text before the choices:

> This time the pc orders over TCP, with another program in C. These calls stand in it, in this order:
>
> | Call | What it is for |
> |---|---|
> | `socket` | asks for a TCP socket |
> | `connect` | opens a connection to port 5001 of the cafe |
> | `send` | hands over the text *soup* |
>
> The kitchen is closed, and nobody listens at port 5001. The program says only *No order today.* It does not say why.
>
> `strace` starts a program, and shows its calls to the kernel and what came back. *trace=network* leaves out all the calls that are not about the network.

The command, on pc:

```sh
strace -e trace=network /srv/order
```

### Prediction

**Which call brings the bad news?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | `socket` | "The socket is the way to the cafe, so it sees that nobody is there." |
| B (answer) | `connect` | — |
| C | `send` | "The text goes out, and nobody takes it." |

Feedback after the run:

- **A:** Not right. `socket` only asks the kernel of the pc for a socket, and sends no packet. The next call, `connect`, asks the cafe, and it is refused.
- **B:** Right. `connect` asks the cafe for a connection, and the answer is a reset (13.1). So the program does not come as far as `send`.
- **C:** Not right. It was like that with UDP. With TCP, `connect` asks the cafe first, and it is refused. The program does not come as far as `send`.
- **No guess:** Answer: B. `connect` asks the cafe for a connection, and the answer is a reset (13.1). So the program does not come as far as `send`.

### What happened

Output (verified):

```text
socket(AF_INET, SOCK_STREAM, IPPROTO_IP) = 3
connect(3, {sa_family=AF_INET, sin_port=htons(5001), sin_addr=inet_addr("10.0.1.80")}, 16) = -1 ECONNREFUSED (Connection refused)
No order today.
+++ exited with 1 +++
```

> **One line for each call**
>
> A call that goes to the kernel is a **system call**. strace writes each one as in C:
>
> | In the line | Meaning |
> |---|---|
> | `connect` | The name of the call. |
> | `3` | The number of the socket. `socket` gave it back in the line above. |
> | *sin_port=htons(5001)* | The port in the form, in the order that people read. |
> | `16` | How many bytes the form has. |
> | *= -1* | What came back. A call that fails gives back -1. |
> | `ECONNREFUSED` | The name of the reason. In the brackets it stands in words. |
>
> *No order today.* is a line of the program itself. The last line says that the program has ended. The 1 is what it gave back: not all was well.
>
> **The reason has a name**
>
> Each reason has a name in capitals, and you have met most of them:
>
> | Name | What happened |
> |---|---|
> | `ECONNREFUSED` | A reset came back: nobody listens there (13.1). |
> | `ETIMEDOUT` | No answer came at all. |
> | `EHOSTUNREACH` | No way to this host: nobody answers for the address, or a router says so. |
> | `EADDRNOTAVAIL` | `bind` with an address that this host does not have (26.2). |
> | `EADDRINUSE` | `bind` with a port that another program has. |
>
> **You do not need the source**
>
> strace does not read the text of a program. It asks the kernel to stop the program at each call. So it works with every program that you may run, whatever language it was written in. When a program only says that something went wrong, strace tells you what.
>
> Watch for: a call that fails is not always a fault. Many programs try one thing, and go on with the next when it fails.
>
> Remember: `strace` shows what a program asks the kernel, and what the kernel says.

> **Show a whole client in C** (closed on the page)
>
> This one orders tea at the bar, and prints the answer:
>
> ```c
> #include <stdio.h>
> #include <unistd.h>
> #include <arpa/inet.h>
>
> int main(void)
> {
>   int s = socket(AF_INET,
>                  SOCK_STREAM, 0);
>
>   struct sockaddr_in to = {0};
>   to.sin_family = AF_INET;
>   to.sin_port = htons(5002);
>   to.sin_addr.s_addr =
>     inet_addr("10.0.1.80");
>
>   if (connect(s,
>               (struct sockaddr *)&to,
>               sizeof to) < 0) {
>     printf("No order today.\n");
>     return 1;
>   }
>   send(s, "tea\n", 4, 0);
>
>   char answer[100];
>   int n = recv(s, answer,
>                sizeof answer, 0);
>   write(1, answer, n);
>   return 0;
> }
> ```
>
> `connect` opens the connection. `recv` waits for text of the other end, and gives back how many bytes came. `write` with the number 1 prints them.
>
> With a socket, `write` does the same as `send` with a 0 at its end, and `read` the same as `recv`.
>
> *IPPROTO_IP* in the output is the 0 of the first call: the usual protocol, which is TCP here.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, trace a program that gets its answer. Which numbers do `send` and `recv` give back?
>
>    ```sh
>    strace -e trace=network /srv/tea
>    ```
> 2. On the pc, look for these calls in the text of the program:
>
>    ```sh
>    cat -n /srv/tea.c
>    ```

For the reviewer: 1 shows *connect … = 0*, *send(3, "tea\n", 4, 0) = 4* and *recv(3, "Tea is ready.\n", 100, 0) = 14*. 2 prints the client of the closed part.

### Fix the network and check it (scenario `c-lost-source`, fault `wrong-port`)

```text
till ──── shop ──── server
10.7.1.10           10.7.1.80
                    three programs: prices, stock and cards
```

> A shop. In the morning, the program of the till connects to three programs on the server, one after the other. Today it says only *Sorry.*
>
> The one who wrote it has left, and nobody has its source. It reads the ports of the three programs from the file `/etc/till/till.conf`.
>
> **Should work:** the program of the till says *The till is ready.*
>
> 1. On the till, start the program:
>
>    ```sh
>    /srv/till
>    ```
> 2. Trace it. Which call fails, and with which port?
>
>    ```sh
>    strace -e trace=network /srv/till
>    ```
> 3. On the server, see where the programs listen:
>
>    ```sh
>    ss -ltnp
>    ```
> 4. On the till, read the file, and put the right port into it:
>
>    ```sh
>    cat /etc/till/till.conf
>    ```
>
>    ```sh
>    sed -i s/OLD/NEW/ /etc/till/till.conf
>    ```
>
> Then choose **Check**.

The terminal starts on the till. Its other tab is the server.

| Check | Must |
|---|---|
| `till-is-ready`, `server-is-as-it-was` | pass |
| `file-has-three-lines`, `others-are-right`, `line-is-unchanged` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `server-is-as-it-was` fails | On the server, a program does not run any more, and at first all three did. Choose **Reset network**, and change only the file of the till. |
| `file-has-three-lines` fails | The file needs three lines, each with the name of a program, the sign *=* and a port. Choose **Reset network** to get them back. |
| `others-are-right` fails | The line of *prices* or of *cards* has changed, and it was right. Choose **Reset network**, and change only the port of the call that fails. |
| `line-is-unchanged` passes, first or second wrong check | In the output of strace, look at the end of each line that begins with `connect`. One of them gives back -1. Which port stands in it? |
| `line-is-unchanged` passes, later wrong checks | The connection to port 6012 is refused. In the file this is the port of *stock*. On the server, look where *stock* listens. |
| Any other result | The line of *stock* has a new port, but this is not the one where *stock* listens. On the server, look once more: `ss -ltnp` |

Done: "Fixed. Lesson 26.3 is done. The trace showed which of the three connections failed, and the till is ready."

Answer (shown after three wrong checks):

> strace shows that `connect` with port 6012 gives back -1. In the file this is the port of *stock*, and on the server *stock* listens at port 6002. On the till:
>
> ```sh
> sed -i s/6012/6002/ /etc/till/till.conf
> ```

Why this fix step is not the example: in the example one connection is tried, and the text says that nobody listens. Here two of three work, and the program does not say which one does not.

### Decisions for 26.3

1. **No field in the fix step.** The point is a program that nobody can read or change. Its source is in the guest, in `/etc/lab/till.c`, because it is compiled there, and the page does not say so.
2. **strace shows one kind of calls only.** Without *trace=network* the output has about forty lines, most of them about the C library.
3. **The file of the till has names.** So the port from strace leads to the name, and `ss` leads from the name to the right port. A learner who compares the file with `ss` finds it without strace, and that is all right.

---

## 26.4 An order in two pieces

### The example network (scenario `c-two-pieces`, no fault)

```text
pc ──── lan ──── cafe
10.0.1.10        10.0.1.80
                 kitchen listens at TCP port 5001
```

Picture: yes.

Text before the choices:

> The pc has two programs. Each opens one connection and sends 50 orders. After each order it waits for the answer *ok*. The kitchen answers at once when it has a whole line.
>
> The program *whole* sends an order in one piece:
>
> ```c
> write(s, "soup 2\n", 7);
> read(s, answer, sizeof answer);
> ```
>
> The program *pieces* sends the same 7 bytes in two pieces:
>
> ```c
> write(s, "soup ", 5);
> write(s, "2\n", 2);
> read(s, answer, sizeof answer);
> ```
>
> With *whole*, the 50 orders took 73 ms when this page was written: less than a tenth of a second. Now the pc runs *pieces*.

The command, on pc:

```sh
/srv/pieces
```

### Prediction

**How long do 50 orders in two pieces take?**

| Choice | Shown as | Real mistake it names |
|---|---|---|
| A | About as long as with *whole* | "The bytes are the same, so the time is the same." |
| B | About twice as long | "Twice as many packets take twice the time." |
| C (answer) | Two seconds or more | — |

Feedback after the run:

- **A:** Not right. The bytes are the same, but the second piece has to wait each time. The 50 orders take about two seconds.
- **B:** Not right. Each packet travels fast. But the second piece does not go out at once: it waits each time. The 50 orders take about two seconds.
- **C:** Right. The second piece of each order waits, for about 40 ms. With 50 orders that makes about two seconds.
- **No guess:** Answer: C. The second piece of each order waits, for about 40 ms. With 50 orders that makes about two seconds.

### What happened

Output (verified):

```text
50 orders took 2166 ms
```

> **Who waits for whom?**
>
> When this network was built, the pc sent two orders in pieces, and tcpdump on the cafe recorded them. This is the second one. The page shows only the seconds of each time:
>
> ```text
> 16.444200 IP 10.0.1.10.60732 > 10.0.1.80.5001: Flags [P.], seq 8:13, ack 4, win 64237, length 5
> 16.487500 IP 10.0.1.80.5001 > 10.0.1.10.60732: Flags [.], ack 13, win 64228, length 0
> 16.488100 IP 10.0.1.10.60732 > 10.0.1.80.5001: Flags [P.], seq 13:15, ack 4, win 64237, length 2
> ```
>
> | Packet | What happens |
> |---|---|
> | 1 | The first piece, *soup*, goes out at once. |
> | — | 43 ms with no packet at all. |
> | 2 | The cafe says that the first piece has arrived. |
> | 3 | Only now the second piece goes out. |
>
> **The pc holds the second piece back**
>
> A packet with 2 bytes of text has 40 bytes of headers. To send fewer of these, TCP holds a small piece back while an earlier one is not acknowledged. In the meantime more text may come, and then all of it goes in one packet. This is called **Nagle's algorithm**, after John Nagle.
>
> **The cafe takes its time**
>
> The kernel of the cafe does not acknowledge at once either. Perhaps the program is going to answer in a moment, and then the *ack* can travel with the answer. So it waits a little, on Linux usually about 40 ms. This is called a **delayed acknowledgement**.
>
> Each rule saves packets. Together they wait for each other: the pc for the *ack*, and the cafe for the rest of the line.
>
> **Two ways out**
>
> The best one: put the whole message together, and send it with one `write`.
>
> Or tell TCP to send small pieces at once. This is an option of the socket, `TCP_NODELAY`. *c* is the socket of the connection:
>
> ```c
> int on = 1;
> setsockopt(c, IPPROTO_TCP,
>            TCP_NODELAY,
>            &on, sizeof on);
> ```
>
> The 1 means *on*. The rest names the option, and says where the number is and how long it is.
>
> Programs that send many small messages, such as games and remote terminals, use this option.
>
> Watch for: the network is not slow here, and `ping` shows nothing. The time is lost between two programs that wait.
>
> Remember: a small piece waits until the one before it is acknowledged. Send a message in one piece, or set `TCP_NODELAY`.

> **Why did the first order not wait?** (closed on the page)
>
> In the whole recording, the first order goes through without the 40 ms. At the beginning of a connection the kernel acknowledges at once for a while, so that the connection gets going. When a connection carries only one question and one answer, you do not see the delay.

### Try it (optional)

> The lesson is done when you mend the network in the last step.
>
> 1. On the pc, send the orders in one piece:
>
>    ```sh
>    /srv/whole
>    ```
> 2. On the cafe, read the recording. Between which two packets is the long wait?
>
>    ```sh
>    tcpdump -n -r /srv/orders.pcap
>    ```

For the reviewer: 1 prints less than 200 ms at full speed. 2 has 14 packets with the first two orders, and the wait of about 40 ms stands before the *ack* for the first piece of the second order.

### Fix the network and check it (scenario `c-slow-books`, fault `two-pieces`)

```text
scanner ──── library ──── server
10.7.1.10                 10.7.1.80
                          books listens at TCP port 6001
```

> A library. The scanner asks the server on which shelf a book stands, one book after the other. Since the server has a new program, scanning a cart full of books takes far too long. A ping to the server is fast.
>
> **Should work:** the scanner gets the same answers as now, and no piece of an answer waits.
>
> 1. On the scanner, scan 30 books:
>
>    ```sh
>    /srv/scan
>    ```
> 2. The scanner also scans by itself every few seconds. On the server, look at the times. After which packet is the long wait, and who sends the next piece of text?
>
>    ```sh
>    tcpdump -n -c 14 tcp
>    ```
> 3. Mend the program of the server in the field below. It has a loop in a loop: the outer one takes the next client, and the inner one, with `while`, reads the questions of this client until it closes the connection. Then choose **Save**.
> 4. On the server, compile it, and stop the old program. The new one starts after a second:
>
>    ```sh
>    tcc -o /srv/books /srv/books.c
>    ```
>
>    ```sh
>    pkill books
>    ```
>
> Then choose **Check**.

The field has the file `/srv/books.c` of server, with a button **Save**:

```c
#include <stdio.h>
#include <unistd.h>
#include <arpa/inet.h>
#include <netinet/tcp.h>

int main(void)
{
  int s = socket(AF_INET,
                 SOCK_STREAM, 0);

  struct sockaddr_in me = {0};
  me.sin_family = AF_INET;
  me.sin_port = htons(6001);
  me.sin_addr.s_addr =
    inet_addr("0.0.0.0");

  if (bind(s, (struct sockaddr *)&me,
           sizeof me) < 0) {
    perror("bind");
    return 1;
  }
  listen(s, 5);

  for (;;) {
    int c = accept(s, NULL, NULL), n;
    char text[100];
    while ((n = read(c, text,
                     sizeof text)) > 0) {
      write(c, "Shelf ", 6);
      write(c, "12\n", 3);
    }
    close(c);
  }
}
```

The terminal starts on the scanner. Its other tab is the server.

| Check | Must |
|---|---|
| `answers-are-right`, `answers-come-at-once` | pass |
| `file-compiles`, `program-is-from-the-file`, `old-program-runs`, `file-sets-the-option` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `file-compiles` fails | The compiler does not take the file. On the server, compile it and read what it says. After the name of the file stands the number of the line, and a missing `;` is often in the line before it: `tcc -o /srv/books /srv/books.c` |
| `program-is-from-the-file` fails | The file has changed, but the program is still made from an older one. Save the file, and on the server compile it: `tcc -o /srv/books /srv/books.c` |
| `old-program-runs` passes | The new program is there, but the old one still runs. Stop it, and the new one starts by itself: `pkill books` |
| `answers-are-right` fails | The scanner does not get the right answer for its books any more. It must be one whole line, *Shelf 12*. With the end of the line that makes 9 bytes, not one less and not one more. Compare the program with the one that you had, or choose **Reset network**. |
| `file-sets-the-option` passes | The program names the option, but the pieces still wait. It has to be set to 1, on the socket that `accept` gave back, and before the first `write`. |
| Any other result, first or second wrong check | In tcpdump, two packets of the server belong to one answer. What comes between them, and how much later? Then look for the place in the program where the answer is sent. |
| Any other result, later wrong checks | The server writes *Shelf* and then *12*. The second piece waits until the scanner has acknowledged the first. Send the line with one `write`, or set `TCP_NODELAY` on *c* right after `accept`. |

Done: "Fixed. Lesson 26.4 is done. No piece of an answer waits any more. Scan the 30 books again, and compare the time."

Answer (shown after three wrong checks):

> The server sends each answer in two pieces, and the second one waits for the *ack* of the first. In the program of the server, put these lines behind the line with `accept`:
>
> ```c
> int on = 1;
> setsockopt(c, IPPROTO_TCP,
>            TCP_NODELAY,
>            &on, sizeof on);
> ```
>
> Or put one `write` in place of the two:
>
> ```c
> write(c, "Shelf 12\n", 9);
> ```
>
> Save it, and on the server:
>
> ```sh
> tcc -o /srv/books /srv/books.c
> ```
>
> ```sh
> pkill books
> ```

Why this fix step is not the example: in the example the client sends two pieces, and the learner knows it. Here the learner looks at the times to see that it is the server.

### Decisions for 26.4

1. **The server sends the pieces in the fix step,** and not the client as in the plan. Otherwise the fault would be the example once more. The rule is the same in both directions.
2. **One `write` in place of two is right too.** It is the better way, and the text says so.
3. **The check counts, and does not measure time.** A slow phone needs longer for everything. The kernel of the scanner counts its delayed acknowledgements (`TcpExtDelayedACKs`). While 30 books are scanned there are about 30, and after the fix hardly any. The limit is 12.
4. **The times are quoted here,** although the other lessons leave them out: they are what the lesson is about.

---

## Chapter 26 task: One line there, and one line back

### The network (scenario `c-one-line`, fault `nothing-written`)

```text
pc ──── net1 ──── server
10.7.1.10         10.7.1.80
                  answer: TCP port 6001
```

Picture: yes.

> This time you write both ends yourself: the program *ask* on the pc, and the program *answer* on the server. Both files have their beginning, and a note for each part that is missing.

The page has a field for each file, and the terminal starts on the server. The task has two parts.

**Part 1: write the two programs**

> - The server listens at TCP port 6001. It reads one line from each client, sends one line back, and closes the connection. Then it waits for the next client.
> - The client connects to 10.7.1.80, sends one line, and prints the line that comes back. What the lines say is up to you.
> - Write the server first. Save it, and compile it on the server. It then starts by itself:
>
>   ```sh
>   tcc -o /srv/answer /srv/answer.c
>   ```
> - Try it from the pc before you write the client:
>
>   ```sh
>   echo hello | nc -v -N 10.7.1.80 6001
>   ```
> - Then write the client, save it, compile it on the pc, and run it:
>
>   ```sh
>   tcc -o /srv/ask /srv/ask.c
>   ```
>
>   ```sh
>   /srv/ask
>   ```
> - When you compile the server again, stop the old one. The new one starts after a second:
>
>   ```sh
>   pkill answer
>   ```
>
> **Done when:** `/srv/ask` on the pc prints the line that your server sends, and the server is ready for the next client.
>
> What you write in the fields stays in this browser. **Reset network** puts the first files back. It asks before it does that.
>
> Where to look: a whole server, in the closed part of step 3 (26.2 A server in C); a whole client, in the closed part of step 3 (26.3 What the program asks the kernel).

The file of the server:

```c
#include <stdio.h>
#include <unistd.h>
#include <arpa/inet.h>

int main(void)
{
  /* 1. Make a TCP socket. */

  /* 2. Bind it to port 6001.
        If it fails: perror,
        and return 1. */

  /* 3. Listen. */

  /* 4. For ever: accept a client,
        read its line, send one line
        back, and close. */
}
```

The file of the client:

```c
#include <stdio.h>
#include <unistd.h>
#include <arpa/inet.h>

int main(void)
{
  /* 1. Make a TCP socket. */

  /* 2. The address of the server:
        10.7.1.80, port 6001. */

  /* 3. Connect. If it fails:
        perror, and return 1. */

  /* 4. Send one line. */

  /* 5. Read the answer, print it. */

  return 0;
}
```

| Check | Must |
|---|---|
| `server-answers`, `server-stays`, `client-connects`, `client-sends-a-line`, `client-prints-the-answer` | pass |
| `server-is-begun`, `server-file-compiles`, `server-program-is-from-the-file`, `old-program-runs`, `server-listens`, `server-listens-for-the-pc`, `server-calls-listen`, `server-listens-elsewhere`, `client-is-begun`, `client-file-compiles`, `client-program-is-from-the-file` | not needed to pass; they only choose a hint |

Hints:

| Result | Hint |
|---|---|
| `server-is-begun` fails | Begin with the server. Its program does not call `accept` yet. The whole server in 26.2 shows the calls in their order. Yours has another port and another line. |
| `server-file-compiles` fails | The compiler does not take the file of the server. On the server, compile it and read what it says. After the name of the file stands the number of the line, and a missing `;` is often in the line before it: `tcc -o /srv/answer /srv/answer.c` |
| `server-program-is-from-the-file` fails | The file of the server is newer than its program, or was never compiled. On the server: `tcc -o /srv/answer /srv/answer.c` |
| `old-program-runs` passes | The new server is there, but the old one still runs. On the server, stop it, and the new one starts by itself: `pkill answer` |
| `server-listens` and `server-calls-listen` fail | The program of the server does not call `listen`. After `bind` it has to, or the kernel opens no connection for it. |
| `server-listens-elsewhere` passes | The server listens, but not at port 6001. Look at the line with the port, and at `htons`. If they are right, look at `bind`: without it, or when it fails and the program goes on, the kernel chooses a port by itself. |
| `server-listens` fails | The program of the server is compiled, but nobody listens at port 6001. On the server, start it yourself and see what it says. It needs `bind` with an address of the server, and then `listen`. `/srv/answer` |
| `server-listens-for-the-pc` fails | The server listens at port 6001, but at an address where the pc does not reach it. Look at *Local Address*, and give `bind` the address 0.0.0.0, or that of the server. `ss -ltnp` |
| `server-answers` fails | The server listens, but a client that sends a line gets nothing back. After `accept` it has to read, write, and close, and all three with the socket that `accept` gave back. |
| `server-stays` fails | The server answers one client, but then the connection stays open, or the next client gets nothing. `accept` has to stand inside the loop, and `close` too, with the socket that `accept` gave back. |
| `client-is-begun` fails | The server is right. Now write the client. Its program does not call `connect` yet. The whole client in 26.3 shows the calls in their order. |
| `client-file-compiles` fails | The compiler does not take the file of the client. On the pc, compile it and read what it says. After the name of the file stands the number of the line, and a missing `;` is often in the line before it: `tcc -o /srv/ask /srv/ask.c` |
| `client-program-is-from-the-file` fails | The file of the client is newer than its program, or was never compiled. On the pc: `tcc -o /srv/ask /srv/ask.c` |
| `client-connects` fails | The client does not get a connection to 10.7.1.80, port 6001. On the pc, look at its calls: `strace -e trace=network /srv/ask` |
| `client-sends-a-line` fails | The client connects, but it does not send a line. A line ends with *\n*, and the number of bytes has to count that sign too. |
| Any other result | The client sends its line, but it does not print what the server sends back. After sending, it has to read from its socket, and then print as many bytes as came. |

Passed: "Right. Part 1 is done. Your client asks, and your server answers."

Answer (shown after three wrong checks):

> A server that does it, `/srv/answer.c`:
>
> ```c
> #include <stdio.h>
> #include <unistd.h>
> #include <arpa/inet.h>
>
> int main(void)
> {
>   int s = socket(AF_INET,
>                  SOCK_STREAM, 0);
>
>   struct sockaddr_in me = {0};
>   me.sin_family = AF_INET;
>   me.sin_port = htons(6001);
>   me.sin_addr.s_addr =
>     inet_addr("0.0.0.0");
>
>   if (bind(s, (struct sockaddr *)&me,
>            sizeof me) < 0) {
>     perror("bind");
>     return 1;
>   }
>   listen(s, 5);
>
>   for (;;) {
>     int c = accept(s, NULL, NULL);
>     char line[100];
>     read(c, line, sizeof line);
>     write(c, "It is me.\n", 10);
>     close(c);
>   }
> }
> ```
>
> A client, `/srv/ask.c`:
>
> ```c
> #include <stdio.h>
> #include <unistd.h>
> #include <arpa/inet.h>
>
> int main(void)
> {
>   int s = socket(AF_INET,
>                  SOCK_STREAM, 0);
>
>   struct sockaddr_in to = {0};
>   to.sin_family = AF_INET;
>   to.sin_port = htons(6001);
>   to.sin_addr.s_addr =
>     inet_addr("10.7.1.80");
>
>   if (connect(s,
>               (struct sockaddr *)&to,
>               sizeof to) < 0) {
>     perror("connect");
>     return 1;
>   }
>   write(s, "Who is there?\n", 14);
>
>   char answer[100];
>   int n = read(s, answer,
>                sizeof answer);
>   write(1, answer, n);
>   return 0;
> }
> ```
>
> Save both files, then compile the server on the server, and the client on the pc:
>
> ```sh
> tcc -o /srv/answer /srv/answer.c
> ```
>
> ```sh
> tcc -o /srv/ask /srv/ask.c
> ```

**Part 2: find a name in the manual**

> Your server gave `bind` the address 0.0.0.0, or one of the server's own. In most C programs of other people, 0.0.0.0 does not stand there as a number. They use a name for it, in capitals.
>
> **What is the name?** Type it as the manual writes it.
>
> The answer is in the manual page for IP. Look in the part *Address format*, or search the page for *0.0.0.0*:
>
> ```sh
> man 7 ip
> ```

The page takes `INADDR_ANY`, also in small letters, in quotation marks, in a whole line of C, and with other words around it, unless one of its neighbours is there too.

| Typed | Reply |
|---|---|
| INADDR_LOOPBACK | Not this one. It is the name of 127.0.0.1. |
| INADDR_BROADCAST | Not this one. It is the name of 255.255.255.255. |
| INADDR_NONE | Not this one. It is what a program gets when a text is not an address. |
| AF_INET, sin_addr and other parts of the form | Not this one. It is a part of the form, or says which kind of network it is for. You need the name of the address 0.0.0.0. |
| inaddr any, INADDRANY, INADDR-ANY, INADDR | Almost. The manual writes it as one word, with the sign `_` between its two parts. |
| 0.0.0.0 | That is the address itself. The manual has a name for it, in capitals. |
| in6addr_any | Not this one. It is the name for IPv6. You need the one for IPv4. |
| Anything else | Not this one. In the manual page for IP, search for *0.0.0.0*. The name stands in front of it. |

Right:

> **Right: `INADDR_ANY`.** In a program it stands like this:
>
> ```c
> me.sin_addr.s_addr =
>   htonl(INADDR_ANY);
> ```
>
> `htonl` is `htons` for four bytes. For an address of four times the same byte it changes nothing, but people write it always.

Answer (shown after three wrong tries): "The name is `INADDR_ANY`."

Done: "Chapter 26 done. Your two programs exchanged a line over a connection that they opened themselves."

### Decisions for the task

1. **The files have their beginning.** The learner of this course has read four programs and written none. Which calls, in which order and with which socket, is what the chapter teaches, and that is what is missing.
2. **Any line will do.** The checks look with strace at what the client sends, what it reads, and what it prints. So the server can also send the client's own line back.
3. **The server goes first,** because nc can try it before the client is there.
4. **The two whole programs stand in 26.2 and 26.3.** To put the right parts together is the task. Nobody writes a socket program from an empty page.

---

## Manuals panel for this chapter

| Command or page | What it does | In the terminal | Official page |
|---|---|---|---|
| `tcc -o PROGRAM FILE` | Makes a program out of a file in C. | not in the course's set | [tcc(1)](https://manpages.debian.org/bookworm/tcc/tcc.1.en.html) |
| `strace -e trace=network PROGRAM` | Shows the calls of a program to the kernel. | not in the course's set | [strace(1)](https://manpages.debian.org/bookworm/strace/strace.1.en.html) |
| Sockets for IPv4 | Addresses and ports in C, and what `bind` takes. | `man 7 ip` | [ip(7)](https://manpages.debian.org/bookworm/manpages/ip.7.en.html) |
| Sockets | What a program can do with a socket, and its options. | `man 7 socket` | [socket(7)](https://manpages.debian.org/bookworm/manpages/socket.7.en.html) |
| TCP and UDP on Linux | Their options, such as `TCP_NODELAY`. | `man tcp`, `man udp` | [tcp(7)](https://manpages.debian.org/bookworm/manpages/tcp.7.en.html), [udp(7)](https://manpages.debian.org/bookworm/manpages/udp.7.en.html) |

No page is new. The pages of tcc, strace and the single calls, such as bind(2), are not in the set yet (#79). The notes in the panel do not answer the question of their lesson.

---

## In the guest

- **The compiler is not in the machine.** It is one file of the site, `site/c-tools/c-tools.tar.gz`, of 0.8 MB: tcc, the headers of the C library, and strace, all from Debian 12. Only the pages of this chapter load it, so every other lesson stays as it is. `spike/v86/guest/build-c-tools.sh` makes it, with its notice and its licences.
- **What was compared.** Compile times are for a program of 20 lines, at full speed and with the browser slowed to a quarter:

  | Way | Size | One compile | Result |
  |---|---|---|---|
  | gcc, cut down to C | 53 MB, 19.6 MB compressed | not tried in the guest | Too large: 21 to 29 MB of memory are free, and the site stays under 60 MB. |
  | tcc in the machine, `/sw.img` | about 0.8 MB more for every lesson | the same as below | Works, but needs a new machine, and every lesson gets bigger. |
  | tcc in a file of its own | 0.8 MB for this chapter only | 1.0 s, 2.0 to 2.8 s | Chosen. It takes 2 to 3 MB of the guest's memory. |

- **How it gets into a machine that was restored.** The serial line carries about 65 KB in a second, and 16 KB when the browser is slowed down: most of a minute for this file. So the page writes it into a gap in the machine's memory, 64 KB at a time, and the guest reads it from `/dev/mem`. That takes about 3 s, and 5 s slowed down, and unpacking 1.6 and 5 s. The gap is 0xd0000 to 0xdffff: the BIOS begins above it, and Linux does not use this part. The page looks first whether the gap is empty, and empties it again. gzip's checksum tells whether the file is whole, and if not, it goes over the serial line. `site/programs.mjs` does it, and `site/lab.mjs` calls it before the first network when a page asks for it.
- **The field** is `site/file-field.mjs`. `site/lesson-form.mjs` has a few lines for it, which do nothing on a page without one.
- **nc and socat** come with the machine of chapter 12.
- **A program that starts by itself** is a loop in a service. tcc puts a new file in the place of the old one, so a program that runs can be compiled again, and the old one goes on until somebody stops it.

---

## What I verified

In the course's guest (Debian 12, kernel 6.1, 32-bit, 128 MB, under v86 in headless Chromium), with nc and socat of chapter 12. This runs every
command below and compares the result:

```sh
node bench/first-network.mjs --steps ./sockets-c-steps.mjs
```

Each of its 261 steps says what it expects, and each gave it. Each section had a guest of its own. The outputs quoted in the lessons come from these runs or an earlier one of the same commands in the same guest. The page leaves out the times at the front of tcpdump's lines, except in 26.4, and some spaces of ss and strace. A sender's own port, long sequence numbers and times change from run to run.

**The example is not the answer (issue #20).** For 26.1 to 26.4, the steps file runs the example's commands and the Try it commands on
the hosts of the network to fix, and then the checks. The network was still broken each time, also after the unchanged program was compiled again.

- **26.1** Accepted: `htons`, `ntohs`, and 28951 without a call. Refused, each with its own hint: `htonl`; a missing semicolon; port 6002; the right file with the old program.
- **26.2** Accepted: 10.7.1.80 and 0.0.0.0. Refused: 127.0.0.1; port 6002; the right file with the old program; the old address given to the server; a slip in the address; another answer.
- **26.3** The three connections of the till, and the refusal of the second. Accepted: 6002 in the line of *stock*. Refused: 6021 and 6001 there; another line changed; lines lost; a program of the server stopped.
- **26.4** The 50 orders in pieces took more than two seconds each time, and in one piece less than one. The wait in the recording is about 40 ms. Accepted: `TCP_NODELAY` on *c*, or on *s* before `listen` hands it on; one `write`. Refused: the option with 0; one `write` with 8 or 10 bytes in place of 9; the right file with the old program; another answer.
- **Task** Accepted: `write` and `read`, `send` and `recv`, `write` and `printf` to print; `bind` with 0.0.0.0 and with 10.7.1.80; a client that reads byte by byte; a server that sends the line back, and one that counts its clients. Refused, each with its own hint: a server at 127.0.0.1, one that serves one client, one that says nothing, one that never closes, one that does not call `listen`, one at another port; a client that goes to another address, sends no end of line, or prints nothing.

**The manual page.** ip(7) says: "INADDR_ANY (0.0.0.0) means any address for binding".

**The wording.** The shared guide's `humanizer` skill was not there, so its questions were answered by hand for all the text above.

**Not verified**

- The links to manpages.debian.org: this session's network does not allow that host.
- Nothing was run on a real phone. No learner has tried the text.
