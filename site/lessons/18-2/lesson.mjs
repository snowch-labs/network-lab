// Lesson 18.2 The session is Active. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'bgp-sessions-2',
  name: 'Lesson 18.2',
  machine,
  right: 'B',
  example: {
    network: ['bgp-active', 'the network of the example', 'r2-is-silent'], hosts: ['pc', 'r1', 'r2', 'server'], host: 'pc',
    command: 'ping -c 1 10.0.2.10',
    ran: /\nFrom 10\.0\.1\.1 icmp_seq=1 Destination Net Unreachable/,
    chips: ['birdc show protocols', 'ping -c 1 10.0.2.10', 'ip link set eth1 down', 'ip link set eth1 up', 'bird'],
  },
  fix: {
    network: ['bgp-wrong-address', 'the network to fix', 'wrong-address'], hosts: ['pc', 'r1', 'r2', 'server'],
    chips: ['birdc show protocols', 'cat /etc/bird/bgp.conf', 'birdc configure', 'ping -c 1 10.7.2.10'],
    checks: ['session-is-up', 'pc-reaches-server', 'r1-names-r2', 'r1-keeps-its-number', 'r2-keeps-its-address', 'r2-keeps-its-file', 'nobody-typed-a-route-on-r1', 'nobody-typed-a-route-on-r2'],
    hintChecks: ['r1-runs-bird', 'r2-runs-bird'],
    notYet: 'Not fixed yet: r1 and r2 have no session with the addresses in the picture, or the pc gets no reply from the server.',
    hint(ok, wrong) {
      if (!ok['r1-runs-bird'] || !ok['r2-runs-bird']) return '<p>BIRD does not run on both routers any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in the file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route-on-r1'] || !ok['nobody-typed-a-route-on-r2']) return '<p>A router has a route that somebody typed. It should come from the neighbour, over the session. Choose <strong>Reset network</strong>, and change only the file.</p>';
      if (!ok['r2-keeps-its-address']) return '<p>r2 has not just the address in the picture on its link to r1. It was right before. Choose <strong>Reset network</strong>, and change only the file that is wrong.</p>';
      if (!ok['r2-keeps-its-file']) return '<p>The file on r2 was right, and it has changed. Choose <strong>Reset network</strong>, and look at the messages on both routers again.</p>';
      if (!ok['r1-keeps-its-number']) return '<p>The first line of the file on r1 was right, and it has changed. r1 is AS 65010. Choose <strong>Reset network</strong>, and change only what is wrong.</p>';
      if (ok['r1-names-r2']) return '<p>Both files are right now. But BIRD reads a file only when you tell it to. On r1, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to five and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (wrong < 3) return '<p>At the start, one router said <em>No route to host</em>: it calls an address, and nobody answers there. Which address is in its file, and which one is in the picture?</p>';
      return '<p>In the picture, r2 is at 10.7.12.2. At the start, the file on r1 looked for it at 10.7.12.20.</p>';
    },
    answer: '<p>r1 looks for r2 at 10.7.12.20, and r2 is at 10.7.12.2. On r1:</p><pre class="code-block code-form">sed -i s/12.20/12.2/ /etc/bird/bgp.conf</pre><pre class="code-block code-form">birdc configure</pre>',
    passed: 'r1 calls the right address, and the state is <em>Established</em>.',
  },
});
