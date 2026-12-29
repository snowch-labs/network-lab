// Lesson 9.3, A visitor asks for the office's web page. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
const RESET = 'choose <strong>Reset network</strong>';
const EMPTY = block('nft flush chain ip nat prerouting');

mountLesson({
  id: 'nat-3',
  name: 'Lesson 9.3',
  machine,
  right: 'A',
  example: {
    network: ['nat-visitor', 'the network of the example'], hosts: ['visitor', 'r1', 'web'], host: 'visitor',
    command: 'wget -qO - 203.0.113.2',
    ran: /^wget: can't connect to remote host \(203\.0\.113\.2\): Connection refused/,
    chips: ['nft add rule ip nat prerouting iifname eth1 tcp dport 80 dnat to 10.0.1.80', 'wget -qO - 203.0.113.2', 'tcpdump -n -q -i any -c 4 tcp', 'nft list ruleset'],
  },
  fix: {
    network: ['nat-wrong-page', 'the network to fix', 'forward-to-printer'], hosts: ['visitor', 'r1', 'web', 'printer'],
    chips: ['wget -qO - 203.0.113.7:8080', 'nft list ruleset', 'nft flush chain ip nat prerouting'],
    checks: ['visitor-gets-the-page', 'only-visitors-forwarded', 'web-has-its-page', 'printer-has-its-page', 'still-shares-address'],
    hintChecks: ['visitor-gets-the-printer', 'list-is-there', 'a-rule-names-web', 'rule-is-for-8080', 'rule-names-port-80'],
    notYet: 'Not fixed yet: the visitor does not get web\'s page, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['web-has-its-page'] || !ok['printer-has-its-page']) return `<p>web or the printer does not give its page in the office any more, and both did. So ${RESET}, and change only the list <em>prerouting</em> on r1.</p>`;
      if (!ok['list-is-there']) return `<p>r1 has no list <em>prerouting</em> in the table <em>nat</em> any more. So ${RESET}. Then empty the list, and leave the table where it is.</p>`;
      if (!ok['still-shares-address']) return `<p>The list <em>postrouting</em> on r1 changed, and it was right: it translates what goes out. So ${RESET}, and change only the list <em>prerouting</em>.</p>`;
      if (ok['visitor-gets-the-page']) return `<p>The visitor gets web's page now. But the rule fits more than visitors: what the office itself sends to this port of any server goes to web too. Empty the list <em>prerouting</em>, and add the rule again, with the interface where visitors come in.</p>${EMPTY}`;
      if (ok['visitor-gets-the-printer'] && ok['a-rule-names-web']) return `<p>There is a rule for web now, but the one for the printer still stands above it. r1 takes the first rule that fits. Empty the list <em>prerouting</em>, and add only the rule for web:</p>${EMPTY}`;
      if (ok['visitor-gets-the-printer']) {
        return wrong < 3
          ? `<p>The visitor still gets the printer's page. On r1, read the address after <em>dnat to</em>. Which host in the picture has it?</p>${block('nft list ruleset')}`
          : '<p>The rule sends visitors to 10.7.1.30, the printer. web has 10.7.1.80, and its page is at port 80. Empty the list <em>prerouting</em>, and add the rule with web\'s address.</p>';
      }
      if (!ok['a-rule-names-web']) return '<p>No rule sends visitors to web now. Add one to the list <em>prerouting</em>, for the port where they ask, with the address of web and its port.</p>';
      if (!ok['rule-is-for-8080']) return `<p>The rule names web, but it is not for port 8080, where the visitors ask. That number stands after <em>dport</em>. Empty the list <em>prerouting</em>, and add the rule again:</p>${EMPTY}`;
      if (!ok['rule-names-port-80']) return `<p>The rule sends port 8080 to web, but not to the port where web's page is, port 80. Empty the list <em>prerouting</em>, and write this port at the end of the rule, after a colon:</p>${EMPTY}`;
      if (!ok['only-visitors-forwarded']) return `<p>There is a rule for web, but it does not name the interface where the visitors come in. On r1, the routes show which one is on the internet's network, 203.0.113.0/24. Empty the list <em>prerouting</em>, and add the rule again.</p>${EMPTY}`;
      return `<p>The rule for web is there, but an earlier one in the list may fit first. Empty the list <em>prerouting</em>, and add only the right rule. If that does not help, ${RESET}.</p>${EMPTY}`;
    },
    answer: `<p>The rule sent visitors to 10.7.1.30, the printer. web has 10.7.1.80. On r1:</p>${EMPTY}${block('nft add rule ip nat prerouting iifname eth1 tcp dport 8080 dnat to 10.7.1.80:80')}`,
    passed: 'Visitors get web\'s page, and the printer is private again.',
  },
});
