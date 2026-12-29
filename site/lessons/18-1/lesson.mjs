// Lesson 18.1 Three firms at one exchange. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'bgp-sessions-1',
  name: 'Lesson 18.1',
  machine,
  right: 'B',
  noun: 'routers',
  example: {
    network: ['bgp-three-firms', 'the network of the example'], hosts: ['r1', 'r2', 'r3'], host: 'r1',
    command: 'birdc show protocols',
    ran: /\nr2 +BGP +--- +up +[\d:.]+ +Established/,
    wide: true,
    chips: ['birdc show protocols', 'cat /etc/bird/bgp.conf', 'ip route', 'ping -c 1 10.0.9.1'],
  },
  fix: {
    network: ['bgp-wrong-number', 'the network to fix', 'wrong-number'], hosts: ['pc', 'r1', 'r2', 'server'],
    chips: ['birdc show protocols', 'cat /etc/bird/bgp.conf', 'birdc configure', 'ping -c 1 10.7.2.10'],
    checks: ['session-is-up', 'pc-reaches-server', 'r1-keeps-its-file', 'r2-keeps-its-number', 'nobody-typed-a-route-on-r1', 'nobody-typed-a-route-on-r2'],
    hintChecks: ['r2-names-r1', 'r1-runs-bird', 'r2-runs-bird'],
    notYet: 'Not fixed yet: r1 and r2 have no session with the numbers in the picture, or the pc gets no reply from the server.',
    hint(ok, wrong) {
      if (!ok['r1-runs-bird'] || !ok['r2-runs-bird']) return '<p>BIRD does not run on both routers any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in the file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route-on-r1'] || !ok['nobody-typed-a-route-on-r2']) return '<p>A router has a route that somebody typed. It should come from the neighbour, over the session. Choose <strong>Reset network</strong>, and change only the file.</p>';
      if (!ok['r1-keeps-its-file'] || !ok['r2-keeps-its-number']) return '<p>A line that was right has changed. In the picture, r1 is AS 65010 at 10.7.12.1, and r2 is AS 65020 at 10.7.12.2. It is not enough that two numbers are the same: they have to be the real ones. Choose <strong>Reset network</strong>, and compare both files with the picture.</p>';
      if (ok['r2-names-r1']) return '<p>Both files are right now. But BIRD reads a file only when you tell it to. On every router whose file you changed, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to five and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (wrong < 3) return '<p>Both routers have a line for their neighbour: its address, and its AS number. Compare the line on r1 with r2 in the picture, and the line on r2 with r1.</p>';
      return '<p>r1 is AS 65010. At the start, the file on r2 said that AS 65001 is at the address of r1.</p>';
    },
    answer: '<p>r2 expects AS 65001 at the address of r1, and r1 is AS 65010. On r2:</p><pre class="code-block code-form">sed -i s/65001/65010/ /etc/bird/bgp.conf</pre><pre class="code-block code-form">birdc configure</pre>',
    passed: 'Each router names the other with its right number, and the session is up.',
  },
});
