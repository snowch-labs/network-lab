// The project "Keep a small data centre running": its five steps (project.mjs). The text is in docs/projects/small-data-centre.md. The
// network and its checks are in scenarios/small-data-centre.
import { mountProject } from '../../project.mjs';
import { machine } from '../../lessons/machine/machine.mjs';
import { programs } from '../../programs.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
const lesson = (id, text = `lesson ${id.replace('-', '.')}`) => `<a href="../../lessons/${id}/">${text}</a>`;
const RESET = 'Choose <strong>Reset network</strong>.';
const AGAIN = 'Count to ten, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.';
const LEAVES = ['leaf1', 'leaf2'], SPINES = ['spine1', 'spine2'];
const each = (name, hosts) => hosts.map(host => `${host}-${name}`);
const other = leaf => leaf === 'leaf1' ? 'leaf2' : 'leaf1';

// Addresses, interfaces and routes: what was right at the start of every step. changed says what is not any more, and undefined when all is right.
const asItWas = switches => each('is-as-it-was', [...switches, 'web1', 'web2']);
function changed(ok, switches) {
  const host = [...switches, 'web1', 'web2'].find(host => !ok[`${host}-is-as-it-was`]);
  if (host?.startsWith('web')) return `<p>On ${host}, an address, a route or the web server is not as it was. All of it was right. ${RESET}</p>`;
  if (host) return `<p>On ${host}, an address, an interface or a route is not as it was at the start of this step, or somebody typed a route there. All of it was right. ${RESET}</p>`;
}
// BIRD does not run on a switch, or it cannot read a file.
function bird(ok, switches) {
  const idle = switches.find(host => !ok[`${host}-runs-bird`]), torn = switches.find(host => !ok[`${host}-files-are-whole`]);
  if (torn) return `<p>BIRD cannot read its files on ${torn}. There, this says in which file and in which line it stops:</p>${block('bird -p')}<p>If you do not find the mistake, choose <strong>Reset network</strong>.</p>`;
  if (idle) return `<p>BIRD does not run on ${idle}. Start it there:</p>${block('bird')}`;
}
const reread = host => `<p>BIRD reads a file only when you tell it to. On ${host}:</p>${block('birdc configure')}<p>If you have done that, count to ten, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>`;

// Steps 3 to 5: what step 2 built.
const STRETCHED = [...each('tunnel-is-right', LEAVES), 'leaf1-knows-rack-2', 'leaf2-knows-rack-1'];
function torn(ok) {
  const leaf = LEAVES.find(leaf => !ok[`${leaf}-tunnel-is-right`]);
  if (leaf) return `<p>The tunnel on ${leaf} is not as it was after step 2. ${RESET}</p>`;
}
const apart = ok => ok['leaf1-knows-rack-2'] && ok['leaf2-knows-rack-1'] ? undefined : `<p>The leaves do not tell each other about the network of the shop any more. ${AGAIN}</p>`;
const share = ok => ok['leaf1-shares-one-to-three'] ? undefined
  : '<p>leaf1 does not share the visitors 1 to 3 between web1 and web2 any more. web1 alone cannot carry them all. Give leaf1 the route of step 3 again.</p>';

// What comes before each step: the learner's work on the steps before it, and what changed when each began.
const TO_2 = ['done-1', 'begin-2'], TO_3 = [...TO_2, 'done-2'], TO_4 = [...TO_3, 'done-3'], TO_5 = [...TO_4, 'done-4', 'begin-5'];

mountProject({
  id: 'part-6-project',
  name: 'The project Keep a small data centre running',
  machine: {...machine, tools: programs('bird-evpn', 'the BIRD with EVPN')},
  scenario: 'small-data-centre',
  place: 'the data centre',
  steps: [
    {
      start: [],
      hosts: ['spine1', 'spine2', 'leaf1', 'leaf2'], chips: ['birdc show protocols', 'ip route'],
      first: each('waits-for-leaf2', SPINES),
      checks: [...asItWas([...SPINES, ...LEAVES]), 'leaf1-numbers-are-right', 'leaf2-has-a-free-number', ...each('has-both-ways', LEAVES)],
      hintChecks: [...each('runs-bird', [...SPINES, ...LEAVES]), ...each('files-are-whole', [...SPINES, ...LEAVES]), 'leaf2-form-is-filled', ...each('form-is-filled', SPINES), 'leaf2-files-have-one-number', 'leaf2-number-is-taken',
        'leaf2-number-is-in-the-range', 'leaf2-names-the-spines', ...each('has-a-session-with-leaf1', SPINES)],
      hint(ok, wrong) {
        const before = changed(ok, [...SPINES, ...LEAVES]), form = SPINES.find(host => !ok[`${host}-form-is-filled`]), lost = SPINES.find(host => !ok[`${host}-waits-for-leaf2`]);
        if (before) return before;
        if (!ok['leaf2-form-is-filled']) return '<p>In a file on leaf2, a word in capitals still stands in the place of a number. MY-AS is the number of leaf2 itself, and THEIR-AS is that of the spine.</p>';
        if (!ok['leaf2-files-have-one-number']) return '<p>leaf2 needs one number, and the same one in its two files. Look at the first line of both.</p>';
        if (ok['leaf2-number-is-taken']) return wrong < 3
          ? '<p>Another switch has the number that you gave leaf2. Which numbers are in use? The files on leaf1 name three switches.</p>'
          : '<p>leaf1 is 65001, and both spines are 65100. leaf2 needs a number that none of them has, from 65002 to 65099. A router refuses news that has its own number in the path.</p>';
        if (!ok['leaf2-number-is-in-the-range']) return '<p>The number of leaf2 is not one that the plan has for a leaf. Look at the plan again.</p>';
        if (!ok['leaf2-names-the-spines']) return '<p>In a file on leaf2, the second line does not have the right number for the spine. Which number do the spines have in the files on leaf1?</p>';
        if (form) return `<p>leaf2 has its numbers now. But a session has two ends. On ${form}, the file about leaf2 still has a word in capitals.</p>`;
        const stopped = bird(ok, ['leaf2', ...SPINES, 'leaf1']);
        if (stopped) return stopped;
        if (!ok['leaf2-has-a-free-number']) return `<p>The files on leaf2 are right now, but BIRD still works with what it read before.</p>${reread('leaf2')}`;
        if (lost) return `<p>${lost} has no session with leaf2. Its file has to have the number that you gave leaf2. Compare them.</p>${reread(lost)}`;
        if (!ok['leaf1-numbers-are-right'] || SPINES.some(host => !ok[`${host}-has-a-session-with-leaf1`])) return `<p>A session between leaf1 and a spine is not as it was. It was right. ${RESET}</p>`;
        return `<p>All the numbers are right, but a leaf does not have two ways to the other one yet. ${AGAIN}</p>`;
      },
      passed: '<p><strong>Step 1 is done.</strong> Rack 2 is a part of the fabric. On leaf1, nobody had to change anything.</p><p>With the number of leaf1 on leaf2, all sessions would be up too. But a router refuses news that has its own number in the path, so the two leaves would never hear of each other.</p>',
      answer: `<p>leaf2 can have any number from 65002 to 65099. Here it is 65002. On leaf2:</p>${block('sed -i s/MY-AS/65002/ /etc/bird/spine*.conf\nsed -i s/THEIR-AS/65100/ /etc/bird/spine*.conf\nbird')}<p>On spine1, and then on spine2:</p>${block('sed -i s/THEIR-AS/65002/ /etc/bird/leaf2.conf\nbirdc configure')}<p>If BIRD runs on leaf2 already, use <em>birdc configure</em> there too.</p>`,
    },
    {
      begin: 'begin-2', start: TO_2,
      hosts: ['web1', 'leaf1', 'leaf2', 'web2'], chips: ['ping -c 2 10.6.5.12', 'bridge fdb show dev vxlan0'],
      checks: [...asItWas([...SPINES, ...LEAVES]), ...each('has-both-ways', LEAVES), ...STRETCHED, 'web1-reaches-web2', 'every-visitor-gets-a-page'],
      hintChecks: [...each('runs-bird', LEAVES), ...each('files-are-whole', LEAVES), 'leaf1-shop-file-is-right', 'leaf2-has-a-tunnel', 'leaf2-tunnel-has-the-number', 'leaf2-tunnel-begins-at-lo', 'leaf2-shop-form-is-filled', 'leaf2-shop-file-is-right'],
      hint(ok, wrong) {
        const before = changed(ok, [...SPINES, ...LEAVES]);
        if (before) return before;
        if (!ok['leaf1-tunnel-is-right'] || !ok['leaf1-shop-file-is-right']) return `<p>The tunnel on leaf1, or its file about the shop, is not as it was. Both were right. ${RESET}</p>`;
        if (!ok['leaf2-has-a-tunnel']) return '<p>leaf2 has no tunnel yet. The file <code>/etc/rack/tunnel</code> makes it, when you give it a number and an address.</p>';
        if (!ok['leaf2-tunnel-has-the-number']) return '<p>The tunnel on leaf2 does not have the number of the network. leaf1 has this number in its file about the shop, after <em>vni</em>. Make the tunnel again.</p>';
        if (!ok['leaf2-tunnel-begins-at-lo']) return wrong < 3
          ? '<p>The tunnel on leaf2 does not begin at the right address. An address on a cable belongs to the way through one spine. Which address of leaf2 belongs to no cable? Make the tunnel again.</p>'
          : '<p>The tunnel on leaf2 has to begin at 10.255.6.2, the address on <code>lo</code>. This is the one that leaf2 announces, and that leaf1 sends its packets to. Make the tunnel again.</p>';
        if (!ok['leaf2-tunnel-is-right']) return '<p>The tunnel on leaf2 is not as the file <code>/etc/rack/tunnel</code> makes it. Run this file again, with the same number and address.</p>';
        if (!ok['leaf2-shop-form-is-filled']) return '<p>leaf2 has the tunnel. But its file about the shop, <code>/etc/bird/shop.conf</code>, still has a word in capitals.</p>';
        const stopped = bird(ok, LEAVES);
        if (stopped) return stopped;
        if (!ok['leaf2-shop-file-is-right']) return '<p>The file about the shop on leaf2 does not say the same as the one on leaf1. Compare them, number by number.</p>';
        if (STRETCHED.some(name => !ok[name])) return `<p>The tunnel and the file on leaf2 are right. But the two leaves do not know each other in this network yet. On leaf2, let BIRD read the file, and then begin anew with this network:</p>${block('birdc configure\nbirdc restart shop')}<p>If you have done both, count to ten, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>`;
        if (LEAVES.some(leaf => !ok[`${leaf}-has-both-ways`])) return `<p>The leaves do not have two ways to each other any more. ${AGAIN}</p>`;
        return `<p>Everything on leaf2 is right. But web1 gets no reply yet, or a visitor gets no page. ${AGAIN}</p>`;
      },
      passed: '<p><strong>Step 2 is done.</strong> web1 and web2 are in one network, although two leaves and a spine stand between them. The spines know nothing of 10.6.5.0/24. They only pass packets on from leaf to leaf.</p>',
      answer: `<p>The number of the network is 30, twice. On leaf2:</p>${block('sh /etc/rack/tunnel 30 10.255.6.2\nsed -i s/VNI/30/ /etc/bird/shop.conf\nsed -i s/TARGET/30/ /etc/bird/shop.conf\nbirdc configure')}<p>If the file has another number in the place of one of the words, put this number after the <em>s/</em>. If that is not enough, use this too:</p>${block('birdc restart shop')}`,
    },
    {
      start: TO_3,
      hosts: ['visitors', 'leaf1', 'web1', 'web2'], chips: ['curl -K /etc/visitors', 'man ip-route'],
      checks: [...asItWas([...SPINES, ...LEAVES]), ...each('has-both-ways', LEAVES), ...STRETCHED, 'leaf1-shares-one-to-three', 'every-visitor-gets-a-page'],
      hintChecks: ['leaf1-has-one-route-to-the-shop', 'leaf1-uses-both-servers', 'leaf1-shares-three-to-one'],
      hint(ok, wrong) {
        const before = changed(ok, [...SPINES, ...LEAVES]) ?? torn(ok);
        if (before) return before;
        if (!ok['leaf1-has-one-route-to-the-shop']) return '<p>leaf1 needs exactly one route to 10.6.50.1, and each of its ways has to lead to a server: 10.6.5.11 is web1, and 10.6.5.12 is web2. Look at the routes of leaf1. This takes one away:</p>' + block('ip route del 10.6.50.1');
        if (!ok['leaf1-uses-both-servers']) return wrong < 3
          ? '<p>The route of leaf1 to the shop leads to one server only. In the manual, look for the word that begins each way of a route with several ways. The words of such a route are the same as in the output of <em>ip route</em>.</p>'
          : '<p>One route can have several ways. In the manual, each of them begins with <code>nexthop</code>. After it stand <code>via</code> with the address of a server, and <code>weight</code> with a number.</p>';
        if (ok['leaf1-shares-three-to-one']) return '<p>leaf1 uses both servers, but the shares are the wrong way round. web2 is the strong one.</p>';
        if (!ok['leaf1-shares-one-to-three']) return '<p>leaf1 uses both servers. But web2 does not get three times as much as web1. The number after <em>weight</em> says how big the share of a way is.</p>';
        const lost = apart(ok);
        if (lost) return lost;
        return `<p>The route of leaf1 is right. But the leaves do not have two ways to each other, or a visitor gets no page. ${AGAIN}</p>`;
      },
      passed: `<p><strong>Step 3 is done.</strong> Only the relation counts: 1 and 3 share as 10 and 30 do. As in ${lesson('27-2')}, leaf1 chooses by the two addresses in the packet. So a visitor always gets the same server, and with only sixteen visitors, the shares are not exact.</p>`,
      answer: `<p>On leaf1:</p>${block('ip route replace 10.6.50.1 nexthop via 10.6.5.11 weight 1 nexthop via 10.6.5.12 weight 3')}`,
    },
    {
      start: TO_4,
      hosts: ['spine1', 'spine2', 'leaf1', 'leaf2', 'visitors'], chips: ['ip route', 'birdc show protocols'],
      first: ['spine1-waits-for-leaf1', 'spine1-waits-for-leaf2'], also: ok => ok['spine1-waits-for-leaf1'] && ok['spine1-waits-for-leaf2'],
      checks: [...asItWas([...SPINES, ...LEAVES]), 'spine2-has-both-sessions', 'spine1-knows-leaf1', 'spine1-knows-leaf2', ...each('uses-only-spine2', LEAVES), ...STRETCHED, 'leaf1-shares-one-to-three', 'every-visitor-gets-a-page'],
      hintChecks: [...each('runs-bird', [...SPINES, ...LEAVES]), ...each('files-are-whole', [...SPINES, ...LEAVES]), 'spine1-form-is-filled'],
      hint(ok, wrong) {
        const before = changed(ok, [...SPINES, ...LEAVES]) ?? torn(ok);
        if (before) return before;
        if (!ok['spine1-runs-bird']) return `<p>BIRD does not run on spine1 any more, and its routes went with it. A packet that comes to spine1 now is lost. Start BIRD there again, and stop only the use of spine1:</p>${block('bird')}`;
        const stopped = bird(ok, [...SPINES, ...LEAVES]);
        if (stopped) return stopped;
        const silent = LEAVES.find(leaf => !ok[`spine1-waits-for-${leaf}`]);
        if (silent) return `<p>spine1 has no session with ${silent} any more. The sessions have to stay up until the technician comes. ${AGAIN}</p>`;
        const unknown = LEAVES.find(leaf => !ok[`spine1-knows-${leaf}`]);
        if (unknown) return `<p>spine1 has no route to ${unknown} any more, so it cannot pass on what is still on its way there. Look at what spine1 takes from ${unknown}, and at what ${unknown} tells spine1. This news has to go on. If you have just mended that, let BIRD read the file with <em>birdc configure</em>.</p>`;
        if (!ok['spine2-has-both-sessions']) return `<p>spine2 does not have a session with both leaves any more. It has to do all the work now. ${AGAIN}</p>`;
        const using = LEAVES.filter(leaf => !ok[`${leaf}-uses-only-spine2`]);
        if (using.length === 2) return wrong < 3
          ? `<p>Both leaves still have a way through spine1. Why does a leaf send packets to a spine? Because of what the spine has told it. If you have changed a file, let BIRD on that switch read it with <em>birdc configure</em>.</p>`
          : `<p>Both leaves still have a way through spine1. On spine1, line 5 in <code>leaf1.conf</code> and in <code>leaf2.conf</code> says what it announces to this leaf. When it announces nothing, the leaf does not use it. After a change of a file:</p>${block('birdc configure')}`;
        if (using.length) return `<p>${other(using[0])} uses only spine2 now, but ${using[0]} does not yet. The same is needed for each of the two leaves. If you have done both, let BIRD read the files with <em>birdc configure</em>, and look at the routes of ${using[0]}.</p>`;
        const lost = share(ok) ?? apart(ok);
        if (lost) return lost;
        return `<p>spine1 is out of use. But a visitor gets no page. ${AGAIN}</p>`;
      },
      passed: '<p><strong>Step 4 is done.</strong> The technician can switch spine1 off now, and no visitor notices. Large data centres do this before each repair, and call it to <em>drain</em> a switch: first the traffic goes, and then the switch.</p>',
      answer: `<p>spine1 stops announcing, and goes on listening. On spine1:</p>${block('sed -i 5s/all/none/ /etc/bird/leaf1.conf\nsed -i 5s/all/none/ /etc/bird/leaf2.conf\nbirdc configure')}<p>If you have changed something else before, choose <strong>Reset network</strong> first.</p>`,
    },
    {
      begin: 'begin-5', start: TO_5,
      hosts: ['visitors', 'leaf1', 'leaf2', 'spine1', 'web1', 'web2'], chips: ['curl -K /etc/visitors', 'ip route', 'birdc show protocols'],
      first: ['spine1-waits-for-leaf1', 'spine1-waits-for-leaf2'], also: ok => ok['spine1-waits-for-leaf1'] && ok['spine1-waits-for-leaf2'],
      checks: [...asItWas(['spine1', ...LEAVES]), ...each('uses-only-spine1', LEAVES), ...STRETCHED, 'leaf1-shares-one-to-three', 'every-visitor-gets-a-page'],
      hintChecks: [...each('runs-bird', ['spine1', ...LEAVES]), ...each('files-are-whole', ['spine1', ...LEAVES]), 'spine1-form-is-filled', 'spine1-tells-leaf1', 'spine1-tells-leaf2', ...each('hears-from-spine1', LEAVES)],
      hint(ok, wrong) {
        const before = changed(ok, ['spine1', ...LEAVES]) ?? torn(ok) ?? share(ok);
        if (before) return before;
        if (!ok['spine1-form-is-filled']) return wrong < 3
          ? '<p>The leaves still have no way to each other. Look at the sessions of spine1. Which switch is missing there?</p>'
          : '<p>spine1 does not know leaf2. On spine1, the file about leaf2 is from the time before rack 2 was there: a word in capitals stands in the place of the number. Which number does leaf2 have? Its own files say it.</p>';
        const stopped = bird(ok, ['spine1', ...LEAVES]);
        if (stopped) return stopped;
        if (!ok['spine1-waits-for-leaf1']) return `<p>spine1 has no session with leaf1 any more. It had one at the start of this step. ${AGAIN}</p>`;
        if (!ok['spine1-waits-for-leaf2']) return `<p>spine1 has no session with leaf2 yet. Compare the number in the file on spine1 with the one that leaf2 has for itself.</p>${reread('spine1')}`;
        const mute = LEAVES.find(leaf => !ok[`spine1-tells-${leaf}`]), deaf = LEAVES.find(leaf => !ok[`${leaf}-hears-from-spine1`]);
        if (mute) return `<p>spine1 has a session with both leaves. But it does not tell ${mute} the way to ${other(mute)}. Either the file on spine1 about ${mute} does not let it out, or ${other(mute)} keeps its own address from spine1. spine1 has to be in full use now.</p>`;
        if (deaf) return `<p>spine1 tells ${deaf} the way, but BIRD on ${deaf} does not take it. In step 4 you took spine1 out of use. On ${deaf}, that is still so: look at its file about spine1. Then let BIRD read it with <em>birdc configure</em>.</p>`;
        const lost = apart(ok);
        if (lost) return lost;
        return `<p>spine1 knows both leaves now. But a leaf does not use it yet, or a visitor gets no page. ${AGAIN}</p>`;
      },
      question: {
        accept: /^b$/,
        replies: [
          [/^a$/, '<p><strong>Not this one.</strong> leaf1 did not notice that web2 was gone. Somebody typed its route to the shop, and such a route stays as it is. If leaf1 had noticed, every visitor would have got a page from web1.</p>'],
          [/^c$/, '<p><strong>Not this one.</strong> spine1 was on, but it had no way to leaf2. Look at the pages that did come. Which server do they name?</p>'],
        ],
        other: '<p><strong>Not this one.</strong> When you let the visitors ask twice, the same ones get their page. leaf1 chooses the server by the addresses, so it is the same one each time.</p>',
        answer: '<p>It is B. Every page that came was from web1. web1 is in rack 1, behind leaf1, where the visitors come in. So no spine is on this way.</p>',
        right: '<p><strong>Right.</strong> web1 is behind leaf1, where the visitors come in. Only the way to web2 leads through a spine.</p>',
      },
      passed: '<p><strong>Step 5 is done.</strong> The shop works, with one spine. When spine2 is back, each leaf uses both again, and nobody has to change anything for it.</p><p>spine1 was on, and still not ready. Nobody noticed, because spine2 did all the work. So after a repair, compare the sessions and the routes with those from before, while the other spine still works.</p>',
      answer: `<p>spine1 does not know the number of leaf2. If leaf2 has 65002, use this on spine1:</p>${block('sed -i s/THEIR-AS/65002/ /etc/bird/leaf2.conf\nbirdc configure')}<p>If leaf2 has another number, take that one. This shows it on leaf2:</p>${block('cat /etc/bird/spine1.conf')}<p>If you changed a file on a leaf in step 4, change it back there too. Or choose <strong>Reset network</strong>: then leaf2 has 65002, and the leaves are as after step 3.</p>`,
    },
  ],
});
