// Lesson 28.2 A server that rack 1 has not met. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../machine/machine.mjs';

// The checks that pass from the start, and that BIRD runs: they choose a hint.
const RIGHT = ['leaf1-has-its-planned-address', 'leaf1-keeps-its-files', 'leaf1-keeps-its-cable', 'leaf2-has-its-planned-address', 'leaf2-keeps-its-files', 'leaf2-keeps-its-cable', 'leaf3-has-its-planned-address', 'leaf3-keeps-its-files', 'leaf3-keeps-its-cable', 'spine1-is-as-it-was', 'pc-keeps-its-address'];
const RUN = ['spine1-runs-bird', 'leaf1-runs-bird', 'leaf2-runs-bird', 'leaf3-runs-bird'];

mountLesson({
  id: 'vxlan-evpn-2',
  name: 'Lesson 28.2',
  machine: {...machine, tools: programs('bird-evpn', 'BIRD 2.20.1')},
  right: 'A',
  example: {
    network: ['evpn-quiet-rack', 'the network of the example'], hosts: ['leaf1', 'leaf2', 'spine1', 'pc', 'server', 'printer'], host: 'leaf1',
    command: 'bridge fdb show dynamic',
    ran: /^(?=[^]*:14 dev vxlan10 extern_learn master br10)(?=[^]*:1e dev vxlan10 extern_learn master br10)/, wide: true,
    chips: ['bridge fdb show dynamic', 'bridge fdb show dev vxlan10', 'birdc show route table evpntab', 'cat /etc/bird/net10.conf', 'ping -c 1 10.0.5.20'],
  },
  fix: {
    network: ['evpn-other-target', 'the network to fix', 'wrong-target'], hosts: ['leaf1', 'leaf2', 'leaf3', 'spine1', 'pc', 'server'],
    chips: ['bridge fdb show dev vxlan20', 'cat /etc/bird/net20.conf', 'sed -i s/OLD/NEW/ /etc/bird/net20.conf', 'birdc configure', 'birdc restart net20', 'ping -c 1 10.7.5.20'],
    checks: ['leaf3-knows-the-others', 'pc-reaches-server', 'leaf1-knows-the-others', 'leaf1-has-its-planned-address', 'leaf1-keeps-its-files', 'leaf1-keeps-its-cable', 'leaf2-has-its-planned-address', 'leaf2-keeps-its-files', 'leaf2-keeps-its-cable', 'leaf3-has-its-planned-address', 'leaf3-keeps-its-files', 'leaf3-keeps-its-cable', 'spine1-is-as-it-was', 'pc-keeps-its-address'],
    hintChecks: ['leaf3-file-is-right', 'spine1-runs-bird', 'leaf1-runs-bird', 'leaf2-runs-bird', 'leaf3-runs-bird'],
    notYet: 'Not fixed yet: the pc gets no reply from the server, or a leaf does not know all the others.',
    hint(ok, wrong) {
      if (RUN.some(name => !ok[name])) return '<p>BIRD does not run on every switch any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>.</p>';
      if (RIGHT.some(name => !ok[name])) return '<p>Something that was right has changed: an address, a route, a file, or an interface of a leaf. Only one number in one file is wrong. Choose <strong>Reset network</strong>, and compare the files again.</p>';
      if (ok['leaf3-file-is-right'] && !ok['leaf3-knows-the-others']) return '<p>The file on leaf3 is right now. But BIRD reads a file only when you tell it to. On leaf3, run this:</p><pre class="code-block code-form">birdc configure</pre><p>Then run this:</p><pre class="code-block code-form">birdc restart net20</pre><p>If you have done both, count to five and choose <strong>Check</strong> again.</p>';
      if (ok['leaf3-file-is-right'] && !ok['leaf1-knows-the-others']) return '<p>leaf3 takes the news of the others now. But leaf1 does not have both others in its lines with zeros. On leaf3, run this:</p><pre class="code-block code-form">birdc restart net20</pre><p>If you have done that, count to ten and choose <strong>Check</strong> again.</p>';
      if (ok['leaf3-file-is-right']) return '<p>All leaves know each other now. Count to five, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (wrong < 3) return '<p>A leaf takes only news that has its own route target. At the start, leaf1 had a line with zeros for 10.255.7.2, and none for 10.255.7.3. Compare the files of leaf1 and leaf3, number by number.</p>';
      return '<p>The file on leaf3 is not right yet. At the start, the last number of its route target was 200. On leaf1 and leaf2, it is 20. The number before it is 65000 everywhere, and the number after <em>vni</em> is 20.</p>';
    },
    answer: '<p>leaf3 puts another mark on its news. On leaf3:</p><pre class="code-block code-form">sed -i s/200/20/ /etc/bird/net20.conf</pre><pre class="code-block code-form">birdc configure</pre><pre class="code-block code-form">birdc restart net20</pre>',
    passed: 'All three leaves use the same mark, so each takes the news of the others.',
  },
});
