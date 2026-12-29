// Lesson 27.1 Five switches for three racks. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'spine-leaf-1',
  name: 'Lesson 27.1',
  machine,
  right: 'B',
  example: {
    network: ['fabric-three-racks', 'the network of the example'], hosts: ['pc', 'leaf1', 'leaf2', 'leaf3', 'spine1', 'spine2', 'server'], host: 'pc',
    command: 'traceroute -n -q 1 -w 1 10.0.3.10',
    ran: /\n 1  10\.0\.1\.1  [^\n]*\n 2  10\.0\.([12])1\.1  [^\n]*\n 3  10\.0\.(?:\1)3\.2  [^\n]*\n 4  10\.0\.3\.10  /,
    chips: ['traceroute -n -q 1 -w 1 10.0.3.10', 'traceroute -n -q 1 -w 1 10.0.2.1', 'birdc show protocols', 'birdc show route for 10.0.3.10 all'],
  },
  fix: {
    network: ['fabric-silent-leaf', 'the network to fix', 'wrong-address'], hosts: ['spine1', 'spine2', 'leaf1', 'leaf2', 'leaf3'],
    chips: ['birdc show protocols', 'ip addr', 'ip addr del ', 'ip addr add '],
    checks: ['leaf2-has-two-ways', 'spine2-has-three-leaves', 'leaf2-has-its-planned-address', 'leaf2-lost-the-other-address', 'spine1-has-three-leaves', 'spine2-has-the-other-leaves', 'leaf2-keeps-the-rest', 'spine1-keeps-its-addresses', 'spine2-keeps-its-addresses', 'leaf1-keeps-its-addresses', 'leaf3-keeps-its-addresses', 'nobody-typed-a-route-on-leaf2'],
    hintChecks: ['spine1-runs-bird', 'spine2-runs-bird', 'leaf1-runs-bird', 'leaf2-runs-bird', 'leaf3-runs-bird'],
    notYet: 'Not fixed yet: a leaf does not have a session with both spines, or an address is not that of the plan.',
    hint(ok, wrong) {
      if (Object.keys(ok).some(name => name.endsWith('-runs-bird') && !ok[name])) return '<p>BIRD does not run on every switch any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route-on-leaf2']) return '<p>leaf2 has a route that somebody typed. The routes should come from the spines, over the sessions. Choose <strong>Reset network</strong>, and change only an address.</p>';
      if (!ok['leaf2-keeps-the-rest'] || Object.keys(ok).some(name => name.endsWith('-keeps-its-addresses') && !ok[name])) return '<p>An address or a file that was right has changed, or there is one more address than in the plan. Only one address in the whole fabric is wrong. Choose <strong>Reset network</strong>, and look at the sessions on both spines again.</p>';
      if (!ok['spine1-has-three-leaves'] || !ok['spine2-has-the-other-leaves']) return '<p>A session that was up at the start is gone. If you have just started BIRD again somewhere, count to ten and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['leaf2-has-its-planned-address'] && !ok['leaf2-lost-the-other-address']) return '<p>eth2 of leaf2 has the right address now. But it still has another one too, which is not in the plan. Compare the numbers after the slash as well. Take the wrong one away.</p>';
      if (ok['leaf2-has-its-planned-address']) return '<p>The address on leaf2 is right now. The session needs a moment. Count to ten, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['leaf2-lost-the-other-address']) return '<p>The wrong address is gone from eth2 of leaf2. Now this interface needs the one from the plan, with /24 at the end.</p>';
      if (wrong < 3) return '<p>At the start, spine1 had a session with all three leaves, and spine2 with only two. On the leaf that was not <em>Established</em> there, look at the interface that leads to spine2. Which address should it have?</p>';
      return '<p>The leaf is leaf2. Its eth2 leads to spine2, so the cable is 10.7.22.0/24. The leaf has the address that ends in .2, with /24. At the start, eth2 had 10.7.23.2, the address of leaf3 on another cable.</p>';
    },
    answer: '<p>eth2 of leaf2 has the address that belongs to leaf3. On leaf2:</p><pre class="code-block code-form">ip addr del 10.7.23.2/24 dev eth2</pre><pre class="code-block code-form">ip addr add 10.7.22.2/24 dev eth2</pre>',
    passed: 'Every leaf has a session with both spines, so each rack has two ways out.',
  },
});
