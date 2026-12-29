// Lesson 26.3, What the program asks the kernel. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'sockets-c-3',
  name: 'Lesson 26.3',
  machine: {...machine, tools: programs('c-tools', 'the C compiler')},
  right: 'B',
  example: {
    network: ['c-closed-kitchen', 'the network of the example'], hosts: ['pc', 'cafe'], host: 'pc',
    command: 'strace -e trace=network /srv/order',
    ran: /^socket\([^\n]*\) = 3\nconnect\([^\n]*\) = -1 ECONNREFUSED \(Connection refused\)\n/,
    chips: ['strace -e trace=network /srv/tea', 'cat -n /srv/tea.c'],
  },
  fix: {
    network: ['c-lost-source', 'the network to fix', 'wrong-port'], hosts: ['till', 'server'],
    chips: ['/srv/till', 'strace -e trace=network /srv/till', 'cat /etc/till/till.conf', 'ss -ltnp'],
    checks: ['till-is-ready', 'server-is-as-it-was'],
    hintChecks: ['file-has-three-lines', 'others-are-right', 'line-is-unchanged'],
    notYet: 'Not fixed yet: the till still says <em>Sorry.</em>, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['server-is-as-it-was']) return `<p>On the server, a program does not run any more, and at first all three did. Choose <strong>Reset network</strong>, and change only the file of the till.</p>`;
      if (!ok['file-has-three-lines']) return `<p>The file needs three lines, each with the name of a program, the sign <em>=</em> and a port. Choose <strong>Reset network</strong> to get them back.</p>`;
      if (!ok['others-are-right']) return `<p>The line of <em>prices</em> or of <em>cards</em> has changed, and it was right. Choose <strong>Reset network</strong>, and change only the port of the call that fails.</p>`;
      if (ok['line-is-unchanged'] && wrong < 3) return `<p>In the output of strace, look at the end of each line that begins with <code>connect</code>. One of them gives back -1. Which port stands in it?</p>`;
      if (ok['line-is-unchanged']) return `<p>The connection to port 6012 is refused. In the file this is the port of <em>stock</em>. On the server, look where <em>stock</em> listens.</p>`;
      return `<p>The line of <em>stock</em> has a new port, but this is not the one where <em>stock</em> listens. On the server, look once more:</p><pre class="code-block code-form">ss -ltnp</pre>`;
    },
    answer: `<p>strace shows that <code>connect</code> with port 6012 gives back -1. In the file this is the port of <em>stock</em>, and on the server <em>stock</em> listens at port 6002. On the till:</p><pre class="code-block code-form">sed -i s/6012/6002/ /etc/till/till.conf</pre>`,
    passed: 'The trace showed which of the three connections failed, and the till is ready.',
  },
});
