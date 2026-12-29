// Lesson 11.7, Can a visitor reach the pc?. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'ipv6-7',
  name: 'Lesson 11.7',
  machine,
  right: 'C',
  example: {
    network: ['ip6-open-office', 'the network of the example'], hosts: ['visitor', 'r1', 'pc'], host: 'visitor',
    command: 'wget -qO - [2001:db8:0:1::10]',
    ran: /^Lunch list, for the office only\.\n/,
    chips: ['nft add rule inet guard passing iifname eth1 ct state new drop', 'wget -qO - [2001:db8:0:1::10]', 'wget -qO - [2001:db8:0:9::50]', 'nft list ruleset'],
  },
  fix: {
    network: ['ip6-no-neighbours', 'the network to fix', 'drops-too-much'], hosts: ['pc', 'server', 'visitor', 'r1'],
    chips: ['wget -qO - [2001:db8:7:1::80]', 'ip -6 neigh', 'nft -a list ruleset', 'ping -c 1 2001:db8:7:1::80'],
    checks: ['server-finds-the-pc', 'pc-gets-the-page', 'r1-finds-the-server', 'visitor-gets-the-page', 'no-reply-to-pings', 'visitor-gets-no-reply', 'no-reply-with-ipv4', 'ipv4-page-works', 'list-is-there'],
    hintChecks: ['drops-all-icmpv6', 'drops-pings'],
    notYet: "Not fixed yet: somebody does not get the page, or the server answers a ping.",
    hint(ok, wrong) {
      if (!ok['list-is-there']) return `<p>The server has no list <em>entry</em> in a table <em>door</em> any more. So ${RESET}, and take away only one rule.</p>`;
      if (!ok['ipv4-page-works']) return `<p>The page does not come with IPv4 any more, and at first it did. So ${RESET}, and change only one rule.</p>`;
      if (!ok['no-reply-with-ipv4']) return `<p>The server answers pings with IPv4 now. The first rule was right. Add it again:</p><pre class="code-block code-form">nft add rule inet door entry icmp type echo-request drop</pre>`;
      if (ok['drops-all-icmpv6'] && ok['pc-gets-the-page']) return `<p>The pc gets the page now. But a rule still drops messages that the server needs: when it asks for a hardware address itself, it never hears the answer. Take the rule away that drops every ICMP message of IPv6.</p>`;
      if (ok['drops-all-icmpv6'] && wrong < 3) return `<p>On the pc, the line for the server ends in <em>FAILED</em>: the pc asks for its hardware address, and gets no answer. Which kind of message is this question, and which rule of the server drops it?</p>`;
      if (ok['drops-all-icmpv6']) return `<p>The rule <em>meta l4proto ipv6-icmp drop</em> drops every ICMP message of IPv6, also the questions of the neighbours. Take it away by its number. In its place comes one that names only pings, as the first rule does for IPv4.</p>`;
      if (!ok['drops-pings'] && !ok['no-reply-to-pings'] && ok['pc-gets-the-page'] && ok['visitor-gets-the-page']) return `<p>The page comes now. But the server answers pings with IPv6 too. Add a rule for them. The words for it are in the table of this lesson, under <em>What happened</em>.</p>`;
      return `<p>No rule drops all ICMP messages any more, but something else is not right. A rule drops too much, or one that accepts pings stands above the one that drops them. So ${RESET}, and change only one rule.</p>`;
    },
    answer: `<p>The second rule drops every ICMP message of IPv6, also the questions of the neighbours. On the server, find its number:</p>
<pre class="code-block code-form">nft -a list ruleset</pre>
<p>Take it away with this number, and add one for pings only:</p>
<pre class="code-block code-form">nft delete rule inet door entry handle NUMBER</pre><pre class="code-block code-form">nft add rule inet door entry icmpv6 type echo-request drop</pre>`,
    passed: "The server's neighbours find it again, and pings still get no answer.",
  },
});
