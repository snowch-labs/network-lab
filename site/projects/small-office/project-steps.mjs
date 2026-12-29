// The project of Part 1, Wire up a small office: its five steps (project.mjs). The text is in
// docs/projects/small-office.md. The network and its checks are in scenarios/small-office.
import { mountProject } from '../../project.mjs';
import { machine } from '../../lessons/machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
const lesson = (id, text = `Lesson ${id.replace('-', '.')}`) => `<a href="../../lessons/${id}/">${text}</a>`;
const RESET = 'Choose <strong>Reset network</strong>';
const HOSTS = ['desk', 'laptop', 'printer', 'server'];
// A host at the start of a sentence, and inside one. Desk is a name; the others are things.
const The = host => host === 'desk' ? 'Desk' : `The ${host}`, the = host => host === 'desk' ? 'desk' : `the ${host}`;
const each = name => HOSTS.map(host => `${host}-${name}`);
const ADDRESSES = [...each('has-address'), ...each('has-one')], OFFICE = [...ADDRESSES, ...each('port-in-office'), ...each('eth0-on')];
const CABLES = ['cable-1-in-office', 'cable-2-in-office', 'cable-1-in-meeting', 'cable-2-in-meeting', 'screen-port-in-meeting'];
const ALL = [...HOSTS, 'screen'], SETTLED = ['office-closes-a-cable', 'meeting-closes-a-cable'];

const badAddress = (ok, hosts) => hosts.find(host => !ok[`${host}-has-address`] || !ok[`${host}-has-one`]);
const badPort = ok => HOSTS.find(host => !ok[`${host}-port-in-office`] || !ok[`${host}-eth0-on`]);
const portHint = host => `<p>The port of ${the(host)} on switch-1, or its own <code>eth0</code>, is off or not in the switch. It was right. ${RESET}.</p>`;
const waitOrReset = what => `<p>${what} But a host still gets no reply from another one. Wait ten seconds, and choose <strong>Check</strong> again. If that does not help, something else changed: ${RESET[0].toLowerCase() + RESET.slice(1)}, and do this step again.</p>`;
// Steps 4 and 5: what was right in the office, and has to stay right. null when it is.
function changedInOffice(ok) {
  const host = badAddress(ok, HOSTS), port = badPort(ok);
  if (host) return `<p>${The(host)} no longer has just its address from step 1. It was right. ${RESET}.</p>`;
  if (port) return portHint(port);
  if (!ok['screen-port-in-meeting']) return `<p>The screen's port, <code>eth2</code> on switch-2, is off or not in the switch. It was right. ${RESET}.</p>`;
  return null;
}

// What comes before each step: the learner's work on the steps before it, and what changed when each began.
const TO_2 = ['done-1', 'begin-2'], TO_3 = [...TO_2, 'done-2', 'begin-3'], TO_4 = [...TO_3, 'done-3', 'begin-4'], TO_5 = [...TO_4, 'done-4', 'begin-5'];

mountProject({
  id: 'part-1-project',
  name: 'The project of Part 1',
  machine,
  scenario: 'small-office',
  place: 'the office',
  steps: [
    {
      start: [],
      hosts: HOSTS, chips: ['ip addr'],
      checks: ADDRESSES, hintChecks: [...each('has-any'), ...each('has-prefix')],
      hint(ok) {
        const host = badAddress(ok, HOSTS);
        if (!ok[`${host}-has-any`]) return `<p>${The(host)} has no address on <code>eth0</code> yet. The list says which one it gets.</p>`;
        if (ok[`${host}-has-address`]) return `<p>${The(host)} has the right address, and another one as well. Take the other one away.</p>`;
        if (!ok[`${host}-has-prefix`]) return `<p>${The(host)} does not have the right prefix yet. The network needs 27 addresses: 25 for hosts, and two that are not for hosts. Which is the smallest of 8, 16, 32, 64 and 128 that is enough? ${lesson('3-2')} has the prefix of each.</p>`;
        return `<p>${The(host)} has an address with the right prefix, but it is not the one in the list. The network begins at 192.168.30.64, and this first address is not for a host. Its last address is not for a host either.</p>`;
      },
      passed: '<p><strong>Step 1 is done.</strong> The office is 192.168.30.64/27. It has 32 addresses, and room for 30 hosts.</p>',
      answer: `<p>27 addresses need a network of 32, so the prefix is <code>/27</code>. It goes from 192.168.30.64 to 192.168.30.95, and these two are not for hosts. On desk:</p>${block('ip addr add 192.168.30.65/27 dev eth0')}<p>On the laptop:</p>${block('ip addr add 192.168.30.66/27 dev eth0')}<p>On the printer:</p>${block('ip addr add 192.168.30.93/27 dev eth0')}<p>On the server:</p>${block('ip addr add 192.168.30.94/27 dev eth0')}<p>If a host has another address too, take that one away with <code>del</code> in place of <code>add</code>.</p>`,
    },
    {
      begin: 'begin-2', start: TO_2,
      hosts: ['switch-1', ...HOSTS], chips: ['bridge link', 'ip addr'],
      checks: [...OFFICE, ...each('reaches-all')], hintChecks: ['desk-has-old-entry'],
      hint(ok) {
        const host = badAddress(ok, HOSTS), port = HOSTS.find(host => !ok[`${host}-port-in-office`]), off = HOSTS.find(host => !ok[`${host}-eth0-on`]);
        if (host) return `<p>${The(host)} no longer has just its address from step 1. That address was right. Put it back, or choose <strong>Reset network</strong>.</p>`;
        if (port) return `<p>The port of ${the(port)} does not work for office yet: it is not in this switch, or it is off. The picture shows the port of each host.</p>`;
        if (off) return `<p>The four ports are in office now. But ${the(off)} reaches nobody, and nobody reaches it. Look at its <code>eth0</code>. Which word is missing between <code>&lt;</code> and <code>></code>?</p>${block('ip link')}`;
        if (ok['desk-has-old-entry'] && !ok['desk-reaches-all']) return '<p>All four ports work, and every <code>eth0</code> is on. Desk and the server still get no reply from each other. Look at the list of hardware addresses that desk knows, and compare the server\'s with the real one.</p>';
        return `<p>The ports work, every <code>eth0</code> is on, and the addresses are right. But one host still gets no reply from another. Something else changed. ${RESET}, and do this step again.</p>`;
      },
      passed: '<p><strong>Step 2 is done.</strong> All six pairs reach each other.</p>',
      answer: `<p>On switch-1:</p>${block([0, 1, 2, 3].map(n => `ip link set eth${n} master office`).join('\n'))}<p>The printer's <code>eth0</code> is off. On the printer:</p>${block('ip link set eth0 up')}<p>Desk has an old entry for the server, with a hardware address that no host here has. On desk:</p>${block('ip neigh del 192.168.30.94 dev eth0')}`,
    },
    {
      begin: 'begin-3', start: TO_3,
      hosts: ['switch-1', ...HOSTS], chips: ['ip addr', 'bridge link'],
      checks: [...OFFICE, ...each('reaches-all')], hintChecks: ['laptop-has-28', 'laptop-has-any', 'laptop-has-prefix'],
      hint(ok, wrong) {
        const host = badAddress(ok, HOSTS.filter(host => host !== 'laptop')), port = badPort(ok);
        if (host) return `<p>${The(host)} no longer has just its address from step 1. It was right, and another host is the one to mend. ${RESET}.</p>`;
        if (port) return portHint(port);
        if (ok['laptop-has-address'] && !ok['laptop-has-one']) return '<p>The laptop has the right address again, and the other one is still beside it. Take that one away.</p>';
        if (ok['laptop-has-any'] && !ok['laptop-has-one']) return '<p>The laptop has more than one address now, and none of them is the one from step 1 with its prefix. Take them away, and add that one.</p>';
        if (ok['laptop-has-28']) return wrong < 3
          ? `<p>One host reaches only some of the others. What does ping say there for the rest? Then compare the prefix of the hosts:</p>${block('ip addr')}`
          : '<p>The laptop has <code>/28</code>, and the others have <code>/27</code>. So for the laptop, the network ends at 192.168.30.79, and the printer and the server are outside it.</p>';
        if (!ok['laptop-has-any']) return '<p>The laptop has no address on <code>eth0</code> now. Give it the one from step 1, with its prefix.</p>';
        if (!ok['laptop-has-prefix']) return '<p>The laptop does not have the prefix of the others. It has to be the one that you worked out in step 1.</p>';
        if (!ok['laptop-has-address']) return '<p>The laptop has the right prefix, but not its address from step 1. It gets the second address that a host can have.</p>';
        return `<p>The laptop is right again, but one host still gets no reply from another. Something else changed. ${RESET}, and change only the laptop's address.</p>`;
      },
      passed: '<p><strong>Step 3 is done.</strong> With <code>/28</code>, the laptop took the printer and the server for hosts of another network.</p>',
      answer: `<p>The laptop has <code>/28</code>. On the laptop:</p>${block('ip addr del 192.168.30.66/28 dev eth0\nip addr add 192.168.30.66/27 dev eth0')}`,
    },
    {
      begin: 'begin-4', start: TO_4,
      hosts: ['switch-1', 'switch-2', ...ALL], chips: ['bridge link'],
      checks: [...OFFICE, ...CABLES, ...ALL.map(host => `${host}-reaches-all`)],
      // Until STP has closed a port, a flood can still lose the pings of the other checks.
      first: SETTLED, hintChecks: ['office-has-stp', 'meeting-has-stp'],
      also: ok => ok['office-closes-a-cable'] || ok['meeting-closes-a-cable'],
      hint(ok) {
        const changed = changedInOffice(ok);
        if (changed) return changed;
        if (!ok['cable-1-in-meeting'] || !ok['cable-2-in-meeting']) return '<p>On switch-2, a port of the two cables is off, or not in meeting. The office needs both cables connected at both ends. Put it back. If you did this to end a loop, look for the way that keeps both cables.</p>';
        const missing = ['eth4', 'eth5'].filter((port, n) => !ok[`cable-${n + 1}-in-office`]);
        const [port] = missing;
        if (missing.length === 2) return '<p>The meeting room is not connected yet. On switch-1, the ports <code>eth4</code> and <code>eth5</code> are off, or not in office.</p>';
        if (missing.length) return `<p>Only one cable is connected on switch-1. The port <code>${port}</code> is off, or not in office. The office needs both: when one breaks, the other has to take over.</p>`;
        if (!this.also(ok) && (ok['office-has-stp'] || ok['meeting-has-stp'])) return '<p>STP is on, but it has closed no port yet. Wait ten seconds, and choose <strong>Check</strong> again.</p>';
        if (!this.also(ok)) return `<p>Both cables are connected, and now they make a circle. A broadcast goes round in it for ever, and replies get lost. ${lesson('4-4')} has a way to end this that keeps both cables.</p>`;
        return waitOrReset('One cable is closed and waits, as it should.');
      },
      passed: '<p><strong>Step 4 is done.</strong> One cable works, and STP keeps the other one closed until it is needed.</p><p>You can see it take over before you go on. On switch-1, find the cable that has <code>forwarding</code> at both ends, and turn its port off. Wait 15 seconds, and ping the screen from desk. Then turn the port on again.</p>',
      answer: `<p>First STP, so that the circle never becomes a loop. On switch-2:</p>${block('ip link set meeting type bridge stp_state 1')}<p>On switch-1:</p>${block('ip link set office type bridge stp_state 1\nip link set eth4 master office\nip link set eth5 master office')}`,
    },
    {
      begin: 'begin-5', start: TO_5,
      hosts: ['switch-1', 'switch-2', ...ALL], chips: ['ip link', 'man ip-link'],
      checks: [...OFFICE, ...CABLES, ...ALL.map(host => `${host}-reaches-all`), 'port-has-note', 'stranger-is-cut-off'], hintChecks: ['port-has-new-name'], first: SETTLED,
      hint(ok, wrong) {
        if (ok['port-has-new-name']) return `<p>The port itself is called stranger now, and its own name, <code>eth3</code>, is gone. Give the port its name back, on switch-2:</p>${block('ip link set stranger name eth3')}<p>The manual has another setting that adds a text and leaves the name.</p>`;
        const changed = changedInOffice(ok);
        if (changed) return changed;
        if (!CABLES.every(name => ok[name])) return '<p>A port of the two cables between the switches is off, is not in its switch, or has another name. The office needs both cables. Put this port back as it was, or choose <strong>Reset network</strong>.</p>';
        if (!ok['stranger-is-cut-off']) {
          if (ok['port-has-note']) return '<p>The note is on the right port, but the port still passes frames. Turn it off.</p>';
          return wrong < 3
            ? '<p>The stranger still gets answers. On desk, watch the ARP answers for 192.168.30.94. Two hardware addresses answer. Follow the one that is not your server\'s: first in the table of switch-1, then in the table of switch-2.</p>'
            : '<p>The stranger is at the port <code>eth3</code> of switch-2. Turn that port off.</p>';
        }
        if (!ok['port-has-note']) return `<p>The stranger is cut off. The note is not there yet: the stranger's port needs the word <code>stranger</code>, and nothing else, as its note. In the manual of <em>ip link</em>, search for <em>reference</em>.</p>`;
        return waitOrReset('The stranger is cut off, and the port has its note.');
      },
      passed: '<p><strong>Step 5 is done.</strong> There is one server again, and the port says why it is off.</p>',
      answer: `<p>On desk, two hardware addresses answer:</p>${block('tcpdump -n -c 6 arp')}<p>On the server, this shows which one is the server's:</p>${block('ip link')}<p>On switch-1, the other one is at <code>eth4</code> or <code>eth5</code>, a cable to switch-2. On switch-2 it is at <code>eth3</code>:</p>${block('bridge fdb show dynamic')}<p>The word for the note is <code>alias</code>. On switch-2:</p>${block('ip link set eth3 down\nip link set eth3 alias stranger')}`,
    },
  ],
});
