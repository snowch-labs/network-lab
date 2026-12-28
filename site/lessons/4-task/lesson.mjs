// The chapter 4 task, Bring four hosts together: a switch with three faults, and a setting to find in
// the manual (lesson-form.mjs). The task is done when both parts are.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
const HOSTS = ['laptop', 'printer', 'camera', 'server'];

mountTask({
  id: 'switches-task',
  name: 'The chapter 4 task',
  machine,
  fix: {
    network: ['switch-task', 'the network to mend', 'three-faults'], hosts: ['switch', ...HOSTS],
    chips: ['bridge link', 'bridge -d link', 'man bridge'],
    checks: ['loop-is-open', ...HOSTS.flatMap(host => [`${host}-port-on-office`, `${host}-port-gets-broadcasts`, `${host}-reaches-all`])],
    hintChecks: ['stp-is-on'],
    notYet: 'Not fixed yet: not every host gets a reply from each of the others.',
    hint(ok) {
      if (!ok['loop-is-open'] && ok['stp-is-on']) return '<p>STP is on, but it has not closed a port yet. Wait ten seconds, and choose <strong>Check</strong> again.</p>';
      if (!ok['loop-is-open']) return `<p>The circle is still closed: both ends of one cable are in the same switch, and both pass frames. On the switch, run this, and look for the two ports. <a href="../4-4/">Lesson 4.4</a> has two ways to end a loop.</p>${block('bridge link')}`;
      for (const host of HOSTS) {
        if (!ok[`${host}-port-on-office`]) return `<p>The port of the ${host} is not on the switch office. <a href="../4-1/">Lesson 4.1</a> has the command that moves a port.</p>`;
        if (!ok[`${host}-port-gets-broadcasts`]) return `<p>The switch sends no broadcasts to the port of the ${host}, so nobody can ask for it. <a href="../4-3/">Lesson 4.3</a> has the setting.</p>`;
      }
      return '<p>The loop is gone, and all four ports are on office and get broadcasts. But one host still gets no reply from another. Wait ten seconds, and choose <strong>Check</strong> again. If that does not help, a port may be off, or have a setting that keeps it from another port. Choose <strong>Reset network</strong>, and mend the three faults again.</p>';
    },
    answer: `<p>A cable joins <code>eth4</code> and <code>eth5</code>, the camera's port is on guests, and the server's port gets no broadcasts. On the switch:</p>${block('ip link set eth5 down\nip link set eth2 master office\nbridge link set dev eth3 bcast_flood on')}`,
    passed: 'The loop is gone, and all four hosts are on office and get broadcasts.',
  },
  question: {
    // The word alone, with on after it, or in a whole command, in any order. Quotation marks and a full stop do not matter.
    accept: /^["'\u2018\u2019\u201c\u201d]?(?:isolated(?: on)?|(?!.*\bisolated off\b)(?!.* or )(?:(?:bridge )?link set|set|dev) (?:.* )?isolated\b.*?)["'\u2018\u2019\u201c\u201d]?\.?["'\u2018\u2019\u201c\u201d]?$/,
    replies: [
      [/\bisolated off\b/, '<p><strong>Almost.</strong> That is the setting, but it has to be on.</p>'],
      [/\b(?:bcast_flood|mcast_flood|flood)\b/, '<p><strong>Not this one.</strong> It is about frames that go out of every port. Once the switch knows where the two are, they would still reach each other.</p>'],
      [/\b(?:guard|root_block)\b/, '<p><strong>Not this one.</strong> It is about the messages of STP.</p>'],
      [/\b(?:learning|locked|hairpin)\b/, '<p><strong>Not this one.</strong> Read its entry again: it does not say which other ports a port can reach.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the manual, look for a setting that says which other ports a port can communicate with.</p>',
    answer: '<p>The word is <code>isolated</code>.</p>',
    right: '<p><strong>Right: isolated.</strong> A port with this setting reaches only ports without it. With it on <code>eth0</code> and <code>eth1</code>, the laptop and the printer both reach the server, and not each other.</p>',
  },
});
