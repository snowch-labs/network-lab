// Lesson 19.1 News from a far network. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'bgp-paths-1',
  name: 'Lesson 19.1',
  machine,
  right: 'C',
  example: {
    network: ['bgp-far-network', 'the network of the example'], hosts: ['r1', 'r2', 'r3', 'r4', 'pc', 'server'], host: 'r1',
    command: 'birdc show route for 10.0.4.10 all',
    ran: /BGP\.as_path: 65002 65003 65004\n/, wide: true,
    chips: ['birdc show route for 10.0.4.10 all', 'birdc show route for 10.0.1.10 all', 'cat /etc/bird/r1.conf', 'traceroute -n -q 1 -w 1 10.0.4.10', 'birdc show protocols'],
  },
  fix: {
    network: ['bgp-lost-on-the-way', 'the network to fix', 'same-number'], hosts: ['r1', 'r2', 'r3', 'r4', 'pc', 'server'],
    chips: ['birdc show route for 10.7.4.10 all', 'birdc configure', 'birdc show protocols', 'ping -c 1 10.7.4.10'],
    checks: ['r4-knows-the-pc', 'r1-knows-the-server', 'pc-reaches-server', 'path-to-server-is-as-planned', 'path-to-pc-is-as-planned', 'r4-file-is-right', 'r3-file-is-right', 'nobody-typed-a-route-on-r1', 'nobody-typed-a-route-on-r4'],
    hintChecks: ['r1-runs-bird', 'r2-runs-bird', 'r3-runs-bird', 'r4-runs-bird'],
    notYet: 'Not fixed yet: a router does not have the AS number of the picture, or the pc gets no reply from the server.',
    hint(ok, wrong) {
      if (Object.keys(ok).some(name => name.endsWith('-runs-bird') && !ok[name])) return '<p>BIRD does not run on every router any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route-on-r1'] || !ok['nobody-typed-a-route-on-r4']) return '<p>A router has a route that somebody typed. It should come from the neighbour, over the session. Choose <strong>Reset network</strong>, and change only the files.</p>';
      if (ok['r4-file-is-right'] && ok['r3-file-is-right']) return '<p>Both files are right now. But BIRD reads a file only when you tell it to. On r3 and on r4, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to ten and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['r4-file-is-right']) return '<p>The file on r4 is as in the picture now. But the file about r4, on r3, is not. In the picture, r3 is AS 65030, and r4 is AS 65040 at 10.7.34.4.</p>';
      if (ok['r3-file-is-right']) return '<p>r3 expects the right number from r4 now. But r4 itself has to say it too. In the picture, r4 is AS 65040, and its neighbour r3 is AS 65030 at 10.7.34.3.</p>';
      if (wrong < 3) return '<p>At the start, the path on r2 had two numbers. The last one is that of r4. Is it the one in the picture? And which other router has this number?</p>';
      return '<p>At the start, r4 said that it is AS 65010. That is the number of r1, so r1 refuses the route: it finds its own number in the path. In the picture, r4 is AS 65040. Its number is in two files: `/etc/bird/r3.conf</p><pre class="code-block code-form"> on r4, and </pre><p>/etc/bird/r4.conf` on r3.</p>';
    },
    answer: '<p>r4 uses the number of r1. On r4:</p><pre class="code-block code-form">sed -i s/65010/65040/ /etc/bird/r3.conf</pre><pre class="code-block code-form">birdc configure</pre><p>r3 has to expect the new number. On r3:</p><pre class="code-block code-form">sed -i s/65010/65040/ /etc/bird/r4.conf</pre><pre class="code-block code-form">birdc configure</pre>',
    passed: 'Each network has a number of its own again, so no router refuses the news of another one.',
  },
});
