// Lesson 30.3, A ping of 100 milliseconds. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'ebpf-observe-3',
  name: 'Lesson 30.3',
  machine: {...machine, tools: programs('bpf-tools', 'bpftool and the programs for the kernel')},
  right: 'C',
  example: {
    network: ['bpf-far-cafe', 'the network of the example'], hosts: ['cafe', 'pc', 'r1'], host: 'cafe',
    command: 'bpftool map dump name waits',
    // An empty table, and the packets that the question is about, on every run.
    also: {before: `on cafe 'bpftool map delete name waits key 10 0 2 80 0 0 0 0; bpftool map delete name waits key 10 0 1 10 0 0 0 0' >/dev/null 2>&1; on pc 'ping -c 3 -i 0.3 10.0.2.80' >/dev/null 2>&1`},
    ran: /^\[\{\s+"key": \{\s+"address": \[10,0,2,80\s+\],\s+"port": 0\s+\},\s+"value": \{\s+"asked": 3,\s+"answered": 3,\s+"last_us": \d{1,4}\s+\}\s+\}\n\]\n$/,
    chips: ['ping -c 3 10.0.2.80', 'ping -c 3 10.0.1.10', 'bpftool map dump name waits'],
  },
  fix: {
    network: ['bpf-slow-names', 'the network to fix', 'old-server-first'], hosts: ['shop'],
    chips: ['ping -c 1 stock.shop.test', 'bpftool map dump name waits', 'cat /etc/resolv.conf'],
    checks: ['name-comes-at-once', 'asks-ns-2-first'],
    hintChecks: ['asks-ns-1-first', 'name-is-in-hosts', 'ns-2-answers'],
    notYet: 'Not fixed yet: the shop does not get the name from its name server at once.',
    hint(ok, wrong) {
      if (!ok['ns-2-answers']) return `<p>The name server ns-2 gives no answer any more, and at first it did. Choose <strong>Reset network</strong>, and mend only <code>/etc/resolv.conf</code> on the shop.</p>`;
      if (ok['name-is-in-hosts']) return `<p>The shop has the name in a list of its own now, the file <code>/etc/hosts</code>, and does not ask a name server for it. Choose <strong>Reset network</strong>, and mend only <code>/etc/resolv.conf</code>.</p>`;
      if (ok['asks-ns-2-first']) return `<p>The file is right now, but this look-up still took long. Wait a few seconds, and choose <strong>Check</strong> again.</p>`;
      if (!ok['asks-ns-1-first']) return `<p>The first name server in the file is neither ns-1 nor ns-2, or its line is not right. It needs the word <em>nameserver</em>, a space, and one address. The picture has the addresses.</p>`;
      if (wrong < 3) return `<p>Look at <em>answered</em> for port 53, and not only at <em>last_us</em>. One of the two name servers has 0 there. In which line of the file does it stand?</p>`;
      return `<p>The shop asks the name servers in the order of the file. ns-1 stands first and answers nothing, so the shop waits each time. Let ns-2 stand first, or alone.</p>`;
    },
    answer: `<p>ns-1 gets questions and answers none, and the shop asks it first. On the shop, let the file have ns-2 only:</p><pre class="code-block code-form">echo nameserver 10.7.1.54 &gt; /etc/resolv.conf</pre>`,
    passed: 'The shop asks the name server that answers, and does not wait any more.',
  },
});
