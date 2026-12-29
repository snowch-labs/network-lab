// Lesson 21.4 One gateway address, two routers. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'convergence-4',
  name: 'Lesson 21.4',
  machine,
  right: 'B',
  example: {
    network: ['gateway-shared', 'the network of the example'], hosts: ['pc', 'r1', 'r2', 'server'], host: 'pc',
    command: 'ping -q -i 0.1 -c 100 10.0.2.10',
    ran: /\n100 packets transmitted, [4-8]\d received/,
    chips: ['tcpdump -n -c 3 host 224.0.0.18', 'ip neigh', 'ping -q -i 0.1 -c 100 10.0.2.10', 'ip addr show dev eth0'],
  },
  fix: {
    network: ['gateway-twice', 'the network to fix', 'two-groups'], hosts: ['r1', 'r2', 'pc', 'server'],
    chips: ['ip addr show dev eth0', 'tcpdump -n -c 4 host 224.0.0.18', 'cat /etc/keepalived/keepalived.conf', 'pkill keepalived', 'keepalived'],
    checks: ['one-router-has-the-address', 'one-group', 'r1-has-the-address', 'pc-reaches-server', 'r1-keeps-its-priority', 'r2-keeps-its-priority', 'r1-runs-keepalived', 'r2-runs-keepalived'],
    hintChecks: ['r1-file-has-5', 'r1-file-has-15', 'r2-file-has-5', 'r2-file-has-15'],
    notYet: 'Not fixed yet: r1 does not have the address 10.7.1.1 alone, or keepalived does not run on both routers.',
    hint(ok, wrong) {
      if (!ok['r1-runs-keepalived'] || !ok['r2-runs-keepalived']) return '<p>keepalived does not run on both routers. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a keepalived</pre><p>Start it there: type <code>keepalived</code>. It needs a second or two to stop, and as long as the old one runs, a new one does not start.</p>';
      if (!ok['r1-keeps-its-priority'] || !ok['r2-keeps-its-priority']) return '<p>A priority has changed, and both were right: 200 on r1, and 100 on r2. Choose <strong>Reset network</strong>, and look for another number that should be the same on both routers.</p>';
      if (ok['r1-file-has-5'] && ok['r2-file-has-5'] || ok['r1-file-has-15'] && ok['r2-file-has-15']) return '<p>Both files have the same number now. But keepalived reads its file only when it starts. On the router with the changed file, run this:</p><pre class="code-block code-form">pkill keepalived</pre><p>Count to three, and type <code>keepalived</code>. If you have done that, choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['one-router-has-the-address'] && ok['one-group']) return '<p>Only one router speaks now, but the pc does not reach the server through r1 yet. Choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (wrong < 3) return '<p>Each router says on the network that it has the address, and neither listens to the other. In the lines of tcpdump, compare the number after <em>vrid</em>. Then look for this number in the files. If the two files have the same number already, stop keepalived on the router that you changed, count to three, and start it again.</p>';
      return '<p>At the start, the number after <em>virtual_router_id</em> was 5 on r1 and 15 on r2. Two routers that share an address need the same one. If the two files have the same number already, stop keepalived on the router that you changed, count to three, and start it again.</p>';
    },
    answer: '<p>r1 is in group 5, and r2 is in group 15. On r2:</p><pre class="code-block code-form">sed -i s/15/5/ /etc/keepalived/keepalived.conf</pre><pre class="code-block code-form">pkill keepalived</pre><p>Count to three, and start it again:</p><pre class="code-block code-form">keepalived</pre>',
    passed: 'r1 and r2 are in one group: r1 has the address, and r2 waits until it is needed.',
  },
});
