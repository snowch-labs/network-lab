// Lesson 21.1 The link goes off while the pc pings. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'convergence-1',
  name: 'Lesson 21.1',
  machine,
  right: 'B',
  example: {
    network: ['fail-link-off', 'the network of the example'], hosts: ['pc', 'r1', 'r2', 'r3', 'server'], host: 'pc',
    command: 'ping -q -i 0.02 -c 500 10.0.2.10',
    ran: /\n500 packets transmitted, 4\d\d received/,
    chips: ['ping -q -i 0.02 -c 500 10.0.2.10', 'birdc show protocols r2', 'traceroute -n -q 1 -w 1 10.0.2.10', 'ping -q -i 0.1 -c 100 10.0.2.10'],
  },
  fix: {
    network: ['fail-typed-route', 'the network to fix', 'typed-route'], hosts: ['pc', 'r1', 'r2', 'r3', 'server'],
    chips: ['ping -c 3 -W 1 10.7.2.10', 'ip route'],
    checks: ['pc-reaches-server', 'r2-has-no-typed-route', 'r2-has-the-route-of-bird', 'link12-is-off', 'nobody-typed-a-route-on-r1'],
    hintChecks: ['r1-runs-bird', 'r2-runs-bird', 'r3-runs-bird'],
    notYet: 'Not fixed yet: the pc gets no reply from the server, or a router does not use the ways that BIRD has found.',
    hint(ok, wrong) {
      if (!ok['link12-is-off']) return '<p>The link between r1 and r2 is on. Somebody is working on it, so it has to stay off until tonight. On r1, turn eth1 off again, and look at the routes.</p>';
      if (!ok['r1-runs-bird'] || !ok['r2-runs-bird'] || !ok['r3-runs-bird']) return '<p>BIRD does not run on every router any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. Then count to ten, and choose <strong>Check</strong> again.</p>';
      if (!ok['nobody-typed-a-route-on-r1']) return '<p>r1 has a route that somebody typed, and at first it had none. Choose <strong>Reset network</strong>, and look for the wrong route on the other routers.</p>';
      if (!ok['r2-has-the-route-of-bird']) return '<p>r2 does not have BIRD\'s route to the network of the pc any more, and this one was right. Choose <strong>Reset network</strong>, and delete the other one.</p>';
      if (ok['r2-has-no-typed-route']) return '<p>r2 uses only BIRD\'s routes now. The routers may need a moment. Choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['pc-reaches-server']) return '<p>The pc gets a reply now. But r2 still has a route that somebody typed, and it stays when the network changes the next time. Delete it: BIRD has a route of its own.</p>';
      if (wrong < 3) return '<p>r1 sends to r3, so the pings get to the server. Look at the way back. The replies come to r2 first. Which route does r2 take for 10.7.1.0/24? A route without a <em>metric</em> wins over one with a metric.</p>';
      return '<p>On r2, one route for 10.7.1.0/24 leads to 10.7.12.1, over the link that is off. It does not say <em>proto bird</em>, so a person typed it.</p>';
    },
    answer: '<p>r2 has a typed route over the link that is off, and it wins over the one from BIRD. On r2:</p><pre class="code-block code-form">ip route del 10.7.1.0/24 via 10.7.12.1</pre>',
    passed: 'r2 uses the route from BIRD, and the replies come back through r3.',
  },
});
