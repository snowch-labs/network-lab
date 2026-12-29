// The task of chapter 24, Join two sites with WireGuard. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

// What was typed, in small letters, without quotation marks, a prompt or words around it. A phone can turn a dash into a long one.
const plain = typed => typed.replace(/[[\]"'`<>\u00ab\u00bb\u2018\u2019\u201c\u201d]/g, '').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[.;:!]$/, '').replace(/^[\w-]*# ?/, '')
  .replace(/^(?:use |the )?(?:word )?(?:is )?/i, '').replace(/\s+/g, ' ').trim().toLowerCase();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'tunnels-task',
  name: 'The chapter 24 task',
  machine,
  fix: {
    network: ['tun-task', 'the network to finish', 'one-end-only'], hosts: ['r2', 'pc', 'isp', 'r1', 'server'],
    chips: ['wg show', 'ip link', 'ip route', 'wg set wg0 peer lJ6xK869rVLW70Elc6ng/6UMM+AqrHjuhkMcKQtbcX0= ', 'wget -qO - 10.7.1.80'],
    checks: ['pc-gets-the-page', 'goes-through-wireguard', 'only-the-hill', 'provider-is-as-it-was', 'r1-is-as-it-was'],
    hintChecks: ['file-has-its-key', 'r2-has-an-interface', 'r2-has-its-key', 'r2-knows-r1', 'r2-knows-the-way', 'hill-is-allowed', 'r2-interface-is-on', 'r2-has-the-route'],
    word: 'Right.',
    notYet: 'Not yet: the tunnel is not ready, or something changed that was right.',
    hint(ok) {
      if (!ok['provider-is-as-it-was'] || !ok['r1-is-as-it-was']) return '<p>Something on isp or r1 is not as it was, and it was ready. Choose <strong>Reset network</strong>, and change only r2.</p>';
      if (!ok['file-has-its-key']) return '<p>The file on r2 has another key now, or is gone, and the hill does not know the new one. Choose <strong>Reset network</strong>, and make no new key.</p>';
      if (!ok['r2-has-an-interface']) return '<p>r2 has no WireGuard interface yet. Which command of 24.2 makes one?</p>';
      if (!ok['r2-has-its-key']) return '<p>r2\'s interface does not have its private key yet, or there are two interfaces. The option <em>private-key</em> takes the name of the file.</p>';
      if (!ok['r2-knows-r1']) return '<p>r2 has no peer yet, or not only the right one. <em>wg show</em> lists the peers, and the key of r1 stands in part 1. If a wrong one is there, delete the interface with <em>ip link del</em> and its name, and begin again.</p>';
      if (!ok['only-the-hill']) return '<p>The peer may have addresses that are not on the hill. The list <em>allowed-ips</em> needs only the hill\'s network.</p>';
      if (!ok['hill-is-allowed']) return '<p>The peer has no list with the hill\'s network yet. Give it one with <em>allowed-ips</em>.</p>';
      if (!ok['r2-knows-the-way']) return '<p>r2 knows the peer\'s key, but not the right place to send to. The <em>endpoint</em> is the address and the port of r1, with a colon between them.</p>';
      if (!ok['r2-interface-is-on']) return '<p>The tunnel has all it needs, but its interface is off.</p>';
      if (!ok['r2-has-the-route']) return '<p>The tunnel is ready, but r2 does not send the packets for the hill into it. Which command sends a network into an interface?</p>';
      return '<p>Everything is in place, but the page does not come. The first packet has to wait for the handshake, so choose <strong>Check</strong> again in ten seconds. If that does not help, choose <strong>Reset network</strong>, and make only the tunnel.</p>';
    },
    answer: '<p>On r2:</p><pre class="code-block code-form">ip link add wg0 type wireguard</pre><pre class="code-block code-form">wg set wg0 private-key /etc/wireguard/private.key</pre><pre class="code-block code-form">wg set wg0 peer lJ6xK869rVLW70Elc6ng/6UMM+AqrHjuhkMcKQtbcX0= endpoint 203.0.113.7:51820 allowed-ips 10.7.1.0/24</pre><pre class="code-block code-form">ip link set wg0 up</pre><pre class="code-block code-form">ip route add 10.7.1.0/24 dev wg0</pre><p>If a command says <em>File exists</em>, you have done that step already.</p>',
    passed: 'The two farms have one private network.',
  },
  question: {
    // The word alone, with a number, the form for a file, or a whole command with it.
    accept: when(/^(?:(?:sudo )?(?:\S*\/)?wg set \S.* )?persistent-?keepalive(?![\w-]).*$/),
    replies: [
      [when(/^(?:persistent[ _]?)?keep-?alive\b|^persistent\b/), '<p><strong>Almost.</strong> The word has two parts, joined by a dash.</p>'],
      [when(/\bendpoint\b/), '<p><strong>Not this one.</strong> It says where r1 is, and r2 knows that already.</p>'],
      [when(/\b(?:listen-port|allowed-ips|preshared-key|private-key|fwmark|remove|peer)\b/), '<p><strong>Not this one.</strong> It is a setting of <em>wg set</em>, but it sends nothing by itself.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the manual page, look at the command <code>set</code>. One of the settings of a peer takes a number of seconds.</p>',
    answer: '<p>The word is <code>persistent-keepalive</code>.</p>',
    right: '<p><strong>Right: <code>persistent-keepalive</code>.</strong> When part 1 is done, run this on r2. If your interface has another name, write that one:</p><pre class="code-block code-form">wg set wg0 peer lJ6xK869rVLW70Elc6ng/6UMM+AqrHjuhkMcKQtbcX0= persistent-keepalive 25</pre><p><em>wg show</em> then has one line more: <em>persistent keepalive: every 25 seconds</em>. Only the side behind the translation needs it.</p>',
  },
});
