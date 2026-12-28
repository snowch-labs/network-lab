// Lesson 4.1, A switch joins several hosts. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;

mountLesson({
  id: 'switches-1',
  name: 'Lesson 4.1',
  machine,
  right: 'B',
  example: {
    network: ['switch-three-hosts', 'the network of the example'], hosts: ['pc-a', 'switch', 'pc-b', 'pc-c'], host: 'pc-a', command: 'ping -c 1 10.0.1.20',
    ran: /64 bytes from 10\.0\.1\.20: icmp_seq=1 ttl=64 /,
    chips: ['ping -c 1 10.0.1.20', 'bridge link', 'ip addr'],
  },
  fix: {
    network: ['switch-wrong-one', 'the network to fix', 'printer-on-guests'], hosts: ['laptop', 'switch', 'printer', 'visitor'],
    chips: ['ping -c 1 10.4.1.20', 'bridge link'],
    checks: ['laptop-reaches-printer', 'laptop-port-on-office', 'printer-port-on-office', 'visitor-port-on-guests', 'laptop-address-unchanged', 'printer-address-unchanged'],
    hintChecks: ['printer-port-on-guests'],
    notYet: 'Not fixed yet: the laptop gets no reply from the printer, or a port is not on its switch.',
    hint(ok, wrong) {
      if (['laptop', 'printer'].some(host => !ok[`${host}-address-unchanged`])) return '<p>The laptop or the printer has other addresses than before, and theirs were right. Choose <strong>Reset network</strong>. Then change only a port of the switch.</p>';
      if (!ok['laptop-port-on-office'] || !ok['visitor-port-on-guests']) return '<p>The port of the laptop or of the visitor is not on its switch any more. Both were right. Choose <strong>Reset network</strong>, and move only the port that is on the wrong switch.</p>';
      if (ok['printer-port-on-office']) return '<p>The printer\'s port is on office now, but the laptop still gets no reply. Something else changed. Choose <strong>Reset network</strong>, and move only the printer\'s port.</p>';
      if (!ok['printer-port-on-guests']) return '<p>The printer\'s port, <code>eth1</code>, is on neither office nor guests now. Put it in office with the command in step 2.</p>';
      if (wrong < 3) return `<p>On the switch, run this. After the word <code>master</code> stands the switch of each port. Which port is not where its host belongs?</p>${block('bridge link')}`;
      return '<p>The printer\'s port is <code>eth1</code>, and it is on guests. It belongs on office. The command in step 2 moves it.</p>';
    },
    answer: `<p>The printer's port, <code>eth1</code>, is on guests and belongs on office. On the switch:</p>${block('ip link set eth1 master office')}`,
    passed: 'The printer\'s port is on office now, so the laptop\'s frames get to it.',
  },
});
