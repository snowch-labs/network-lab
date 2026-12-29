// The project "One address, three servers": its five steps (project.mjs). The text is in docs/projects/three-servers.md. The
// network and its checks are in scenarios/three-servers.
import { mountProject } from '../../project.mjs';
import { machine } from '../../lessons/machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
const lesson = (id, text = `lesson ${id.replace('-', '.')}`) => `<a href="../../lessons/${id}/">${text}</a>`;
const RESET = 'Choose <strong>Reset network</strong>.';
const AGAIN = 'Count to ten, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.';
const WEB = ['web1', 'web2', 'web3'], ALL = ['visitors', 'router', ...WEB];
const each = (name, hosts = WEB) => hosts.map(host => `${host}-${name}`);
const ROUTER = ['router-has-it-not', 'visitors-have-it-not', 'nobody-typed-on-the-router'];
const right = (hosts = WEB) => [...each('has-its-own', hosts), ...each('page-runs', hosts), ...ROUTER];
const ON_LO = [...each('has-it-on-lo'), ...each('has-no-network-on-lo')];
const BIRD = [...each('eth0-on'), ...each('runs-bird'), 'router-runs-bird', 'router-merges'];

// What was right at the start of every step, and has to stay right. undefined when it is.
function changed(ok, hosts = WEB) {
  if (!ok['router-has-it-not'] || !ok['visitors-have-it-not']) return `<p>The address 10.9.1.100 is on ${ok['router-has-it-not'] ? 'visitors' : 'the router'} now. It belongs to a server. Take it away there, and look at the name before the line where you type.</p>`;
  if (!ok['nobody-typed-on-the-router']) return `<p>On the router, somebody typed a route or a hardware address. The router has to find the server by itself. ${RESET}</p>`;
  const alone = hosts.find(host => !ok[`${host}-has-its-own`]), silent = hosts.find(host => !ok[`${host}-page-runs`]);
  if (alone) return `<p>${alone} does not have its own address any more. It needs that one too: the address of the service comes beside it. ${RESET}</p>`;
  if (silent) return `<p>The web server on ${silent} does not run any more. It was right. ${RESET}</p>`;
}
const tooMany = (ok, only, others) => {
  const host = others.find(host => !ok[`${host}-has-it-not`]);
  if (host) return `<p>${host} has the address of the service. In this step only ${only} may have it. Take it away there.</p>`;
};
const off = host => `<p>${host} has the address, but its <code>eth0</code> is off. Turn it on. If the visitors still get nothing then, choose <strong>Reset network</strong>.</p>`;
const whole = host => `<p>${host} has an address on <code>lo</code> with a whole network behind it. So it takes every address of this network for its own, also those of the other hosts. Take it away there.</p>`;
// Steps 4 and 5: what step 3 built.
const lostOnLo = ok => {
  const host = WEB.find(host => !ok[`${host}-has-it-on-lo`] || !ok[`${host}-has-no-network-on-lo`]);
  if (host) return `<p>${host} does not have just 10.9.1.100/32 on <code>lo</code> any more. It was right. ${RESET}</p>`;
};

// What comes before each step: the learner's work on the steps before it, and what changed when each began.
const TO_2 = ['done-1', 'begin-2'], TO_3 = [...TO_2, 'done-2', 'begin-3'], TO_4 = [...TO_3, 'done-3'], TO_5 = [...TO_4, 'done-4', 'begin-5'];

mountProject({
  id: 'rebuild-4-project',
  name: 'The project One address, three servers',
  machine,
  scenario: 'three-servers',
  steps: [
    {
      start: [],
      hosts: ALL, chips: ['curl -K /etc/visitors'],
      // The address may have been on another server before, and the router would keep that server's hardware address for a minute.
      first: ['router-asks-again'],
      checks: [...right(), 'web1-has-the-address', 'web2-has-it-not', 'web3-has-it-not', 'web1-has-no-network-on-lo', 'web1-sends-every-page'], hintChecks: ['web1-eth0-on'],
      hint(ok) {
        const other = changed(ok) ?? tooMany(ok, 'web1', ['web2', 'web3']);
        if (other) return other;
        if (!ok['web1-has-the-address']) return '<p>web1 does not have 10.9.1.100 yet. So nobody answers when the router asks for it.</p>';
        if (!ok['web1-eth0-on']) return off('web1');
        if (!ok['web1-has-no-network-on-lo']) return whole('web1');
        return `<p>web1 has the address now. But not every visitor gets its page. ${AGAIN}</p>`;
      },
      passed: '<p><strong>Step 1 is done.</strong> MetalLB does this in its layer 2 mode: one machine answers ARP for the address of the service, and gets all the visitors.</p>',
      answer: `<p>On web1:</p>${block('ip addr add 10.9.1.100/24 dev eth0')}`,
    },
    {
      begin: 'begin-2', start: TO_2,
      hosts: ['visitors', 'router', 'web2', 'web3'], chips: ['curl -K /etc/visitors', 'ip neigh show dev eth0'],
      checks: [...right(['web2', 'web3']), 'web2-has-the-address', 'web3-has-it-not', 'web2-has-no-network-on-lo', 'web2-sends-every-page', 'router-heard-it'], hintChecks: ['web2-eth0-on', 'router-knows-web2'],
      hint(ok, wrong) {
        const other = changed(ok, ['web2', 'web3']) ?? tooMany(ok, 'web2', ['web3']);
        if (other) return other;
        if (!ok['web2-has-the-address']) return '<p>web2 does not have 10.9.1.100 yet. Give it the address first, and announce it then.</p>';
        if (!ok['web2-eth0-on']) return off('web2');
        if (!ok['web2-has-no-network-on-lo']) return whole('web2');
        if (ok['web2-sends-every-page']) return '<p>The visitors get the page of web2. But the router did not learn it from web2: it lost its old entry, and had to ask. With a real service there are often routers that you cannot change. Announce the address from web2 now.</p>';
        if (ok['router-knows-web2']) return `<p>The router has web2's hardware address for 10.9.1.100 now, but a visitor still gets no page. ${AGAIN}</p>`;
        return wrong < 3
          ? '<p>web2 has the address, and the visitors do not get its page. Which hardware address does the router have for 10.9.1.100? Compare it with web2\'s.</p>'
          : '<p>The router still has the hardware address of another server for 10.9.1.100. On web2, announce the address: the command is in the text of this step. The interface is <code>eth0</code>.</p>';
      },
      passed: `<p><strong>Step 2 is done.</strong> MetalLB does this by itself: when a machine stops, another one takes the address, and sends such messages. In ${lesson('21-4')}, VRRP did the same for a gateway.</p>`,
      answer: `<p>On web2:</p>${block('ip addr add 10.9.1.100/24 dev eth0\narping -U -c 3 -I eth0 10.9.1.100')}`,
    },
    {
      begin: 'begin-3', start: TO_3,
      hosts: ALL, chips: ['birdc show protocols', 'ip route'],
      first: ['router-has-three-ways'], also: ok => ok['router-has-three-ways'], checks: [...right(), ...ON_LO, 'every-visitor-gets-a-page'], hintChecks: [...BIRD, 'router-has-three-sessions'],
      hint(ok, wrong) {
        const other = changed(ok), find = name => WEB.find(host => !ok[`${host}-${name}`]);
        const network = find('has-no-network-on-lo'), missing = find('has-it-on-lo'), dark = find('eth0-on'), idle = find('runs-bird');
        if (other) return other;
        if (network) return `<p>${network} has an address on <code>lo</code> with a whole network behind it. So it takes every address of this network for its own, also the router's. Take it away there. The address of the service needs /32 on <code>lo</code>.</p>`;
        if (missing) return `<p>${missing} does not have 10.9.1.100/32 on <code>lo</code> yet. BIRD looks for the address only there.</p>`;
        if (dark) return `<p>The <code>eth0</code> of ${dark} is off. It was on. ${RESET}</p>`;
        if (idle) return `<p>BIRD does not run on ${idle} yet. Start it there:</p>${block('bird')}`;
        if (!ok['router-runs-bird']) return `<p>BIRD does not run on the router any more. Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>.</p>`;
        if (!ok['router-has-three-sessions']) return `<p>Each server has the address, and BIRD runs on it. But the router has not heard from all three yet. ${AGAIN}</p>`;
        if (!ok['router-merges']) return wrong < 3
          ? '<p>The router knows a way through each of the three servers, but it uses only one of them. BIRD does that when nobody tells it otherwise.</p>'
          : '<p>At the start, the file <code>/etc/bird/ways.conf</code> on the router said <em>off</em>. The word has to be <em>on</em>, in small letters.</p>';
        if (!ok['router-has-three-ways']) return `<p>The file on the router is right now. But BIRD reads a file only when you tell it to. On the router:</p>${block('birdc configure')}<p>If you have done that, count to ten, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>`;
        return `<p>The router has all three ways, but a visitor gets no page. ${AGAIN}</p>`;
      },
      passed: `<p><strong>Step 3 is done.</strong> This is MetalLB's BGP mode. The router does not ask for 10.9.1.100 with ARP any more: its new route is for this one address, and the longest prefix wins (${lesson('6-1')}).</p>`,
      answer: `<p>On each of the three servers:</p>${block('ip addr add 10.9.1.100/32 dev lo\nbird')}<p>On the router:</p>${block('sed -i s/off/on/ /etc/bird/ways.conf\nbirdc configure')}`,
    },
    {
      start: TO_4,
      hosts: ALL, chips: ['curl -K /etc/visitors', 'ip route'],
      first: ['router-has-two-ways'], checks: [...right(), ...ON_LO, 'every-visitor-gets-a-page'], hintChecks: BIRD,
      also: ok => ok['router-has-two-ways'] && WEB.filter(host => !ok[`${host}-eth0-on`]).length === 1,
      hint(ok) {
        const other = changed(ok) ?? lostOnLo(ok), idle = WEB.find(host => !ok[`${host}-runs-bird`]), dark = WEB.filter(host => !ok[`${host}-eth0-on`]);
        if (other) return other;
        if (idle) return `<p>BIRD does not run on ${idle} any more. A server that ends BIRD says goodbye to the router, so no visitor is lost. That is right for a repair that is planned. Here the server has to stop without a word: start BIRD again, and turn <code>eth0</code> off.</p>`;
        if (!ok['router-runs-bird'] || !ok['router-merges']) return `<p>BIRD on the router does not run, or uses one way only. It was right. ${RESET}</p>`;
        if (!dark.length) return '<p>All three servers are on. Turn <code>eth0</code> of one of them off, look at what the visitors get, and leave it off.</p>';
        if (dark.length > 1) return '<p>More than one server is off. Turn <code>eth0</code> on again on all but one.</p>';
        return '<p>One server is off, but the router does not use exactly the two others yet. Count to forty, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      },
      question: {
        accept: /^b$/,
        replies: [
          [/^a$/, '<p><strong>Not this one.</strong> In step 2, all the visitors went to one server. Here the router shares them out between three, and two of these still work.</p>'],
          [/^c$/, '<p><strong>Not this one.</strong> That is right for this step. But in step 2 only one server had the address. How many visitors went to it?</p>'],
        ],
        other: '<p><strong>Not this one.</strong> Somebody has to notice first. Until then, the router still sends packets to the server that is off. Let the visitors ask again, right after you turn it off.</p>',
        answer: '<p>All of them in step 2, and only some of them in this step. In step 2, one server had all the visitors. Here each of the three has a part of them.</p>',
        right: '<p><strong>Right.</strong> With ARP, one server has all the visitors. With BGP, only those of the server that stopped get nothing.</p>',
      },
      passed: '<p><strong>Step 4 is done.</strong> With ARP, all the visitors wait until another server takes over. With BGP, only those of one server wait, until the router notices.</p><p>BGP has a price too. When the list of ways gets shorter, the router chooses again, also for visitors whose server is healthy. Some of them get another server, and it knows nothing of their open connections. So these break. MetalLB\'s own documentation warns of this.</p>',
      answer: `<p>On one server, such as web3:</p>${block('ip link set eth0 down')}`,
    },
    {
      begin: 'begin-5', start: TO_5,
      hosts: ALL, chips: ['curl -K /etc/company', 'man ip-sysctl'],
      first: ['router-has-three-ways'], also: ok => ok['router-has-three-ways'], checks: [...right(), ...ON_LO, 'every-visitor-gets-a-page', 'company-gets-two-servers'], hintChecks: [...BIRD, 'router-setting-changed'],
      hint(ok, wrong) {
        const other = changed(ok) ?? lostOnLo(ok), dark = WEB.find(host => !ok[`${host}-eth0-on`]), idle = [...WEB, 'router'].find(host => !ok[`${host}-runs-bird`]);
        if (other) return other;
        if (dark) return `<p>The <code>eth0</code> of ${dark} is off. Turn it on.</p>`;
        if (idle) return `<p>BIRD does not run on ${idle === 'router' ? 'the router' : idle}. Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, choose <strong>Reset network</strong>.</p>`;
        if (!ok['router-has-three-ways'] || !ok['every-visitor-gets-a-page']) return `<p>The router does not have a way through all three servers any more, or a visitor gets no page. ${AGAIN}</p>`;
        if (ok['router-setting-changed']) return '<p>You found the setting, and it is not 0 any more. But the router still sends the whole company to one server. In which layer are the ports? Look at the list of values again.</p>';
        return wrong < 3
          ? '<p>The router still chooses by the addresses only. The setting has <em>multipath</em> and <em>policy</em> in its name. Change it on the router, because the router chooses.</p>'
          : '<p>The setting is <code>net.ipv4.fib_multipath_hash_policy</code>. On the router it is 0 now, which stands for layer 3.</p>';
      },
      passed: '<p><strong>Step 5 is done.</strong> Now the router chooses a server for each connection, and not for each address. All the packets of one connection still go to the same server.</p>',
      answer: `<p>On the router:</p>${block('sysctl -w net.ipv4.fib_multipath_hash_policy=1')}`,
    },
  ],
});
