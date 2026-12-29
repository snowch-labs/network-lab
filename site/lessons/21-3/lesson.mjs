// Lesson 21.3 Five packets a second. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'convergence-3',
  name: 'Lesson 21.3',
  machine,
  right: 'B',
  example: {
    network: ['fail-bfd', 'the network of the example'], hosts: ['pc', 'r1', 'switch', 'r2', 'r3', 'server'], host: 'pc',
    command: 'ping -q -i 0.1 -c 150 10.0.2.10',
    ran: /\n150 packets transmitted, 1[1-4]\d received/,
    chips: ['tcpdump -n -i eth1 -c 4 udp', 'ping -q -i 0.1 -c 150 10.0.2.10', 'birdc show bfd sessions', 'birdc show protocols r2'],
  },
  fix: {
    network: ['fail-bfd-unheard', 'the network to fix', 'one-side'], hosts: ['r1', 'r2', 'r3', 'switch', 'pc', 'server'],
    chips: ['birdc show bfd sessions', 'cat /etc/bird/r2.conf', 'cat /etc/bird/r1.conf', 'birdc configure', 'ping -q -i 0.1 -c 150 10.7.2.10'],
    checks: ['r1-hears-its-neighbour', 'r2-hears-its-neighbour', 'pc-reaches-server', 'r1-keeps-its-times', 'r2-keeps-its-times', 'nobody-typed-a-route-on-r1', 'nobody-typed-a-route-on-r2'],
    hintChecks: ['r1-asks-for-bfd', 'r2-asks-for-bfd', 'r1-runs-bird', 'r2-runs-bird', 'r3-runs-bird'],
    notYet: 'Not fixed yet: r1 and r2 do not both hear each other over BFD.',
    hint(ok, wrong) {
      if (!ok['r1-runs-bird'] || !ok['r2-runs-bird'] || !ok['r3-runs-bird']) return '<p>BIRD does not run on every router any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints an error with the name of a file, there is a mistake in this file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route-on-r1'] || !ok['nobody-typed-a-route-on-r2']) return '<p>A router has a route that somebody typed. It would stay when the switch breaks. Choose <strong>Reset network</strong>, and change only what BIRD does.</p>';
      if (!ok['r1-keeps-its-times'] || !ok['r2-keeps-its-times']) return '<p>A time has changed, and all of them were right. A shorter hold time helps a little, but BGP allows no less than 3 seconds. Choose <strong>Reset network</strong>, and look for a word that is not the same on both routers.</p>';
      if (!ok['r1-asks-for-bfd']) return '<p>On r1, BFD is off for the session with r2, and it was on before. Both routers need it. Choose <strong>Reset network</strong>, and change only the file on the other router.</p>';
      if (ok['r2-asks-for-bfd']) return '<p>Both files say <em>bfd on</em> now. But BIRD reads a file only when you tell it to. On r2, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to ten and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (wrong < 3) return '<p>r1 sends BFD packets to r2, and hears nothing. r2 has no BFD session at all. Who should ask for it on r2? Compare the last line of the two files.</p>';
      return '<p>At the start, the file about r1 on r2 said <em>bfd off</em>. The session on r2 does not ask for BFD, so r2 does not answer the packets of r1.</p>';
    },
    answer: '<p>BFD is off on r2 for the session with r1. On r2:</p><pre class="code-block code-form">sed -i s/off/on/ /etc/bird/r1.conf</pre><pre class="code-block code-form">birdc configure</pre>',
    passed: 'r1 and r2 hear each other five times a second, and notice within a second when the switch breaks.',
  },
});
