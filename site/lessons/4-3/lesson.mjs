// Lesson 4.3, Broadcasts reach everyone. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;

mountLesson({
  id: 'switches-3',
  name: 'Lesson 4.3',
  machine,
  right: 'B',
  example: {
    network: ['switch-three-hosts', 'the network of the example', 'pc-a-asks'], hosts: ['pc-c', 'pc-b', 'pc-a', 'switch'], host: 'pc-c', command: 'tcpdump -n -c 2 arp',
    ran: /(?:ARP, Request who-has 10\.0\.1\.20 tell 10\.0\.1\.10[^]*){2}2 packets captured/,
    chips: ['tcpdump -n -c 2 arp', 'tcpdump -e -n -c 1 arp', 'bridge -d link'],
  },
  fix: {
    network: ['switch-no-questions', 'the network to fix', 'printer-port-no-broadcasts'], hosts: ['laptop', 'printer', 'camera', 'switch'],
    chips: ['ping -c 1 10.4.3.20', 'ping -c 1 10.4.3.10', 'bridge -d link'],
    // The ping comes first: when the printer asks the laptop, the laptop learns its address.
    checks: ['laptop-reaches-printer', 'laptop-asks-printer', 'camera-asks-printer', 'printer-asks-laptop', 'printer-asks-camera'],
    hintChecks: ['ports-on-switch', 'printer-port-gets-broadcasts', 'laptop-port-gets-broadcasts', 'camera-port-gets-broadcasts'],
    notYet: 'Not fixed yet: a host asks for another one, and gets no answer.',
    hint(ok, wrong) {
      if (!ok['ports-on-switch']) return '<p>One of the three ports is not on the switch any more. They were all right there. Choose <strong>Reset network</strong>, and change only a setting of a port.</p>';
      if (!ok['laptop-port-gets-broadcasts'] || !ok['camera-port-gets-broadcasts']) return '<p>The switch does not send broadcasts to the laptop or the camera now, and before it did. Choose <strong>Reset network</strong>, and change only the port that is different.</p>';
      if (ok['printer-port-gets-broadcasts']) return '<p>The setting of the printer\'s port is right now, but one of the hosts still gets no answer. Something else changed. Choose <strong>Reset network</strong>, and change only that setting.</p>';
      if (wrong >= 3) return '<p>Under <code>eth2</code>, the printer\'s port, the setting <code>bcast_flood</code> is off. So no question gets to the printer. Turn it on with the command in step 3.</p>';
      return (ok['laptop-reaches-printer']
        ? '<p>The laptop gets a reply just now, because it already knows the printer\'s hardware address. But the check asked for the printer again, and no answer came.</p>'
        : '<p>The question for the printer is a broadcast.</p>') + `<p>On the switch, run this, and compare the words under the three ports. One of them is different.</p>${block('bridge -d link')}`;
    },
    answer: `<p>The switch sends no broadcasts out of <code>eth2</code>, the printer's port. On the switch:</p>${block('bridge link set dev eth2 bcast_flood on')}`,
    passed: 'Questions get to the printer again, so everyone can find it.',
  },
});
