// Lesson 23.2, One cable between two switches. The text and the hints are those of
// docs/chapters/vlans.md. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'vlans-2',
  name: 'Lesson 23.2',
  machine,
  right: 'C',
  example: {
    network: ['vlan-trunk', 'the network of the example', 'pc-a-pings'], hosts: ['pc-c', 'switch-1', 'switch-2', 'pc-a', 'pc-b', 'pc-d'], host: 'pc-c',
    command: 'tcpdump -e -n -c 1 icmp',
    ran: /ethertype IPv4 \(0x0800\), length 98: 10\.0\.1\.10 > 10\.0\.1\.30: ICMP echo request/,
    chips: ['tcpdump -e -n -c 1 icmp', 'tcpdump -e -n -i eth2 -c 1 icmp', 'bridge vlan', 'ping -c 1 10.0.2.40'],
  },
  fix: {
    network: ['vlan-one-dropped', 'the network to fix', 'forty-is-dropped'], hosts: ['phone-1', 'floor-1', 'floor-2', 'desk-1', 'desk-2', 'phone-2'],
    chips: ['ping -c 1 10.23.40.20', 'bridge vlan'],
    checks: ['ports-on-floor-1', 'ports-on-floor-2', 'phones-reach-each-other', 'desks-reach-each-other', 'host-ports-of-floor-1-unchanged',
      'floor-1-looks-at-vlans', 'desk-1-address-unchanged', 'phone-1-address-unchanged', 'host-ports-of-floor-2-unchanged', 'floor-2-looks-at-vlans',
      'desk-2-address-unchanged', 'phone-2-address-unchanged'],
    hintChecks: ['cable-of-floor-1-as-before', 'cable-of-floor-2-has-30', 'cable-of-floor-2-has-40', 'floor-2-tags-40'],
    notYet: 'Not fixed yet: the two phones, or the two desks, do not reach each other, or something else changed.',
    hint(ok, wrong) {
      if (['desk-1', 'phone-1', 'desk-2', 'phone-2'].some(host => !ok[`${host}-address-unchanged`])) return '<p>A host has another address than before, or its <code>eth0</code> is off. Both were right. Choose <strong>Reset network</strong>, and change only a switch.</p>';
      if (!ok['floor-1-looks-at-vlans'] || !ok['floor-2-looks-at-vlans']) return '<p>One of the switches does not look at VLANs any more. Choose <strong>Reset network</strong>, and change only one port.</p>';
      if ([1, 2].some(floor => !ok[`host-ports-of-floor-${floor}-unchanged`] || !ok[`ports-on-floor-${floor}`])) return '<p>A port of a host has other VLANs than before, or a port is off or not on its switch. All that was right. Choose <strong>Reset network</strong>, and change only the VLANs at the cable between the switches.</p>';
      if (!ok['cable-of-floor-1-as-before']) return '<p>On floor-1, eth2 has other VLANs or other words than before, and it was right. Choose <strong>Reset network</strong>, and work only on floor-2.</p>';
      if (!ok['cable-of-floor-2-has-30']) return '<p>On floor-2, eth2 does not carry VLAN 30 with a tag any more, and at first it did. Choose <strong>Reset network</strong>, and leave VLAN 30 as it is.</p>';
      if (ok['floor-2-tags-40']) return '<p>The cable carries both VLANs now, but the phones or the desks do not reach each other. Something else changed. Choose <strong>Reset network</strong>, and change only eth2 of floor-2.</p>';
      if (ok['cable-of-floor-2-has-40']) return '<p>On floor-2, eth2 has VLAN 40 now, but as a port for a host: with PVID or Egress Untagged. floor-1 sends these frames with a tag, and expects one. Run the command again on floor-2, without <code>pvid</code> and <code>untagged</code>.</p>';
      if (wrong < 3) return '<p>Run <em>bridge vlan</em> on floor-1, and then on floor-2. Compare the lines for eth2, the cable between them. What does one have that the other does not?</p>';
      return '<p>On floor-2, eth2 does not have VLAN 40. So floor-2 throws away the frames of the phones. Add VLAN 40 there.</p>';
    },
    answer: '<p>On floor-2, the port eth2 does not have VLAN 40. On floor-2:</p><pre class="code-block code-form">bridge vlan add dev eth2 vid 40</pre>',
    passed: 'The cable carries both VLANs again.',
  },
});
