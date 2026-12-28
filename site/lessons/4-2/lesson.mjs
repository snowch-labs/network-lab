// Lesson 4.2, A switch learns where hosts are. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;

mountLesson({
  id: 'switches-2',
  name: 'Lesson 4.2',
  machine,
  right: 'B',
  example: {
    network: ['switch-three-hosts', 'the network of the example'], hosts: ['switch', 'pc-c', 'pc-a', 'pc-b'], host: 'switch', command: 'bridge fdb show dynamic',
    ran: /^(?=[^]*:0a dev eth0 master br0)(?=[^]*:0b dev eth1 master br0)(?:[^\n]* master br0 ?\n?){2}$/,
    // An empty table, and then one ping. The hosts forget what they know, so that none of them sends anything else.
    also: {before: "for h in pc-a pc-b pc-c; do on $h ip neigh flush dev eth0; done; on switch ip link set br0 type bridge fdb_flush; on pc-a ping -c 1 10.0.1.20 >/dev/null"},
    chips: ['bridge fdb show dynamic', 'ping -c 1 10.0.1.10', 'ip link'],
  },
  fix: {
    network: ['switch-unknown-host', 'the network to fix', 'table-is-empty'], hosts: ['laptop', 'switch'],
    chips: ['ping -c 1 10.4.2.66', 'ip neigh', 'bridge fdb show dynamic'],
    checks: ['stranger-is-cut-off', 'laptop-reaches-printer', 'laptop-reaches-camera', 'laptop-address-unchanged'],
    hintChecks: ['laptop-link-up'],
    notYet: 'Not fixed yet: 10.4.2.66 still gets replies, or the laptop does not reach the printer and the camera.',
    hint(ok, wrong) {
      if (!ok['laptop-address-unchanged']) return '<p>The laptop has other addresses than before, and its own was right. Choose <strong>Reset network</strong>. Then change only one port of the switch.</p>';
      if (!ok['laptop-link-up']) return '<p>The laptop\'s own <code>eth0</code> is off. Choose <strong>Reset network</strong>. Then turn off a port on the switch, and nothing on the laptop.</p>';
      const lost = ['printer', 'camera'].filter(host => !ok[`laptop-reaches-${host}`]);
      if (lost.length === 2) return '<p>The laptop reaches neither the printer nor the camera now. That can happen when the laptop\'s own port is off or not in the switch, or when several ports are. Choose <strong>Reset network</strong>, and turn off only the port that you found in the table.</p>';
      if (lost.length) return `<p>The laptop does not reach the ${lost[0]} any more. Its port is off, or not in the switch. Choose <strong>Reset network</strong>, and turn off only the port that has the hardware address of 10.4.2.66 in the table.</p>`;
      if (wrong < 3) return `<p>The computer with 10.4.2.66 still gets replies. Ping it from the laptop, and find its hardware address with this command. Which line of the switch's table begins with the same address?</p>${block('ip neigh')}`;
      return '<p>The computer with 10.4.2.66 is at the port <code>eth2</code>. Turn that port off, on the switch.</p>';
    },
    answer: `<p>The laptop's list gives the hardware address of 10.4.2.66. In the switch's table, that address is at <code>eth2</code>. On the switch:</p>${block('ip link set eth2 down')}`,
    passed: 'You found the port from the table, without a look at the cables.',
  },
});
