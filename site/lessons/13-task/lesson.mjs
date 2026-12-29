// The task of chapter 13, Get the result to the ward. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

// The name counts wherever it stands in what was typed: in a command, with a value, or as copied from the manual.
const NAME = /(?:^|[^\w-])tcp_keepalive_time(?![\w-])/;
// For the replies: what was typed, without a prompt, sysctl, or the folder of the kernel's settings.
const plain = typed => typed.replace(/["'`<>\u00ab\u00bb\u2018\u2019\u201c\u201d]/g, '').replace(/[\u2010-\u2015\u2212]/g, '-')
  .replace(/^[\w-]*# ?/, '').replace(/^(?:sudo )?(?:\S*\/)?sysctl (?:-\w )?/, '').replace(/^\/proc\/sys\//, '').replace(/^net[./]ipv4[./]/, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'tcp-connections-task',
  name: 'The chapter 13 task',
  machine,
  fix: {
    network: ['tcp-task', 'the network with the ward', 'no-result'], hosts: ['desk', 'r1', 'lab'],
    chips: ['echo blood | nc -v -N -w 2 10.7.2.80 6077', 'nft -a list ruleset', 'ss -ltnp', 'tcpdump -n -r /srv/desk.pcap'],
    // The first check waits until the program results has started again.
    checks: ['results-listens', 'desk-gets-through', 'desk-has-the-result', 'samples-is-closed', 'samples-listens', 'r1-is-right-below'],
    hintChecks: ['r1-drops-the-port', 'results-has-the-port', 'file-has-the-port', 'came-from-elsewhere'],
    word: 'Right.',
    notYet: 'Not yet: the desk has no result, or something is open that should not be.',
    hint(ok) {
      if (!ok['samples-listens']) return `<p>The program <em>samples</em> does not run on lab any more. Choose <strong>Reset network</strong>, and stop only the program <em>results</em>.</p>`;
      if (!ok['r1-is-right-below']) return `<p>The list on r1 has lost something that was right. Choose <strong>Reset network</strong>, and take away only one rule.</p>`;
      if (!ok['samples-is-closed']) return `<p>r1 does not refuse the desk the program <em>samples</em> any more. A rule lets in too much, or drops. Choose <strong>Reset network</strong>, and change only what is about port 6077.</p>`;
      if (!ok['results-listens']) return `<p>The program <em>results</em> does not start any more. Its file needs one line with <em>port=</em> and a number, and no other program may have this port. On lab, look at the file.</p>`;
      if (!ok['desk-gets-through'] && ok['r1-drops-the-port']) return `<p>On the desk, nc says <em>timed out</em>. Nobody answers, so something on the way drops the packets. On r1, read the list from the top.</p>`;
      if (!ok['results-has-the-port'] && ok['file-has-the-port']) return `<p>The file is right now, but the program still has the old port. Stop it, and it starts again by itself:</p><pre class="code-block code-form">pkill results</pre>`;
      if (!ok['results-has-the-port']) return `<p>r1 lets port 6077 through now, and nc says <em>refused</em>. This time it is lab itself: nobody listens at port 6077. On lab, this shows where <em>results</em> listens:</p><pre class="code-block code-form">ss -ltnp</pre>`;
      if (!ok['desk-gets-through']) return `<p><em>results</em> listens at port 6077, but the desk does not get an answer. If you do not find out why, choose <strong>Reset network</strong>.</p>`;
      if (ok['came-from-elsewhere']) return `<p>The way from the desk is free now. But the word <em>blood</em> has come only from another host. Send it from the desk.</p>`;
      return `<p>The way from the desk is free now. Send the word <em>blood</em> from the desk.</p>`;
    },
    answer: `<p>A rule at the top of r1's list drops port 6077, and <em>results</em> listens at port 6070. On r1, find the number of the rule with <em>drop</em>:</p><pre class="code-block code-form">nft -a list ruleset</pre><p>Take it away with this number:</p><pre class="code-block code-form">nft delete rule ip shield transit handle NUMBER</pre><p>On lab:</p><pre class="code-block code-form">sed -i s/6070/6077/ /etc/results/results.conf</pre><pre class="code-block code-form">pkill results</pre><p>On the desk:</p><pre class="code-block code-form">echo blood | nc -v -N -w 2 10.7.2.80 6077</pre>`,
    passed: 'The ward has its result.',
  },
  question: {
    accept: {test: typed => NAME.test(typed) && !/tcp_keepalive_(?:intvl|probes)/.test(typed)},
    replies: [
      [when(/^tcp_keepalive_intvl\b/), '<p><strong>Not this one.</strong> It is the time between two questions, when the first one has had no answer.</p>'],
      [when(/^tcp_keepalive_probes\b/), '<p><strong>Not this one.</strong> It says how many questions go out before Linux gives the connection up.</p>'],
      [when(/^(?:tcp[ -]?)?keep[ -]?alive[ _-]time$|^tcp[ _-]keep[_-]?alive[ -]?time$/), '<p><strong>Almost.</strong> The manual writes it as one word, with <em>tcp</em> in front and the sign <code>_</code> between the parts.</p>'],
      [when(/^(?:so_keepalive|tcp_keepidle|tcp_keepcnt|tcp_keepintvl)\b/), '<p><strong>Not this one.</strong> With it a program chooses for one connection. You need the setting for the whole host.</p>'],
      [when(/^(?:tcp[ _-]?)?keep[ _-]?alive$/), '<p><strong>Not quite.</strong> Three settings begin like this. You need the one about the time before the first question.</p>'],
      [when(/nf_conntrack|^net[./]netfilter/), '<p><strong>Not this one.</strong> It is about a firewall that forgets. You need the one for TCP itself.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the manual, look for the word <em>keepalive</em>. Three settings of the kernel have it in their names.</p>',
    answer: '<p>The setting is <code>tcp_keepalive_time</code>.</p>',
    right: '<p><strong>Right: <code>tcp_keepalive_time</code>.</strong> Read it on any host:</p><pre class="code-block code-form">sysctl net.ipv4.tcp_keepalive_time</pre><p>It prints 7200: two hours, in seconds. Behind a firewall that forgets sooner, a smaller number helps every program that uses keepalive and names no time of its own.</p>',
  },
});
