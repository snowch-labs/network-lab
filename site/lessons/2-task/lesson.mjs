// The chapter 2 task, Capture a ping and name each frame: a file that the learner makes with
// tcpdump, which the checks read, and the frames in it to name (lesson-form.mjs).
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block">${command}</pre>`;
const FRAMES = ['has-arp-request', 'has-arp-reply', 'has-echo-request', 'has-echo-reply'];

mountTask({
  id: 'ethernet-arp-task',
  name: 'The chapter 2 task',
  machine,
  fix: {
    network: ['frames-task', 'the network to watch', 'till-pings'], hosts: ['till', 'scales'],
    chips: ['tcpdump -n -c 4 arp or icmp', 'man tcpdump'],
    checks: ['has-arp-request', 'has-arp-reply', 'has-echo-request', 'has-echo-reply'],
    hintChecks: ['file-is-there', 'file-is-a-capture', 'file-is-on-the-scales'],
    word: 'Right.',
    notYet: 'Not done yet: the till has no file with the whole ping.',
    hint(ok) {
      const none = names => names.every(name => !ok[name]);
      if (!ok['file-is-there'] && ok['file-is-on-the-scales']) return '<p>The file is on the scales. Make it on the till: choose the tab <strong>till</strong> first.</p>';
      if (!ok['file-is-there']) return '<p>The till has no file <code>/tmp/ping.pcap</code> yet. In the manual of tcpdump, look under OPTIONS for the option that writes the packets to a file. The file\'s name comes after it.</p>';
      if (!ok['file-is-a-capture']) return '<p>There is a file, but tcpdump cannot read it. It may hold the text that tcpdump prints. Let tcpdump write the packets itself, with the option from the manual.</p>';
      if (none(FRAMES)) return '<p>The file holds no ARP and no ping. Let tcpdump run for at least five seconds, or until it has four packets.</p>';
      if (none(FRAMES.slice(0, 2))) return '<p>The ping is there, but ARP is not. Which word goes with <code>icmp</code>, so that tcpdump takes ARP too?</p>';
      if (none(FRAMES.slice(2))) return '<p>ARP is there, but the ping is not. Either tcpdump stopped too soon, or it took only ARP. It needs at least four packets, of both kinds. <a href="../2-4/">Lesson 2.4</a> has a command that chooses them.</p>';
      return '<p>Part of the round is there. Run tcpdump again, and let it take at least four packets.</p>';
    },
    answer: `<p>The option is <code>-w</code>. On the till:</p>${block('tcpdump -c 4 -w /tmp/ping.pcap arp or icmp')}`,
    passed: 'The till\'s file holds the whole ping.',
  },
  question: {
    // Any signs but letters may stand between the letters and around them.
    accept: /^[^a-z]*b[^a-z]*e[^a-z]*d[^a-z]*a[^a-z]*$/,
    replies: [
      [/^(?=[^c]*c)(?:[^a-z]*[a-e])+[^a-z]*$/, '<p><strong>Not these.</strong> C did not happen. The scales learn the till\'s hardware address from the till\'s own question, so they need not ask.</p>'],
      // Anything but the letters a, b, d and e, each once.
      [/^(?![^a-z]*([abde])[^a-z]*(?!\1)([abde])[^a-z]*(?!\1|\2)([abde])[^a-z]*(?!\1|\2|\3)[abde][^a-z]*$)/, '<p><strong>Not these.</strong> Type four different letters, from A to E.</p>'],
      [/^[^a-z]*d/, '<p><strong>Not in this order.</strong> The ping cannot be first. Before it, the till needs the scales\' hardware address.</p>'],
    ],
    other: '<p><strong>Not in this order.</strong> In the file, <em>Request</em> and <em>Reply</em> are ARP\'s question and answer, and <em>echo request</em> and <em>echo reply</em> are the ping.</p>',
    answer: `<p>The option is <code>-r</code>. On the till:</p>${block('tcpdump -n -r /tmp/ping.pcap')}<p>The four frames are B, E, D, A.</p>`,
    right: '<p><strong>Right: B, E, D, A.</strong> An ARP request, an ARP reply, an echo request and an echo reply.</p>',
  },
});
