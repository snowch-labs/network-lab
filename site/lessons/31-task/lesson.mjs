// The task of chapter 31, Too many pings. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../machine/machine.mjs';

// What was typed, without quotation marks and a sign at its end, and with a long dash of a phone's keyboard as two short ones.
const plain = typed => typed.replace(/["'`<>\u00ab\u00bb\u2018\u2019\u201c\u201d]/g, '').replace(/[\u2013\u2014]/g, '--').replace(/[\u2010-\u2012\u2212]/g, '-').replace(/[.,;:?!]+$/, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'xdp-task',
  name: 'The chapter 31 task',
  machine: {...machine, tools: programs('bpf-tools', 'bpftool and the programs for the kernel')},
  fix: {
    network: ['xdp-busy-shop', 'the network of the shop', 'no-program'], hosts: ['shop', 'desk', 'ann', 'ben', 'cleo'],
    chips: ['tcpdump -n -i any -c 30 icmp', 'ip link show', 'bpftool map dump name blocked'],
    checks: ['tcpdump-sees-none', 'desk-gets-answers', 'ann-gets-answers', 'cleo-gets-answers', 'ben-in-the-map', 'flood-goes-on'],
    hintChecks: ['program-at-eth0', 'program-at-eth1', 'other-at-eth0', 'other-at-eth1', 'ben-gets-none'],
    word: 'Right.',
    notYet: 'Not yet: the program on the shop should drop the packets of one host, and the others should get their answers.',
    hint(ok) {
      if (!ok['flood-goes-on']) return `<p>The pings have stopped at their source, and at first they came. Choose <strong>Reset network</strong>, and work only on the shop.</p>`;
      if (ok['other-at-eth0'] || ok['other-at-eth1']) return `<p>One of the interfaces has the program <code>no_icmp</code>, and there it drops the pings of everybody. Take it away, and use the file <code>/srv/blocked.o</code>. This shows which interface it is:</p><pre class="code-block code-form">ip link show</pre>`;
      if (!ok['desk-gets-answers'] || !ok['ann-gets-answers'] || !ok['cleo-gets-answers']) return `<p>One of the three other hosts gets no answers any more: desk, ann or cleo. Look at the map, and take out every address that does not belong there. When it has none of them, did you drop them in another way? Take that back, or choose <strong>Reset network</strong>.</p>`;
      if (!ok['program-at-eth1'] && ok['program-at-eth0']) return `<p>The program is at eth0, and there it sees only the packets from the office. Look at tcpdump again: which interface do the many packets come in at? Take the program away at eth0 first. Otherwise there are two maps with one name. If you loaded it with <em>xdpgeneric</em>, use that word here too:</p><pre class="code-block code-form">ip link set dev eth0 xdp off</pre>`;
      if (ok['tcpdump-sees-none'] && !ok['ben-in-the-map']) return `<p>The packets of that host do not come to the shop any more, but not because of <code>drop_blocked</code>. Choose <strong>Reset network</strong>, and work only on the shop.</p>`;
      if (ok['program-at-eth1'] && ok['ben-in-the-map']) return `<p>The program is in its place, and the right address is in the map. Choose <strong>Check</strong> again.</p>`;
      if (ok['program-at-eth1']) return `<p>The program is at the right interface. But its map does not have the address of the host that sends the most. tcpdump prints it. When bpftool speaks of <em>several maps</em>, the program is at eth0 too: take it away there.</p>`;
      if (ok['ben-gets-none']) return `<p>The host that sends the most gets no answers any more. But its packets still come as far as tcpdump, so they are dropped too late. Drop them with XDP: 31.3 has the order.</p>`;
      return `<p>The interface where the many packets come in has no XDP program yet. Attach <code>drop_blocked</code> there. 31.1 has the command, and here the file is <code>/srv/blocked.o</code>.</p>`;
    },
    answer: `<p>Most packets come from ben, 10.7.2.32, at eth1. On the shop, attach the program there:</p><pre class="code-block code-form">ip link set dev eth1 xdp obj /srv/blocked.o sec xdp</pre><p>Then write the address into its map:</p><pre class="code-block code-form">bpftool map update name blocked key 10 7 2 32 value 0 0 0 0</pre>`,
    passed: 'The packets of ben end at the door of the shop, and the others get their answers.',
  },
  question: {
    // The option, alone or in a whole command.
    accept: when(/^(?:-*force|(?:the )?option (?:is )?-*force|ip -+force(?: .*)?)$/),
    replies: [
      [when(/^-+(?:f|family)$/), `<p><strong>Not this one.</strong> For <code>ip</code>, this is the short form of <code>-family</code>. Type the option in full.</p>`],
      [when(/^(?:.* )?off$/), `<p><strong>Not this one.</strong> That takes the old program away, and leaves the place empty.</p>`],
      [when(/^-*xdp(?:generic|drv|offload)?$/), `<p><strong>Not this one.</strong> It says who runs the program, and not what happens to the old one.</p>`],
      [when(/^-*(?:replace|overridden|override|overwrite|overwritten)$/), `<p><strong>Not this one.</strong> That is what the option does. The page has its name near that word.</p>`],
    ],
    other: `<p><strong>Not this one.</strong> In the manual page, search for <em>overridden</em>. The option stands in the same sentence, or in the command above it.</p>`,
    answer: `<p>The option is <code>-force</code>, straight after <code>ip</code>.</p>`,
    right: `<p><strong>Right: <code>-force</code>.</strong> It stands straight after <code>ip</code>:</p><pre class="code-block code-form">ip -force link set dev INTERFACE xdp obj FILE sec xdp</pre><p>One thing to know before you try it: the new program begins with a new map, and that one is empty. What the old program dropped gets through again, until its address is in the new map.</p>`,
  },
});
