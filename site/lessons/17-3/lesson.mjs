// Lesson 17.3, Two ways to one server. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'ospf-3',
  name: 'Lesson 17.3',
  machine,
  right: 'B',
  example: {
    network: ['ospf-two-ways', 'the network of the example'], hosts: ['r1', 'r2', 'r3', 'r4', 'server'], host: 'r1',
    command: 'traceroute -n -w 1 10.0.4.10',
    ran: /\n 1  10\.0\.12\.2  [^\n]*\n 2  10\.0\.23\.3  /,
    chips: ['traceroute -n -w 1 10.0.4.10', 'birdc show route for 10.0.4.10', 'cat /etc/bird/ospf.conf', 'sed -i s/100/20/ /etc/bird/ospf.conf', 'birdc configure', 'traceroute -n -w 1 10.0.12.1'],
  },
  fix: {
    network: ['ospf-dear-link', 'the network to fix', 'wrong-cost'], hosts: ['pc', 'r1', 'r2', 'r3', 'r4', 'server'],
    chips: ['traceroute -n -q 1 -w 1 10.7.4.10', 'cat /etc/bird/ospf.conf', 'birdc configure', 'birdc show route for 10.7.4.10'],
    checks: ['costs-are-as-planned', 'pc-goes-through-r2', 'packets-take-the-fast-way', 'nobody-typed-a-route'],
    hintChecks: ['r2-file-is-right', 'r2-uses-its-file', 'r1-runs-bird', 'r2-runs-bird', 'r3-runs-bird', 'r4-runs-bird'],
    notYet: 'Not fixed yet: the packets do not go through r2, or a cost is not that of the plan.',
    hint(ok, wrong) {
      if (!ok['r1-runs-bird'] || !ok['r2-runs-bird'] || !ok['r3-runs-bird'] || !ok['r4-runs-bird']) return '<p>BIRD does not run on every router any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in the file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route']) return '<p>r1 has a route that somebody typed. The costs should decide. Choose <strong>Reset network</strong>, and change only a cost.</p>';
      if (ok['r2-file-is-right'] && !ok['r2-uses-its-file']) return '<p>The cost in the file on r2 is right now. But BIRD reads the file only when you tell it to. On r2, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to ten and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['r2-file-is-right'] && ok['r2-uses-its-file'] && ok['costs-are-as-planned']) return '<p>Every cost is right now. The routers need a moment to work out their ways. Choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['r2-file-is-right'] && ok['r2-uses-its-file']) return '<p>r2 has the cost of the plan now. But r1 does not see the planned cost on every link yet. If you have started BIRD again, count to ten and choose <strong>Check</strong> again. If you have changed another cost, choose <strong>Reset network</strong>, and change only the cost that was wrong.</p>';
      if (ok['pc-goes-through-r2']) return '<p>The packets go through r2 now. But not every cost is that of the plan, and the next change could turn the packets round again. Which cost on r2 is not 10?</p>';
      if (wrong < 3) return '<p>Add up the costs of each way, as they stand in the files. On the fast way, r1 sends to r2 out of eth1, and r2 sends to r4 out of eth1. So look at eth1 on r1, and at eth1 on r2.</p>';
      return '<p>In the file on r2, eth1 had a cost of 100 at the start, and the plan says 10. After the change, r2 has to read its file again:</p><pre class="code-block code-form">birdc configure</pre>';
    },
    answer: '<p>On r2, the link to r4 has a cost of 100 in place of 10. On r2:</p><pre class="code-block code-form">sed -i s/100/10/ /etc/bird/ospf.conf</pre><pre class="code-block code-form">birdc configure</pre>',
    passed: 'The fast way costs 20 again, and the slow one 60, so the packets go through r2.',
  },
});
