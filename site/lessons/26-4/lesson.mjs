// Lesson 26.4, An order in two pieces. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { mountFiles } from '../../file-field.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'sockets-c-4',
  name: 'Lesson 26.4',
  machine: {...machine, tools: programs('c-tools', 'the C compiler')},
  right: 'C',
  example: {
    network: ['c-two-pieces', 'the network of the example'], hosts: ['pc', 'cafe'], host: 'pc',
    command: '/srv/pieces',
    ran: /^50 orders took (?:1[5-9]|[2-9]\d|\d{3})\d\d ms\n$/,
    chips: ['/srv/whole', 'tcpdump -n -r /srv/orders.pcap'],
  },
  fix: {
    network: ['c-slow-books', 'the network to fix', 'two-pieces'], hosts: ['scanner', 'server'],
    chips: ['/srv/scan', 'tcpdump -n -c 14 tcp', 'tcc -o /srv/books /srv/books.c', 'pkill books'],
    checks: ['answers-are-right', 'answers-come-at-once'],
    hintChecks: ['file-compiles', 'program-is-from-the-file', 'old-program-runs', 'file-sets-the-option'],
    files: mountFiles,
    notYet: 'Not fixed yet: the answers wait, or they are not the same any more.',
    hint(ok, wrong) {
      if (!ok['file-compiles']) return `<p>The compiler does not take the file. On the server, compile it and read what it says. After the name of the file stands the number of the line, and a missing <code>;</code> is often in the line before it:</p><pre class="code-block code-form">tcc -o /srv/books /srv/books.c</pre>`;
      if (!ok['program-is-from-the-file']) return `<p>The file has changed, but the program is still made from an older one. Save the file, and on the server compile it:</p><pre class="code-block code-form">tcc -o /srv/books /srv/books.c</pre>`;
      if (ok['old-program-runs']) return `<p>The new program is there, but the old one still runs. Stop it, and the new one starts by itself:</p><pre class="code-block code-form">pkill books</pre>`;
      if (!ok['answers-are-right']) return `<p>The scanner does not get the right answer for its books any more. It must be one whole line, <em>Shelf 12</em>. With the end of the line that makes 9 bytes, not one less and not one more. Compare the program with the one that you had, or choose <strong>Reset network</strong>.</p>`;
      if (ok['file-sets-the-option']) return `<p>The program names the option, but the pieces still wait. It has to be set to 1, on the socket that <code>accept</code> gave back, and before the first <code>write</code>.</p>`;
      if (wrong < 3) return `<p>In tcpdump, two packets of the server belong to one answer. What comes between them, and how much later? Then look for the place in the program where the answer is sent.</p>`;
      return `<p>The server writes <em>Shelf</em> and then <em>12</em>. The second piece waits until the scanner has acknowledged the first. Send the line with one <code>write</code>, or set <code>TCP_NODELAY</code> on <em>c</em> right after <code>accept</code>.</p>`;
    },
    answer: `<p>The server sends each answer in two pieces, and the second one waits for the <em>ack</em> of the first. In the program of the server, put these lines behind the line with <code>accept</code>:</p><div class="lesson-code"><div class="editor"><pre class="code-block">int on = 1;
setsockopt(c, IPPROTO_TCP,
           TCP_NODELAY,
           &amp;on, sizeof on);</pre></div></div><p>Or put one <code>write</code> in place of the two:</p><div class="lesson-code"><div class="editor"><pre class="code-block">write(c, "Shelf 12\\n", 9);</pre></div></div><p>Save it, and on the server:</p><pre class="code-block code-form">tcc -o /srv/books /srv/books.c</pre><pre class="code-block code-form">pkill books</pre>`,
    passed: 'No piece of an answer waits any more. Scan the 30 books again, and compare the time.',
  },
});
