// The task of chapter 26, One line there, and one line back. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { mountFiles } from '../../file-field.mjs';
import { machine } from '../machine/machine.mjs';

// The name counts wherever it stands in what was typed: in a line of C, in quotation marks, or with 0.0.0.0 behind it.
const NAME = /(?<![\w-])inaddr_any(?![\w-])/, OTHER = /inaddr_(?:loopback|broadcast|none)|in6addr/;
// For the replies: what was typed, without quotation marks and without a sign at its end.
const plain = typed => typed.replace(/["'`<>\u00ab\u00bb\u2018\u2019\u201c\u201d]/g, '').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[.,;:?!]+$/, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'sockets-c-task',
  name: 'The chapter 26 task',
  machine: {...machine, tools: programs('c-tools', 'the C compiler')},
  fix: {
    network: ['c-one-line', 'the network for your programs', 'nothing-written'], hosts: ['server', 'pc'],
    chips: ['tcc -o /srv/answer /srv/answer.c', 'pkill answer', 'ss -ltnp', 'tcc -o /srv/ask /srv/ask.c', '/srv/ask', 'echo hello | nc -v -N 10.7.1.80 6001'],
    checks: ['server-answers', 'server-stays', 'client-connects', 'client-sends-a-line', 'client-prints-the-answer'],
    hintChecks: ['server-is-begun', 'server-file-compiles', 'server-program-is-from-the-file', 'old-program-runs', 'server-listens', 'server-listens-for-the-pc', 'server-calls-listen', 'server-listens-elsewhere', 'client-is-begun', 'client-file-compiles', 'client-program-is-from-the-file'],
    files: mountFiles,
    word: 'Right.',
    notYet: 'Not yet: the two programs do not exchange a line.',
    hint(ok) {
      if (!ok['server-is-begun']) return `<p>Begin with the server. Its program does not call <code>accept</code> yet. The whole server in 26.2 shows the calls in their order. Yours has another port and another line.</p>`;
      if (!ok['server-file-compiles']) return `<p>The compiler does not take the file of the server. On the server, compile it and read what it says. After the name of the file stands the number of the line, and a missing <code>;</code> is often in the line before it:</p><pre class="code-block code-form">tcc -o /srv/answer /srv/answer.c</pre>`;
      if (!ok['server-program-is-from-the-file']) return `<p>The file of the server is newer than its program, or was never compiled. On the server:</p><pre class="code-block code-form">tcc -o /srv/answer /srv/answer.c</pre>`;
      if (ok['old-program-runs']) return `<p>The new server is there, but the old one still runs. On the server, stop it, and the new one starts by itself:</p><pre class="code-block code-form">pkill answer</pre>`;
      if (!ok['server-listens'] && !ok['server-calls-listen']) return `<p>The program of the server does not call <code>listen</code>. After <code>bind</code> it has to, or the kernel opens no connection for it.</p>`;
      if (ok['server-listens-elsewhere']) return `<p>The server listens, but not at port 6001. Look at the line with the port, and at <code>htons</code>. If they are right, look at <code>bind</code>: without it, or when it fails and the program goes on, the kernel chooses a port by itself.</p>`;
      if (!ok['server-listens']) return `<p>The program of the server is compiled, but nobody listens at port 6001. On the server, start it yourself and see what it says. It needs <code>bind</code> with an address of the server, and then <code>listen</code>.</p><pre class="code-block code-form">/srv/answer</pre>`;
      if (!ok['server-listens-for-the-pc']) return `<p>The server listens at port 6001, but at an address where the pc does not reach it. Look at <em>Local Address</em>, and give <code>bind</code> the address 0.0.0.0, or that of the server.</p><pre class="code-block code-form">ss -ltnp</pre>`;
      if (!ok['server-answers']) return `<p>The server listens, but a client that sends a line gets nothing back. After <code>accept</code> it has to read, write, and close, and all three with the socket that <code>accept</code> gave back.</p>`;
      if (!ok['server-stays']) return `<p>The server answers one client, but then the connection stays open, or the next client gets nothing. <code>accept</code> has to stand inside the loop, and <code>close</code> too, with the socket that <code>accept</code> gave back.</p>`;
      if (!ok['client-is-begun']) return `<p>The server is right. Now write the client. Its program does not call <code>connect</code> yet. The whole client in 26.3 shows the calls in their order.</p>`;
      if (!ok['client-file-compiles']) return `<p>The compiler does not take the file of the client. On the pc, compile it and read what it says. After the name of the file stands the number of the line, and a missing <code>;</code> is often in the line before it:</p><pre class="code-block code-form">tcc -o /srv/ask /srv/ask.c</pre>`;
      if (!ok['client-program-is-from-the-file']) return `<p>The file of the client is newer than its program, or was never compiled. On the pc:</p><pre class="code-block code-form">tcc -o /srv/ask /srv/ask.c</pre>`;
      if (!ok['client-connects']) return `<p>The client does not get a connection to 10.7.1.80, port 6001. On the pc, look at its calls:</p><pre class="code-block code-form">strace -e trace=network /srv/ask</pre>`;
      if (!ok['client-sends-a-line']) return `<p>The client connects, but it does not send a line. A line ends with <em>\\n</em>, and the number of bytes has to count that sign too.</p>`;
      return `<p>The client sends its line, but it does not print what the server sends back. After sending, it has to read from its socket, and then print as many bytes as came.</p>`;
    },
    answer: `<p>A server that does it, <code>/srv/answer.c</code>:</p><div class="lesson-code"><div class="editor"><pre class="code-block">#include &lt;stdio.h&gt;
#include &lt;unistd.h&gt;
#include &lt;arpa/inet.h&gt;

int main(void)
{
  int s = socket(AF_INET,
                 SOCK_STREAM, 0);

  struct sockaddr_in me = {0};
  me.sin_family = AF_INET;
  me.sin_port = htons(6001);
  me.sin_addr.s_addr =
    inet_addr("0.0.0.0");

  if (bind(s, (struct sockaddr *)&amp;me,
           sizeof me) &lt; 0) {
    perror("bind");
    return 1;
  }
  listen(s, 5);

  for (;;) {
    int c = accept(s, NULL, NULL);
    char line[100];
    read(c, line, sizeof line);
    write(c, "It is me.\\n", 10);
    close(c);
  }
}</pre></div></div><p>A client, <code>/srv/ask.c</code>:</p><div class="lesson-code"><div class="editor"><pre class="code-block">#include &lt;stdio.h&gt;
#include &lt;unistd.h&gt;
#include &lt;arpa/inet.h&gt;

int main(void)
{
  int s = socket(AF_INET,
                 SOCK_STREAM, 0);

  struct sockaddr_in to = {0};
  to.sin_family = AF_INET;
  to.sin_port = htons(6001);
  to.sin_addr.s_addr =
    inet_addr("10.7.1.80");

  if (connect(s,
              (struct sockaddr *)&amp;to,
              sizeof to) &lt; 0) {
    perror("connect");
    return 1;
  }
  write(s, "Who is there?\\n", 14);

  char answer[100];
  int n = read(s, answer,
               sizeof answer);
  write(1, answer, n);
  return 0;
}</pre></div></div><p>Save both files, then compile the server on the server, and the client on the pc:</p><pre class="code-block code-form">tcc -o /srv/answer /srv/answer.c</pre><pre class="code-block code-form">tcc -o /srv/ask /srv/ask.c</pre>`,
    passed: 'Your client asks, and your server answers.',
  },
  question: {
    accept: {test: typed => NAME.test(typed) && !OTHER.test(typed)},
    replies: [
      [when(/^inaddr_loopback$/), `<p><strong>Not this one.</strong> It is the name of 127.0.0.1.</p>`],
      [when(/^inaddr_broadcast$/), `<p><strong>Not this one.</strong> It is the name of 255.255.255.255.</p>`],
      [when(/^inaddr_none$/), `<p><strong>Not this one.</strong> It is what a program gets when a text is not an address.</p>`],
      [when(/^(?:p?af_inet|sin_addr|s_addr|sin_addr\.s_addr|in_addr|sockaddr_in|inet_addr)$/), `<p><strong>Not this one.</strong> It is a part of the form, or says which kind of network it is for. You need the name of the address 0.0.0.0.</p>`],
      [when(/^(?:in[ _-]?addr[ -]?any|in-addr[ _-]any|in_addr_any|inaddr_?)$/), `<p><strong>Almost.</strong> The manual writes it as one word, with the sign <code>_</code> between its two parts.</p>`],
      [when(/^0\.0\.0\.0$/), `<p><strong>That is the address itself.</strong> The manual has a name for it, in capitals.</p>`],
      [when(/^in6addr_any/), `<p><strong>Not this one.</strong> It is the name for IPv6. You need the one for IPv4.</p>`],
    ],
    other: `<p><strong>Not this one.</strong> In the manual page for IP, search for <em>0.0.0.0</em>. The name stands in front of it.</p>`,
    answer: '<p>The name is <code>INADDR_ANY</code>.</p>',
    right: `<p><strong>Right: <code>INADDR_ANY</code>.</strong> In a program it stands like this:</p><div class="lesson-code"><div class="editor"><pre class="code-block">me.sin_addr.s_addr =
  htonl(INADDR_ANY);</pre></div></div><p><code>htonl</code> is <code>htons</code> for four bytes. For an address of four times the same byte it changes nothing, but people write it always.</p>`,
  },
});
