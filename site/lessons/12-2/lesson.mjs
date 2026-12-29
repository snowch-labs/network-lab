// Lesson 12.2, Who is listening? The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'ports-udp-2',
  name: 'Lesson 12.2',
  machine,
  right: 'C',
  example: {
    network: ['ports-one-address', 'the network of the example'], hosts: ['ns', 'pc'], host: 'ns',
    command: 'dig +short @127.0.0.1 www.shop.test',
    ran: /^;; communications error to 127\.0\.0\.1#53: connection refused\n/,
    chips: ['dig +short @10.0.1.53 www.shop.test', 'ss -lunp', 'ss -ltn', 'wget -qO - 127.0.0.1'],
  },
  fix: {
    network: ['ports-only-itself', 'the network to fix', 'only-itself'], hosts: ['ns', 'pc', 'web'],
    chips: ['ss -lunp', 'cat /etc/dnsmasq.d/office.conf', 'pkill dnsmasq', 'dnsmasq', 'dig +short @10.7.1.53 www.office.test', 'dig +short @127.0.0.1 www.office.test'],
    checks: ['pc-gets-the-address', 'ns-gets-the-address', 'dnsmasq-runs', 'file-has-the-name'],
    hintChecks: ['file-has-the-office', 'file-has-itself'],
    notYet: 'Not fixed yet: the pc or ns itself does not get the address of www.office.test.',
    hint(ok, wrong) {
      if (!ok['file-has-the-name']) return `<p>The file has no address for www.office.test any more, and at first it had. So ${RESET}, and change only the line with <em>listen-address</em>.</p>`;
      if (!ok['dnsmasq-runs']) return `<p>The name server does not run on ns. Start it:</p>${block('dnsmasq')}<p>If it does not start, it says why: often the file has an address that ns does not have.</p>`;
      if (ok['file-has-the-office'] && ok['file-has-itself']) return `<p>The file is right now, but the program still has the old settings. Stop it, and start it again:</p>${block('pkill dnsmasq', 'dnsmasq')}`;
      if (ok['pc-gets-the-address'] && !ok['ns-gets-the-address']) return '<p>The pc gets the address now, and ns itself does not. It asks at 127.0.0.1, and nobody listens there any more, as in the example. The line can have two addresses.</p>';
      if (!ok['file-has-the-office']) return wrong < 3
        ? '<p>On ns, look at the first address in the line of <em>dnsmasq</em> that ss prints. The pc asks at 10.7.1.53. Does anybody listen there?</p>'
        : '<p>The program listens only at 127.0.0.1, so nobody but ns can ask. The line with <em>listen-address</em> needs the address of ns in the office as well: 127.0.0.1, a comma, and 10.7.1.53.</p>';
      return '<p>The file has the address in the office, and 127.0.0.1 is missing there. It needs both, with a comma between them. Then stop the program, and start it again.</p>';
    },
    answer: `<p>The program listened only at 127.0.0.1, where no other host can reach it. If you have changed the file already, ${RESET} first. On ns:</p>${block('sed -i s/127.0.0.1/127.0.0.1,10.7.1.53/ /etc/dnsmasq.d/office.conf', 'pkill dnsmasq', 'dnsmasq')}`,
    passed: 'The office can ask the name server now, and ns still can too.',
  },
});
