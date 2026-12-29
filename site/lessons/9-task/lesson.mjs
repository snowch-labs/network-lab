// The chapter 9 task, Connect a new office: a router without a way out and without rules, and a web server without a
// gateway. Then a word to find in the manual (lesson-form.mjs). The task is done when both parts are.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
const RESET = 'choose <strong>Reset network</strong>';
const EMPTY = block('nft flush chain ip nat prerouting');

mountTask({
  id: 'nat-task',
  name: 'The chapter 9 task',
  machine,
  fix: {
    network: ['nat-task', 'the network to set up', 'not-set-up'], hosts: ['r1', 'pc', 'web', 'visitor', 'isp'],
    chips: ['ip route', 'nft list ruleset', 'ping -c 1 198.51.100.50', 'wget -qO - 198.51.100.50', 'wget -qO - 203.0.113.2', 'nft flush chain ip nat prerouting', 'nft flush chain ip nat postrouting', 'man nft'],
    checks: ['pc-reaches-visitor', 'pc-gets-a-page', 'visitor-gets-the-page', 'only-outside-changed', 'isp-knows-no-office', 'visitor-as-it-was', 'visitor-has-its-page', 'web-has-its-page'],
    hintChecks: ['lists-are-there', 'r1-knows-the-way-out', 'rule-for-outside', 'web-knows-the-way-back', 'a-rule-names-web', 'rule-is-for-80', 'rule-names-port-8080'],
    notYet: 'Not done yet: the pc or the visitor does not get the other one\'s page, or something changed that was right.',
    hint(ok) {
      if (!ok['isp-knows-no-office'] || !ok['visitor-as-it-was'] || !ok['visitor-has-its-page']) return `<p>Something on isp or on the visitor changed. They belong to others. So ${RESET}, and change only hosts in the office.</p>`;
      if (!ok['web-has-its-page']) return `<p>web does not give its page in the office any more, and at first it did. So ${RESET}, and leave web's address and its program as they are.</p>`;
      if (!ok['lists-are-there']) return `<p>r1 has lost one of the two lists in its table <em>nat</em>. So ${RESET}. To take a rule away, empty its list, and leave the table where it is.</p>`;
      if (!ok['r1-knows-the-way-out']) return '<p>r1 has no default route through isp. Which address of isp is on the line between the two?</p>';
      if (!ok['only-outside-changed']) return `<p>A rule changes packets that go into the office too, so web would take every visitor for r1. Empty the list <em>postrouting</em>, and add only a rule for the interface that leads to isp:</p>${block('nft flush chain ip nat postrouting')}`;
      if (!ok['pc-reaches-visitor']) {
        return ok['rule-for-outside']
          ? `<p>r1 has its route and the rule for what goes out. Something else changed on the way: ${RESET}, and do the same steps once more.</p>`
          : `<p>r1 knows the way out, but no rule in <em>postrouting</em> puts in its address for packets that leave to isp. On r1, the routes show which interface that is:</p>${block('ip route')}`;
      }
      if (!ok['pc-gets-a-page']) return `<p>The pc's pings go out now, but its requests for web pages do not. A rule in the list <em>prerouting</em> fits them too, and sends them somewhere else. Empty this list, and add a rule that also names the interface where visitors come in.</p>${EMPTY}`;
      if (!ok['a-rule-names-web']) return '<p>The pc reaches the internet. For visitors there is no rule yet that sends them to web. Add one to the list <em>prerouting</em>.</p>';
      if (!ok['rule-is-for-80']) return `<p>The rule names web, but it is not for port 80. That is where wget asks when nobody names a port. Empty the list <em>prerouting</em>, and add the rule again:</p>${EMPTY}`;
      if (!ok['rule-names-port-8080']) return `<p>The rule sends port 80 to web, but not to the port where web's page is. Look at the picture. Empty the list <em>prerouting</em>, and add the rule again:</p>${EMPTY}`;
      if (!ok['web-knows-the-way-back']) return `<p>There is a right rule for visitors now. But their packets still have the visitor's address in them, and web has no route to it. Look at the routes on web. What does a host need to answer somebody outside its own network?</p>${block('ip route')}`;
      return `<p>A rule sends visitors to web, but it may name the wrong interface, or an earlier one in the list fits first. Empty the list <em>prerouting</em>, and add only the right rule. If that does not help, ${RESET}, and do the same steps once more.</p>${EMPTY}`;
    },
    answer: `<p>On r1:</p>${block('ip route add default via 203.0.113.1')}${block('nft add rule ip nat postrouting oifname eth1 masquerade')}${block('nft add rule ip nat prerouting iifname eth1 tcp dport 80 dnat to 10.7.1.80:8080')}<p>Then, on web:</p>${block('ip route add default via 10.7.1.1')}`,
    word: 'Right.',
    passed: 'The office shares one address, and visitors find its page there.',
  },
  question: {
    // The word alone, with a port behind it, or in a whole rule.
    accept: /^["'`\u2018\u2019\u201c\u201d]?(?:(?:nft )?(?:add|insert) rule .* |(?:iifname \S+ )?tcp dport \S+ )?redirect(?: to(?: ?:? ?\d+| :port(?:_spec)?)?| \[to :port_spec\](?: \[flags\])?)?["'`\u2018\u2019\u201c\u201d]?\.?["'`\u2018\u2019\u201c\u201d]?$/,
    replies: [
      [/\bredirect\b/, '<p><strong>Almost.</strong> The right word is in there. Type it alone.</p>'],
      [/\bdnat\b/, '<p><strong>Not this one.</strong> That is the word of a port forward. Look for its special form, which always takes the host\'s own address.</p>'],
      [/\b(?:snat|masquerade)\b/, '<p><strong>Not this one.</strong> It changes where a packet comes from. Look for the statement that changes where it goes.</p>'],
      [/\btproxy\b/, '<p><strong>Not this one.</strong> It hands a packet to a program and does not change it. Look for the statement that changes the port.</p>'],
      [/\b(?:fwd|dup)\b/, '<p><strong>Not this one.</strong> It sends a packet out of another interface. Look for the statement that changes the port.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> The section begins with four words that change addresses or ports. One of them is a special form of <em>dnat</em>.</p>',
    answer: '<p>The word is <code>redirect</code>.</p>',
    right: '<p><strong>Right: redirect.</strong> When part 1 is done, run this on r1:</p><pre class="code-block code-form">nft add rule ip nat prerouting iifname eth1 tcp dport 81 redirect to :8000</pre><p>And this on the visitor:</p><pre class="code-block code-form">wget -qO - 203.0.113.2:81</pre><p>The answer comes from r1 itself, although no program there waits at port 81.</p>',
  },
});
