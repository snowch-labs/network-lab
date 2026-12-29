// Lesson 20.3 Half of a network. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'bgp-policy-3',
  name: 'Lesson 20.3',
  machine,
  right: 'C',
  example: {
    network: ['bgp-half-a-network', 'the network of the example'], hosts: ['pc', 'r1', 'r2', 'r3', 'r4', 'server'], host: 'pc',
    command: 'traceroute -n -w 1 10.0.4.10',
    ran: /\n 1  10\.0\.1\.1  [^\n]*\n 2  10\.0\.13\.3  [^\n]*\n 3  10\.0\.34\.4  [^\n]*\n 4  10\.0\.4\.10  /,
    chips: ['traceroute -n -q 1 -w 1 10.0.4.10', 'birdc show route', 'birdc show route for 10.0.4.200', 'sed -i s/all/none/ /etc/bird/r3.conf', 'birdc configure'],
  },
  fix: {
    network: ['bgp-stranger', 'the network to fix', 'taken'], hosts: ['pc', 'r1', 'r2', 'r3', 'r4', 'r5', 'server'],
    chips: ['ping -c 1 10.7.4.10', 'birdc show route', 'birdc show route for 10.7.4.10 all', 'birdc configure'],
    checks: ['r1-refuses-the-false-route', 'pc-reaches-server', 'r1-keeps-the-true-route', 'r1-keeps-the-network-of-r5', 'nobody-typed-a-route-on-r1'],
    hintChecks: ['r3-file-names-it', 'r2-file-is-unchanged', 'r1-files-have-no-mistake', 'r1-runs-bird', 'r2-runs-bird', 'r3-runs-bird', 'r4-runs-bird', 'r5-runs-bird'],
    notYet: 'Not fixed yet: r1 still takes the false route, or the pc gets no reply.',
    hint(ok, wrong) {
      if (Object.keys(ok).some(name => name.endsWith('-runs-bird') && !ok[name])) return '<p>BIRD does not run on every router any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['nobody-typed-a-route-on-r1']) return '<p>r1 has a route that somebody typed. It would hide the false one, and not stop it. Choose <strong>Reset network</strong>, and change only the filter.</p>';
      if (!ok['r1-files-have-no-mistake']) return '<p>BIRD cannot read a file on r1 any more. Choose <strong>Reset network</strong>, and change only the address in the rule.</p>';
      if (!ok['r2-file-is-unchanged']) return '<p>The file about r2 has changed. But r2 passes on the true announcement, of AS 65040, and r1 needs it. The false one comes from the other neighbour. Choose <strong>Reset network</strong>, and look at the first square brackets of each route: they name the neighbour that it comes from.</p>';
      if (ok['r3-file-names-it']) return '<p>The filter for r3 names the right network now. But BIRD reads a file only when you tell it to. On r1, run this:</p><pre class="code-block code-form">birdc configure</pre><p>If you have done that, count to five and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['r1-refuses-the-false-route']) return '<p>The false route is gone from r1. But the filter for r3 is not right yet. It should refuse the network of the server with all its parts, and take everything else, such as 10.7.5.0/24. Choose <strong>Reset network</strong>, and change only the address in the rule.</p>';
      if (wrong < 3) return '<p>At the start, two routes on r1 fit the address of the server. In the square brackets at the end of each stands who announces it. The picture says who owns this network.</p>';
      return '<p>The false route is 10.7.4.0/25. It comes from AS 65050, and r3 passes it on. So the rule in <code>/etc/bird/r3.conf</code> on r1 has to name 10.7.4.0/24. With the <em>~</em>, it then fits the half too.</p>';
    },
    answer: '<p>r5, with AS 65050, announces half of the server\'s network, and r3 passes this on. On r1:</p><pre class="code-block code-form">sed -i 4s/7.0.0/7.4.0/ /etc/bird/r3.conf</pre><pre class="code-block code-form">birdc configure</pre>',
    passed: 'r1 refuses the false announcement. Now tell the owner of r5, and the one of r3, who should have refused it too.',
  },
});
