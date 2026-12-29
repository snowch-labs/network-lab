// Lesson 18.3 Only one router announces. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'bgp-sessions-3',
  name: 'Lesson 18.3',
  machine,
  right: 'C',
  example: {
    network: ['bgp-one-side', 'the network of the example'], hosts: ['server', 'r2', 'r1', 'pc'], host: 'server',
    command: 'ping -c 3 -W 1 10.0.1.10',
    ran: /\n3 packets transmitted, 0 received, 100% packet loss/,
    chips: ['ping -c 3 -W 1 10.0.1.10', 'ip route', 'birdc show route export r1', 'birdc show route protocol r1', 'cat /etc/bird/bgp.conf', 'birdc configure'],
  },
  fix: {
    network: ['bgp-no-way-back', 'the network to fix', 'says-nothing'], hosts: ['pc', 'r1', 'r2', 'server'],
    chips: ['ping -c 3 -W 1 10.7.2.10', 'ip route', 'cat /etc/bird/bgp.conf', 'birdc configure', 'birdc show protocols'],
    checks: ['r1-announces-its-network', 'r2-has-the-route-back', 'pc-reaches-server', 'session-is-up', 'r2-still-announces', 'r1-still-takes', 'nobody-typed-a-route-on-r1', 'nobody-typed-a-route-on-r2'],
    hintChecks: ['r1-may-announce', 'r1-runs-bird', 'r2-runs-bird'],
    notYet: 'Not fixed yet: a router does not know the network of the other side, or the pc gets no reply from the server.',
    hint(ok, wrong) {
      if (!ok['r1-runs-bird'] || !ok['r2-runs-bird']) return '<p>BIRD does not run on both routers any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in the file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route-on-r1'] || !ok['nobody-typed-a-route-on-r2']) return '<p>A router has a route that somebody typed. The neighbour should announce it. Choose <strong>Reset network</strong>, and change only the file.</p>';
      if (!ok['r2-still-announces'] || !ok['r1-still-takes']) return '<p>A word that was right has changed. The last line should say <em>import all</em> on both routers, and r2 already had <em>export all</em>. Choose <strong>Reset network</strong>, and change only the word that is wrong.</p>';
      if (!ok['session-is-up']) return '<p>The session is not up, and at first it was. If you have just started BIRD again, count to five and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['r1-may-announce']) return '<p>The file on r1 lets it announce now. But BIRD reads the file only when you tell it to. On r1, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to five and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (wrong < 3) return '<p>r1 has a route to the server, so the pings get there. The replies have to pass r2. Does r2 have a route to 10.7.1.0/24, the network of the pc? Who can announce this network to r2?</p>';
      return '<p>Only r1 can announce the network of the pc. At the start, the last line of its file said <em>export none</em>.</p>';
    },
    answer: '<p>r1 announces nothing, so r2 has no route back to the pc. On r1:</p><pre class="code-block code-form">sed -i s/none/all/ /etc/bird/bgp.conf</pre><pre class="code-block code-form">birdc configure</pre>',
    passed: 'Each router announces its own network, so the replies find their way back.',
  },
});
