// The project "One address, many programs" of the last part: its four steps (project.mjs). The text is in
// docs/projects/many-programs.md. The network and its checks are in scenarios/many-programs.
import { mountProject } from '../../project.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../../lessons/machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
const RESET = 'Choose <strong>Reset network</strong>';
const FLUSH = 'nft flush chain ip nat prerouting', RULE = 'nft add rule ip nat prerouting ip daddr 10.96.0.10 dnat to ';
const HOSTS = ['node', 'clients', 'web-1', 'web-2', 'web-3'], WEB = ['web-1', 'web-2', 'web-3'];
const KEPT = [...HOSTS.map(host => `${host}-has-no-such-address`), 'clients-have-no-rules', 'list-is-there'];
const RULES = ['a-rule-sends-on', 'a-rule-names-the-service', 'more-than-one-rule'];
const own = web => web.map(name => `${name}-answers-itself`);

// What was right when the step began, and has to stay right. null when it is. web: the programs that work in this step.
function changed(ok, web = WEB) {
  const host = HOSTS.find(name => !ok[`${name}-has-no-such-address`]), lost = web.find(name => !ok[`${name}-answers-itself`]);
  if (host) return `<p>${host === 'clients' ? 'The host clients' : `The host ${host}`} has the address 10.96.0.10 now. The service needs no host for it. Take it away with <em>ip addr del</em>, or choose <strong>Reset network</strong>.</p>`;
  if (!ok['clients-have-no-rules']) return `<p>There are rules on clients now. The clients should not have to know anything about the service. ${RESET}, and write your rules on node.</p>`;
  if (!ok['list-is-there']) return `<p>On node, the list <em>prerouting</em> in the table <em>nat</em> is gone. ${RESET}. To start again, empty the list, and leave the table where it is.</p>`;
  if (lost && ok['a-rule-sends-on'] && !ok['a-rule-names-the-service']) return `<p>The clients do not reach ${lost} at its own address any more. A rule on node catches more than the packets for 10.96.0.10. Empty the list, and write a rule that names this address.</p>`;
  if (lost) return `<p>The clients do not reach ${lost} at its own address any more. They did when this step began. Look at your rules on node for one that catches too much. If you changed something on ${lost}, choose <strong>Reset network</strong>.</p>`;
  return null;
}
const noRule = what => `<p>No rule on node sends the packets for 10.96.0.10 to a program now. ${what}</p>`;
const other = `<p>Something else changed. ${RESET}, and do this step again.</p>`;
const notForIt = 'There is a rule, but it is not for 10.96.0.10.';
const several = '<p>There is more than one rule in the list, and the first that fits decides. Empty the list, and add only the one that you need.</p>';

mountProject({
  id: 'rebuild-2-project',
  name: 'The project One address, many programs',
  machine: {...machine, tools: programs('nft-modules', 'two parts of nftables')},
  scenario: 'many-programs',
  steps: [
    {
      start: [],
      hosts: HOSTS, chips: ['nft list ruleset', 'wget -qO - 10.96.0.10'],
      // The checks that name a program read what the first one got, so it stays the first.
      checks: ['one-client-is-answered', ...KEPT, ...own(WEB), 'only-web-1-is-asked'], hintChecks: RULES,
      hint(ok) {
        const lost = changed(ok);
        if (lost) return lost;
        if (!ok['a-rule-sends-on']) return '<p>No rule on node sends the packets for 10.96.0.10 to a program yet. The list is <em>prerouting</em>, in the table <em>nat</em>.</p>';
        if (ok['more-than-one-rule']) return several;
        if (!ok['one-client-is-answered'] && !ok['a-rule-names-the-service']) return `<p>${notForIt} Which address does a packet from the clients have as its destination?</p>`;
        if (!ok['one-client-is-answered']) return '<p>The rule is for 10.96.0.10, but not every connection gets a page. Compare the address after <em>dnat to</em> with the one of web-1. Is there a port in the rule? The programs listen at port 80. Is there an interface? The packets of the clients come in through <code>eth0</code>.</p>';
        if (!ok['only-web-1-is-asked']) return '<p>Every connection gets a page, but not always that of web-1. In this step, web-1 gets them all.</p>';
        return other;
      },
      passed: '<p><strong>Step 1 is done.</strong> node puts another destination into each packet for 10.96.0.10, and puts the address of the service back into the replies. A program can now get another address, and only the rule on node has to change.</p><p>Kubernetes calls this address the <em>ClusterIP</em> of the Service. In <a href="../../lessons/29-1/">29.1</a> three servers shared an address too, but there each server had it, and announced it. Here no host has it.</p>',
      answer: `<p>On node:</p>${block(`${RULE}10.7.2.11`)}<p>If there are other rules in the list, empty it first:</p>${block(FLUSH)}`,
    },
    {
      start: ['done-1'],
      hosts: HOSTS, chips: ['nft list ruleset', 'sh /srv/nine.sh'],
      checks: ['one-client-is-answered', ...KEPT, ...own(WEB), ...WEB.map(name => `${name}-gets-one-client`)], hintChecks: [...RULES, 'a-rule-has-a-map', 'a-rule-uses-jhash'],
      hint(ok) {
        const lost = changed(ok), idle = WEB.find(name => !ok[`${name}-gets-one-client`]);
        if (lost) return lost;
        if (!ok['a-rule-sends-on']) return noRule('Add the one that shares.');
        if (ok['more-than-one-rule']) return several;
        if (!ok['one-client-is-answered'] && !ok['a-rule-names-the-service']) return `<p>${notForIt} In the example, this address is another one.</p>`;
        if (!ok['one-client-is-answered']) return '<p>Some connections get no page. Is every address in the rule that of a program? If the rule has a map, the numbers begin at 0, and <em>mod</em> says how many there are. Each number needs a line, and each line the address of a program.</p>';
        if (idle && ok['a-rule-uses-jhash']) return '<p>This rule makes the number from the address of the client, so one client always gets the same program. In this step, the connections of one client are shared too. Use the counter.</p>';
        if (!ok['a-rule-has-a-map']) return '<p>Your rule sends every connection to one program. The example shows a rule that chooses by a number.</p>';
        if (idle) return `<p>Every connection gets a page, but ${idle} gave none of them. Is ${idle} in the map? Does <em>mod</em> say how many programs there are?</p>`;
        return other;
      },
      passed: '<p><strong>Step 2 is done.</strong> node chooses once for each new connection, and then all its packets go to the same program. So when a client sends several requests over one connection (<a href="../../lessons/13-2/">13.2</a>), one program gets them all.</p><p>Kubernetes calls the three programs the <em>endpoints</em> of the Service. On each node, a program called <em>kube-proxy</em> can write rules like yours. It does not count: with nft it writes <em>numgen random</em>, which draws a number by chance.</p><p>The proxy in <a href="../../lessons/16-5/">16.5</a> shared the work too. But it took each request itself, and asked a server from its own address. node only changes the address in the packets, so the page greets the client, and not node.</p>',
      answer: `<p>On node:</p>${block(`${FLUSH}\n${RULE}numgen inc mod 3 map { 0 : 10.7.2.11, 1 : 10.7.2.12, 2 : 10.7.2.13 }`)}`,
    },
    {
      begin: 'begin-3', start: ['done-1', 'done-2', 'begin-3'],
      hosts: ['clients', 'node', 'web-1', 'web-2', 'web-3'], chips: ['sh /srv/nine.sh', 'nft list ruleset', 'ss -ltn'],
      checks: ['one-client-is-answered', ...KEPT, 'web-1-answers-itself', 'web-3-answers-itself', 'web-1-gets-one-client', 'web-3-gets-one-client', 'web-2-is-left-out'],
      hintChecks: [...RULES, 'a-rule-names-web-2', 'web-2-listens-for-all'],
      hint(ok, wrong) {
        const works = ['web-1', 'web-3'], lost = changed(ok, works), idle = works.find(name => !ok[`${name}-gets-one-client`]);
        if (lost) return lost;
        if (!ok['a-rule-sends-on']) return noRule('Add one with the two programs that work.');
        if (ok['more-than-one-rule']) return several;
        if (ok['web-2-listens-for-all'] && ok['a-rule-names-web-2']) return '<p>You found the program and mended it. But its owner does not know that, and in this step it has to be left out. Take it out of your rule.</p>';
        if (ok['a-rule-names-web-2'] && wrong < 3) return `<p>Your rule still sends connections to a program that does not listen for them. On clients, ask web-1, web-2 and web-3 each at its own address:</p>${block('wget -qO - 10.7.2.11')}`;
        if (ok['a-rule-names-web-2']) return '<p>The program of web-2 listens only at 127.0.0.1, so nobody but web-2 itself reaches it. Write the rule without web-2.</p>';
        if (!ok['one-client-is-answered'] && !ok['a-rule-names-the-service']) return `<p>${notForIt}</p>`;
        if (!ok['one-client-is-answered']) return '<p>Your rule does not name web-2 any more, but some connections still get no page. Two programs need two numbers, 0 and 1. Look at the number after <em>mod</em>, and at the numbers in the map.</p>';
        if (idle) return `<p>Every connection gets a page, but ${idle} gave none of them, and it works. The two programs that work share the connections.</p>`;
        return other;
      },
      passed: '<p><strong>Step 3 is done.</strong> The program of web-2 ran all the time, but it listened only at 127.0.0.1. So its host answered every client with a refusal.</p><p>A rule does not notice that a program is gone. Something has to ask. Kubernetes can ask each program again and again, as the watch in <a href="../../lessons/29-3/">29.3</a> did. It calls this a <em>readiness probe</em>. A program that does not pass is not <em>ready</em>, and kube-proxy writes the rules without it.</p>',
      answer: `<p>The program of web-2 listens only at 127.0.0.1. On node:</p>${block(`${FLUSH}\n${RULE}numgen inc mod 2 map { 0 : 10.7.2.11, 1 : 10.7.2.13 }`)}`,
    },
    {
      begin: 'begin-4', start: ['done-1', 'done-2', 'begin-3', 'done-3', 'begin-4'],
      hosts: HOSTS, chips: ['nft list ruleset', 'sh /srv/clients.sh', 'man nft'],
      checks: ['every-client-is-answered', ...KEPT, ...own(WEB), 'each-client-keeps-its-program', ...WEB.map(name => `${name}-gets-a-client`)],
      hintChecks: [...RULES, 'a-rule-names-web-2', 'a-rule-uses-jhash', 'a-rule-uses-symhash'],
      hint(ok) {
        const lost = changed(ok), idle = WEB.find(name => !ok[`${name}-gets-a-client`]);
        if (lost) return lost;
        if (!ok['a-rule-sends-on']) return noRule('Add the new one.');
        if (ok['more-than-one-rule']) return several;
        if (!ok['every-client-is-answered'] && !ok['a-rule-names-the-service']) return `<p>${notForIt}</p>`;
        if (!ok['every-client-is-answered']) return '<p>Some clients get no page. Check asks from 40 other addresses of their network. The number after <em>mod</em> says how many numbers there are. Each one, from 0 on, needs a line in the map, with the address of a program.</p>';
        if (!ok['each-client-keeps-its-program']) {
          if (ok['a-rule-uses-symhash']) return '<p>Some clients still get two programs. <em>symhash</em> also looks at the ports, and each connection of a client comes from another port. The other function in the manual lets you name what it looks at.</p>';
          if (ok['a-rule-uses-jhash']) return '<p>Some clients still get two programs. <em>jhash</em> looks at the part of the packet that you name after it. Which part is the same in all connections of one client?</p>';
          return '<p>Some clients still get two programs. The rule counts connections, or draws a number, and does not look at who asks. In the manual, read the part after the one about <em>numgen</em>.</p>';
        }
        if (!ok['web-2-gets-a-client'] && !ok['a-rule-names-web-2']) return '<p>Each client keeps its program now. But web-2 is not in the rule yet, and it works again.</p>';
        if (idle && ok['a-rule-uses-jhash']) return `<p>Each client keeps its program now, but ${idle} has no client. Is it in the map? Does <em>mod</em> say how many programs there are? And is the part that you named after <em>jhash</em> another one for each client?</p>`;
        if (idle) return `<p>Each client keeps its program now, but ${idle} has no client. All three programs should have some.</p>`;
        return other;
      },
      passed: '<p><strong>Step 4 is done.</strong> With <em>jhash</em>, the same address always gives the same number, so node needs no list of its clients. A new rule, or another number of programs, gives other numbers. Then many clients change their program, and find an empty basket.</p><p>Kubernetes calls this <em>session affinity</em>. You have to turn it on. Then kube-proxy remembers which program a client got, until the client has opened no connection for three hours, or another time that you set. So a new program does not take clients away from the others.</p>',
      answer: `<p>The function is <em>jhash</em>, and it looks at the address of the client. On node:</p>${block(`${FLUSH}\n${RULE}jhash ip saddr mod 3 map { 0 : 10.7.2.11, 1 : 10.7.2.12, 2 : 10.7.2.13 }`)}`,
    },
  ],
});
