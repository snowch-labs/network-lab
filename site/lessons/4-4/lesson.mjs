// Lesson 4.4, A loop between two switches. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;

mountLesson({
  id: 'switches-4',
  name: 'Lesson 4.4',
  machine,
  right: 'C',
  example: {
    network: ['switch-two-cables', 'the network of the example', 'second-cable'], hosts: ['pc-b', 'pc-a', 'switch-1', 'switch-2'], host: 'pc-b', command: 'tcpdump -n -c 5 arp',
    ran: /(?:ARP, Request who-has 10\.0\.1\.99 tell 10\.0\.1\.10, length 28\n[^]*){5}5 packets captured/,
    // First the network as in the picture: STP off, both cables in, and nothing going round. Then one question.
    also: {before: ["for s in switch-1 switch-2; do on $s 'ip link set br0 type bridge stp_state 0; ip link set eth2 down; ip link set eth1 master br0 up'; done; sleep 1",
      "for s in switch-1 switch-2; do on $s 'ip link set eth2 master br0 up; ip link set br0 type bridge fdb_flush'; done",
      "on pc-a 'ip neigh flush dev eth0; ping -c 1 -W 1 10.0.1.99' >/dev/null"].join('; ')},
    chips: ['bridge link', 'ping -c 3 10.0.1.20', 'tcpdump -n -c 5 arp'],
  },
  fix: {
    network: ['switch-cable-loop', 'the network to fix', 'cable-in-twice'], hosts: ['laptop', 'switch', 'printer', 'camera'],
    chips: ['ping -c 3 10.4.4.20', 'bridge link'],
    checks: ['loop-is-open', 'laptop-reaches-all', 'printer-reaches-all'],
    hintChecks: ['stp-is-on', 'laptop-port-works', 'camera-port-works', 'printer-port-works'],
    notYet: 'Not fixed yet: the loop is still there, or a host gets no reply from another one.',
    hint(ok, wrong) {
      const off = ['laptop', 'camera', 'printer'].find(host => !ok[`${host}-port-works`]);
      if (off) return `<p>The port of the ${off} does not pass frames now. The ports of the three hosts are <code>eth0</code>, <code>eth1</code> and <code>eth2</code>, and they were right. Choose <strong>Reset network</strong>, and turn off only a port of the extra cable.</p>`;
      if (ok['loop-is-open']) return '<p>The loop is gone, but a host still gets no reply from another one. Wait ten seconds, and choose <strong>Check</strong> again. If that does not help, something else changed: choose <strong>Reset network</strong>, and end only the loop.</p>';
      if (ok['stp-is-on']) return '<p>STP is on, but it has not closed a port yet. Wait ten seconds, and choose <strong>Check</strong> again.</p>';
      if (wrong < 3) return `<p>The circle is still closed: both ends of one cable are in the same switch, and both pass frames. On the switch, run this. At two ports, the name after the <code>@</code> is another port of the same switch.</p>${block('bridge link')}`;
      return '<p>The cable joins <code>eth3</code> and <code>eth4</code>. Turn off one of them, or turn on STP for the switch office.</p>';
    },
    answer: `<p>The cable joins <code>eth3</code> and <code>eth4</code>. Turn off one of them, on the switch:</p>${block('ip link set eth4 down')}<p>Or turn on STP, which closes one of them:</p>${block('ip link set office type bridge stp_state 1')}`,
    passed: 'The circle is open, so a broadcast gets to each host once.',
  },
});
