// Lesson 13.4, Reject in place of drop. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'tcp-connections-4',
  name: 'Lesson 13.4',
  machine,
  right: 'B',
  example: {
    network: ['tcp-reject', 'the network of the example'], hosts: ['pc', 'r1', 'web'], host: 'pc',
    command: 'wget -qO - 10.0.2.80',
    ran: /Connection refused/,
    chips: ['nft flush chain ip guard passing', 'nft add rule ip guard passing tcp dport 80 drop', 'wget -qO - 10.0.2.80', 'pkill httpd'],
  },
  fix: {
    network: ['tcp-who-says-no', 'the network to fix', 'no-rule'], hosts: ['reader', 'r1', 'r2', 'web'],
    chips: ['tcpdump -n -c 4 tcp or icmp', 'nft list ruleset', 'wget -qO - 10.7.3.80'],
    checks: ['reader-gets-the-page', 'staff-page-is-refused', 'r2-refuses-the-staff-page', 'web-has-both-pages', 'r1-is-as-it-was', 'answers-pass-r2'],
    hintChecks: ['rule-below-reject', 'r2-drops'],
    notYet: 'Not fixed yet: the reader does not get the page, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['web-has-both-pages']) return `<p>A page is missing on web, and at first both were there. Choose <strong>Reset network</strong>, and change only the list of one router.</p>`;
      if (!ok['r1-is-as-it-was']) return `<p>The list on r1 is not as it was, and it was right. Choose <strong>Reset network</strong>, and look once more at the address from which the <em>no</em> comes.</p>`;
      if (!ok['answers-pass-r2']) return `<p>The rule that lets answers through is gone on r2. Choose <strong>Reset network</strong>, and only add one rule.</p>`;
      if (ok['r2-drops']) return `<p>r2 has a rule with <em>drop</em> now. Choose <strong>Reset network</strong>, and add a rule that accepts.</p>`;
      if (!ok['staff-page-is-refused'] || !ok['r2-refuses-the-staff-page']) return `<p>Port 8080 is not refused any more. r2 lets in more than the page for everybody. Choose <strong>Reset network</strong>, and add a rule for port 80 only.</p>`;
      if (ok['rule-below-reject']) return `<p>r2 has a rule for port 80 now, but it stands below <em>reject</em>, and there it is never read. With <em>insert</em> in place of <em>add</em>, nft puts a rule at the top of the list.</p>`;
      if (wrong < 3) return `<p>In tcpdump, each <em>[S]</em> of the reader gets an answer with <em>unreachable</em>. It is not from web. From which address does it come, and which host has this address?</p>`;
      return `<p>The <em>no</em> comes from 10.7.2.2, and that is r2. Compare its list with the one on r1: r1 has a rule for port 80, and r2 has none that works.</p>`;
    },
    answer: `<p>r2 rejects port 80, because no rule above <em>reject</em> accepts it. On r2:</p><pre class="code-block code-form">nft insert rule ip shield transit tcp dport 80 accept</pre>`,
    passed: 'The reader gets the page, and port 8080 is still refused.',
  },
});
