// Lesson 17.4, A link fails far away. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'ospf-4',
  name: 'Lesson 17.4',
  machine,
  right: 'C',
  example: {
    network: ['ospf-cut-link', 'the network of the example', 'link-off'], hosts: ['r1', 'r2', 'r3', 'r4', 'pc', 'server'], host: 'r1',
    command: 'traceroute -n -q 1 -w 1 10.0.4.10',
    ran: /\n 1  10\.0\.13\.3  [^\n]*\n 2  10\.0\.34\.4  [^\n]*\n 3  10\.0\.4\.10  /,
    chips: ['birdc show ospf neighbors', 'ip link set eth1 up', 'ip link set eth1 down', 'traceroute -n -q 1 -w 1 10.0.4.10', 'ping -c 1 10.0.4.10'],
  },
  fix: {
    network: ['ospf-no-second-way', 'the network to fix', 'no-second-way'], hosts: ['pc', 'r1', 'r2', 'r3', 'r4', 'server'],
    chips: ['birdc show ospf neighbors', 'cat /etc/bird/ospf.conf', 'birdc configure', 'ping -c 1 10.7.4.10'],
    checks: ['pc-reaches-server', 'r4-has-r3', 'link24-is-off', 'r1-keeps-its-times', 'r3-keeps-its-times', 'r4-keeps-its-other-times', 'r3-has-r1', 'r1-has-both-neighbours', 'nobody-typed-a-route'],
    hintChecks: ['r4-has-the-dead-time-of-r3', 'r1-runs-bird', 'r2-runs-bird', 'r3-runs-bird', 'r4-runs-bird'],
    notYet: 'Not fixed yet: the pc does not reach the server through r3, or something else has changed.',
    hint(ok, wrong) {
      if (!ok['link24-is-off']) return '<p>The link between r2 and r4 is on. Somebody is working on it, so it has to stay off until tonight. On r2, turn eth1 off again, and mend the way through r3.</p>';
      if (!ok['r1-runs-bird'] || !ok['r2-runs-bird'] || !ok['r3-runs-bird'] || !ok['r4-runs-bird']) return '<p>BIRD does not run on every router any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in the file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route']) return '<p>r1 has a route that somebody typed. OSPF should find the way. Choose <strong>Reset network</strong>, and change only the file.</p>';
      if (!ok['r1-keeps-its-times'] || !ok['r3-keeps-its-times'] || !ok['r3-has-r1'] || !ok['r1-has-both-neighbours']) return '<p>Something about a link of r1 has changed, to r2 or to r3, and it was right. Perhaps <code>sed</code> has changed more than one line of a file. Choose <strong>Reset network</strong>, and change only the number that is not like all the others.</p>';
      if (!ok['r4-keeps-its-other-times']) return '<p>In the file on r4, the line for eth0 was right, and a time in it has changed. Choose <strong>Reset network</strong>, and change only the number that is not like all the others.</p>';
      if (ok['r4-has-the-dead-time-of-r3']) return '<p>The file on r4 is right now. But BIRD reads it only when you tell it to. On r4, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to ten and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (wrong < 3) return '<p>r3 and r4 are not neighbours, although their link works. In both files, look at the line for eth1, and compare it word by word. After a change, that router has to read its file again:</p><pre class="code-block code-form">birdc configure</pre>';
      return '<p>On r3 the dead time is 4, as on every link of this network. On r4 it is 40 for eth1. BIRD on r3 has also written that down. This shows the last line of its log:</p><pre class="code-block code-form">tail -n 1 /run/bird.log</pre><p>The words <em>dead interval mismatch</em> mean that the dead times do not fit.</p>';
    },
    answer: '<p>r4 has a dead time of 40 on its link to r3, and r3 has 4. On r4:</p><pre class="code-block code-form">sed -i s/40/4/ /etc/bird/ospf.conf</pre><pre class="code-block code-form">birdc configure</pre>',
    passed: 'The second way is ready, and the pc reaches the server while the first one is off.',
  },
});
