// The chapter 7 task, Find the smallest MTU on a path: a size to find and to set on the pc, and an option
// to find in the manual (lesson-form.mjs). The task is done when both parts are.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
const test = size => block(`ping -c 1 -M do -s ${size} 10.7.3.10`);
const LINKS = ['r1-links-as-they-were', 'r2-links-as-they-were', 'r3-links-as-they-were', 'server-link-as-it-was'];

mountTask({
  id: 'icmp-mtu-task',
  name: 'The chapter 7 task',
  machine,
  fix: {
    network: ['mtu-task', 'the network to set up', 'narrow-links'], hosts: ['pc', 'r1', 'r2', 'r3', 'server'],
    chips: ['ping -c 1 -M do -s 1472 10.7.3.10', 'ip link', 'man traceroute'],
    checks: ['pc-sends-what-fits', 'largest-gets-through', 'r1-links-as-they-were', 'r2-links-as-they-were', 'r3-links-as-they-were', 'server-link-as-it-was'],
    hintChecks: ['pc-is-1500', 'pc-is-1420', 'pc-is-1360', 'pc-is-1288', 'pc-not-too-large'],
    notYet: 'Not done yet: the pc\'s interface does not have the smallest MTU of the way, or another MTU changed.',
    hint(ok) {
      if (LINKS.some(key => !ok[key])) return '<p>An MTU on a router or on the server changed. This task changes only the pc. Choose <strong>Reset network</strong>, and set only the MTU of the pc\'s <code>eth0</code>.</p>';
      if (ok['pc-sends-what-fits']) return '<p>The pc\'s MTU is right now. Something else changed: choose <strong>Reset network</strong>, and change only the pc\'s MTU.</p>';
      if (ok['pc-is-1500']) return `<p>The pc's <code>eth0</code> still has an MTU of 1500. Ping the server with a packet of that size. Which MTU does the message name?</p>${test(1472)}`;
      for (const [mtu, size] of [[1420, 1392], [1360, 1332]]) {
        if (ok[`pc-is-${mtu}`]) return `<p>An MTU of ${mtu} fits the link that the message was about, but a later one is narrower. Take 28 off for the headers, and ping with that size. Which router answers now?</p>${test(size)}`;
      }
      if (ok['pc-is-1288']) return '<p>1288 is only the number of data bytes. The MTU counts the headers too, and they have 28 bytes. How big is the whole packet?</p>';
      if (!ok['pc-not-too-large']) return `<p>The pc's MTU is still larger than that of the narrowest link. Choose <strong>Reset network</strong>, and begin with this ping. Take the MTU that the message names, less 28 for the headers, and ping again, until the server replies.</p>${test(1472)}`;
      return `<p>The pc's MTU is smaller than it has to be, so the pc itself refuses larger pings. Choose <strong>Reset network</strong>, and ping again, beginning with this. The last MTU that a router's message names is the one that you need.</p>${test(1472)}`;
    },
    answer: `<p>Three routers name an MTU, one after the other: 1420, 1360 and 1316. With 1288 bytes of data, which makes 1316, the server replies. On the pc:</p>${block('ip link set eth0 mtu 1316')}`,
    word: 'Right.',
    passed: 'The narrowest link has an MTU of 1316, and the pc sends nothing larger now.',
  },
  question: {
    // The option alone, or in a whole command. Some phones make one long dash of two short ones.
    accept: /^["'\u2018\u2019\u201c\u201d]?(?:option )?(?:traceroute (?:\S+ )*)?(?:--|[\u2013\u2014])mtu(?: \S+)*["'\u2018\u2019\u201c\u201d]?\.?["'\u2018\u2019\u201c\u201d]?$/,
    replies: [
      [/(?:--|[\u2013\u2014])mtu\b/, '<p><strong>Almost.</strong> The right option is in there. Type it alone.</p>'],
      [/^["'\u2018\u2019\u201c\u201d]?(?:traceroute (?:\S+ )*)?-?mtu\b/, '<p><strong>Almost.</strong> The manual writes it with two dashes in front.</p>'],
      [/^tracepath\b/, '<p><strong>Not this one.</strong> That is another program that finds the size too. Here it is an option of traceroute.</p>'],
      [/^(?:-f|--dont-fragment|(?:--|[\u2013\u2014])?dont-fragment)$/, '<p><strong>Not this one.</strong> <strong>-F</strong> only forbids splitting, and <strong>-f</strong> sets the first line. Look for the option that finds the size.</p>'],
      [/^(?:-m|(?:--|[\u2013\u2014])?max-hops)\b/, '<p><strong>Not this one.</strong> <strong>-m</strong> sets how many routers traceroute tries at most, and <strong>-M</strong> chooses the kind of probe. Look for the option that finds the size.</p>'],
      [/^(?:packet_?len|\d+)$/, '<p><strong>Not this one.</strong> That sets the size of the probes. Look for the option that finds the size.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the manual, look for an option that finds something out along the path.</p>',
    answer: '<p>The option is <code>--mtu</code>.</p>',
    right: '<p><strong>Right: --mtu.</strong> When part 1 is done, choose <strong>Reset network</strong>, so that the pc has its 1500 again. Then run this on the pc:</p><pre class="code-block code-form">traceroute --mtu -n -q 1 -w 1 10.7.3.10</pre><p>A number after <em>F=</em> is the largest packet that gets as far as this line. It stands there each time that it gets smaller.</p>',
  },
});
