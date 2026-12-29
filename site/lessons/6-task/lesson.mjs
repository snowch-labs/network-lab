// The chapter 6 task, Five networks, few routes: a summary and an exception on r1, and a word to find in
// the manual (lesson-form.mjs). The task is done when both parts are.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;
// The third number of each network, and the router that has it.
const LANS = [[8, 'r2'], [9, 'r2'], [10, 'r2'], [11, 'r3'], [12, 'r2']];

mountTask({
  id: 'routing-tables-task',
  name: 'The chapter 6 task',
  machine,
  fix: {
    network: ['routes-task', 'the network to set up', 'no-routes'], hosts: ['r1', 'r2', 'r3', 'isp'],
    chips: ['ip route', 'ping -c 1 10.6.8.1', 'man ip-route'],
    checks: ['r1-reaches-lan8', 'r1-reaches-lan9', 'r1-reaches-lan10', 'r1-reaches-lan11', 'r1-reaches-lan12', 'lan8-goes-to-r2', 'lan9-goes-to-r2',
      'lan10-goes-to-r2', 'lan11-goes-to-r3', 'lan12-goes-to-r2', 'default-goes-to-isp', 'others-go-to-isp', 'two-routes-are-enough'],
    notYet: 'Not done yet: a network is missing, or r1 has more routes than it needs.',
    hint(ok) {
      const missing = LANS.filter(([lan, router]) => !ok[`lan${lan}-goes-to-${router}`]);
      if (!ok['default-goes-to-isp']) return `<p>r1's default route led to isp, and it does not now. Put it back, and leave it as it is:</p>${block('ip route replace default via 10.6.1.9')}`;
      if (missing.length === 1 && missing[0][0] === 11) return '<p>r1 does not send all packets for 10.6.11.0/24 to r3 yet. A summary may cover it as well. Which rule decides when two routes fit? <a href="../6-1/">Lesson 6.1</a> has it.</p>';
      if (missing.length) return `<p>r1 does not send all packets for 10.6.${missing[0][0]}.0/24 to ${missing[0][1]} yet. On r1, look at the routes. Which line fits this network with the longest prefix, and does it lead to the right router?</p>${block('ip route')}`;
      if (!ok['others-go-to-isp']) return '<p>All five networks are right, but one route covers more than it has to: packets for some networks below 10.6.8.0, or from 10.6.16.0 on, do not go to isp now. <a href="../6-4/">Lesson 6.4</a> has a table of what each prefix covers.</p>';
      if (!ok['two-routes-are-enough']) return '<p>Every network goes to the right router, but with more than two routes. Look at r2\'s third numbers: 8, 9, 10 and 12. One summary can cover them all. It may cover 11 too, because r3\'s route can have a longer prefix.</p>';
      return '<p>r1\'s routes are right now, but a ping gets no reply. Something else changed: choose <strong>Reset network</strong>, and add only the two routes on r1.</p>';
    },
    answer: `<p>A summary with <code>/21</code> covers eight networks, from 10.6.8.0 to 10.6.15.0. r3's network is the exception, with a longer prefix. On r1:</p>${block('ip route add 10.6.8.0/21 via 10.6.2.2\nip route add 10.6.11.0/24 via 10.6.3.3')}`,
    word: 'Right.',
    passed: `One summary and one exception lead to five networks. The summary also covers 10.6.14.0/24, which nobody has. To see where a packet for it goes, run this on isp:<pre class="code-block code-form">traceroute -n -q 1 -w 1 -m 6 10.6.14.1</pre>`,
  },
  question: {
    // The word alone, with the network after it, or in the whole command. Quotation marks and a full stop do not matter.
    accept: /^["'\u2018\u2019\u201c\u201d]?(?:(?:(?:ip )?(?:route|r) )?(?:add|replace) |type )?blackhole(?: (?:network|default|[\d.]+(?:\/\d+)?))?["'\u2018\u2019\u201c\u201d]?\.?["'\u2018\u2019\u201c\u201d]?$/,
    replies: [
      [/\bblack[ _-]hole\b/, '<p><strong>Almost.</strong> Write it as one word.</p>'],
      [/\bblackhole\b/, '<p><strong>Almost.</strong> The right word is in there. Type it alone.</p>'],
      [/\b(?:unreachable|prohibit)\b/, '<p><strong>Not this one.</strong> It drops the packets too, but it sends the sender a message. Look for the type that drops them silently.</p>'],
      [/\bthrow\b/, '<p><strong>Not this one.</strong> It ends the search in one list of routes, as if no route was found. Look for the type that drops packets silently.</p>'],
      [/\b(?:unicast|local|broadcast|multicast|anycast|nat)\b/, '<p><strong>Not this one.</strong> It does not drop packets. Read what the manual says about each type of route.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the manual, look for the list of route types. One of them drops packets silently.</p>',
    answer: '<p>The word is <code>blackhole</code>.</p>',
    right: '<p><strong>Right: blackhole.</strong> When part 1 is done, add the route on r2. Then run this on isp:</p><pre class="code-block code-form">traceroute -n -q 1 -w 1 -m 6 10.6.14.1</pre><p>The loop is gone. r2\'s own networks still work, because their prefixes are longer. Routers that give out a summary often have such a route.</p>',
  },
});
