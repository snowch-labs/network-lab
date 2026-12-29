// Lesson 10.2, Two rules for one host. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'firewalls-2',
  name: 'Lesson 10.2',
  machine,
  right: 'B',
  example: {
    network: ['fw-two-rules', 'the network of the example'], hosts: ['kiosk', 'web', 'pc'], host: 'kiosk',
    command: 'wget -qO - 10.0.1.80',
    ran: /^Welcome to the museum\.\n/,
    chips: ['ping -c 1 10.0.1.80', 'nft insert rule ip guard incoming ip saddr 10.0.1.66 drop', 'wget -qO - 10.0.1.80', 'nft -a list ruleset'],
  },
  fix: {
    network: ['fw-late-rule', 'the network to fix', 'office-comes-last'], hosts: ['web', 'pc', 'laptop', 'visitor', 'r1'],
    chips: ['nft -a list ruleset', 'wget -qO - 10.7.2.80:8080', 'wget -qO - 10.7.2.80'],
    checks: ['pc-gets-the-office-page', 'laptop-stays-out', 'visitor-stays-out', 'visitor-gets-the-page', 'web-has-both-pages', 'list-is-there'],
    hintChecks: ['rule-for-the-laptop', 'rule-for-the-office', 'rule-for-the-rest'],
    notYet: 'Not fixed yet: the pc does not get the page for the office, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['web-has-both-pages']) return `<p>The program with the page for the office does not run on web any more. So ${RESET}, and change only the list.</p>`;
      if (!ok['list-is-there']) return `<p>web has no list <em>entry</em> in a table <em>door</em> any more. So ${RESET}, and move only one rule.</p>`;
      if (!ok['laptop-stays-out'] && ok['rule-for-the-laptop']) return '<p>The laptop gets in now. A rule that accepts its packets stands above the one that drops the laptop. The laptop has an address of the office, so a rule for the office fits it too. The rule for the laptop has to come first.</p>';
      if (!ok['laptop-stays-out']) return `<p>The laptop gets in now, because the rule that dropped it is gone. So ${RESET}, and move only one of the other two rules.</p>`;
      if (!ok['visitor-stays-out'] && !ok['rule-for-the-rest']) return `<p>The visitor gets the page for the office now, because no rule drops port 8080 for the rest. Put it back, below the rule for the office:</p>${block('nft add rule ip door entry tcp dport 8080 drop')}`;
      if (!ok['visitor-stays-out']) return `<p>The visitor gets the page for the office now. A rule that accepts more than the office stands above the one that drops port 8080. So ${RESET}, and move only one rule.</p>`;
      if (!ok['visitor-gets-the-page']) return `<p>The visitor does not get the page for everybody any more, and at first it did. A rule drops too much. So ${RESET}, and move only one rule.</p>`;
      if (!ok['rule-for-the-office']) return `<p>No rule lets the office have port 8080 now. Put this one back, above the rule that drops the port:</p>${block('ip saddr 10.7.1.0/24 tcp dport 8080 accept')}`;
      return wrong < 3
        ? '<p>The pc still does not get the page. On web, read the list from the top with the pc\'s packet in mind: from 10.7.1.10, to port 8080. Which rule fits it first?</p>'
        : '<p>The rule <em>tcp dport 8080 drop</em> fits the pc before the rule for the office does. Take it away by its number, and add it again. Then it stands at the end.</p>';
    },
    answer: `<p>The rule that drops port 8080 stood above the one for the office. If you have changed other rules, choose <strong>Reset network</strong> first. On web, find its number:</p>${block('nft -a list ruleset')}<p>Take it away with this number, and add it again at the end:</p>${block('nft delete rule ip door entry handle NUMBER', 'nft add rule ip door entry tcp dport 8080 drop')}`,
    passed: 'The laptop, then the office, then the rest: each packet meets the right rule first.',
  },
});
