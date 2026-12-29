// The task of chapter 30, Three programs and no complaint. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../machine/machine.mjs';

// What was typed, without quotation marks and a sign at its end, and with a long dash of a phone's keyboard as two short ones.
const plain = typed => typed.replace(/["'`<>\u00ab\u00bb\u2018\u2019\u201c\u201d]/g, '').replace(/[\u2013\u2014]/g, '--').replace(/[\u2010-\u2012\u2212]/g, '-').replace(/[.,;:?!]+$/, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'ebpf-observe-task',
  name: 'The chapter 30 task',
  machine: {...machine, tools: programs('bpf-tools', 'bpftool and the programs for the kernel')},
  fix: {
    network: ['bpf-quiet-shop', 'the network of the shop', 'old-address'], hosts: ['shop', 'server', 'archive'],
    chips: ['bpftool map dump name connects', 'bpftool prog show name see_connects', 'bpftool cgroup show /sys/fs/cgroup', 'cat /etc/shop/shop.conf'],
    checks: ['program-is-attached', 'copies-arrive', 'others-as-before'],
    hintChecks: ['program-is-loaded', 'program-has-its-name', 'copies-to-the-old-address', 'copies-to-the-archive', 'servers-listen'],
    word: 'Right.',
    notYet: 'Not yet: a connection of the shop still fails, or nobody would see it.',
    hint(ok) {
      if (!ok['servers-listen']) return `<p>The archive takes no copies any more, and at first it did. Choose <strong>Reset network</strong>, and work only on the shop.</p>`;
      if (!ok['others-as-before']) return `<p>The line of the stock or of the cards has changed, and these two were right. Choose <strong>Reset network</strong>, and change only the line that is wrong.</p>`;
      if (!ok['program-is-loaded']) return `<p>The kernel of the shop does not have the program <code>see_connects</code> yet. Load it first. 30.2 has the command, and here the names are the same.</p>`;
      if (!ok['program-is-attached'] && !ok['program-has-its-name']) return `<p>The kernel has the program, but on the shop it does not have the name <code>/sys/fs/bpf/connects</code>. Each host has its own names. Load it on the shop, as in 30.2.</p>`;
      if (!ok['program-is-attached']) return `<p>The program is loaded, but it is not attached, so the kernel does not run it. 30.2 has the command for the second step.</p>`;
      if (ok['copies-to-the-old-address']) return `<p>The program is attached. Look at the map: which entry has <em>tried</em> above 0, and <em>opened</em> 0? Look for its address in the file, and then in the picture.</p><pre class="code-block code-form">bpftool map dump name connects</pre>`;
      if (ok['copies-to-the-archive']) return `<p>The address is that of the archive now, but no new copy arrives. Look at the port in the same line, and compare it with the picture. When both are right, wait a few seconds and choose <strong>Check</strong> again.</p>`;
      return `<p>The line of the copies has another address now, but not that of the archive. The picture has it.</p>`;
    },
    answer: `<p>On the shop, load the program and attach it:</p><pre class="code-block code-form">bpftool prog load /srv/connects.o /sys/fs/bpf/connects</pre><pre class="code-block code-form">bpftool cgroup attach /sys/fs/cgroup sock_ops pinned /sys/fs/bpf/connects</pre><p>After some seconds, the map has an entry for 10.7.1.81, port 6003, with <em>opened</em> 0. The archive has 10.7.1.82. Change that in the file:</p><pre class="code-block code-form">sed -i s/10.7.1.81/10.7.1.82/ /etc/shop/shop.conf</pre>`,
    passed: 'All three programs of the shop get their connections, and the kernel watches them.',
  },
  question: {
    // The long name or the short one, alone or in a whole command.
    accept: when(/^(?:-*debug|-+d|-d,? *(?:or|and|\/)? *--debug|(?:the )?option (?:is )?-*debug|(?:man )?bpftool .*(?<= )(?:--debug|-d)(?: .*)?)$/),
    replies: [
      [when(/^-*(?:pretty|json|p|j)$/), `<p><strong>Not this one.</strong> It changes the form of the output, and adds no messages.</p>`],
      [when(/^-*(?:legacy|l|bpffs|f|mapcompat|m|nomount|n|use-loader)$/), `<p><strong>Not this one.</strong> It changes how bpftool works, and not what it prints about loading.</p>`],
      [when(/^-*(?:verbose|v|version|verifier|log|logs)$/), `<p><strong>Not this one.</strong> Other programs have an option like that. Search the page for <em>verifier</em>.</p>`],
    ],
    other: `<p><strong>Not this one.</strong> In the manual page, search for <em>verifier</em>. The option stands in the line above that text.</p>`,
    answer: `<p>The option is <code>--debug</code>, or <code>-d</code> for short.</p>`,
    right: `<p><strong>Right: <code>--debug</code>.</strong> Its short name is <code>-d</code>. Try it on the shop. This loads the program a second time, and then takes the second one away again:</p><pre class="code-block code-form">bpftool --debug prog load /srv/connects.o /sys/fs/bpf/again; rm /sys/fs/bpf/again</pre><p>Most of what it prints is for people who write such programs. In between stands what the verifier says. Some lines sound like errors, but the program is loaded all the same.</p>`,
  },
});
