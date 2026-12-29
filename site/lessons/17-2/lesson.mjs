// Lesson 17.2, Three routers, and nobody typed a route. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'ospf-2',
  name: 'Lesson 17.2',
  machine,
  right: 'C',
  example: {
    network: ['ospf-far-network', 'the network of the example'], hosts: ['r1', 'r2', 'r3', 'pc', 'server'], host: 'r1',
    command: 'ip route',
    ran: /\n10\.0\.3\.0\/24 via 10\.0\.12\.2 dev eth1 proto bird metric 32/,
    chips: ['ip route', 'birdc show ospf neighbors', 'birdc show ospf state', 'cat /etc/bird/ospf.conf', 'pkill bird', 'bird'],
  },
  fix: {
    network: ['ospf-left-out', 'the network to fix', 'wrong-interface'], hosts: ['pc', 'r1', 'r2', 'r3', 'server'],
    chips: ['birdc show ospf neighbors', 'cat /etc/bird/ospf.conf', 'birdc configure', 'ip addr', 'ping -c 1 10.7.3.10'],
    checks: ['r2-has-the-routes', 'pc-reaches-server', 'r2-has-both-neighbours', 'routes-come-from-ospf', 'nobody-typed-a-route'],
    hintChecks: ['r2-names-eth1', 'r2-names-eth0', 'r1-runs-bird', 'r2-runs-bird', 'r3-runs-bird'],
    notYet: 'Not fixed yet: the pc gets no reply from the server, or a route does not come from OSPF.',
    hint(ok, wrong) {
      if (!ok['r1-runs-bird'] || !ok['r2-runs-bird'] || !ok['r3-runs-bird']) return '<p>BIRD does not run on every router any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in the file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route']) return '<p>r1 has a route that somebody typed. OSPF should find the way. Choose <strong>Reset network</strong>, and change only the file.</p>';
      if (!ok['r2-names-eth0']) return '<p>The file on r2 does not name eth0 any more, and that line was right. Choose <strong>Reset network</strong>, and change only the word that is wrong.</p>';
      if (ok['r2-names-eth1']) return '<p>The file on r2 names both interfaces now. But BIRD reads it only when you tell it to. On r2, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to ten and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (wrong < 3) return '<p>r3 has no neighbour, and r2 has only r1. So the link between r2 and r3 is not in OSPF. Read the file on both. Which one names an interface that the router does not have?</p>';
      return '<p>r2 has eth0 and eth1. Its file names eth0 and eth2.</p>';
    },
    answer: '<p>The file on r2 names eth2, but its link to r3 is eth1. On r2:</p><pre class="code-block code-form">sed -i s/eth2/eth1/ /etc/bird/ospf.conf</pre><pre class="code-block code-form">birdc configure</pre>',
    passed: 'r2 and r3 are neighbours, and the pc reaches the server without a typed route.',
  },
});
