// Lesson 7.3, When a packet is too big. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
// The interfaces that were right, and whose they are.
const RIGHT = {'pc-is-1500': 'the pc', 'r1-is-1500': 'r1', 'r2-other-is-1500': 'r2', 'r3-is-1500': 'r3', 'server-is-1500': 'the server'};

mountLesson({
  id: 'icmp-mtu-3',
  name: 'Lesson 7.3',
  machine,
  right: 'B',
  example: {
    network: ['mtu-narrow-link', 'the network of the example'], hosts: ['pc', 'r1', 'r2', 'server'], host: 'pc',
    command: 'ping -c 1 -M do -s 1400 10.0.3.10',
    ran: /\nFrom 10\.0\.1\.1 icmp_seq=1 Frag needed and DF set \(mtu = 1400\)\n/,
    chips: ['ping -c 1 -M do -s 1372 10.0.3.10', 'ping -c 1 -M do -s 1373 10.0.3.10', 'tcpdump -n -c 3 icmp', 'ip link'],
  },
  fix: {
    network: ['mtu-wrong-setting', 'the network to fix', 'r2-says-1000'], hosts: ['pc', 'r1', 'r2', 'r3', 'server'],
    chips: ['ping -c 1 -M do -s 1472 10.7.3.10', 'ip link'],
    checks: ['large-gets-through', 'r2-link-is-1500', 'pc-is-1500', 'r1-is-1500', 'r2-other-is-1500', 'r3-is-1500', 'server-is-1500'],
    hintChecks: ['r2-link-is-1000'],
    notYet: 'Not fixed yet: a packet of 1500 bytes does not get through, or an interface has another MTU than 1500.',
    hint(ok, wrong) {
      const changed = Object.keys(RIGHT).find(key => !ok[key]);
      if (changed) return `<p>An MTU on ${RIGHT[changed]} changed, and it was right. Choose <strong>Reset network</strong>, and change only the interface that the message is about.</p>`;
      if (ok['r2-link-is-1500']) return '<p>r2\'s MTU is right now. Something else changed on the way: choose <strong>Reset network</strong>, and change only this one MTU.</p>';
      if (!ok['r2-link-is-1000']) return '<p>r2\'s interface has another MTU than before, but not 1500. Every link here carries 1500 bytes, so every interface needs that number.</p>';
      return wrong < 3
        ? `<p>On the pc, run this:</p>${block('ping -c 1 -M do -s 1472 10.7.3.10')}<p>The address after <em>From</em> belongs to one of the routers in the picture. On that router, look for the MTU that the message names.</p>`
        : '<p>The message comes from 10.7.12.2, and that is r2. Its interface on net23, <code>eth1</code>, has an MTU of 1000.</p>';
    },
    answer: `<p>r2 sent the message, and its interface to r3 has an MTU of 1000. On r2:</p>${block('ip link set eth1 mtu 1500')}`,
    passed: 'Packets of 1500 bytes get through in one piece again.',
  },
});
