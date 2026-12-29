// Lesson 26.2, A server in C. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { mountFiles } from '../../file-field.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'sockets-c-2',
  name: 'Lesson 26.2',
  machine: {...machine, tools: programs('c-tools', 'the C compiler')},
  right: 'B',
  example: {
    network: ['c-one-client', 'the network of the example'], hosts: ['pc', 'cafe', 'till'], host: 'pc',
    command: 'echo soup | nc -v -N 10.0.1.80 5001',
    ran: /port 5001 \(tcp\) failed: Connection refused\n$/,
    chips: ['echo tea | nc -N 10.0.1.80 5002', 'ss -ltnp', 'cat -n /srv/bar.c'],
  },
  fix: {
    network: ['c-old-address', 'the network to fix', 'address-of-before'], hosts: ['server', 'desk'],
    chips: ['/srv/tickets', 'tcc -o /srv/tickets /srv/tickets.c', 'pkill tickets', 'ss -ltnp', 'echo hello | nc -v -N 10.7.1.80 6001'],
    checks: ['desk-gets-an-answer', 'server-has-its-address'],
    hintChecks: ['file-compiles', 'program-is-from-the-file', 'old-program-runs', 'listens-for-itself-only', 'listens-elsewhere', 'listens-at-the-port', 'file-has-the-old-address'],
    files: mountFiles,
    notYet: 'Not fixed yet: the desk does not get the number of tickets.',
    hint(ok, wrong) {
      if (!ok['server-has-its-address']) return `<p>The address of the server in the picture was right, and now the server has another one, or one more. Choose <strong>Reset network</strong>, and mend the program.</p>`;
      if (!ok['file-compiles']) return `<p>The compiler does not take the file. On the server, compile it and read what it says. After the name of the file stands the number of the line, and a missing <code>;</code> is often in the line before it:</p><pre class="code-block code-form">tcc -o /srv/tickets /srv/tickets.c</pre>`;
      if (!ok['program-is-from-the-file']) return `<p>The file has changed, but the program is still made from an older one. Save the file, and on the server compile it:</p><pre class="code-block code-form">tcc -o /srv/tickets /srv/tickets.c</pre>`;
      if (ok['old-program-runs']) return `<p>The new program is there, but the old one still runs. Stop it, and the new one starts by itself:</p><pre class="code-block code-form">pkill tickets</pre>`;
      if (ok['listens-for-itself-only']) return `<p>The program runs now, but it listens at 127.0.0.1. There only programs on the server itself reach it (12.2), and not the desk.</p>`;
      if (ok['listens-elsewhere']) return `<p>The program listens, but at another port. The desk asks at port 6001.</p>`;
      if (ok['file-has-the-old-address'] && wrong >= 3) return `<p><code>bind</code> takes only an address that the host itself has. The program asks for 10.7.1.8, and the server has 10.7.1.80.</p>`;
      if (ok['listens-at-the-port']) return `<p>The program listens at port 6001, but the desk does not get the line <em>12 tickets left.</em> In ss, compare <em>Local Address</em> with the address of the server. If that is right, look at what the program does after <code>accept</code>:</p><pre class="code-block code-form">ss -ltnp</pre>`;
      return `<p>Nobody listens at port 6001. On the server, start the program yourself and read what it says. Which address does the program give to <code>bind</code>, and which addresses does the server have? After <code>bind</code> comes <code>listen</code>.</p><pre class="code-block code-form">/srv/tickets</pre><pre class="code-block code-form">ip addr</pre>`;
    },
    answer: `<p>The program binds to 10.7.1.8, an address that the server does not have any more. In the program, these lines have to be:</p><div class="lesson-code"><div class="editor"><pre class="code-block">me.sin_addr.s_addr =
  inet_addr("10.7.1.80");</pre></div></div><p>The address 0.0.0.0 is right too. Save it, and on the server compile it:</p><pre class="code-block code-form">tcc -o /srv/tickets /srv/tickets.c</pre><p>If a program <em>tickets</em> runs already, stop it, and the new one starts:</p><pre class="code-block code-form">pkill tickets</pre>`,
    passed: 'The program listens at an address that the server has, and the desk gets its answer.',
  },
});
