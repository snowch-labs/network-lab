// The project of Part 4, Join three independent networks: its five steps (project.mjs). The text is in
// docs/projects/three-networks.md. The network and its checks are in scenarios/three-networks.
import { mountProject } from '../../project.mjs';
import { machine } from '../../lessons/machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
const lesson = (id, text = `Lesson ${id.replace('-', '.')}`) => `<a href="../../lessons/${id}/">${text}</a>`;
const RESET = 'choose <strong>Reset network</strong>', CHECK = 'choose <strong>Check</strong> again';
const p = (...lines) => lines.map(line => line.startsWith('<pre') ? line : `<p>${line}</p>`).join('');
const NORTH = ['r1', 'r2', 'r3'], ROUTERS = [...NORTH, 'r4', 'r5'], OUTER = ['r2', 'r3', 'r4', 'r5'], ENDS = ['r4', 'r5'];
const OWNER = {r2: 'North', r3: 'North', r4: 'East', r5: 'South'};
const each = (hosts, name) => hosts.map(host => `${host}-${name}`);

// The checks, in groups. Those that wait for something to settle run first.
const usual = hosts => [...each(hosts, 'files-can-be-read'), ...each(hosts, 'uses-its-files'), ...hosts.map(host => `nobody-typed-a-route-on-${host}`)];
const JOINED = ['r1-has-its-neighbours', 'r3-has-its-neighbours'], SPARES = ['r1-spares-the-old-line', 'r3-spares-the-old-line'], OSPF = [...JOINED, ...SPARES];
const SESSIONS = each(['r1', 'r2', 'r3', 'r5'], 'has-its-sessions');
const NAMES = [...each(NORTH, 'names-its-inside-neighbours'), 'r2-names-r4', 'r3-names-r5', ...each(ENDS, 'names-its-neighbours')];
const WAYS = ['north-goes-through-east', 'south-goes-through-east', 'r3-spares-the-satellite', 'south-has-the-spare-ways'];
const TELLS = ['r4-keeps-its-numbers', ...each(OUTER, 'tells-the-right-networks')], DOORS = [...each(OUTER, 'takes-the-others'), ...each(OUTER, 'guards-its-doors')];
const BFD = ['asks-for-bfd', 'notices-within-a-second', 'sends-at-most-five', 'forgives-one-packet'].flatMap(name => each(ENDS, name));
const COPIES = ['copies-stay-off-the-satellite', 'others-may-use-the-satellite', 'copies-arrive'];
const REACH = ['pc-reaches-server', 'archive-reaches-server'];

const changed = (host, what) => p(`On ${host}, ${what} has changed, and it was right. Put it back, or ${RESET} and do this step again.`);
const wait = what => p(`${what} The routers may need a moment. Count to ten, and ${CHECK}. If that does not help, something else has changed: ${RESET}, and do this step again.`);

// What can be wrong at every step, on any of these routers: a typed route, a file that BIRD cannot read, or one that it has not read. null when
// nothing is.
function trouble(ok, hosts) {
  const not = name => hosts.find(host => !ok[`${host}-${name}`]), typed = hosts.find(host => !ok[`nobody-typed-a-route-on-${host}`]), mistake = not('files-can-be-read'), unread = not('uses-its-files');
  if (typed) return p(`${typed} has a route that somebody typed. It would stay when the network changes, so all routes should come from BIRD. Delete it, or ${RESET}.`);
  if (mistake) return p(`BIRD cannot read its files on ${mistake}. Either a word in capitals still stands in the place of a value, or there is a mistake. On ${mistake}, this prints the file, the line and the place:`, block('bird -p'), `If you do not find it, ${RESET}.`);
  if (unread) return p(`The files on ${unread} can be read now. But no BIRD there has read them since the last change. If BIRD runs on ${unread}, tell it to:`, block('birdc configure'), 'If it does not run, start it:', block('bird'));
  return null;
}
const apart = p(`r1, r2 and r3 are not all neighbours of each other. All three lines between them have to work, the old one as well. If a line is off, turn it on. If you have just started BIRD, count to ten and ${CHECK}. If that does not help, ${RESET}.`);
// What was right in the steps before, and has to stay right.
function inside(ok) {
  if (!JOINED.every(name => ok[name])) return apart;
  if (!SPARES.every(name => ok[name])) return p(`Inside North, something goes over the old line. If a line there was off a moment ago, count to ten and ${CHECK}. If that does not help, a cost has changed: ${RESET}.`);
  const own = NORTH.find(host => !ok[`${host}-names-its-inside-neighbours`]);
  if (own) return changed(own, 'a file about another router of North');
  if (!ok['r2-names-r4']) return changed('r2', 'one of the first two lines of the file about r4');
  if (!ok['r3-names-r5']) return changed('r3', 'one of the first two lines of the file about r5');
  const other = ENDS.find(host => !ok[`${host}-names-its-neighbours`]);
  return other ? changed(other, 'one of the first two lines of a file about a neighbour') : null;
}
function sessions(ok) {
  if (SESSIONS.every(name => ok[name])) return null;
  return p(`The files name the right neighbours, but a session is not up. Count to ten, and ${CHECK}. If that does not help, a line between two routers may be off. Turn it on again, or ${RESET}.`);
}
function announced(ok) {
  if (!ok['r4-keeps-its-numbers']) return changed('r4', 'a local preference');
  if (!ok['r4-tells-the-right-networks']) return changed('r4', 'a filter for what goes out');
  if (!ok['r2-tells-the-right-networks']) return p('On r2, look at the filter for what goes out to r4. Which networks may East reach through North? The filter should let these out, and nothing else.');
  if (!ok['r3-tells-the-right-networks']) return p('On r3, look at the filter for what goes out to r5. Which networks may South reach through North? The filter should let these out, and nothing else.');
  if (!ok['r5-tells-the-right-networks']) return p('On r5, look at both filters for what goes out. For whom does South carry packets? Each of the two should let one network out, and nothing else.');
  return null;
}
function ways(ok) {
  if (!ok['north-goes-through-east']) return p('What North sends to South should take the way through East. What decides before the length of the path? Which router of North hears of the way through East, and which one of the way over the satellite?');
  if (!ok['r3-spares-the-satellite']) return p(`What the pc sends goes through East now. But r3 has no way over the satellite behind that. On r3, look at the filter for what comes in from r5: a way that is refused cannot take over. If the filter takes everything, count to ten, and ${CHECK}.`);
  if (!ok['south-goes-through-east']) return p('North\'s packets to South go through East now. But the replies come back over the satellite. North cannot decide that. Which router can?');
  if (!ok['south-has-the-spare-ways']) return p(`On r5, a way over the satellite is missing, and South needs it in an emergency. Look at the filter for what comes in from r3: a way that is refused cannot take over. If the filter takes everything, count to ten, and ${CHECK}.`);
  return null;
}
function doors(ok) {
  const wrong = OUTER.find(host => !ok[`${host}-takes-the-others`]), open = OUTER.find(host => !ok[`${host}-guards-its-doors`]);
  if (wrong) return p(`On ${wrong}, a filter for what comes in refuses a network that is not ${OWNER[wrong]}'s own. ${OWNER[wrong]} needs the way to it.`);
  if (open) return p(`On ${open}, a filter for what comes in still lets ${OWNER[open]}'s own network in, or a part of it. The rule should name the network of ${OWNER[open]}. The sign <em>~</em> has to stay: it fits the parts too.`);
  return null;
}

// What comes before each step: the learner's work on the steps before it, and what changed when each began.
const TO_2 = ['done-1', 'begin-2'], TO_3 = [...TO_2, 'done-2', 'begin-3'], TO_4 = [...TO_3, 'done-3', 'begin-4'], TO_5 = [...TO_4, 'done-4', 'begin-5'];
const HOSTS = [...ROUTERS, 'pc', 'server', 'archive'];

mountProject({
  id: 'part-4-project',
  name: 'The project of Part 4',
  machine,
  scenario: 'three-networks',
  steps: [
    {
      start: [],
      hosts: [...NORTH, 'pc'], chips: ['cat -n /etc/bird/ospf.conf', 'birdc show ospf neighbors', 'ip route'],
      checks: [...OSPF, ...usual(NORTH)], hintChecks: ['r1-shares-the-old-line', 'r3-shares-the-old-line'],
      hint(ok, wrong) {
        const stuck = trouble(ok, NORTH), busy = ['r1', 'r3'].filter(host => !ok[`${host}-spares-the-old-line`]);
        if (stuck) return stuck;
        if (!JOINED.every(name => ok[name])) return apart;
        const shares = busy.find(host => ok[`${host}-shares-the-old-line`]);
        if (shares) return p(`For ${shares}, the old line costs as much as the way round, so OSPF uses both. The old line has to cost more.`);
        if (busy.length === 2) return wrong < 3
          ? p('r1 and r3 still send over the old line. Add up the costs of each way. How many lines does the way round have?')
          : p('r1 and r3 still send over the old line. The way round goes over two lines. So the old line has to cost more than those two together, at both of its ends.');
        if (busy.length) return p(`${busy[0]} still sends over the old line, and the router at the other end does not. Each router uses its own cost for what it sends. Look at the cost of this line on ${busy[0]}.`);
        return wait('The costs are right.');
      },
      passed: p('<strong>Step 1 is done.</strong> The routers of North have found every way inside it. The old line waits, and takes over by itself when another one breaks.'),
      answer: p('The way round has two lines. With 10 for each of them, the old line has to cost more than 20, at both ends. It is <code>eth2</code> on r1, and <code>eth0</code> on r3. On r1:', block('sed -i 4s/COST/100/ /etc/bird/ospf.conf\nsed -i s/COST/10/ /etc/bird/ospf.conf\nbird'), 'On r2:', block('sed -i s/COST/10/ /etc/bird/ospf.conf\nbird'), 'On r3:', block('sed -i 2s/COST/100/ /etc/bird/ospf.conf\nsed -i s/COST/10/ /etc/bird/ospf.conf\nbird'), 'If BIRD runs there already, use <em>birdc configure</em> in place of <em>bird</em>. If you have changed something else before, choose <strong>Reset network</strong> first.'),
    },
    {
      begin: 'begin-2', start: TO_2,
      hosts: HOSTS, chips: ['birdc show protocols', 'birdc configure', 'ip route'],
      checks: [...SESSIONS, ...OSPF, ...usual(ROUTERS), ...NAMES, ...REACH, 'pc-reaches-archive'],
      hint(ok, wrong) {
        const stuck = trouble(ok, ROUTERS), own = NORTH.find(host => !ok[`${host}-names-its-inside-neighbours`]), other = ENDS.find(host => !ok[`${host}-names-its-neighbours`]);
        const [from, to] = !ok['r2-names-r4'] ? ['r2', 'r4'] : ['r3', 'r5'];
        if (stuck) return stuck;
        if (own) return wrong < 3
          ? p(`On ${own}, look at the files about the other routers of North. Which AS do these routers belong to?`)
          : p(`On ${own}, look at the files about the other routers of North. They belong to the same AS as ${own}, so both numbers in each file are 65010. The addresses in these files were right.`);
        if (!ok[`${from}-names-${to}`]) return p(`On ${from}, the file about ${to} does not fit the table and the picture. The second line has the address of ${to} on the line between the two, and then its AS number. The first line was right.`);
        if (other) return changed(other, 'one of the first two lines of a file about a neighbour');
        return inside(ok) ?? sessions(ok) ?? wait('All sessions are up. But a host does not reach another one yet.');
      },
      passed: p('<strong>Step 2 is done.</strong> Every host reaches every other one, and nobody typed a route.', 'Look at the routes of r4 before you go on. North announces even the lines between its own routers. Not every owner wants that.'),
      answer: p('Inside North, the neighbours have the same AS number as the router itself. On r1:', block('sed -i s/NUMBER/65010/ /etc/bird/r2.conf\nsed -i s/NUMBER/65010/ /etc/bird/r3.conf\nbirdc configure'), 'On r2:', block('sed -i s/NUMBER/65010/ /etc/bird/r1.conf\nsed -i s/NUMBER/65010/ /etc/bird/r3.conf\nsed -i s/NUMBER/65020/ /etc/bird/r4.conf\nsed -i s/ADDRESS/10.7.24.4/ /etc/bird/r4.conf\nbirdc configure'), 'On r3:', block('sed -i s/NUMBER/65010/ /etc/bird/r1.conf\nsed -i s/NUMBER/65010/ /etc/bird/r2.conf\nsed -i s/NUMBER/65030/ /etc/bird/r5.conf\nsed -i s/ADDRESS/10.7.35.5/ /etc/bird/r5.conf\nbirdc configure'), 'If you have changed something else before, choose <strong>Reset network</strong> first.'),
    },
    {
      begin: 'begin-3', start: TO_3,
      hosts: HOSTS, chips: ['birdc configure', 'birdc show route', 'ip route'],
      checks: [...SESSIONS, ...OSPF, ...usual(ROUTERS), ...NAMES, ...TELLS, ...WAYS, ...REACH],
      hint(ok) {
        return trouble(ok, ROUTERS) ?? inside(ok) ?? announced(ok) ?? sessions(ok) ?? ways(ok) ?? wait('The filters and the ways are as the owners wish. But a host does not reach another one yet.');
      },
      passed: p('<strong>Step 3 is done.</strong> The packets between North and South go through East, there and back. The satellite is ready, and no packet of a host uses it until it is needed.', 'One number on one router of North is enough. The other two follow it, because the routers of one network tell each other the local preference.'),
      answer: p('r2 hears of the way through East. So the routes from r4 get a higher number there, and r2 tells r1 and r3. To East, North announces its own network and that of South. On r2:', block('sed -i s/100/200/ /etc/bird/r4.conf\nsed -i s/OTHER/10.7.5.0/ /etc/bird/r4.conf\nbirdc configure'), 'To South, North announces its own network and that of its customer, East. On r3:', block('sed -i s/OTHER/10.7.4.0/ /etc/bird/r5.conf\nbirdc configure'), 'South prefers the way through East, and announces only its own network to both. On r5:', block('sed -i s/100/200/ /etc/bird/r4.conf\nsed -i s/OWN/10.7.5.0/ /etc/bird/r4.conf\nsed -i s/OWN/10.7.5.0/ /etc/bird/r3.conf\nbirdc configure'), 'Other numbers are right too, as long as the way through East has the higher one. If you have changed something else before, choose <strong>Reset network</strong> first.'),
    },
    {
      begin: 'begin-4', start: TO_4,
      hosts: HOSTS, chips: ['ip route', 'birdc show route', 'birdc configure'],
      checks: [...SESSIONS, 'false-route-is-gone', ...OSPF, ...usual(ROUTERS), ...NAMES, ...TELLS, ...DOORS, ...WAYS, 'pc-reaches-r1', ...REACH],
      hint(ok) {
        const open = OUTER.find(host => !ok[`${host}-files-can-be-read`]);
        if (open && !ok['pc-reaches-r1']) return p('The pc does not reach r1, although they are on one network. On r1, look at the routes. Two of them fit the address of the pc. Which one wins, and from which AS does it come?');
        return trouble(ok, ROUTERS) ?? doors(ok) ?? inside(ok) ?? announced(ok) ?? sessions(ok) ?? ways(ok) ?? wait('Every door is closed. But a host does not reach another one yet.');
      },
      passed: p('<strong>Step 4 is done.</strong> North does not take a false route to its own network any more, whoever announces it. The same mistake cannot cut East or South off from their own hosts either.'),
      answer: p('r4 announces 10.7.1.0/25, the lower half of North\'s network, and r2 believed it. Each network refuses its own addresses at all its doors. On r2:', block('sed -i s/OWN/10.7.1.0/ /etc/bird/r4.conf\nbirdc configure'), 'On r3:', block('sed -i s/OWN/10.7.1.0/ /etc/bird/r5.conf\nbirdc configure'), 'On r4:', block('sed -i s/OWN/10.7.4.0/ /etc/bird/r2.conf\nsed -i s/OWN/10.7.4.0/ /etc/bird/r5.conf\nbirdc configure'), 'On r5:', block('sed -i s/OWN/10.7.5.0/ /etc/bird/r3.conf\nsed -i s/OWN/10.7.5.0/ /etc/bird/r4.conf\nbirdc configure'), 'If you have changed something else before, choose <strong>Reset network</strong> first.'),
    },
    {
      begin: 'begin-5', start: TO_5,
      hosts: HOSTS, chips: ['birdc show bfd sessions', 'birdc configure', 'man ip-rule'],
      checks: ['r4-hears-r5', 'r5-hears-r4', ...SESSIONS, ...OSPF, ...usual(ROUTERS), ...NAMES, 'r4-keeps-its-numbers', ...each(OUTER, 'filters-are-right'), ...BFD, ...COPIES, ...WAYS, ...REACH],
      hint(ok, wrong) {
        const silent = ENDS.find(host => !ok[`${host}-asks-for-bfd`]), all = name => ENDS.every(host => ok[`${host}-${name}`]), filter = OUTER.find(host => !ok[`${host}-filters-are-right`]);
        const before = trouble(ok, ROUTERS) ?? inside(ok) ?? (!ok['r4-keeps-its-numbers'] ? changed('r4', 'a local preference') : filter ? changed(filter, 'a filter') : null);
        if (before) return before;
        if (silent) return p(`On ${silent}, the session with ${silent === 'r4' ? 'r5' : 'r4'} does not ask for BFD. Both ends of a line have to ask for it.`);
        if (!ok['r4-hears-r5'] || !ok['r5-hears-r4'] || !['notices-within-a-second', 'sends-at-most-five', 'forgives-one-packet'].some(name => ok[`r4-${name}`] || ok[`r5-${name}`])) return p(`Both ends ask for BFD, but they do not hear each other yet. If the line has just been broken, wait until it works again, and ${CHECK}. If that does not help, look at the addresses of r4 and r5. The file for BFD has to name the interface whose address begins with 10.7.45.`);
        if (!all('sends-at-most-five')) return p('The times of BFD do not fit the wishes yet: r4 and r5 send more than five packets in a second.');
        if (!all('forgives-one-packet')) return p('The times of BFD do not fit the wishes yet: one missing packet is enough to end the session.');
        if (!all('notices-within-a-second')) return p('The times of BFD do not fit the wishes yet: the last column of its list says how long it takes until a silent neighbour counts as gone. That is more than a second. Each router tells the other its times, so give both the same.');
        if (sessions(ok)) return sessions(ok);
        if (!ok['others-may-use-the-satellite']) return p('r3 now refuses packets that may use the satellite. Only those that come from 10.7.4.20 should stay away. Look at the rules, and delete the one that is too wide:', block('ip rule'));
        if (!ok['copies-arrive']) return p('The radio link works, and the copies do not get to the archive over it. If they were refused while the link was silent, choose <strong>Check</strong> again. If that does not help, a router on the usual way refuses them. This shows the rules of a router:', block('ip rule'), 'Only r3 should refuse the copies: it is the last router before the satellite.');
        if (!ok['copies-stay-off-the-satellite']) return wrong < 3
          ? p('BFD is ready. But r3 would still send the copies over the satellite. A route looks only at where a packet goes, and here it matters where it comes from. The manual page of <em>ip rule</em> has a word for that among the selectors. One of the types under DESCRIPTION can stand in the place of the action.')
          : p('BFD is ready. But r3 would still send the copies over the satellite. A rule there has to choose packets by <em>from</em>, and to refuse them. The types <em>blackhole</em>, <em>unreachable</em> and <em>prohibit</em> all do that.');
        return ways(ok) ?? wait('Everything is set for the emergency. But a host does not reach another one yet.');
      },
      passed: p('<strong>Step 5 is done.</strong> When the radio link falls silent, the satellite takes over within about a second, and the copies wait until the link is back.', 'Try it once more. On the pc:', block('ping -q -i 0.1 -c 70 10.7.5.10'), 'Within fifteen seconds after that, ping the archive from the server, first as the copies do and then as everybody else:', block('ping -c 1 -I 10.7.4.20 10.7.5.10\nping -c 1 10.7.5.10')),
      answer: p('On r4 and on r5, three packets every 300 milliseconds make 0.9 seconds:', block('sed -i s/TIME/300/ /etc/bird/bfd.conf\nsed -i s/COUNT/3/ /etc/bird/bfd.conf'), 'On r4, let the session with r5 ask for BFD:', block('sed -i s/off/on/ /etc/bird/r5.conf\nbirdc configure'), 'On r5, let the session with r4 ask for it:', block('sed -i s/off/on/ /etc/bird/r4.conf\nbirdc configure'), 'On r3, refuse what comes from the copies. The words <em>blackhole</em> and <em>unreachable</em> are right too:', block('ip rule add from 10.7.4.20 prohibit'), 'If you have changed something else before, choose <strong>Reset network</strong> first.'),
    },
  ],
});
