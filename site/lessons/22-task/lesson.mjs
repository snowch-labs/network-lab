// The task of chapter 22, Build a two-host network from nothing. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = (...commands) => commands.map(command => `<pre class="code-block code-form">${command}</pre>`).join('');
const RESET = 'choose <strong>Reset network</strong>';

// What was typed, without quotation marks, a prompt or a full stop.
const plain = typed => typed.replace(/["'`<>\u00ab\u00bb\u2018\u2019\u201c\u201d]/g, '').replace(/[.;:!]$/, '').replace(/^[\w-]*# ?/, '').replace(/^(?:the )?(?:word )?(?:is )?/, '').replace(/^(?:sudo )?ip netns /, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

// The hints of one host, in the order of the work.
function host(ok, name, address) {
  if (!ok[`${name}-is-there`]) return `<p>There is no namespace with the name ${name} yet.</p>`;
  if (!ok[`${name}-has-an-end`]) return `<p>No end of a cable is in ${name} yet. If you have made the cable already, move one end into ${name}. If not, make one. The commands are in 22.2, and 22.4 has a shorter form.</p>`;
  if (!ok[`${name}-is-plugged-in`]) return `<p>${name} has an end of a cable, but the other end is not a port of home. It should be on box. <em>bridge link</em> lists the ports.</p>`;
  if (!ok[`${name}-has-its-address`] && ok[`${name}-address-has-no-24`]) return `<p>${name} has its address, but without <code>/24</code>: there, <em>ip addr</em> shows <code>/32</code> after it. Give it once more, with <code>/24</code> straight after the address.</p>`;
  if (!ok[`${name}-has-its-address`]) return `<p>${name} does not have the address in the picture yet. Give ${address} to the end of the cable in ${name}.</p>`;
  if (!ok[`${name}-end-is-on`]) return `<p>In ${name}, the interface with the address is off. Turn it on.</p>`;
  return '';
}

mountTask({
  id: 'namespaces-task',
  name: 'The chapter 22 task',
  machine,
  fix: {
    network: ['ns-task', 'the network to build', 'nothing-built'], hosts: ['box'],
    chips: ['ip netns', 'ip link', 'bridge link'],
    checks: ['switch-is-there', 'studio-is-there', 'studio-has-an-end', 'studio-is-plugged-in', 'studio-has-its-address', 'studio-reaches-itself', 'studio-reaches-office',
      'office-is-there', 'office-has-an-end', 'office-is-plugged-in', 'office-has-its-address', 'office-reaches-itself', 'office-reaches-studio'],
    hintChecks: ['switch-is-on', 'ports-are-on', 'studio-end-is-on', 'office-end-is-on', 'studio-address-has-no-24', 'office-address-has-no-24'],
    word: 'Right.',
    notYet: 'Not yet: a part of the picture is missing.',
    hint(ok) {
      if (!ok['switch-is-there'] && !ok['studio-is-there'] && !ok['office-is-there']) return '<p>Nothing of the picture is there yet. Begin with a host: make a namespace with the name studio. The command is in 22.1.</p>';
      if (!ok['switch-is-there']) return '<p>There is no switch with the name home on box yet. The command that makes one is in 22.3, before the question.</p>';
      const missing = host(ok, 'studio', '192.168.7.10') || host(ok, 'office', '192.168.7.20');
      if (missing) return missing;
      if (!ok['switch-is-on']) return '<p>Both hosts are plugged in and have their addresses. But the switch home is off. A new one always is.</p>';
      if (!ok['ports-are-on']) return '<p>The switch is on, but one of its ports is off: <em>bridge link</em> says <em>state disabled</em>. Turn on the ends on box.</p>';
      const alone = ['studio', 'office'].find(name => !ok[`${name}-reaches-itself`]);
      if (alone) return `<p>${alone} does not reach itself at 127.0.0.1. What did 22.1 say about the loopback of a new namespace?</p>`;
      return `<p>All parts are there and on, but the hosts do not reach each other. Something is there twice, such as an address or a cable. So ${RESET}, and build it again, as in 22.4.</p>`;
    },
    answer: `<p>With the short forms of 22.4, on box:</p>${block('ip link add home type bridge', 'ip link set home up', 'ip netns add studio', 'ip -n studio link set lo up', 'ip link add v-studio type veth peer name eth0 netns studio',
      'ip link set v-studio master home up', 'ip -n studio addr add 192.168.7.10/24 dev eth0', 'ip -n studio link set eth0 up')}<p>Then the last six lines again for office, with v-office and 192.168.7.20. If you have made some of this before, choose <strong>Reset network</strong> first.</p>`,
    passed: 'You built two hosts and a switch, and joined them.',
  },
  question: {
    // The word alone, or with the name of a namespace after it.
    accept: when(/^pids(?: \S+)?$/),
    replies: [
      [when(/^pid(?: \S+)?$/), '<p><strong>Almost.</strong> Look at the end of the word: there can be more than one program.</p>'],
      [when(/\bpids\b/), '<p><strong>Almost.</strong> The right word is in there. Type it alone.</p>'],
      [when(/^identify\b/), '<p><strong>Not this one.</strong> It goes the other way: from a program to its namespace.</p>'],
      [when(/^(?:list|list-id|ls|show)\b/), '<p><strong>Not this one.</strong> It lists namespaces. Look for the one that finds <em>processes</em>, which are programs that run.</p>'],
      [when(/^exec\b/), '<p><strong>Not this one.</strong> It runs a program in the namespace. Look for the one that finds those that run already.</p>'],
      [when(/^(?:del|delete|attach|monitor|set|add)\b/), '<p><strong>Not this one.</strong> It is about the namespace, and not about the programs in it.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> A program that runs is called a <em>process</em> in the manual. Look for the word that reports the processes in a namespace.</p>',
    answer: '<p>The word is <code>pids</code>.</p>',
    right: `<p><strong>Right: <code>pids</code>.</strong> A PID is the number of a program that runs, and <em>pids</em> means several. To see it, let a program run in studio. The <code>&amp;</code> at the end lets it run in the background:</p>${block('ip netns exec studio sleep 600 &amp;')}<p><em>sleep 600</em> does nothing for ten minutes. Now look for it:</p>${block('ip netns pids studio')}<p>It prints the number of <em>sleep</em>. The files that take this course's labs away use the same command, to make sure that nothing goes on running.</p>`,
  },
});
