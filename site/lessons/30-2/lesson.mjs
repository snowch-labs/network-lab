// Lesson 30.2, Two orders from one pc. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'ebpf-observe-2',
  name: 'Lesson 30.2',
  machine: {...machine, tools: programs('bpf-tools', 'bpftool and the programs for the kernel')},
  right: 'B',
  example: {
    network: ['bpf-two-orders', 'the network of the example'], hosts: ['pc', 'cafe'], host: 'pc',
    command: 'bpftool map dump name connects',
    // An empty table, and the packets that the question is about, on every run.
    also: {before: `on pc 'bpftool map delete name connects key 10 0 1 80 137 19 0 0; bpftool map delete name connects key 10 0 1 80 138 19 0 0' >/dev/null 2>&1; on pc '/srv/order 5001; /srv/order 5002'`},
    ran: /^(?=[^]*"port": 5001\s+\},\s+"value": \{\s+"tried": 1,\s+"opened": 1\s)(?=[^]*"port": 5002\s+\},\s+"value": \{\s+"tried": 1,\s+"opened": 0\s)/,
    chips: ['/srv/order 5001', 'bpftool map dump name connects', 'bpftool cgroup show /sys/fs/cgroup', 'bpftool prog show name see_connects'],
  },
  fix: {
    network: ['bpf-no-numbers', 'the network to fix', 'loaded-only'], hosts: ['till', 'stock'],
    chips: ['bpftool map dump name connects', 'bpftool prog show name see_connects', 'bpftool cgroup show /sys/fs/cgroup'],
    checks: ['notes-the-connections'],
    hintChecks: ['program-is-loaded', 'program-has-its-name', 'program-is-attached', 'till-asks'],
    notYet: 'Not fixed yet: the map does not count the connections of the till.',
    hint(ok, wrong) {
      if (!ok['till-asks']) return `<p>The till does not ask the stock any more, and at first it did. Choose <strong>Reset network</strong>, and work only with bpftool.</p>`;
      if (ok['program-is-attached']) return `<p>The program is attached now, but the check saw no new connection in the map. Wait a few seconds, and choose <strong>Check</strong> again.</p>`;
      if (!ok['program-is-loaded']) return `<p>The kernel does not have the program any more. A program that is attached nowhere goes when its last name goes. Load it again, and then attach it:</p><pre class="code-block code-form">bpftool prog load /srv/connects.o /sys/fs/bpf/connects</pre>`;
      if (!ok['program-has-its-name']) return `<p>The kernel has the program, but on the till it does not have the name <code>/sys/fs/bpf/connects</code>. Each host has its own names. Load it on the till, and then attach it there:</p><pre class="code-block code-form">bpftool prog load /srv/connects.o /sys/fs/bpf/connects</pre>`;
      if (wrong < 3) return `<p>The kernel has the program, because bpftool finds it. But for the group it prints nothing, and a program that is attached has a line there.</p>`;
      return `<p>The program is loaded, but it is attached nowhere, so the kernel never runs it. The second of the two commands in step 3 is missing.</p>`;
    },
    answer: `<p>The program is loaded, and not attached. So the kernel has it, and never runs it. On the till, attach it to the group at the top:</p><pre class="code-block code-form">bpftool cgroup attach /sys/fs/cgroup sock_ops pinned /sys/fs/bpf/connects</pre>`,
    passed: 'The kernel runs the program for each connection that the till asks for.',
  },
});
