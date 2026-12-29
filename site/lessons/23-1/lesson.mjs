// Lesson 23.1, A number for each port. The text and the hints are those of
// docs/chapters/vlans.md. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'vlans-1',
  name: 'Lesson 23.1',
  machine,
  right: 'B',
  example: {
    network: ['vlan-two-numbers', 'the network of the example'], hosts: ['pc-a', 'switch', 'pc-b', 'pc-c'], host: 'pc-a',
    command: 'ping -c 1 10.0.1.20',
    ran: /From 10\.0\.1\.10 icmp_seq=1 Destination Host Unreachable/,
    chips: ['ping -c 1 10.0.1.20', 'ping -c 1 10.0.1.30', 'bridge vlan', 'bridge fdb show dynamic'],
  },
  fix: {
    network: ['vlan-wrong-number', 'the network to fix', 'server-in-phones'], hosts: ['desk', 'switch', 'phone', 'server'],
    chips: ['ping -c 1 10.23.30.20', 'bridge vlan'],
    checks: ['ports-on-switch', 'desk-reaches-server', 'server-port-only-in-30', 'other-ports-unchanged', 'switch-looks-at-vlans', 'desk-address-unchanged',
      'phone-address-unchanged', 'server-address-unchanged'],
    hintChecks: ['server-port-has-30', 'server-port-is-for-a-host'],
    notYet: 'Not fixed yet: the desk gets no reply from the server, or a port is not only in its own VLAN.',
    hint(ok, wrong) {
      if (['desk', 'phone', 'server'].some(host => !ok[`${host}-address-unchanged`])) return '<p>A host has another address than before, or its <code>eth0</code> is off. Both were right. Choose <strong>Reset network</strong>, and change only the switch.</p>';
      if (!ok['switch-looks-at-vlans']) return '<p>The switch does not look at VLANs any more, so every host reaches every port. Choose <strong>Reset network</strong>, and change only the VLAN of one port.</p>';
      if (!ok['other-ports-unchanged'] || !ok['ports-on-switch']) return '<p>The port of the desk or the phone has other VLANs than before, or a port is off or not on the switch. All that was right. Choose <strong>Reset network</strong>, and change only the VLAN of the server\'s port.</p>';
      if (ok['server-port-only-in-30']) return '<p>The server\'s port is right now, but the desk still gets no reply. Something else changed. Choose <strong>Reset network</strong>, and change only the VLAN of the server\'s port.</p>';
      if (ok['server-port-is-for-a-host']) return '<p>The server\'s port is in VLAN 30 now. But it is still in another VLAN too, so the server gets broadcasts from there. Take it out with the second command in step 2.</p>';
      if (ok['server-port-has-30']) return '<p>The server\'s port has VLAN 30 now, but not as a port for a host: <em>bridge vlan</em> does not show both PVID and Egress Untagged after the 30. Run the first command in step 2 once more, with <em>pvid untagged</em> at the end.</p>';
      if (wrong < 3) return '<p>On the switch, run <em>bridge vlan</em>. The picture says which host is at which port. Which port is not in the VLAN of its host? A port that is not in the list has no VLAN.</p>';
      return '<p>The server is at eth2, and belongs in VLAN 30. Put eth2 in VLAN 30 with the first command in step 2. If it still has VLAN 40, take it out with the second.</p>';
    },
    answer: '<p>The server\'s port, eth2, is in VLAN 40 and belongs in 30. On the switch:</p><pre class="code-block code-form">bridge vlan add dev eth2 vid 30 pvid untagged</pre><pre class="code-block code-form">bridge vlan del dev eth2 vid 40</pre>',
    passed: 'The server\'s port is in VLAN 30 now, and nowhere else.',
  },
});
