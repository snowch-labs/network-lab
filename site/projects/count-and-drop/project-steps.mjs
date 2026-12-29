// The project "Count unwanted traffic, then drop it" of Part 7: its four steps (project.mjs). The text is in
// docs/projects/count-and-drop.md. The network and its checks are in scenarios/count-and-drop. The fields of the page hold the files of the
// server as the scenario has them (file-field.mjs), and bpf-cc compiles them in the guest (spike/v86/guest/bpf-cc).
import { mountFiles } from '../../file-field.mjs';
import { mountProject } from '../../project.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../../lessons/machine/machine.mjs';

const kernel = programs('bpf-tools', 'bpftool'), compiler = programs('bpf-cc', 'the compiler');
const tools = {name: 'the compiler and bpftool', put: async guest => await kernel.put(guest) && await compiler.put(guest)};

const block = command => `<pre class="code-block code-form">${command}</pre>`;
const RESET = 'Choose <strong>Reset network</strong>';
const compile = name => `bpf-cc -o /srv/${name}.o /srv/${name}.c`, OFF = 'ip link set dev eth0 xdp off', attach = name => `ip link set dev eth0 xdp obj /srv/${name}.o sec xdp`;
const close = port => `bpftool map update name closed key ${port} 0 0 0 value 0 0 0 0`;
const SHOW = 'ip link show dev eth0', VISIT = 'sh /srv/visit.sh', HOSTS = ['server', 'visitors'];
const FOR_VISITORS = ['visitors-get-the-time', 'visitors-get-the-page', 'other-ports-go-on', 'a-senders-port-does-not-count'];
// visitors-ask comes first: it writes down what the next four read.
const KEPT = ['visitors-ask', ...FOR_VISITORS, 'device-still-sends'];
const file = name => [`${name}-compiles`, `${name}-is-taken`, `${name}-is-loaded`];
const lost = ok => FOR_VISITORS.some(key => !ok[key]);

const silent = `<p>What nobody asked for does not come any more, and at first it did. ${RESET}.</p>`;
const other = `<p>Something else changed. ${RESET}, and do this step again.</p>`;
// The way from the file to the interface, from its beginning. null when the program of the file is at eth0.
function onTheWay(ok, name, more = '') {
  if (!ok[`${name}-compiles`]) return `<p>The compiler does not take the file. On the server, compile it and read what it says. After the name of the file stands the number of the line:</p>${block(compile(name))}`;
  if (!ok[`${name}-is-taken`]) return `<p>The file compiles, but the verifier refuses the program. On the server, attach it and read the end of the list that it prints.${name === 'count' ? '' : ' The part “When the verifier says no” of this step explains it.'}</p>`;
  if (!ok['a-program-is-at-eth0'] && name === 'drop' && ok['the-kernel-refuses-none']) return `<p>The server does not refuse packets for port 161 any more, but tcpdump still sees them. So something drops them later than XDP does. Attach your program at <code>eth0</code>:</p>${block(attach(name))}`;
  if (!ok['a-program-is-at-eth0']) return `<p>No XDP program is at <code>eth0</code> of the server. Compile the file, and attach it:</p>${block(attach(name))}`;
  if (!ok[`${name}-is-loaded`]) return `<p>The program at <code>eth0</code> is not the one that your file makes. Compile the file again. Then take the old program away, and attach the new one.${more} If you loaded the old one with <em>xdpgeneric</em>, use that word here too:</p>${block(OFF)}`;
  return null;
}
// Visitors are lost, and not by the program of the file.
const notYours = ok => ok['a-program-is-at-eth0'] ? oldProgram : `<p>Some visitors get no answer any more, and no XDP program is at <code>eth0</code>. So something else stops them. ${RESET}.</p>`;
const oldProgram = `<p>Some visitors get no answer any more, and the program at <code>eth0</code> is not the one that your file makes. Take it away, or choose <strong>Reset network</strong>:</p>${block(OFF)}`;
const strange = first => `<p>The map has a port that does not belong there. ${first}Take out every entry except those of the two ports that nobody asked for. This takes out port 7:</p>${block('bpftool map delete name closed key 7 0 0 0')}`;
const notThis = text => `<p><strong>Not this one.</strong> ${text}</p>`;

mountProject({
  id: 'part-7-project',
  name: 'The project Count unwanted traffic, then drop it',
  machine: {...machine, tools},
  scenario: 'count-and-drop',
  files: mountFiles,
  steps: [
    {
      start: [],
      hosts: HOSTS, chips: [compile('count'), 'bpftool map dump name ports', SHOW, 'ss -lun', VISIT],
      // The checks from map-before on belong together, in this order.
      checks: [...KEPT, 'map-before', 'known-packets', 'map-after', 'counts-udp-by-port', 'counts-tcp-by-port'],
      hintChecks: ['counts-back-to-front', 'counts-the-senders-port', 'counts-in-one-entry', 'has-the-map-ports', 'a-program-is-at-eth0', ...file('count')],
      hint(ok) {
        if (!ok['device-still-sends']) return silent;
        if (lost(ok)) return `<p>Some visitors get no answer any more. In this step, no packet is dropped: the program ends with <code>XDP_PASS</code> for each one. If you changed something else, choose <strong>Reset network</strong>.</p>`;
        const way = onTheWay(ok, 'count');
        if (way) return way;
        if (!ok['has-the-map-ports']) return '<p>The program at <code>eth0</code> has no map with the name <em>ports</em>. Leave the first part of the file as it was.</p>';
        if (ok['counts-in-one-entry']) return '<p>Everything is in the entry 0. The program puts nothing into the variable <em>port</em> yet.</p>';
        if (ok['counts-back-to-front']) return '<p>Each packet is in an entry of its port, but the two bytes of the number are in the wrong order. The table has the function that turns them.</p>';
        if (ok['counts-the-senders-port']) return '<p>The map counts by the port that a packet comes from. Every new question of a visitor comes from another port, so the map gets longer and longer. Use the other port.</p>';
        if (ok['counts-udp-by-port']) return '<p>UDP packets are in the right entries, but TCP packets are not. The page comes over TCP. Leave the line with <code>IPPROTO_TCP</code> as it was.</p>';
        return '<p>Check sent six packets to UDP port 2000, and the entry 2000 did not grow by six. The variable <em>port</em> needs the port that the packet is sent to, in the order of this computer. For the two bytes of a port, the function is <code>bpf_ntohs</code>.</p>';
      },
      question: {
        accept: /^(udp\s*)?(port\s*)?(161)([/ ]*udp)?$/,
        replies: [
          [/\b123$/, notThis('A program of the server listens at UDP port 123: it tells the time. The command <em>ss -lun</em> shows it.')],
          [/\b80$/, notThis('The web server listens at TCP port 80: visitors ask it for the page. The command <em>ss -ltn</em> shows it.')],
          [/\b(162|200[01]|5000)$/, notThis('Check sent a few packets there, to test your program. The port that you look for gets new packets all the time.')],
          [/^0$/, notThis('The program puts everything into the entry 0 as long as its line is missing.')],
          [/^41216$/, '<p><strong>Nearly.</strong> The two bytes of this number are in the wrong order. Turn them in the program, and look again.</p>'],
        ],
        other: notThis('Look at the map two times, with some seconds between. Which numbers grow? Then compare the ports with those at which the server listens.'),
        answer: '<p>Port 161. Its number grows by about four each second, and <em>ss -lun</em> shows only port 123.</p>',
        right: '<p><strong>Right.</strong> It gets about four packets a second, and no program listens there.</p>',
      },
      passed: '<p><strong>Step 1 is done.</strong> UDP port 161 belongs to SNMP, with which a program asks machines how they are. Some old device in the town thinks that it has to watch your server, and never stops asking. It means no harm, but the server answers each packet with <em>port unreachable</em> (<a href="../../lessons/12-2/">12.2</a>), and that is work for nothing.</p>',
      answer: `<p>The missing line is:</p>${block('port = bpf_ntohs(udp-&gt;dest);')}<p>Save the file. Then, on the server:</p>${block(`${compile('count')}\n${OFF}\n${attach('count')}`)}`,
    },
    {
      start: ['done-1'],
      hosts: HOSTS, chips: [compile('drop'), OFF, SHOW, VISIT],
      checks: [...KEPT, 'listen-at-the-door', 'the-kernel-refuses-none', 'no-packet-for-161', 'a-program-is-at-eth0'], hintChecks: [...file('drop')],
      hint(ok) {
        if (!ok['device-still-sends']) return silent;
        if (lost(ok) && !ok['drop-is-loaded']) return notYours(ok);
        if (!ok['visitors-get-the-time'] && !ok['visitors-get-the-page']) return '<p>No visitor gets an answer any more. Do you drop every packet, or by the address of the sender? The router gives the same address to all packets from the town.</p>';
        if (!ok['visitors-get-the-time']) return '<p>Not every visitor gets the time. It comes over UDP too, at port 123, and a question can have any length. Look only at the protocol, and at the port that a packet is sent to.</p>';
        if (!ok['visitors-get-the-page']) return '<p>Not every visitor gets the page. Your program should drop only UDP packets for port 161.</p>';
        if (!ok['other-ports-go-on']) return '<p>The visitors get their answers. But the program also drops packets for other ports, where nobody listens yet. Check tried ports 162 and 5000. Drop only what is for port 161.</p>';
        if (!ok['a-senders-port-does-not-count']) return '<p>One visitor got no answer: its own port was 161. A sender can have any port. Look only at the port that the packet is sent to.</p>';
        return onTheWay(ok, 'drop') ?? '<p>Your program is attached, but packets for port 161 still go on. Is your condition in the file? If it is: a number in your program has its bytes in the order of this computer, and the port in the packet has them in the order of the network.</p>';
      },
      passed: '<p><strong>Step 2 is done.</strong> The kernel drops these packets before tcpdump, a firewall or a program of the server sees them. The server does not answer them any more either.</p><p>The device does not notice, and sends as before. A defence like this one saves the work of your server, and it does not end the traffic on the line.</p>',
      answer: `<p>Two changes. The first <code>if</code> has to look as far as the end of the UDP header:</p>${block('if ((void *)(udp + 1) &gt; end)\n  return XDP_PASS;')}<p>And in the place of the comment:</p>${block('if (ip-&gt;protocol == IPPROTO_UDP &amp;&amp;\n    udp-&gt;dest == bpf_htons(161))\n  return XDP_DROP;')}<p>Save the file. Then, on the server:</p>${block(`${compile('drop')}\n${OFF}\n${attach('drop')}`)}`,
    },
    {
      begin: 'begin-3', start: ['done-1', 'done-2', 'begin-3'],
      hosts: HOSTS, chips: [compile('list'), OFF, 'bpftool map dump name closed', SHOW, VISIT],
      // The four checks with another port belong together, in this order.
      checks: [...KEPT, 'has-the-map-closed', 'listen-at-the-door', 'the-kernel-refuses-none', 'no-packet-for-161', 'no-packet-for-69', 'close-another-port', 'another-port-is-closed', 'open-it-again', 'it-is-open-again', 'counts-what-it-drops'],
      hintChecks: ['a-program-is-at-eth0', 'port-161-is-in-the-map', 'port-69-is-in-the-map', 'a-strange-port-is-in-the-map', ...file('list')],
      hint(ok, wrong) {
        if (!ok['device-still-sends']) return silent;
        if (lost(ok) && ok['a-strange-port-is-in-the-map']) return strange('');
        if (lost(ok) && ok['list-is-loaded']) return '<p>The program drops packets for ports that are not in the map. It should drop a packet only when <code>n</code> is a place. Without <code>{</code> and <code>}</code>, only the first line after the <code>if</code> belongs to it. An exclamation mark turns a condition round: <code>!n</code> is true when there is no place.</p>';
        if (lost(ok)) return notYours(ok);
        const way = onTheWay(ok, 'list', ' Its map begins empty, so write the ports into it again.');
        if (way) return way;
        if (!ok['has-the-map-closed']) return '<p>The program at <code>eth0</code> has no map with the name <em>closed</em>, or its parts have another size. Leave the first part of the file as it was.</p>';
        if (!ok['another-port-is-closed']) return '<p>Check wrote port 200 into your map, and packets for it still went on. The program looks into the map, but does not drop yet when it finds the port.</p>';
        if (!ok['port-161-is-in-the-map']) return '<p>Your program drops what is in its map. But port 161 is not in the map, so its packets go on.</p>';
        if (!ok['port-69-is-in-the-map'] && wrong < 3) return `<p>Port 161 is closed now. The other port is not in the map yet. See which packets still come:</p>${block('tcpdump -n -c 4 udp and not port 123')}`;
        if (!ok['port-69-is-in-the-map']) return '<p>Port 161 is closed now. The other one is port 69.</p>';
        if (!ok['counts-what-it-drops']) return '<p>Both ports are closed, but their numbers in the map do not grow. Add 1 to the number at the place <code>n</code> before you drop the packet.</p>';
        return other;
      },
      passed: '<p><strong>Step 3 is done.</strong> Port 69 belongs to TFTP, with which simple devices get a file when they start. The device wants one, and your server has none.</p><p>Now the program is the tool, and the map is the rule. The next time, one command is enough, and the program stays where it is.</p>',
      answer: `<p>In the place of the comment:</p>${block('if (n) {\n  *n += 1;\n  return XDP_DROP;\n}')}<p>Save the file. The other port is 69. On the server:</p>${block(`${compile('list')}\n${OFF}\n${attach('list')}\n${close(161)}\n${close(69)}`)}`,
    },
    {
      begin: 'begin-4', start: ['done-1', 'done-2', 'begin-3', 'done-3', 'begin-4'],
      hosts: HOSTS, chips: ['bpftool map dump name closed', 'sh /srv/rules.sh', 'man bpftool-map'],
      checks: [...KEPT, 'has-the-map-closed', 'listen-at-the-door', 'the-kernel-refuses-none', 'no-packet-for-161', 'no-packet-for-69', 'script-keeps-the-numbers', 'script-adds-what-is-missing'],
      hintChecks: ['script-says-an-error', 'a-program-is-at-eth0', 'port-161-is-in-the-map', 'port-69-is-in-the-map', 'a-strange-port-is-in-the-map'],
      hint(ok) {
        if (!ok['device-still-sends']) return silent;
        if (!ok['has-the-map-closed']) return `<p>The program <em>list</em> is not at <code>eth0</code> any more, or its map has changed. ${RESET}, and change only the file.</p>`;
        if (lost(ok) && ok['a-strange-port-is-in-the-map']) return strange('Is it in the file too? Then take it out there first. ');
        if (lost(ok)) return `<p>Some visitors get no answer any more, and at the start of this step all did. ${RESET}, and change only the file.</p>`;
        if (!ok['script-adds-what-is-missing'] && ok['script-says-an-error']) return `<p>bpftool does not take the command in the file. Run it, and read what it says. Is the new word written as in the manual, and does it stand after the four numbers of the value?</p>${block('sh /srv/rules.sh')}`;
        if (!ok['script-adds-what-is-missing']) return '<p>Check took both ports out of the map and ran the file. After that, one of them was still missing. The file has to write an entry when there is none.</p>';
        if (!ok['script-keeps-the-numbers'] && ok['script-says-an-error']) return `<p>The numbers still begin again, and the file does not run without a mistake. Run it, and read what it says. A command goes on in the next line only after a <code>\\</code>.</p>${block('sh /srv/rules.sh')}`;
        if (!ok['script-keeps-the-numbers']) return '<p>The file still writes the whole entry each time, and the number with it. In the manual, look at what can stand after the value of <em>update</em>.</p>';
        return other;
      },
      passed: '<p><strong>Step 4 is done.</strong> With <em>noexist</em>, bpftool writes an entry only when there is none. For the others it says <em>File exists</em>, and leaves them alone. Here that is no mistake.</p>',
      answer: `<p>The word is <em>noexist</em>. The last line of the command becomes:</p>${block('value 0 0 0 0 noexist')}<p>Save the file.</p>`,
    },
  ],
});
