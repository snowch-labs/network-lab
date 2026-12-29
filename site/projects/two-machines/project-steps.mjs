// The project Containers on two machines: its five steps (project.mjs). The text is in docs/projects/two-machines.md. The
// network and its checks are in scenarios/two-machines.
import { mountProject } from '../../project.mjs';
import { machine } from '../../lessons/machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
const lesson = (id, text = `lesson ${id.replace('-', '.')}`) => `<a href="../../lessons/${id}/">${text}</a>`;
const RESET = 'Choose <strong>Reset network</strong>';
// The two machines. n is the number of the machine and of its container network, and other that of the machine at the other end.
const NODES = [{node: 'node1', n: 1, other: 2, first: 'web', second: 'db'}, {node: 'node2', n: 2, other: 1, first: 'shop', second: 'mail'}];
const each = (...names) => NODES.flatMap(({node}) => names.map(name => `${node}-${name}`));
const net = n => `10.244.${n}.0/24`;

// Step 1: what the second container of each machine needs, and what was there at the start.
const joined = ({node, first, second}) => [`${node}-is-as-it-was`, `${node}-has-no-address-too-many`, `${second}-is-plugged-in`, `${second}-has-its-address`, `${second}-has-a-way-out`, `${second}-reaches-${first}`];
const JOINING = NODES.flatMap(joined);
const tooMany = ({node, n}) => `<p>${node} itself has an address that belongs to the containers. In their networks, the only one of ${node} is 10.244.${n}.1, on <code>br0</code>. Take the other one away.</p>${block('ip addr')}`;
const PINGS = ['web-reaches-shop', 'db-reaches-mail', 'shop-reaches-web', 'mail-reaches-db'];

// Steps 2 to 5: the work of step 1 has to stay. null when it does.
function changedAtHome(ok) {
  const bad = NODES.find(machine => joined(machine).some(name => !ok[name]));
  if (!bad) return null;
  if (!ok[`${bad.node}-has-no-address-too-many`]) return tooMany(bad);
  return `<p>Something on ${bad.node} that was right after step 1 is not as it was: its address on the link, its forwarding, <code>br0</code>, or a container with its cable, its one address and its default route. A new rule of nftables counts too. ${RESET}.</p>`;
}
// A route beside the one that a step asks for. null when there is none.
function wrongSize(ok) {
  const bad = NODES.find(({node}) => !ok[`${node}-has-no-other-route`]);
  return bad ? `<p>On ${bad.node}, another route covers the containers of node${bad.other} too: a default route, one for a larger network, or one for a single address. Take it away. This step wants one route, for the whole network ${net(bad.other)} and nothing else.</p>` : null;
}
const somethingElse = `<p>Everything that this step asks for is there. But a container still gets no reply from one on the other machine. Wait five seconds, and choose <strong>Check</strong> again. If that does not help, something else changed: ${RESET[0].toLowerCase() + RESET.slice(1)}, and do this step again.</p>`;

// What comes before each step: the learner's work on the steps before it, and what changed when each began.
// Step 2 is a question, and changes nothing.
const TO_2 = ['done-1'], TO_3 = [...TO_2, 'begin-3'], TO_4 = [...TO_3, 'done-3', 'begin-4'], TO_5 = [...TO_4, 'done-4', 'begin-5'];

mountProject({
  id: 'rebuild-3-project',
  name: 'Containers on two machines',
  machine,
  scenario: 'two-machines',
  place: 'the two machines', plural: true,
  steps: [
    {
      start: [],
      hosts: ['node1', 'node2'], chips: ['ip netns', 'bridge link', 'ip -n web addr'],
      checks: JOINING, hintChecks: ['db', 'mail'].flatMap(c => [`${c}-has-an-end`, `${c}-has-the-right-one`, `${c}-has-a-taken-address`, `${c}-has-no-prefix`, `${c}-end-is-on`, `${c}-ports-are-on`]),
      hint(ok) {
        const machine = NODES.find(machine => joined(machine).some(name => !ok[name])), {node, first, second} = machine;
        if (!ok[`${node}-has-no-address-too-many`]) return tooMany(machine);
        // This comes before the next one: with two owners of one address, the ping of the first container fails too.
        if (ok[`${second}-has-a-taken-address`]) return `<p>${second} has an address that belongs to ${first} or to <code>br0</code>. Two of them cannot have the same one. Take it away, and give ${second} the address of the table.</p>`;
        if (!ok[`${node}-is-as-it-was`]) return `<p>Something on ${node} that was right at the start has changed: its address on the link, its forwarding, <code>br0</code>, or ${first}. A new rule of nftables counts too. ${RESET}.</p>`;
        if (!ok[`${second}-has-an-end`]) return `<p>On ${node}, ${second} has no cable yet. A cable has two ends: one belongs in ${second}, and the other one stays on ${node}.</p>`;
        if (!ok[`${second}-is-plugged-in`]) return `<p>${second} has an interface now. But the other end of its cable is not a port of <code>br0</code> on ${node}. The end of ${first} is one: compare.</p>${block('bridge link')}`;
        if (!ok[`${second}-has-its-address`]) {
          if (ok[`${second}-has-the-right-one`]) return `<p>${second} has the right address, and another one as well. Take the other one away.</p>`;
          if (ok[`${second}-has-no-prefix`]) return `<p>${second} has its address, but without <code>/24</code>. So no other address is local for it. Take it away, and add it with the prefix.</p>`;
          return `<p>The cable of ${second} is in <code>br0</code>. But ${second} does not have just the address of the table yet, with its prefix.</p>`;
        }
        if (!ok[`${second}-end-is-on`]) return `<p>${second} has its address. But its interface is off. An end that you move into a namespace is off there.</p>`;
        if (!ok[`${second}-ports-are-on`]) return `<p>The interface in ${second} is on. But a port of <code>br0</code> on ${node} is off. Which one?</p>${block('bridge link')}`;
        if (!ok[`${second}-has-a-way-out`]) return `<p>${second} does not have the one default route that it needs. Compare its routes with those of ${first}. On ${node}:</p>${block(`ip -n ${first} route`)}`;
        return `<p>${second} has its cable, its address and its default route. But it gets no reply from ${first}. ${RESET}, and join ${second} again.</p>`;
      },
      passed: '<p><strong>Step 1 is done.</strong> Each machine has a switch of its own, with two containers on it.</p>',
      answer: `<p>On node1:</p>${block('ip link add to-db type veth peer name eth0 netns db\nip link set to-db master br0 up\nip -n db addr add 10.244.1.20/24 dev eth0\nip -n db link set eth0 up\nip -n db route add default via 10.244.1.1')}<p>On node2:</p>${block('ip -n mail addr add 10.244.2.20/24 dev eth0\nip -n mail link set eth0 up\nip -n mail route add default via 10.244.2.1')}`,
    },
    {
      start: TO_2,
      hosts: ['node1', 'node2'], chips: ['ip netns exec web ping -c 1 10.244.2.10', 'ip route'],
      question: {
        accept: /^c$/,
        replies: [
          [/^a$/, '<p><strong>Not this one.</strong> Two containers need no common switch. A router can stand between their networks, as in chapter 5, and here each machine is a router. Who says in the output of ping that it cannot go on?</p>'],
          [/^b$/, `<p><strong>Not this one.</strong> web has a default route, and it leads to node1. Look at it on node1:</p>${block('ip -n web route')}<p>Then ping shop from web. Whose address does the message come from?</p>`],
          [/^d$/, '<p><strong>Not this one.</strong> It is true that node2 has no way back. But nothing has come to node2 yet. When only the way back is missing, ping stays silent. Here it prints a message. Whose address does the message come from?</p>'],
        ],
        other: '<p><strong>Not this one.</strong> Ping shop from web, and read whose address the message comes from.</p>',
        answer: `<p>It is C. On node1, ping shop from web:</p>${block('ip netns exec web ping -c 1 10.244.2.10')}<p>The message comes from 10.244.1.1. This is node1, so the packet got there. Then look at the routes of node1:</p>${block('ip route')}<p>None of them is for 10.244.2.0/24.</p>`,
        right: '<p><strong>Right.</strong> web sends its packet to node1, by its default route. node1 is the router there, and it says <em>Destination Net Unreachable</em>: it has no route to 10.244.2.0/24.</p>',
      },
      passed: '<p>node2 has no route to 10.244.1.0/24 either. So a reply would not get back.</p>',
    },
    {
      begin: 'begin-3', start: TO_3,
      hosts: ['node1', 'node2'], chips: ['ip route', 'ip netns exec web ping -c 1 10.244.2.10', 'tcpdump -n -c 4 icmp'],
      checks: [...JOINING, ...each('has-a-route', 'has-no-other-route'), ...PINGS], hintChecks: each('has-any-route'),
      hint(ok) {
        const home = changedAtHome(ok), size = wrongSize(ok);
        if (home) return home;
        if (size) return size;
        const [bad, more] = NODES.filter(({node}) => !ok[`${node}-has-a-route`]), wrong = NODES.find(({node}) => !ok[`${node}-has-a-route`] && ok[`${node}-has-any-route`]);
        if (!bad) return somethingElse;
        if (wrong) return `<p>${wrong.node} needs one route to ${net(wrong.other)}, which names node${wrong.other} as the next router, with its address on the link. What stands there now is another route, or more than one.</p>${block('ip route')}`;
        if (more) return '<p>Neither machine knows a way to the containers of the other one. Which address does the other machine have on the link?</p>';
        return `<p>node${bad.other} knows a way to the containers of ${bad.node} now. But a reply has to come back, and ${bad.node} has no route to ${net(bad.other)} yet.</p>`;
      },
      passed: '<p><strong>Step 3 is done.</strong> Every container reaches the other three. Each machine is a router for its containers.</p><p>Before you go on, look at the link. web pings shop all the time. On node2, which addresses do the packets have?</p><pre class="code-block code-form">tcpdump -n -c 4 icmp</pre><details class="step-more"><summary>What should I see?</summary><p>The addresses of the containers: 10.244.1.10 and 10.244.2.10. The link carries their packets as they are.</p></details>',
      answer: `<p>Each machine needs a route to the containers of the other one. On node1:</p>${block('ip route add 10.244.2.0/24 via 192.168.10.2')}<p>On node2:</p>${block('ip route add 10.244.1.0/24 via 192.168.10.1')}<p>If there is a wrong route already, take it away with <code>del</code> in place of <code>add</code>.</p>`,
    },
    {
      begin: 'begin-4', start: TO_4,
      hosts: ['node1', 'node2'], chips: ['ip route', 'ip neigh', 'bridge fdb show dev vxlan1', 'man bridge'],
      checks: [...JOINING, ...each('keeps-its-tunnel', 'routes-into-the-tunnel', 'has-no-other-route', 'knows-the-neighbour', 'knows-the-machine'), ...PINGS],
      hintChecks: each('has-any-route', 'has-a-fixed-neighbour', 'has-an-entry', 'sends-all-to-one'),
      hint(ok) {
        const home = changedAtHome(ok), size = wrongSize(ok), first = name => NODES.find(({node}) => !ok[`${node}-${name}`]);
        if (home) return home;
        let bad = first('keeps-its-tunnel');
        if (bad) return `<p>On ${bad.node}, <code>vxlan1</code> is not as the page made it: it is off or gone, it has other settings, or its address has changed. It was right. ${RESET}.</p>`;
        if (size) return size;
        if ((bad = first('routes-into-the-tunnel'))) return ok[`${bad.node}-has-any-route`]
          ? `<p>${bad.node} has a route to ${net(bad.other)}, but its next router is not the other end of the tunnel. The next router stands after <em>via</em>. In this step it is the address of <code>vxlan1</code> on node${bad.other}: the picture has it.</p>`
          : `<p>${bad.node} has no route to ${net(bad.other)} now. In this step it leads through the tunnel. Which address does the other end of the tunnel have?</p>`;
        if ((bad = first('knows-the-neighbour'))) return ok[`${bad.node}-has-a-fixed-neighbour`]
          ? `<p>On ${bad.node}, the entry for 10.244.0.${bad.other} has a wrong hardware address. It has to be that of <code>vxlan1</code> on node${bad.other}. The picture has it.</p>`
          : ok[`${bad.node}-sends-all-to-one`]
            ? `<p>The tunnel on ${bad.node} sends every frame that it does not know to one address, and the questions of ARP too. With two machines that can work, but with three it cannot. This step wants two entries for the other end itself: a fixed neighbour, and a line in the table.</p>`
            : `<p>The routes are right. But ${bad.node} has no fixed entry with the hardware address of 10.244.0.${bad.other}. ARP cannot find it, because the tunnel does not know where to send the question. Enter the neighbour by hand.</p>`;
        if ((bad = first('knows-the-machine'))) {
          if (ok[`${bad.node}-has-an-entry`]) return `<p>The table of <code>vxlan1</code> on ${bad.node} has the right hardware address, but sends its frames to the wrong place. The outer packet has to go to the machine itself: to the address of node${bad.other} on the link, and to the port of the tunnel, so no other port stands in the line. First take the wrong line away: the same command, with <code>del</code> in place of <code>add</code>.</p>`;
          if (ok[`${bad.node}-sends-all-to-one`]) return `<p>On ${bad.node}, the tunnel sends every frame that it does not know to one address. With two machines that can work, but with three it cannot. Enter the hardware address of the other end itself, as Flannel does.</p>`;
          return `<p>${bad.node} knows its neighbour now. But its tunnel does not know at which machine the hardware address 02:00:00:00:00:0${bad.other} is. That belongs in its table (${lesson('4-2')}). In the manual of <em>bridge</em>, <em>fdb add</em> has some words that are only for VXLAN.</p>`;
        }
        return somethingElse;
      },
      passed: '<p><strong>Step 4 is done.</strong> The link between the machines knows nothing of the containers now. It could lead through any routers, as long as the two machines reach each other.</p><p>Before you go on, look at the link again. On node2:</p><pre class="code-block code-form">tcpdump -n -c 2 udp</pre><p>Then send a packet of 1500 bytes that nobody may split (lesson 7.3). What does ping say? On node1:</p><pre class="code-block code-form">ip netns exec web ping -c 1 -M do -s 1472 10.244.2.10</pre><details class="step-more"><summary>What should I see?</summary><p>Each packet has two lines. The first one is the outer packet, from 192.168.10.1 to 192.168.10.2 or back, to port 4789. The second one is that of the containers, inside. And ping says <em>Frag needed</em>, or the second time <em>message too long</em>, with an MTU of 1450: the tunnel has less room than the link.</p></details>',
      answer: `<p>The word in the manual is <code>dst</code>. On node1:</p>${block('ip route add 10.244.2.0/24 via 10.244.0.2\nip neigh replace 10.244.0.2 lladdr 02:00:00:00:00:02 dev vxlan1\nbridge fdb add 02:00:00:00:00:02 dev vxlan1 dst 192.168.10.2')}<p>On node2:</p>${block('ip route add 10.244.1.0/24 via 10.244.0.1\nip neigh replace 10.244.0.1 lladdr 02:00:00:00:00:01 dev vxlan1\nbridge fdb add 02:00:00:00:00:01 dev vxlan1 dst 192.168.10.1')}<p>If there is a wrong entry already, take it away with <code>del</code> in place of <code>add</code> or <code>replace</code>.</p>`,
    },
    {
      begin: 'begin-5', start: TO_5,
      hosts: ['node1', 'node2'], chips: ['cat /etc/bird/bgp.conf', 'birdc show protocols', 'ip route', 'tcpdump -n -c 4 icmp'],
      // BIRD needs some seconds. The pings of the other checks come after its routes.
      first: each('session-is-up', 'learned-the-route'),
      checks: [...JOINING, ...each('has-no-tunnel', 'names-the-other', 'session-is-up', 'learned-the-route', 'has-no-other-route'), ...PINGS],
      hintChecks: each('has-a-typed-route', 'file-has-no-mistake', 'announces', 'takes-routes', 'runs-bird'),
      question: {
        accept: /^b$/,
        replies: [
          [/^a$/, '<p><strong>Not this one.</strong> This is what the link carried in step 4. The tunnel is gone now. When BIRD has written its routes, look at the pings on node2, as in step 3:</p><pre class="code-block code-form">tcpdump -n -c 4 icmp</pre>'],
          [/^c$/, '<p><strong>Not this one.</strong> BGP carries only news: which network is behind which machine. It does not carry the packets of the containers. When BIRD has written its routes, look at the pings on node2, and at the addresses of each:</p><pre class="code-block code-form">tcpdump -n -c 4 icmp</pre>'],
          [/^d$/, '<p><strong>Not this one.</strong> The addresses are those of the containers. But is there less room? When BIRD has written its routes, send a packet of 1500 bytes that nobody may split. On node1:</p><pre class="code-block code-form">ip netns exec web ping -c 1 -M do -s 1472 10.244.2.10</pre>'],
        ],
        other: '<p><strong>Not this one.</strong> When BIRD has written its routes, look at the pings on the link.</p>',
        answer: '<p>It is B. tcpdump on node2 shows the addresses of the containers, and nothing around them:</p><pre class="code-block code-form">tcpdump -n -c 4 icmp</pre><p>And a packet of 1500 bytes gets through:</p><pre class="code-block code-form">ip netns exec web ping -c 1 -M do -s 1472 10.244.2.10</pre>',
        right: '<p><strong>Right.</strong> The link carries the packets as the containers sent them, as in step 3. BGP brought only the news of where to send them.</p>',
      },
      hint(ok) {
        const home = changedAtHome(ok), size = wrongSize(ok), first = name => NODES.find(({node}) => !ok[`${node}-${name}`]);
        if (home) return home;
        let bad = first('has-no-tunnel');
        if (bad) return `<p>${bad.node} has a tunnel again. This step joins the machines without one. Take it away:</p>${block('ip link del NAME')}`;
        if ((bad = NODES.find(({node}) => ok[`${node}-has-a-typed-route`]))) return `<p>${bad.node} has a route to the containers of node${bad.other} that somebody typed. Take it away. In this step BIRD writes the route.</p>`;
        if (size) return size;
        if ((bad = first('names-the-other'))) return `<p>The file on ${bad.node} does not name the other machine yet. Its first two lines need the address of node${bad.other} on the link, and the number 64512 twice.</p>${block('cat /etc/bird/bgp.conf')}`;
        if ((bad = first('file-has-no-mistake'))) return `<p>BIRD cannot read the file on ${bad.node}. The message of BIRD has the number of the line. Compare it with the file on the other machine, or choose <strong>Reset network</strong>.</p>`;
        if ((bad = first('runs-bird'))) return `<p>BIRD does not run on ${bad.node}. Start it there:</p>${block('bird')}`;
        if (!ok['node1-session-is-up'] || !ok['node2-session-is-up']) return `<p>Both files name the other machine, and BIRD runs on both. But there is no session. BIRD reads its file only when it starts, or when you tell it to. On both machines:</p>${block('birdc configure')}<p>Then count to five, and choose <strong>Check</strong> again.</p>`;
        if ((bad = first('learned-the-route'))) {
          const from = `node${bad.other}`;
          if (!ok[`${from}-announces`]) return `<p>The two machines have a session. But ${bad.node} has no route to ${net(bad.other)} from it. What does the last line of the file on ${from} let BIRD tell the other one? (${lesson('18-3', 'Lesson 18.3')})</p>`;
          if (!ok[`${bad.node}-takes-routes`]) return `<p>${from} tells ${bad.node} about its containers. But the last line of the file on ${bad.node} does not let BIRD take the news. At the start, <em>import all</em> stood there.</p>`;
          return `<p>The two files let BIRD tell and take the route to ${net(bad.other)}. But ${bad.node} does not have it yet. BIRD reads its file again only when you tell it to. On both machines:</p>${block('birdc configure')}`;
        }
        return somethingElse;
      },
      passed: '<p>One thing is new: who writes the routes. In step 3 it was you. Now it is BIRD, from what the other machine tells it.</p><p>With VXLAN, each packet had another one around it. That took 50 bytes of its room: 1450 in place of 1500.</p>',
      answer: `<p>On node1:</p>${block('sed -i s/THEIR-ADDRESS/192.168.10.2/ /etc/bird/bgp.conf\nsed -i s/none/all/ /etc/bird/bgp.conf\nbird')}<p>On node2:</p>${block('sed -i s/THEIR-ADDRESS/192.168.10.1/ /etc/bird/bgp.conf\nsed -i s/none/all/ /etc/bird/bgp.conf\nbird')}<p>Where BIRD runs already, use this in place of the last command:</p>${block('birdc configure')}`,
    },
  ],
});
