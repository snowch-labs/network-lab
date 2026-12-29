// Lesson 9.1, Can the office reach the internet?. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'nat-1',
  name: 'Lesson 9.1',
  machine,
  right: 'C',
  example: {
    network: ['nat-no-way-back', 'the network of the example'], hosts: ['pc', 'r1', 'isp', 'web'], host: 'pc',
    command: 'ping -c 1 198.51.100.80',
    ran: /^PING 198\.51\.100\.80 [^\n]*\n\n--- [^\n]*\n1 packets transmitted, 0 received, 100% packet loss/,
    chips: ['nft add rule ip nat postrouting oifname eth1 masquerade', 'ping -c 1 198.51.100.80', 'nft list ruleset', 'nft flush chain ip nat postrouting'],
  },
  fix: {
    network: ['nat-other-side', 'the network to fix', 'rule-names-the-office'], hosts: ['r1', 'pc', 'isp', 'web'],
    chips: ['ip route', 'nft list ruleset', 'nft flush chain ip nat postrouting', 'ping -c 1 198.51.100.80'],
    checks: ['pc-reaches-web', 'only-outside-changed', 'isp-knows-no-office', 'web-as-it-was'],
    hintChecks: ['list-is-there', 'a-rule-is-there', 'rule-for-outside'],
    notYet: 'Not fixed yet: the pc gets no reply from web, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['isp-knows-no-office'] || !ok['web-as-it-was']) return `<p>A route on isp or on web changed. They belong to others, and thousands of offices use the same private addresses. So ${RESET}, and change only the list on r1.</p>`;
      if (!ok['list-is-there']) return `<p>r1 has no list <em>postrouting</em> in a table <em>nat</em> any more. So ${RESET}. Then empty the list, and leave the table where it is.</p>`;
      if (ok['pc-reaches-web']) return `<p>The pc gets its reply now. But a rule still changes packets that go into the office, so nobody there sees who really sent them. Empty the list, and add only the rule for the interface to the internet:</p>${block('nft flush chain ip nat postrouting')}`;
      if (ok['rule-for-outside']) return `<p>The rule for the interface to the internet is right. Something else changed on the way: ${RESET}, and change only the list on r1.</p>`;
      if (!ok['a-rule-is-there']) return '<p>No rule in the list puts in another address now. Add the one for the interface that leads to the internet.</p>';
      return wrong < 3
        ? `<p>On r1, look at the routes:</p>${block('ip route')}<p>The line that begins with <em>default</em> names the interface that leads to the internet. Does the rule name the same one?</p>`
        : '<p>On this router the way to the internet is eth0, and eth1 leads to the office. Empty the list, and add a rule that names eth0.</p>';
    },
    answer: `<p>The line <em>default</em> on r1 names eth0, and the rule named eth1. On r1:</p>${block('nft flush chain ip nat postrouting')}${block('nft add rule ip nat postrouting oifname eth0 masquerade')}`,
    passed: 'r1 puts its own address into what leaves for the internet, and the replies find their way back.',
  },
});
