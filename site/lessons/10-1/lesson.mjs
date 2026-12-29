// Lesson 10.1, A firewall on the way. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'firewalls-1',
  name: 'Lesson 10.1',
  machine,
  right: 'C',
  example: {
    network: ['fw-on-the-way', 'the network of the example'], hosts: ['visitor', 'r1', 'web'], host: 'visitor',
    command: 'wget -qO - 10.0.2.80',
    ran: /^Welcome to the library\.\n/,
    chips: ['wget -qO - 10.0.1.1', 'nft add rule ip guard passing tcp dport 80 drop', 'wget -qO - 10.0.2.80', 'nft -a list ruleset', 'nft delete rule ip guard passing handle 4'],
  },
  fix: {
    network: ['fw-wrong-port', 'the network to fix', 'drops-the-page'], hosts: ['r1', 'visitor', 'stranger', 'web'],
    chips: ['nft -a list ruleset', 'wget -qO - 10.7.2.80', 'wget -qO - 10.7.2.80:8080'],
    checks: ['visitor-gets-the-page', 'staff-page-is-closed', 'stranger-stays-out', 'web-has-its-page', 'web-has-its-staff-page', 'list-is-there'],
    hintChecks: ['rule-drops-80', 'rule-drops-8080'],
    notYet: 'Not fixed yet: the visitor does not get the right page, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['web-has-its-page'] || !ok['web-has-its-staff-page']) return `<p>web does not give both of its pages inside any more, and at first it did. So ${RESET}, and change only the list on r1.</p>`;
      if (!ok['list-is-there']) return `<p>r1 has no list <em>transit</em> in a table <em>shield</em> any more. So ${RESET}, and take away only one rule.</p>`;
      if (!ok['stranger-stays-out']) return `<p>The stranger gets in now. The rule that drops everything from 10.7.1.66 was right. So ${RESET}, and take away only the other rule, by its number.</p>`;
      if (!ok['visitor-gets-the-page'] && ok['rule-drops-80']) return wrong < 3
        ? `<p>The visitor does not get the page for everybody, because a rule on r1 still drops its port. On r1, look at the list:</p>${block('nft -a list ruleset')}<p>Which rule names the port of the page for everybody?</p>`
        : '<p>The rule <em>tcp dport 80 drop</em> is the wrong one. The number after <em>handle</em> in its own line is the one to take it away with.</p>';
      if (!ok['visitor-gets-the-page']) return `<p>No rule drops only port 80 any more, but the page for everybody still does not get through. Another rule drops too much. So ${RESET}, and take away only the wrong rule.</p>`;
      if (!ok['rule-drops-8080']) return '<p>The visitor gets the page for everybody now, and the page for the staff too. No rule drops port 8080 yet. Add one to the list <em>transit</em> in the table <em>shield</em>.</p>';
      return `<p>There is a rule for port 8080, but it does not stop the visitor. It may name the wrong interface or address, or stand below a rule that accepts. So ${RESET}, and add only this for port 8080:</p>${block('nft add rule ip shield transit tcp dport 8080 drop')}`;
    },
    answer: `<p>The rule <em>tcp dport 80 drop</em> stopped the page for everybody. On r1, find its number:</p>${block('nft -a list ruleset')}<p>Take it away with this number, and add the right rule:</p>${block('nft delete rule ip shield transit handle NUMBER', 'nft add rule ip shield transit tcp dport 8080 drop')}`,
    passed: 'Visitors get their page, and the page for the staff is closed to them.',
  },
});
