// Lesson 10.3, An office that lets nobody in. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';
const AGAIN = `Empty the list:</p>${block('nft flush chain ip door entry')}<p>Then add the rule for port 80, and one`;

mountLesson({
  id: 'firewalls-3',
  name: 'Lesson 10.3',
  machine,
  right: 'C',
  example: {
    network: ['fw-office-out', 'the network of the example'], hosts: ['pc', 'r1', 'web'], host: 'pc',
    command: 'wget -qO - 10.0.2.80',
    ran: /^wget: can't connect to remote host \(10\.0\.2\.80\): Connection timed out/,
    chips: ['tcpdump -n -i any -c 3 icmp', 'nft add rule ip guard passing ct state established,related accept', 'wget -qO - 10.0.2.80', 'ping -c 1 10.0.1.10', 'nft list ruleset'],
  },
  fix: {
    network: ['fw-no-answers', 'the network to fix', 'no-answers'], hosts: ['shop', 'supplier', 'customer'],
    chips: ['tcpdump -n -c 2 icmp', 'nft list ruleset', 'wget -qO - 10.7.1.20'],
    checks: ['shop-gets-the-prices', 'customer-gets-the-page', 'customer-stays-out', 'supplier-stays-out', 'port-80-opens-no-door', 'supplier-has-its-page', 'list-is-there', 'rule-for-answers', 'no-rule-for-the-supplier'],
    notYet: 'Not fixed yet: the shop does not get the prices, or its list lets in more than answers and customers.',
    hint(ok, wrong) {
      if (!ok['supplier-has-its-page']) return `<p>The supplier does not give its page to the customer any more, and at first it did. So ${RESET}, and change only the list on the shop.</p>`;
      if (!ok['list-is-there']) return `<p>The shop does not drop the rest any more. So ${RESET}, and add one rule to the list.</p>`;
      if (!ok['customer-stays-out']) return `<p>The customer gets the page for the staff now. A rule accepts too much: the state <em>new</em>, for example, fits everybody who begins. ${AGAIN} only for answers.</p>`;
      if (!ok['supplier-stays-out']) return `<p>The supplier gets the page for the staff now. A rule that names its address lets in everything that it sends, not only answers. ${AGAIN} for the state.</p>`;
      if (!ok['port-80-opens-no-door']) return `<p>The prices come in, but so does everybody who sends from port 80, and a sender can choose that port. ${AGAIN} for the state.</p>`;
      if (!ok['customer-gets-the-page']) return `<p>The customer does not get the shop's page any more. The rule for port 80 was right. Add it again:</p>${block('nft add rule ip door entry tcp dport 80 accept')}`;
      if (!ok['no-rule-for-the-supplier']) return `<p>A rule in the list names the supplier, or the port that packets come from, and does not ask who has begun. The supplier could begin a conversation too, and get the page for the staff. ${AGAIN} for the state.</p>`;
      if (ok['shop-gets-the-prices']) return `<p>The prices come in, but no rule asks for the state of the conversation. So something gets in that nobody asked for. ${AGAIN} for the state.</p>`;
      if (ok['rule-for-answers']) return `<p>A rule for the state is there, but the answers do not get in. It names something more, which they do not have, or a rule above it drops them. ${AGAIN} for the state.</p>`;
      return wrong < 3
        ? '<p>tcpdump shows that the reply comes back to the shop. The list has a rule for port 80, but an answer to the shop goes to another port. What do all answers have in common, and how does a rule ask for it?</p>'
        : '<p>The table is <em>door</em>, and the list is <em>entry</em>. The rule asks for the state <em>established,related</em>, as in the example.</p>';
    },
    answer: `<p>The replies come back to the shop, and its list has no rule for them. On the shop:</p>${block('nft add rule ip door entry ct state established,related accept')}`,
    passed: 'The shop hears the answers that it asked for, and still nobody else gets in.',
  },
});
