// Lesson 21.2 Both ends of the link stay up. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'convergence-2',
  name: 'Lesson 21.2',
  machine,
  right: 'B',
  example: {
    network: ['fail-silent-link', 'the network of the example'], hosts: ['pc', 'r1', 'switch', 'r2', 'r3', 'server'], host: 'pc',
    command: 'ping -q -i 0.1 -c 150 10.0.2.10',
    ran: /\n150 packets transmitted, \d+ received/,
    chips: ['ping -q -i 0.1 -c 150 10.0.2.10', 'birdc show protocols r2', 'ip addr show dev eth1', 'cat /etc/bird/r2.conf'],
  },
  fix: {
    network: ['fail-long-timer', 'the network to fix', 'long-timer'], hosts: ['r1', 'r2', 'r3', 'switch', 'pc', 'server'],
    chips: ['cat /etc/bird/r2.conf', 'cat /etc/bird/r1.conf', 'birdc configure', 'ping -q -i 0.1 -c 150 10.7.2.10'],
    checks: ['r1-gives-up-in-time', 'pc-reaches-server', 'r1-knows-two-ways', 'nobody-typed-a-route-on-r1', 'nobody-typed-a-route-on-r2'],
    hintChecks: ['r1-file-has-a-short-time', 'r2-file-has-a-short-time', 'r1-runs-bird', 'r2-runs-bird', 'r3-runs-bird'],
    notYet: 'Not fixed yet: r1 and r2 still wait too long before they give each other up, or the pc does not reach the server.',
    hint(ok, wrong) {
      if (!ok['r1-runs-bird'] || !ok['r2-runs-bird'] || !ok['r3-runs-bird']) return '<p>BIRD does not run on every router any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints an error with the name of a file, there is a mistake in this file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route-on-r1'] || !ok['nobody-typed-a-route-on-r2']) return '<p>A router has a route that somebody typed. It would stay when the switch breaks. Choose <strong>Reset network</strong>, and change only a time.</p>';
      if (ok['r1-gives-up-in-time']) return '<p>The hold time is short enough now. But a session of r1 is not up yet, or another line of a file has changed. Count to ten, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>, and change only the time.</p>';
      if (ok['r1-file-has-a-short-time'] || ok['r2-file-has-a-short-time']) return '<p>A file has a short time now. But BIRD reads it only when you tell it to. On the router with the changed file, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to ten and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (wrong < 3) return '<p>How long does r1 wait before it gives r2 up? It stands in the last line of the file about r2. It should be 9 or less, and BGP does not allow less than 3.</p>';
      return '<p>Both files had a hold time of 90 seconds at the start. The two routers use the shorter one of their times, so a 9 in one of the files is enough.</p>';
    },
    answer: '<p>r1 and r2 wait 90 seconds. On r1:</p><pre class="code-block code-form">sed -i s/90/9/ /etc/bird/r2.conf</pre><pre class="code-block code-form">birdc configure</pre><p>The routers use the shorter one of their two times. So this is enough. It is still a good idea to change the file on r2 too, so that both say the same.</p>',
    passed: 'When the switch breaks, r1 and r2 notice after nine seconds at most, and not after ninety.',
  },
});
