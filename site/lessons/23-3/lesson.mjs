// Lesson 23.3, A router with one cable. The text and the hints are those of
// docs/chapters/vlans.md. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'vlans-3',
  name: 'Lesson 23.3',
  machine,
  right: 'A',
  example: {
    network: ['vlan-one-cable', 'the network of the example', 'pc-a-pings'], hosts: ['r1', 'pc-a', 'switch', 'pc-b'], host: 'r1',
    command: 'tcpdump -e -n -i eth0 -c 2 icmp',
    ran: /vlan 10, [^\n]* 10\.0\.1\.10 > 10\.0\.2\.20: ICMP echo request[^\n]*\n[^\n]*vlan 20, [^\n]* 10\.0\.1\.10 > 10\.0\.2\.20: ICMP echo request/,
    chips: ['tcpdump -e -n -i eth0 -c 2 icmp', 'tcpdump -e -n -i eth0.10 -c 2 icmp', 'ip addr', 'ip route', 'ping -c 1 10.0.2.20'],
  },
  fix: {
    network: ['vlan-no-interface', 'the network to fix', 'no-interface-for-50'], hosts: ['desk', 'r1', 'switch', 'phone', 'camera'],
    chips: ['ping -c 1 10.23.50.10', 'ip addr', 'bridge vlan'],
    checks: ['ports-on-switch', 'desk-reaches-camera', 'phone-reaches-camera', 'camera-reaches-desk', 'desk-reaches-phone', 'r1-vlan-50-has-address',
      'r1-has-the-other-two', 'host-ports-unchanged', 'router-port-unchanged', 'switch-looks-at-vlans', 'desk-address-unchanged',
      'phone-address-unchanged', 'camera-address-unchanged'],
    hintChecks: ['r1-has-camera-address', 'r1-has-vlan-50', 'r1-name-50-is-taken', 'r1-address-50-elsewhere', 'r1-vlan-50-has-no-24', 'r1-vlan-50-is-on'],
    notYet: 'Not fixed yet: the camera does not reply to the desk and the phone, or something else changed.',
    hint(ok, wrong) {
      if (['desk', 'phone', 'camera'].some(host => !ok[`${host}-address-unchanged`])) return '<p>A host has another address or another default gateway than before, or its <code>eth0</code> is off. All that was right. Choose <strong>Reset network</strong>, and work only on r1.</p>';
      if (['host-ports-unchanged', 'router-port-unchanged', 'ports-on-switch', 'switch-looks-at-vlans'].some(name => !ok[name])) return '<p>Something on the switch changed, and it was right. Choose <strong>Reset network</strong>, and work only on r1.</p>';
      if (!ok['r1-has-the-other-two']) return '<p>On r1, the interface for VLAN 30 or for VLAN 40 is not as it was. Both were right. Choose <strong>Reset network</strong>, and only add what is missing.</p>';
      if (ok['r1-has-camera-address']) return '<p>r1 has 10.23.50.10, and that is the address of the camera. So r1 replies in its place. Take the address away with <em>ip addr del 10.23.50.10/24 dev INTERFACE</em>, with the number after the slash that <em>ip addr</em> shows. r1 gets 10.23.50.1/24.</p>';
      if (!ok['r1-has-vlan-50'] && ok['r1-name-50-is-taken']) return '<p>r1 has an interface with the name eth0.50, but it is not for VLAN 50 on eth0. The number after <code>id</code> decides, and not the name. Take it away with <em>ip link del eth0.50</em>, and make it again.</p>';
      if (!ok['r1-has-vlan-50'] && wrong < 3) return '<p>On r1, run <em>ip addr</em>. The picture shows three VLANs. For which one has r1 no interface?</p>';
      if (!ok['r1-has-vlan-50']) return '<p>r1 has no interface for VLAN 50. Make one on eth0, with the name eth0.50 and 50 after <code>id</code>. The first of the three commands in the lesson does this.</p>';
      if (ok['r1-address-50-elsewhere']) return '<p>r1 has 10.23.50.1 on another interface than the one for VLAN 50. Take it away there with <em>ip addr del 10.23.50.1/24 dev INTERFACE</em>, with the number after the slash that <em>ip addr</em> shows. It belongs on the interface for VLAN 50.</p>';
      if (!ok['r1-vlan-50-has-address'] && ok['r1-vlan-50-has-no-24']) return '<p>r1 has 10.23.50.1 in VLAN 50, but without <code>/24</code>: <em>ip addr</em> shows <code>/32</code> there. Give it once more, with <code>/24</code> straight after the address.</p>';
      if (!ok['r1-vlan-50-has-address']) return '<p>r1 has an interface for VLAN 50 now, but not the address in the picture. Give it 10.23.50.1/24.</p>';
      if (!ok['r1-vlan-50-is-on']) return '<p>The interface for VLAN 50 has its address, but it is off. A new one always is. Turn it on.</p>';
      return '<p>r1 has everything for VLAN 50, but a host still gets no reply. Something else changed. Did a command for r1 run on another host? Choose <strong>Reset network</strong>, and add only what is missing, on r1.</p>';
    },
    answer: '<p>r1 has no interface for VLAN 50. On r1:</p><pre class="code-block code-form">ip link add link eth0 name eth0.50 type vlan id 50</pre><pre class="code-block code-form">ip addr add 10.23.50.1/24 dev eth0.50</pre><pre class="code-block code-form">ip link set eth0.50 up</pre><p>If a command says <em>File exists</em>, you have done that part already.</p>',
    passed: 'r1 has an interface in all three VLANs now.',
  },
});
