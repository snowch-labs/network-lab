// Lesson 31.1, A ping from the cafe. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'xdp-1',
  name: 'Lesson 31.1',
  machine: {...machine, tools: programs('bpf-tools', 'bpftool and the programs for the kernel')},
  right: 'B',
  example: {
    network: ['xdp-no-pings', 'the network of the example'], hosts: ['cafe', 'pc'], host: 'cafe',
    command: 'ping -c 3 -W 1 10.0.1.10',
    // The same state on every run, whatever Try it has changed.
    also: {before: `on cafe 'ip link set dev eth0 xdp off; ip link set dev eth0 xdpgeneric off; ip link set dev eth0 xdp obj /srv/no-icmp.o sec xdp'`},
    ran: /3 packets transmitted, 0 received/,
    chips: ['ip link show dev eth0', 'ip link set dev eth0 xdp off', 'ping -c 3 -W 1 10.0.1.10', 'ping -c 3 -W 1 10.0.1.80'],
  },
  fix: {
    network: ['xdp-wrong-side', 'the network to fix', 'at-the-staff-side'], hosts: ['library', 'desk', 'passer'],
    chips: ['ip link show', 'ping -c 2 -W 1 10.7.2.1', 'ping -c 2 -W 1 10.7.1.1'],
    checks: ['staff-gets-answers', 'street-gets-none', 'street-gets-the-page', 'nothing-at-the-passer'],
    hintChecks: ['program-at-the-street', 'program-at-the-staff', 'other-at-the-street', 'other-at-the-staff'],
    notYet: 'Not fixed yet: the staff should get answers, and pings from the street none.',
    hint(ok, wrong) {
      if (!ok['street-gets-the-page']) return `<p>The street does not get the page of the library any more, and at first it did. Choose <strong>Reset network</strong>, and change only where the program is attached.</p>`;
      if (!ok['nothing-at-the-passer']) return `<p>There is a program at eth0 of the passer now, and it does not belong there. Work only on the library, and take this one away on the passer. If you loaded it with <em>xdpgeneric</em>, use that word here too:</p><pre class="code-block code-form">ip link set dev eth0 xdp off</pre>`;
      if (ok['other-at-the-street'] || ok['other-at-the-staff']) return `<p>One of the interfaces has another program now, <code>drop_blocked</code>. Take it away there, and use the file <code>/srv/no-icmp.o</code>. This shows which interface it is:</p><pre class="code-block code-form">ip link show</pre>`;
      if (ok['program-at-the-street'] && ok['program-at-the-staff']) return `<p>The program is on the side of the street now. But it is still on the side of the staff too. Take it away there. If you loaded it with <em>xdpgeneric</em>, use that word here too:</p><pre class="code-block code-form">ip link set dev eth1 xdp off</pre>`;
      if (ok['program-at-the-street']) return `<p>The program is only on the side of the street now, and that is right. But the pings do not go as they should. Did you load a program on the desk too? Look at its eth0, and take it away there. When there is none, choose <strong>Reset network</strong>.</p>`;
      if (!ok['program-at-the-staff']) return `<p>The program is at neither of the two interfaces now. Attach it on the side of the street. Step 3 of this lesson has the command.</p>`;
      if (wrong < 3) return `<p>In the list of interfaces, one has a last line that begins with <em>prog/xdp</em>. Is that the side of the street, or the side of the staff?</p>`;
      return `<p>The program is at eth1, the side of the staff. Take it away there, and attach it at eth0.</p>`;
    },
    answer: `<p>The program is at eth1, the side of the staff. On the library, take it away there:</p><pre class="code-block code-form">ip link set dev eth1 xdp off</pre><p>Then attach it on the side of the street:</p><pre class="code-block code-form">ip link set dev eth0 xdp obj /srv/no-icmp.o sec xdp</pre>`,
    passed: 'The library drops pings from the street, and answers its staff.',
  },
});
