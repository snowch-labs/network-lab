// Lesson 7.2, What a reply's TTL tells you. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;

mountLesson({
  id: 'icmp-mtu-2',
  name: 'Lesson 7.2',
  machine,
  right: 'B',
  example: {
    network: ['ttl-far-server', 'the network of the example'], hosts: ['pc', 'office', 'r1', 'r2', 'r3', 'server'], host: 'pc',
    command: 'ping -c 1 10.0.3.10',
    ran: /\n64 bytes from 10\.0\.3\.10: icmp_seq=1 ttl=61 /,
    chips: ['ping -c 1 10.0.2.20', 'sysctl net.ipv4.ip_default_ttl', 'ping -c 1 -t 3 10.0.3.10'],
  },
  fix: {
    network: ['ttl-short-life', 'the network to fix', 'starts-at-3'], hosts: ['pc', 'r1', 'r2', 'r3', 'server'],
    chips: ['ping -c 1 10.7.3.10', 'sysctl net.ipv4.ip_default_ttl'],
    checks: ['pc-reaches-server', 'server-starts-at-64', 'pc-starts-at-64', 'r1-starts-at-64', 'r2-starts-at-64', 'r3-starts-at-64'],
    hintChecks: ['server-start-changed'],
    notYet: 'Not fixed yet: the pc gets no reply, or a host does not start its packets with 64.',
    hint(ok, wrong) {
      const changed = ['pc', 'r1', 'r2', 'r3'].find(host => !ok[`${host}-starts-at-64`]), name = changed === 'pc' ? 'the pc' : changed;
      if (changed) return `<p>${changed === 'pc' ? 'The pc' : changed} started its packets with 64, and that was right. Put it back on ${name}, and choose <strong>Check</strong> again:</p>${block('sysctl -w net.ipv4.ip_default_ttl=64')}`;
      if (ok['server-starts-at-64']) return '<p>The server starts with 64 now. Something else changed on the way: choose <strong>Reset network</strong>, and change only this one setting.</p>';
      if (ok['server-start-changed']) return '<p>The server starts with another number than before, but not with 64. Every other host here starts with 64, so give the server the same.</p>';
      return wrong < 3
        ? `<p>Ping the server from r3, then from r2 and r1:</p>${block('ping -c 1 10.7.3.10')}<p>Each router on the way back takes one off. What is left when a reply for the pc gets to r1, and what does r1 do with it?</p>`
        : '<p>r3 is on the server\'s own network, so its reply has passed no router. The TTL that r3 sees is the number that the server starts with: 3. Three routers use that up before the pc.</p>';
    },
    answer: `<p>r3 sees 3, r2 sees 2 and r1 sees 1. So the server starts with 3, and r1 has to drop a reply for the pc. On the server:</p>${block('sysctl -w net.ipv4.ip_default_ttl=64')}`,
    passed: 'The server starts with 64 now, and its replies get to the pc with 61.',
  },
});
