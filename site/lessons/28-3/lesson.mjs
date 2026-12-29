// Lesson 28.3 A machine moves to rack 2. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../machine/machine.mjs';

// The checks that pass from the start, and that BIRD runs: they choose a hint.
const RIGHT = ['leaf1-has-its-planned-address', 'leaf1-keeps-its-files', 'leaf1-keeps-its-cable', 'leaf2-has-its-planned-address', 'leaf2-keeps-its-files', 'leaf2-keeps-its-cable', 'leaf3-has-its-planned-address', 'leaf3-keeps-its-files', 'leaf3-keeps-its-cable', 'spine1-is-as-it-was', 'pc-keeps-its-address'];
const RUN = ['spine1-runs-bird', 'leaf1-runs-bird', 'leaf2-runs-bird', 'leaf3-runs-bird'];
// Waits until the table of leaf3 has vm behind this leaf.
const knows = leaf => `for i in $(seq 40); do on leaf3 bridge fdb show dev vxlan10 | grep -q "^02:00:00:00:00:32 dst 10.255.0.${leaf} " && break; sleep 0.2; done`;

mountLesson({
  id: 'vxlan-evpn-3',
  name: 'Lesson 28.3',
  machine: {...machine, tools: programs('bird-evpn', 'BIRD 2.20.1')},
  right: 'B',
  example: {
    network: ['evpn-moving-host', 'the network of the example'], hosts: ['leaf3', 'leaf1', 'leaf2', 'spine1', 'vm', 'pc'], host: 'leaf3',
    command: 'bridge fdb show dev vxlan10',
    ran: /^(?=[^]*:32 dst 10\.255\.0\.2 )(?![^]*:32 dst 10\.255\.0\.1 )/, wide: true,
    // vm goes back to rack 1, and when leaf3 knows that, it moves to rack 2. So every run begins in the same way.
    also: {before: `{ on leaf1 ip link set eth0 up; on leaf2 ip link set eth0 down; on vm sh /etc/vm/move 1; ${knows(1)}; on leaf2 ip link set eth0 up; on leaf1 ip link set eth0 down; on vm sh /etc/vm/move 2; ${knows(2)}; } >/dev/null 2>&1`},
    chips: ['bridge fdb show dev vxlan10', 'ping -c 1 10.0.5.50', 'ip link set eth0 up', 'sh /etc/vm/move 1', 'birdc show route table evpntab', 'ip link set eth0 down'],
  },
  fix: {
    network: ['evpn-old-copy', 'the network to fix', 'two-copies'], hosts: ['pc', 'leaf1', 'leaf2', 'leaf3', 'spine1'],
    chips: ['wget -qO - 10.7.5.50', 'birdc show route table evpntab', 'ip link set INTERFACE down'],
    checks: ['app-is-at-one-leaf', 'pc-gets-the-new-page', 'old-copy-is-off', 'new-copy-is-on', 'pc-port-is-on', 'leaf2-is-still-there', 'leaf3-is-still-there', 'leaf1-has-its-planned-address', 'leaf1-keeps-its-files', 'leaf1-keeps-its-cable', 'leaf2-has-its-planned-address', 'leaf2-keeps-its-files', 'leaf2-keeps-its-cable', 'leaf3-has-its-planned-address', 'leaf3-keeps-its-files', 'leaf3-keeps-its-cable', 'spine1-is-as-it-was', 'pc-keeps-its-address'],
    hintChecks: ['spine1-runs-bird', 'leaf1-runs-bird', 'leaf2-runs-bird', 'leaf3-runs-bird'],
    notYet: 'Not fixed yet: the pc gets the old page, or more than one leaf announces app.',
    hint(ok, wrong) {
      if (RUN.some(name => !ok[name])) return '<p>BIRD does not run on every switch any more. A leaf without it is cut off from the others. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>.</p>';
      if (!ok['new-copy-is-on']) return '<p>The port of app in rack 2 is off, or not in the switch any more. That is where app should run. Choose <strong>Reset network</strong>, and turn off the port in the other rack.</p>';
      if (!ok['pc-port-is-on']) return '<p>The port of the pc, <code>eth0</code> of leaf1, is off, or not in the switch any more. Choose <strong>Reset network</strong>, and turn off a port of app.</p>';
      if (RIGHT.some(name => !ok[name])) return '<p>Something that was right has changed: an address, a route, a file, or an interface of a leaf. Choose <strong>Reset network</strong>, and turn off only the old port of app.</p>';
      if (!ok['leaf2-is-still-there'] || !ok['leaf3-is-still-there']) return '<p>leaf1 does not have both other leaves in its lines with zeros. If you have just started BIRD again somewhere, count to ten and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['old-copy-is-off']) return '<p>The old port of app is off now. The news of it needs a moment. Count to five, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (wrong < 3) return '<p>At the start, two leaves announced the address that ends in 32. In each entry, the address of the leaf stands before it. app was moved to rack 2. Which leaf should not announce it any more?</p>';
      return '<p>10.255.7.3 is leaf3. In rack 3, the old copy of app still runs, at port <code>eth0</code>. Turn this port off, on leaf3.</p>';
    },
    answer: '<p>The old copy of app still runs in rack 3, so leaf3 announces it too. On leaf3:</p><pre class="code-block code-form">ip link set eth0 down</pre>',
    passed: 'The old copy is cut off, and only leaf2 announces app.',
  },
});
