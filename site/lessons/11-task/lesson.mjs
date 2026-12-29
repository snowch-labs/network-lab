// The task of chapter 11, Give two offices IPv6. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const RESET = 'choose <strong>Reset network</strong>';

// What was typed, without quotation marks, a prompt, words around it, the command, the start of the full name, or a value.
const plain = typed => typed.replace(/["'`\u2018\u2019\u201c\u201d]/g, '').replace(/[.?!]$/, '').replace(/^[\w-]*# ?/, '').replace(/^(?:it is |use )?(?:the )?(?:setting )?(?:is )?(?:called )?/, '')
  .replace(/^(?:sudo )?sysctl(?: -w)? /, '').replace(/^(?:\/proc\/sys\/)?net[.\/]ipv6[.\/]conf[.\/][\w-]+[.\/]/, '').replace(/ ?= ?-?\d+$/, '').replace(/ - integer$/, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'ipv6-task',
  name: 'The chapter 11 task',
  machine,
  fix: {
    network: ['ip6-task', 'the network to set up', 'only-ipv4'], hosts: ['r1', 'r2', 'pc-a', 'pc-b'],
    chips: ['ip -6 addr', 'ip -6 route', 'sysctl net.ipv6.conf.all.forwarding', 'ping -c 1 10.7.3.10'],
    checks: ['pc-a-has-made-an-address', 'pc-b-has-made-an-address', 'pc-a-reaches-pc-b', 'offices-reach-each-other', 'r1-has-its-office-address', 'r1-has-its-line-address', 'r2-has-its-line-address', 'r2-has-its-office-address', 'r1-forwards', 'r2-forwards', 'r1-knows-office-b', 'r2-knows-office-a', 'r1-has-no-other-address', 'r2-has-no-other-address', 'r1-announces', 'r2-announces', 'pc-a-has-nothing-by-hand', 'pc-b-has-nothing-by-hand', 'ipv4-works'],
    word: 'Right.',
    notYet: 'Not yet: the offices do not reach each other with IPv6, or something changed that was right.',
    hint(ok) {
      if (!ok['ipv4-works'] || !ok['r1-announces'] || !ok['r2-announces']) return `<p>IPv4 does not work between the offices any more, or the program that announces a network does not run. Both were right. So ${RESET}, and change only what IPv6 needs.</p>`;
      if (!ok['pc-a-has-nothing-by-hand'] || !ok['pc-b-has-nothing-by-hand']) return `<p>One of the pcs has an address that somebody typed. Take it away. The pcs make their own as soon as their router has an address in the office.</p>`;
      if (!ok['r1-has-no-other-address'] || !ok['r2-has-no-other-address']) return `<p>A router has an address that is not in the plan, or has one at the wrong interface or with a wrong number. Look at both with <em>ip -6 addr</em>, and take away what does not belong there.</p>`;
      if (!ok['r1-has-its-office-address'] || !ok['r2-has-its-office-address']) return `<p>Not both routers have their address in their own office yet. Take it from the plan, with the prefix <code>/64</code>. An address that is there with another prefix has to go first.</p>`;
      if (!ok['r1-has-its-line-address'] || !ok['r2-has-its-line-address']) return `<p>Both routers have their address in the office. On the line between them, at least one of them does not have the one from the plan yet, with its prefix <code>/64</code>.</p>`;
      if (!ok['pc-a-has-made-an-address'] || !ok['pc-b-has-made-an-address']) return `<p>The routers have all their addresses, and announce the networks. Not both pcs have made their address yet. Wait a few seconds, and choose <strong>Check</strong> again. If that does not help, ${RESET}.</p>`;
      if (!ok['r1-forwards'] || !ok['r2-forwards']) return `<p>All addresses are right. But not both routers pass IPv6 packets on. This setting is not the one for IPv4. Its name is in 11.4, under <em>What happened</em>.</p>`;
      if (!ok['r1-knows-office-b'] || !ok['r2-knows-office-a']) return `<p>Both routers pass packets on, but not both know the way to the other office. Each one needs a route to it that goes to the other router's address on the line. Take a wrong route away first, as in 6.1.</p>`;
      return `<p>Nearly all is right, but the offices do not reach each other yet. Is each route for the whole network, with <code>/64</code>? If you do not find it, ${RESET}, and begin again.</p>`;
    },
    answer: `<p>On r1:</p>
<pre class="code-block code-form">ip addr add 2001:db8:70:a::1/64 dev eth0</pre><pre class="code-block code-form">ip addr add 2001:db8:70:c::1/64 dev eth1</pre><pre class="code-block code-form">sysctl -w net.ipv6.conf.all.forwarding=1</pre><pre class="code-block code-form">ip route add 2001:db8:70:b::/64 via 2001:db8:70:c::2</pre>
<p>On r2:</p>
<pre class="code-block code-form">ip addr add 2001:db8:70:c::2/64 dev eth0</pre><pre class="code-block code-form">ip addr add 2001:db8:70:b::1/64 dev eth1</pre><pre class="code-block code-form">sysctl -w net.ipv6.conf.all.forwarding=1</pre><pre class="code-block code-form">ip route add 2001:db8:70:a::/64 via 2001:db8:70:c::1</pre>
<p>If you have changed something else before, choose <strong>Reset network</strong> first.</p>`,
    passed: "The offices reach each other with IPv6, and their pcs needed no visit.",
  },
  question: {
    // The word alone, its full name, with a value, or a whole command.
    accept: when(/(?:^|[\s.\/:(])use_tempaddr\)?(?: ?=? ?-?\d+)?$/),
    replies: [
      [when(/^idgen_(?:delay|retries)$/), `<p><strong>Not this one.</strong> It is about addresses that look random and stay as they are. Look for a setting that makes new ones from time to time.</p>`],
      [when(/^(?:addr_gen_mode|addrgenmode|stable_secret)$/), `<p><strong>Not this one.</strong> With it, Linux makes one address with a second half that looks random, and keeps it. Look for a setting that makes new ones from time to time.</p>`],
      [when(/^(?:temp_valid_lft|temp_prefered_lft|max_desync_factor|regen_max_retry)$/), `<p><strong>Almost.</strong> This one says how long such an address lasts, or how new ones are made. Look for the setting that turns them on.</p>`],
      [when(/^(?:accept_ra\w*|autoconf)$/), `<p><strong>Not this one.</strong> It is about whether the host makes itself an address from an announcement at all.</p>`],
      [when(/^(?:tempaddr|use[ _-]?temp[ _-]?addr(?:ess|esses)?|temp_?addr)$/), `<p><strong>Almost.</strong> Type it letter by letter as the manual writes it.</p>`],
    ],
    other: `<p><strong>Not this one.</strong> In the manual page, search for <em>Privacy Extensions</em>. The name of the setting stands just above.</p>`,
    answer: '<p>The setting is <code>use_tempaddr</code>.</p>',
    right: `<p><strong>Right: <code>use_tempaddr</code>.</strong> When part 1 is done, run this on pc-a:</p><pre class="code-block code-form">sysctl -w net.ipv6.conf.eth0.use_tempaddr=2</pre><p>Count to five, and look with <em>ip -6 addr</em>. The pc has a second address now, and its line says <em>temporary</em>. The 2 means that the pc uses this one when it begins a conversation. The other one stays, so that others can still find the pc.</p>`,
  },
});
