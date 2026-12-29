// The project of Part 2, Connect two branch offices: its five steps (project.mjs). The text is in
// docs/projects/branch-offices.md. The network and its checks are in scenarios/branch-offices.
import { mountProject } from '../../project.mjs';
import { machine } from '../../lessons/machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command.replace(/</g, '&lt;')}</pre>`;
const lesson = id => `<a href="../../lessons/${id}/">Lesson ${id.replace('-', '.')}</a>`;
const code = word => `<code>${word}</code>`;
const RESET = 'Choose <strong>Reset network</strong>';
// Step 1: each interface that gets an address, as a hint calls it.
const PLACES = {'r1-line': ['r1', 'eth2'], 'r2-line': ['r2', 'eth0'], 'r2-depot': ['r2', 'eth1'], desk: ['desk', 'eth0'], stock: ['stock', 'eth0']};
const each = name => Object.keys(PLACES).map(place => `${place}-${name}`);
const ADDRESSES = [...each('has-address'), ...each('has-one'), 'r1-keeps-its-addresses'];
// What is right from the end of step 2 on, and has to stay right.
const TO_SHOP = ['desk-knows-the-way-to-the-shop', 'stock-knows-the-way-to-the-shop', 'r2-knows-the-way-to-the-shop'];
const OUT = ['desk-knows-the-way-out', 'stock-knows-the-way-out', 'r2-knows-the-way-out'];
const OFFICES = [...ADDRESSES, ...TO_SHOP, 'r1-passes-packets-on', 'r2-passes-packets-on', 'r1-knows-the-way-out', 'r1-sends-the-depot-to-r2', 'stock-has-both-pages', 'stock-keeps-its-rules',
  'r1-translates-only-outwards', 'r2-translates-nothing', 'till-gets-the-internet', 'till-reaches-desk', 'desk-reaches-till', 'till-gets-the-parts', 'till-gets-the-orders'];
const INTERNET = [...OFFICES, ...OUT, 'internet-as-it-was', 'tablet-gets-the-internet', 'desk-gets-the-internet', 'stock-gets-the-internet'];
// Steps 4 and 5: what the routers have counted before and after the tablet tries to get into the depot. These run first, in this order.
const COUNT = ['r1-notes-its-count', 'r2-notes-its-count', 'tablet-gets-no-reply', 'r1-counts-the-pings', 'r2-counts-the-pings', 'tablet-gets-no-page', 'r1-counts-the-pages', 'r2-counts-the-pages'];
const OTHERS = ['r1-counts-others', 'r2-counts-others'];
const stopped = ok => ok['tablet-gets-no-reply'] && ok['tablet-gets-no-page'], tooMany = ok => ok['r1-counts-others'] || ok['r2-counts-others'];
const pings = ok => ok['r1-counts-the-pings'] || ok['r2-counts-the-pings'], pages = ok => ok['r1-counts-the-pages'] || ok['r2-counts-the-pages'];
const NOBODY = ok => ['till', 'tablet', 'desk', 'stock'].every(host => !ok[`${host}-gets-the-internet`]);

// The first interface that does not have just its address.
const unready = ok => Object.keys(PLACES).find(place => !ok[`${place}-has-address`] || !ok[`${place}-has-one`]);
// What was right before the step, and has to stay right: a hint, or null when nothing changed.
function changed(ok) {
  const moved = unready(ok);
  if (moved) return `<p>${code(PLACES[moved][1])} of ${PLACES[moved][0]} no longer has just its address from step 1. That one was right. Put it back, or choose <strong>Reset network</strong>.</p>`;
  if (!ok['r1-keeps-its-addresses']) return `<p>The addresses of r1 in the shop or on the line to the internet changed. They were right. ${RESET}.</p>`;
  const quiet = ['r1', 'r2'].find(router => !ok[`${router}-passes-packets-on`]);
  if (quiet) return `<p>${quiet} does not pass packets on any more, and at first it did. ${RESET}.</p>`;
  if (!ok['r1-knows-the-way-out']) return `<p>r1 has lost its default route to the internet, or it leads somewhere else now. It was right. ${RESET}.</p>`;
  if (!ok['stock-has-both-pages']) return `<p>stock does not have both of its pages any more. ${RESET}.</p>`;
  if (!ok['stock-keeps-its-rules']) return `<p>The rules on stock changed, and they were right: only the address of the till may get the orders. ${RESET}, and leave stock's rules as they are.</p>`;
  return null;
}
// Steps 3 to 5: the ways between the offices, which step 2 made.
function lostWay(ok) {
  if (!ok['r1-sends-the-depot-to-r2'] || TO_SHOP.some(name => !ok[name])) return `<p>The offices do not know the way to each other any more: a route from step 2 is gone or has changed. Put it back, or choose <strong>Reset network</strong>.</p>`;
  return null;
}
// Steps 4 and 5: the ways out of the depot, which step 3 made.
const lostOut = ok => OUT.every(name => ok[name]) ? null : '<p>A host in the depot, or r2, does not know the way to the internet any more. It did after step 3. Put its route back, or choose <strong>Reset network</strong>.</p>';
const theInternet = ok => ok['internet-as-it-was'] ? null : `<p>Something changed on the host internet. It belongs to others, and thousands of offices use the same private addresses. ${RESET}, and change only hosts of the firm.</p>`;
const elsewhere = what => `<p>${what} Something else changed. ${RESET}, and do this step again.</p>`;

// What comes before each step: the learner's work on the steps before it, and what changed when each began.
const TO_2 = ['done-1', 'begin-2'], TO_3 = [...TO_2, 'done-2', 'begin-3'], TO_4 = [...TO_3, 'done-3', 'begin-4'], TO_5 = [...TO_4, 'done-4', 'begin-5'];

mountProject({
  id: 'part-2-project',
  name: 'The project of Part 2',
  machine,
  scenario: 'branch-offices',
  place: 'the network of the firm',
  steps: [
    {
      start: [],
      hosts: ['r1', 'r2', 'desk', 'stock'], chips: ['ip addr'],
      checks: ADDRESSES, hintChecks: [...each('has-any'), ...each('has-prefix'), 'r2-other-way-round'],
      hint(ok) {
        if (!ok['r1-keeps-its-addresses']) return `<p>The addresses of r1 on <code>eth0</code> or <code>eth1</code> changed. They were right. ${RESET}, and give r1 only the address for <code>eth2</code>.</p>`;
        if (ok['r2-other-way-round']) return '<p>r2 has a right address on the wrong interface. In the picture, <code>eth0</code> of r2 is on the line, and <code>eth1</code> is in the depot.</p>';
        const name = unready(ok), [host, port] = PLACES[name], line = name.endsWith('line');
        if (ok[`${name}-has-address`]) return `<p>${code(port)} of ${host} has the right address, and another one as well. Take the other one away.</p>`;
        if (!ok[`${name}-has-any`]) return `<p>${code(port)} of ${host} has no address yet. The second table says which one it gets.</p>`;
        if (!ok[`${name}-has-prefix`]) return line
          ? `<p>${code(port)} of ${host} does not have the right prefix yet. The line joins two routers, so its network needs room for two hosts, and no more. ${lesson('3-2')} has the sizes.</p>`
          : `<p>${code(port)} of ${host} does not have the right prefix yet. The network of the depot needs room for 70 hosts. Which is the smallest size in ${lesson('3-2').replace('Lesson', 'lesson')} that has it?</p>`;
        return line
          ? `<p>${code(port)} of ${host} has the right prefix, and not the right address. The shop's network ends at 10.30.4.63, and the line's begins right after it. Its first address is not for a host.</p>`
          : `<p>${code(port)} of ${host} has the right prefix, and not the right address. A network of this size can begin at only two places in 10.30.4.0 to 10.30.4.255, and one of them is in the shop's network. Its first and its last address are not for hosts.</p>`;
      },
      passed: '<p><strong>Step 1 is done.</strong> The shop has 10.30.4.0/26, the line 10.30.4.64/30, and the depot 10.30.4.128/25. The addresses from 10.30.4.68 to 10.30.4.127 are still free.</p>',
      answer: `<p>The line needs 4 addresses, so <code>/30</code>, and begins at 10.30.4.64. The depot needs 72, and 64 is too small, so 128: <code>/25</code>. A network of 128 addresses begins at 0 or at 128, and the shop is at 0. So the depot gets 10.30.4.128/25. On r1:</p>${block('ip addr add 10.30.4.65/30 dev eth2')}<p>On r2:</p>${block('ip addr add 10.30.4.66/30 dev eth0\nip addr add 10.30.4.129/25 dev eth1')}<p>On desk:</p>${block('ip addr add 10.30.4.130/25 dev eth0')}<p>On stock:</p>${block('ip addr add 10.30.4.254/25 dev eth0')}<p>If an interface has another address too, take that one away with <code>del</code> in place of <code>add</code>.</p>`,
    },
    {
      begin: 'begin-2', start: TO_2,
      hosts: ['till', 'r1', 'r2', 'desk', 'stock'], chips: ['ip route'],
      checks: OFFICES, hintChecks: ['r1-sends-half-to-r2', 'r1-has-the-old-route'],
      hint(ok, wrong) {
        const before = changed(ok), lost = ['desk', 'stock'].find(host => !ok[`${host}-knows-the-way-to-the-shop`]);
        if (before) return before;
        if (!ok['r1-translates-only-outwards'] || !ok['r2-translates-nothing']) return `<p>A rule on a router puts another address into packets between the offices. Then the other host does not see who really sends them. Routes are enough here. ${RESET}.</p>`;
        if (lost) return `<p>Begin in the depot. ${lost} does not know the way to every host of the shop yet. Which address of r2 can it reach by itself?</p>`;
        if (!ok['r2-knows-the-way-to-the-shop']) return '<p>desk and stock are ready. Their packets for the shop get to r2 now, and r2 does not have the right way for all of them yet. Which address of r1 is on the line between the two?</p>';
        if (!ok['r1-sends-half-to-r2'] && !ok['till-reaches-desk']) return `<p>The way from the depot to the shop is ready. The way back is not: r1 does not send packets for the whole network of the depot to r2 yet. Look at its routes. Where do packets for desk go now?</p>${block('ip route')}`;
        if (!ok['r1-sends-the-depot-to-r2'] && ok['r1-has-the-old-route'] && ok['till-gets-the-parts']) return '<p>stock gets its packets now. But the old route still fits the other addresses from 10.30.4.192 on, and the depot will grow. Nobody needs this route any more.</p>';
        if (!ok['r1-sends-the-depot-to-r2'] && ok['r1-has-the-old-route']) return wrong < 3
          ? `<p>r1 now sends packets for desk to r2. But two routes on r1 fit stock, and the wrong one wins. ${lesson('6-1')} has the rule that decides.</p>`
          : '<p>The route to 10.30.4.192/26 is the old one. It fits all addresses from 10.30.4.192 to 10.30.4.255, and stock is one of them. Its prefix is longer, so it wins. Nobody needs it any more.</p>';
        if (!ok['r1-sends-the-depot-to-r2']) return '<p>r1 sends packets for a part of the depot\'s network to r2, and not for all of it. The depot will grow, so a route has to cover the whole network from step 1.</p>';
        if (!ok['till-gets-the-internet']) return elsewhere('The till does not get the internet any more, and at first it did.');
        return elsewhere('Every route is right now. But a host still gets no answer from another one.');
      },
      passed: '<p><strong>Step 2 is done.</strong> The offices reach each other. The old route had a longer prefix than a route to the whole depot, so it won for half of it.</p>',
      answer: `<p>On desk and on stock:</p>${block('ip route add default via 10.30.4.129')}<p>On r2:</p>${block('ip route add default via 10.30.4.65')}<p>On r1, take the old route away, and add the one to the depot:</p>${block('ip route del 10.30.4.192/26\nip route add 10.30.4.128/25 via 10.30.4.66')}<p>If Linux says <em>File exists</em>, there is another route to the same network already. Use <code>replace</code> in place of <code>add</code>.</p>`,
    },
    {
      begin: 'begin-3', start: TO_3,
      hosts: ['till', 'tablet', 'r1', 'r2', 'desk', 'stock', 'internet'], chips: ['ip route', 'nft list ruleset'],
      checks: INTERNET,
      hint(ok, wrong) {
        const before = changed(ok) ?? theInternet(ok) ?? lostWay(ok), lost = OUT.find(name => !ok[name])?.split('-')[0];
        if (before) return before;
        if (!ok['r2-translates-nothing']) return '<p>r2 puts another address into packets now. It does not have to: r1 is the one with the line to the internet. Take the rule on r2 away again.</p>';
        if (!ok['r1-translates-only-outwards']) return '<p>A rule on r1 also fits packets that go from one office to the other. Then the other host does not see who really sends them. The rule has to name the interface that leads to the internet.</p>';
        if (lost) return `<p>${lost} knows the way to the shop, and not to every address on the internet. Which route fits every address that has no route of its own?</p>`;
        if (!ok['till-gets-the-internet'] || !ok['tablet-gets-the-internet']) return '<p>The shop had the internet before, and now it does not. r1 has to put its own address into the packets of both offices.</p>';
        if (!ok['desk-gets-the-internet'] !== !ok['stock-gets-the-internet']) return '<p>Only one of the two hosts in the depot gets the internet. The rule on r1 has to fit the whole network of the depot.</p>';
        if (!ok['desk-gets-the-internet']) return wrong < 3
          ? `<p>The packets from the depot get to r1, and r1 sends them out. No answer comes back. On r1, watch four of them, and compare the first address in each line with what the internet can answer to:</p>${block('tcpdump -n -i any -c 4 icmp')}`
          : `<p>The packets from the depot leave r1 with their private addresses. On r1, read the rule in the list <em>postrouting</em>. Which addresses does it fit?</p>${block('nft list ruleset')}`;
        return elsewhere('Every host gets the internet, and the routes are right. But something else does not work.');
      },
      passed: '<p><strong>Step 3 is done.</strong> For the internet, both offices are one address: 203.0.113.2. Between the offices, everybody keeps their own.</p>',
      answer: `<p>The rule on r1 begins with <em>ip saddr 10.30.4.0/26</em>, so it fits only the shop. On r1, put one in its place that fits everything that goes to the internet:</p>${block('nft flush chain ip nat postrouting\nnft add rule ip nat postrouting oifname eth1 masquerade')}<p>desk, stock and r2 need a default route. If one of them has none, add it. On desk and on stock:</p>${block('ip route add default via 10.30.4.129')}<p>On r2:</p>${block('ip route add default via 10.30.4.65')}`,
    },
    {
      begin: 'begin-4', start: TO_4,
      hosts: ['tablet', 'till', 'r1', 'r2', 'desk', 'stock'], chips: ['nft -a list ruleset', 'man nft'],
      first: COUNT, checks: [...INTERNET, 'desk-reads-the-tablet'], hintChecks: [...OTHERS, 'r1-rule-for-itself', 'r2-rule-for-itself'],
      also: ok => stopped(ok) && pings(ok) && pages(ok) && !tooMany(ok),
      hint(ok) {
        const before = changed(ok) ?? theInternet(ok) ?? lostWay(ok) ?? lostOut(ok);
        if (before) return before;
        if (!ok['r1-translates-only-outwards'] || !ok['r2-translates-nothing']) return `<p>The rules that translate addresses changed, and they were right. ${RESET}.</p>`;
        if (!ok['till-reaches-desk'] || !ok['desk-reaches-till'] || !ok['till-gets-the-parts'] || !ok['till-gets-the-orders']) return '<p>The till and the depot do not get everything from each other any more. A rule fits more than the tablet. It has to name the address of the tablet.</p>';
        if (NOBODY(ok)) return '<p>Nobody in the firm gets the internet any more. The rule on r1 from step 3 is gone, or a new rule stops too much. Compare the rules on r1, or choose <strong>Reset network</strong>.</p>';
        if (!ok['tablet-gets-the-internet']) return '<p>The tablet does not get the internet any more. The rule has to fit only what goes to the depot. On r1, which interface leads there?</p>';
        if (['till', 'desk', 'stock'].some(host => !ok[`${host}-gets-the-internet`])) return '<p>A host of the firm does not get the internet any more, and before this step it did. A rule fits more than the tablet. It has to name the address of the tablet.</p>';
        if (!ok['desk-reads-the-tablet']) return `<p>desk does not get the page of the tablet any more. The answers of the tablet are packets from the tablet too. A rule that stops everything from it stops these as well. Only what the tablet begins has to stop. ${lesson('10-3')} has the words for this.</p>`;
        if (!stopped(ok)) {
          const router = ['r1', 'r2'].find(router => ok[`${router}-rule-for-itself`]);
          if (router) return `<p>The tablet still gets into the depot. There is a rule in the list <em>incoming</em> of ${router}, and this one is for packets to ${router} itself. ${lesson('10-1')} has the other kind of list.</p>`;
          return '<p>The tablet still gets something from desk or stock. No rule stops all that it begins there: not only pings, and not only one port.</p>';
        }
        if (!pings(ok) && !pages(ok)) return '<p>The tablet is stopped, and everything else still works. But no rule counts the packets that it stops. In the manual page of <em>nft</em>, search for <em>hit count</em>. The word stands inside the rule, before the last word.</p>';
        if (!pings(ok) || !pages(ok)) return `<p>The tablet is stopped. But a rule counts only ${pings(ok) ? 'its pings, and not its requests for pages' : 'its requests for pages, and not its pings'}. Every packet that is stopped has to be counted, so look at each rule that stops something.</p>`;
        if (tooMany(ok)) return '<p>The tablet is stopped, and a rule counts. But it also counts packets that it does not stop. nft reads a rule from left to right, and it counts every packet that has fitted so far. So where in the rule does the word belong?</p>';
        return elsewhere('The rule is right.');
      },
      passed: '<p><strong>Step 4 is done.</strong> The tablet can begin nothing in the depot, its answers still pass, and you can see how often somebody tries. Look at the number again after the tablet has pinged stock.</p>',
      answer: `<p>The word is <code>counter</code>. It stands just before the last word of the rule, so it counts only what the rule stops. On r1, the list <em>passing</em> is for packets that r1 passes on:</p>${block('nft flush chain ip guard passing\nnft add rule ip guard passing ip saddr 10.30.4.20 oifname eth2 ct state new counter drop')}<p>If you have added rules to other lists, choose <strong>Reset network</strong> first.</p>`,
    },
    {
      begin: 'begin-5', start: TO_5,
      hosts: ['till', 'tablet', 'r1', 'r2', 'desk', 'stock'], chips: ['ip addr', 'nft list ruleset'],
      first: COUNT, checks: [...INTERNET, 'desk-reads-the-tablet'],
      also: ok => stopped(ok) && pings(ok) && pages(ok),
      hint(ok, wrong) {
        const before = changed(ok) ?? theInternet(ok) ?? lostWay(ok) ?? lostOut(ok);
        if (before) return before;
        if (!ok['r1-translates-only-outwards'] || ['till', 'tablet', 'desk', 'stock'].some(host => !ok[`${host}-gets-the-internet`])) return `<p>The offices do not share the line to the internet any more as they did after step 3. r1 was right. Put its rule back, or choose <strong>Reset network</strong>.</p>`;
        if (!stopped(ok) || !pings(ok) || !pages(ok) || !ok['desk-reads-the-tablet']) return '<p>The rule for the tablet from step 4 is gone or has changed. It was right. Put it back, or choose <strong>Reset network</strong>.</p>';
        if (!ok['r2-translates-nothing'] && ok['till-gets-the-orders']) return '<p>The till gets the orders again. But a rule on r2 still puts another address into packets. r1 does that for the internet already, so r2 needs no such rule.</p>';
        if (!ok['r2-translates-nothing']) return wrong < 3
          ? `<p>stock gives the orders only to the address of the till. On stock, watch the pings of the till. Which address stands before the <code>></code>?</p>${block('tcpdump -n -c 2 icmp')}`
          : '<p>For stock, the packets of the till come from 10.30.4.129. This is r2, on its side of the depot. So r2 puts its own address into them. Look at the rules on r2.</p>';
        return elsewhere('No router puts another address into packets between the offices now. But a host still does not get what it should.');
      },
      passed: '<p><strong>Step 5 is done.</strong> r2 had put its own address into everything that it sent into the depot. So for stock, the till looked like r2.</p>',
      answer: `<p>On stock, the pings of the till come from 10.30.4.129, the address of r2 in the depot:</p>${block('tcpdump -n -c 2 icmp')}<p>So r2 translates. r1 does that for the internet already, and between the offices nobody has to. On r2, empty the list:</p>${block('nft flush chain ip nat postrouting')}`,
    },
  ],
});
