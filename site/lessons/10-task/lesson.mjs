// The task of chapter 10, Write a firewall for a small server. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

// What was typed, without quotation marks, a prompt or words around it. A phone can turn two dashes into a long one.
const plain = typed => typed.replace(/["'`<>\u00ab\u00bb\u2018\u2019\u201c\u201d]/g, '').replace(/[\u2010-\u2015\u2212]{2}/g, '--').replace(/[\u2010-\u2015\u2212](?=[a-z]{2})/g, '--').replace(/[\u2010-\u2015\u2212]/g, '-')
  .replace(/[.;:!]$/, '').replace(/^[\w-]*# ?/, '').replace(/^(?:use |with )?(?:the )?(?:option )?/, '').trim();
// Whether nft, run with these words, would only check. -f takes the rest of its word, or the next word, as the name of a file.
function checks(words) {
  let found = false;
  for (let i = 0; i < words.length; i++) {
    if (words[i] === '--check') found = true;
    else if (words[i] === '--file') i++;
    else {
      // -c alone, or joined with -o and -f.
      const joined = words[i].match(/^-(c|co|oc)?(?:(f)(.*))?$/);
      if (joined?.[1]) found = true;
      if (joined?.[2] && !joined[3]) i++;
    }
  }
  return found;
}
function right(typed) {
  const text = plain(typed), command = text.match(/^(?:sudo )?(?:\S*\/)?nft (.+)$/);
  if (/^(?:-c|--check)(?:(?: or | and |, ?(?:or )?| ?[\/|] ?| )\(?(?:-c|--check)\)?)?$/.test(text)) return true;
  if (command) return checks(command[1].split(' '));
  const words = text.split(' ');
  return words.every(word => /^--?[a-z]+$/.test(word) || word.includes('/')) && checks(words);
}
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'firewalls-task',
  name: 'The chapter 10 task',
  machine,
  fix: {
    network: ['fw-task', 'the network to protect', 'only-begun'], hosts: ['server', 'admin', 'visitor', 'stranger', 'r1', 'r2'],
    chips: ['nft list ruleset', 'nft -a list ruleset', 'wget -qO - 10.7.1.80', 'wget -qO - 10.7.1.80/times.txt', 'wget -qO - 10.7.1.80:8080', 'wget -qO - 10.7.3.50', 'ping -c 1 10.7.1.80'],
    checks: ['visitor-gets-the-page', 'visitor-gets-the-timetable', 'visitor-pings-the-server', 'admin-pings-the-server', 'server-gets-a-page', 'admin-gets-the-page', 'admin-gets-the-admin-page', 'only-the-admin', 'nor-the-office',
      'test-page-is-closed', 'port-80-opens-no-door', 'no-rule-for-a-sender-port', 'stranger-gets-no-page', 'stranger-gets-no-reply', 'server-reaches-itself', 'server-has-its-pages', 'list-is-there'],
    hintChecks: ['rule-for-the-stranger'],
    word: 'Right.',
    notYet: 'Not yet: something that should get in does not, or something gets in that should not.',
    hint(ok) {
      if (!ok['server-has-its-pages']) return `<p>The program with the page for the admin does not run on the server any more. So ${RESET}, and change only the list.</p>`;
      if (!ok['list-is-there']) return `<p>The list <em>incoming</em> does not drop the rest any more. So ${RESET}, and add rules to the list that is there.</p>`;
      if (!ok['server-reaches-itself']) return `<p>The server does not reach itself any more. This rule let it. Put it back, at the top, so that no rule above it drops something:</p>${block('nft insert rule ip guard incoming iifname lo accept')}`;
      if ((!ok['stranger-gets-no-page'] || !ok['stranger-gets-no-reply']) && ok['rule-for-the-stranger']) return '<p>The stranger still gets something. A rule for this address is there, but another one above it lets the packets in. Take the rule for the stranger away, and insert it at the top.</p>';
      if (!ok['stranger-gets-no-page'] || !ok['stranger-gets-no-reply']) return '<p>The stranger gets something from the server. Add a rule that drops everything from 10.7.3.66, and put it above the ones that let everybody in.</p>';
      if (!ok['test-page-is-closed']) return '<p>The admin gets the test page at port 8000 too. A rule accepts more than the task says. Look for one without a port, or with too many.</p>';
      if (!ok['only-the-admin'] || !ok['nor-the-office']) return '<p>Not only the admin gets the page at port 8080. The rule for it has to name the admin\'s address as well as the port.</p>';
      if (!ok['port-80-opens-no-door'] || !ok['no-rule-for-a-sender-port']) return '<p>A rule lets in what comes from a port of the sender, whoever has begun, and a sender can choose that port. So the page at port 8080 and the test page are open too. Take the rule with <em>sport</em> away, and use one for the state, as in 10.3.</p>';
      if (!ok['visitor-gets-the-page'] || !ok['admin-gets-the-page']) return '<p>Not everybody gets the page at port 80 yet. Which rule lets everybody in at one port? If you have it, look for one above it that drops too much.</p>';
      if (!ok['visitor-pings-the-server'] || !ok['admin-pings-the-server']) return '<p>The page is open to everybody now. But not everybody gets a reply to a ping. The rule for pings is in 10.4, under <em>What happened</em>.</p>';
      if (!ok['admin-gets-the-admin-page']) return '<p>The admin does not get the page at port 8080 yet. Add a rule with the admin\'s address and this port. If you have it, look for one above it that drops too much.</p>';
      if (!ok['server-gets-a-page']) return '<p>Others get in now. But when the server asks the visitor for a page, the answer is dropped. Which rule lets answers in? It is in 10.3.</p>';
      return '<p>The short page arrives, and the long one stops. The line between the routers is narrow, so r1 sends the server the message <em>Frag needed</em>, and the server drops it. Which state does such a message have? The table is in 10.3.</p>';
    },
    answer: `<p>The list has its first rule already. On the server, add the others:</p>${block('nft add rule ip guard incoming ct state established,related accept', 'nft add rule ip guard incoming ip saddr 10.7.3.66 drop',
      'nft add rule ip guard incoming icmp type echo-request accept', 'nft add rule ip guard incoming tcp dport 80 accept', 'nft add rule ip guard incoming ip saddr 10.7.1.10 tcp dport 8080 accept')}<p>If you have added other rules before, choose <strong>Reset network</strong> first.</p>`,
    passed: 'The server lets in what it should, and nothing else.',
  },
  question: {
    // The option alone, both forms of it, or a whole command.
    accept: {test: right},
    replies: [
      [when(/^(?:nft )?-?(?:c|check)$|\s-check\b/), '<p><strong>Almost.</strong> An option begins with a dash, or with two when it is a whole word.</p>'],
      [when(/^(?!ping|tcpdump)(?:.*[^a-z\d-])?(?:-c|--check)(?![a-z\d-])/), '<p><strong>Almost.</strong> The right option is in there. Type it alone.</p>'],
      [when(/(?:^|\s)(?:-f|--file\b)/), '<p><strong>Not this one.</strong> It reads the file, and puts the rules in place. Look for an option that changes nothing.</p>'],
      [when(/(?:^|\s)(?:-o|--optimize)\b/), '<p><strong>Not this one.</strong> It makes a list of rules shorter. Look for the option just above it.</p>'],
      [when(/(?:^|\s)(?:-[anstj]|--(?:handle|numeric|stateless|terse|json))\b/), '<p><strong>Not this one.</strong> It changes how nft prints the rules. Look at the options for what nft reads.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the section <code>OPTIONS</code>, one group is about what nft does with the rules that it reads. Look there for an option that applies nothing.</p>',
    answer: '<p>The option is <code>-c</code>, or <code>--check</code> in full.</p>',
    right: `<p><strong>Right: <code>-c</code>,</strong> or <code>--check</code>. Run this on the server:</p>${block('nft -c -f /etc/nftables.d/new.conf')}<p>nft prints <em>new.conf:8:21-21: Error: syntax error, unexpected newline</em>. The 8 is the line, and 21 is the place in it. <em>Unexpected newline</em> means that the line ended before nft had read a whole rule: it does not know the word <em>acept</em>. The rules of the server stay as they are. To mend the file:</p>${block('sed -i s/acept/accept/ /etc/nftables.d/new.conf')}<p>Then nft finds nothing, and prints nothing. Leave the <code>-c</code> there: without it, nft would put this file in place of the rules that you wrote.</p>`,
  },
});
