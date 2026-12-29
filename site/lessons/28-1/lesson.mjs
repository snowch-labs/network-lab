// Lesson 28.1 One network in two racks. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../machine/machine.mjs';

// The checks that pass from the start, and that BIRD runs: they choose a hint.
const RIGHT = ['leaf1-has-its-planned-address', 'leaf1-keeps-its-files', 'leaf1-keeps-its-cable', 'leaf2-has-its-planned-address', 'leaf2-keeps-its-files', 'leaf2-keeps-its-cable', 'leaf3-keeps-its-files', 'leaf3-keeps-its-cable', 'spine1-is-as-it-was', 'pc-keeps-its-address'];
const RUN = ['spine1-runs-bird', 'leaf1-runs-bird', 'leaf2-runs-bird', 'leaf3-runs-bird'];

mountLesson({
  id: 'vxlan-evpn-1',
  name: 'Lesson 28.1',
  machine: {...machine, tools: programs('bird-evpn', 'BIRD 2.20.1')},
  right: 'C',
  example: {
    network: ['evpn-two-racks', 'the network of the example'], hosts: ['spine1', 'pc', 'leaf1', 'leaf2', 'server'], host: 'spine1',
    command: 'ip route',
    ran: /^(?![^]*(?:^|\n)10\.0\.5\.)[^]*\n10\.255\.0\.1 via 10\.0\.11\.2 [^\n]*\n10\.255\.0\.2 via 10\.0\.12\.2 /, wide: true,
    chips: ['ip route', 'tcpdump -n -c 2 udp', 'traceroute -n 10.0.5.20', 'ping -c 1 10.0.5.10', 'ip addr'],
  },
  fix: {
    network: ['evpn-lost-rack', 'the network to fix', 'no-own-address'], hosts: ['pc', 'spine1', 'leaf1', 'leaf2', 'leaf3', 'server'],
    chips: ['ping -c 1 10.7.5.20', 'ip route', 'ip addr', 'ip addr add '],
    checks: ['leaf3-is-known', 'pc-reaches-server', 'leaf3-has-its-planned-address', 'leaf1-has-its-planned-address', 'leaf1-keeps-its-files', 'leaf1-keeps-its-cable', 'leaf2-has-its-planned-address', 'leaf2-keeps-its-files', 'leaf2-keeps-its-cable', 'leaf3-keeps-its-files', 'leaf3-keeps-its-cable', 'spine1-is-as-it-was', 'pc-keeps-its-address'],
    hintChecks: ['leaf3-has-the-address', 'spine1-runs-bird', 'leaf1-runs-bird', 'leaf2-runs-bird', 'leaf3-runs-bird'],
    notYet: 'Not fixed yet: the pc gets no reply from the server, or an address is not as planned.',
    hint(ok, wrong) {
      if (RUN.some(name => !ok[name])) return '<p>BIRD does not run on every switch any more. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>.</p>';
      if (ok['leaf3-has-the-address'] && !ok['leaf3-has-its-planned-address']) return '<p>leaf3 has the address 10.255.7.3 now, but not as in the plan. It belongs on <code>lo</code>, with /32. Beside it, only 127.0.0.1 stands there.</p>';
      if (RIGHT.some(name => !ok[name])) return '<p>Something that was right has changed: an address, a route, a file, or an interface of a leaf. Only one address is missing in the whole fabric. Choose <strong>Reset network</strong>, and look at the routes of spine1 again.</p>';
      if (ok['leaf3-has-its-planned-address']) return '<p>leaf3 has its address now. The news of it needs a moment. Count to ten, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (wrong < 3) return '<p>At the start, spine1 had a route to 10.255.7.1 and one to 10.255.7.2, and none to the third address. Which leaf should announce this one? Look at <code>lo</code> on that leaf.</p>';
      return '<p>The leaf is leaf3. At the start, it had only 127.0.0.1 on <code>lo</code>. The plan gives it 10.255.7.3 there, with /32.</p>';
    },
    answer: '<p>leaf3 has lost the address that the other leaves send their packets to. On leaf3:</p><pre class="code-block code-form">ip addr add 10.255.7.3/32 dev lo</pre>',
    passed: 'The other leaves have a way to leaf3 again, so rack 3 is back in the network.',
  },
});
