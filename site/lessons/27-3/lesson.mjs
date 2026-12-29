// Lesson 27.3 A spine loses one cable. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'spine-leaf-3',
  name: 'Lesson 27.3',
  machine,
  right: 'B',
  example: {
    network: ['fabric-lost-cable', 'the network of the example', 'cable-off'], hosts: ['leaf1', 'leaf2', 'leaf3', 'spine1', 'spine2'], host: 'leaf1',
    command: 'ip route',
    ran: /\n10\.0\.2\.0\/24 proto bird [^\n]*\n\tnexthop via 10\.0\.11\.1 [^\n]*\n\tnexthop via 10\.0\.21\.1 [^\n]*\n10\.0\.3\.0\/24 via 10\.0\.21\.1 /, wide: true,
    chips: ['ip route', 'birdc show route export spine1', 'pkill bird', 'bird'],
  },
  fix: {
    network: ['fabric-old-route', 'the network to fix', 'typed-by-hand'], hosts: ['pc', 'leaf1', 'leaf2', 'leaf3', 'spine1', 'spine2'],
    chips: ['ping -c 1 10.7.3.1', 'ip route', 'ip route del ', 'birdc show protocols'],
    checks: ['pc-reaches-rack-3', 'nobody-typed-a-route-on-leaf1', 'leaf1-has-the-route-of-bird', 'leaf1-has-two-ways-to-rack-2', 'spine1-cable-is-off', 'leaf3-cable-is-off', 'nobody-typed-a-route-on-spine1', 'nobody-typed-a-route-on-spine2', 'nobody-typed-a-route-on-leaf2', 'nobody-typed-a-route-on-leaf3'],
    hintChecks: ['spine1-runs-bird', 'spine2-runs-bird', 'leaf1-runs-bird', 'leaf2-runs-bird', 'leaf3-runs-bird'],
    notYet: 'Not fixed yet: the pc gets no reply from rack 3, or not all routes come from BGP.',
    hint(ok, wrong) {
      if (Object.keys(ok).some(name => name.endsWith('-runs-bird') && !ok[name])) return '<p>BIRD does not run on every switch any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['spine1-cable-is-off'] || !ok['leaf3-cable-is-off']) return '<p>The broken cable is turned on again at one end or both. It has to stay off until the new one comes. Choose <strong>Reset network</strong>, and mend the way through spine2.</p>';
      if (Object.keys(ok).some(name => name.startsWith('nobody-typed') && !name.endsWith('-leaf1') && !ok[name])) return '<p>A switch other than leaf1 has a route that somebody typed, and at first it had none. Choose <strong>Reset network</strong>, and mend only leaf1.</p>';
      if (!ok['leaf1-has-the-route-of-bird']) return '<p>The route that BIRD gave leaf1 for rack 3 is not there. If you have just started BIRD again, count to ten and choose <strong>Check</strong> again. If you have taken this route away, choose <strong>Reset network</strong>.</p>';
      if (!ok['leaf1-has-two-ways-to-rack-2']) return '<p>leaf1 does not have two ways to rack 2 any more, and at first it did. If you have just started BIRD again, count to ten and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route-on-leaf1'] && ok['pc-reaches-rack-3']) return '<p>The pc gets a reply now. But leaf1 still has a route that somebody typed, and such a route stays as it is when the next cable breaks. BIRD has given leaf1 a route for rack 3 as well. Leave only that one.</p>';
      if (ok['nobody-typed-a-route-on-leaf1']) return '<p>The typed route is gone. The pc should get a reply in a moment. Choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (wrong < 3) return '<p>leaf1 has more than one line for 10.7.3.0/24, and only one of them has <em>proto bird</em>. A route without a metric counts as 0, and the lowest metric wins. Which one is used?</p>';
      return '<p>Somebody typed a route for rack 3 on leaf1, <em>via</em> 10.7.11.1. That is spine1, which has lost its cable to leaf3. Take this route away, and the one of BIRD is used.</p>';
    },
    answer: '<p>The typed route wins over the one of BIRD, and leads to spine1. On leaf1:</p><pre class="code-block code-form">ip route del 10.7.3.0/24 via 10.7.11.1</pre>',
    passed: 'leaf1 has only what BGP tells it, so it knows which spine still reaches rack 3.',
  },
});
