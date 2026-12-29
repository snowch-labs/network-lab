// Lesson 11.2, Hosts that nobody gave an address. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const RESET = 'choose <strong>Reset network</strong>';

mountLesson({
  id: 'ipv6-2',
  name: 'Lesson 11.2',
  machine,
  right: 'B',
  example: {
    network: ['ip6-own-link', 'the network of the example'], hosts: ['pc', 'printer', 'server'], host: 'pc',
    command: 'ping -c 1 fe80::aff:fe00:280',
    ran: /^PING fe80::aff:fe00:280\([^]*\nFrom fe80::aff:fe00:110%eth0 icmp_seq=1 Destination unreachable: Address unreachable\n/,
    chips: ['ping -c 1 fe80::aff:fe00:280%eth1', 'ip -6 addr'],
  },
  fix: {
    network: ['ip6-wrong-link', 'the network to fix', 'other-link'], hosts: ['pc', 'camera', 'store'],
    chips: ['cat /etc/backup/target', 'ping -c 1 fe80::aff:fe07:280%eth0', 'ping -c 1 fe80::aff:fe07:280%eth1'],
    checks: ['file-leads-to-the-store', 'file-has-one-line', 'pc-reaches-store'],
    hintChecks: ['file-names-the-store', 'file-names-an-interface'],
    notYet: "Not fixed yet: the store does not reply at what stands in the file, or the file has more than one line.",
    hint(ok, wrong) {
      if (!ok['pc-reaches-store']) return `<p>The pc does not reach the store any more, whatever stands in the file. So ${RESET}, and change only the file.</p>`;
      if (!ok['file-has-one-line']) return `<p>The file should have one line with one address and nothing else. With one <code>&gt;</code>, echo puts its line in place of all that was there.</p>`;
      if (!ok['file-names-the-store']) return `<p>The address in the file is not that of the store any more. The picture has it.</p>`;
      if (!ok['file-names-an-interface']) return `<p>The address is right. After it, a percent sign and an interface of the pc have to follow. The pc has eth0 and eth1.</p>`;
      return wrong < 3
        ? `<p>The file leads to the wrong side of the pc. Ping the store from the pc, once with <em>%eth0</em> after the address and once with <em>%eth1</em>. Which one gets a reply?</p>`
        : `<p>The store is on the network behind eth1. The file names eth0, where only the camera is.</p>`;
    },
    answer: `<p>The store is behind eth1. On the pc:</p>
<pre class="code-block code-form">echo fe80::aff:fe07:280%eth1 &gt; /etc/backup/target</pre>`,
    passed: "The file says who the store is, and through which interface the pc finds it.",
  },
});
