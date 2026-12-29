// The project of Part 3, Find out why a download is slow: its five steps (project.mjs). The text is in
// docs/projects/slow-download.md. The network and its checks are in scenarios/slow-download.
import { mountProject } from '../../project.mjs';
import { machine } from '../../lessons/machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
const RESET = 'choose <strong>Reset network</strong>';
const WAIT = `Wait 20 seconds, and choose <strong>Check</strong> again. If it stays so, ${RESET}.`;
// What was right in the steps before, and has to stay so.
const NOT_R2 = '<p>The film does not come over the relay on r2 any more. The relay on r2 was right. On the pc, write 10.7.2.2 into <code>/etc/load/from</code> again.</p>';
const NO_ROOM = '<p>The window of the pc, in <code>/etc/load/window</code>, is smaller than at first, or the file has no number. It was right. Write 20000 into it.</p>';

mountProject({
  id: 'part-3-project',
  name: 'The project of Part 3',
  machine,
  scenario: 'slow-download',
  steps: [
    {
      start: [],
      hosts: ['pc'], chips: ['cat /srv/speed.txt'],
      checks: ['loss-says-link-2', 'delay-says-link-3'], hintChecks: ['loss-says-link-3', 'delay-says-link-2'],
      hint(ok) {
        if (ok['loss-says-link-3'] && ok['delay-says-link-3']) return '<p>The long link is right. The other file names the same link, and that is not so. The server shows some loss, but a request to it crosses every link. Does r2 show loss too?</p>';
        if (ok['loss-says-link-3'] && ok['delay-says-link-2']) return '<p>Neither file is right yet. Measure the loss and the time to r1, to r2 and to the server, and look at where each of them begins.</p>';
        if (ok['loss-says-link-2']) return '<p>The link that loses packets is right. The file <code>/etc/report/delay</code> does not name the long link yet. To which host does a round trip take much longer than to the one before it?</p>';
        if (ok['delay-says-link-3']) return '<p>The long link is right. The file <code>/etc/report/loss</code> does not name the link that loses packets yet. Send 200 requests to each host, from the nearest to the farthest. At which one does the loss begin?</p>';
        return '<p>Neither file is right yet. Each needs one name: <em>link-1</em>, <em>link-2</em> or <em>link-3</em>. Measure the loss and the time to r1, to r2 and to the server, and look at where each of them begins.</p>';
      },
      passed: '<p><strong>Step 1 is done.</strong> link-2 loses about 3 of 100 packets on the way to the pc. link-3 takes 80 ms there and back.</p>',
      answer: `<p>ping to r1 (10.7.1.1) shows no loss and a short time. To r2 (10.7.2.2) about 3 % get lost, so link-2 loses them. To the server (10.7.3.80) the loss is the same, but the time is 80 ms or more, so link-3 is long:</p>${block('echo link-2 > /etc/report/loss\necho link-3 > /etc/report/delay')}`,
    },
    {
      start: ['done-1'],
      hosts: ['pc'], chips: ['cat /srv/speed.txt'],
      // film-arrives comes first, because it waits for the next download.
      checks: ['film-arrives', 'from-is-r2', 'pc-has-room'], hintChecks: ['from-is-r1', 'from-is-server'],
      hint(ok) {
        if (!ok['pc-has-room']) return NO_ROOM;
        if (ok['from-is-server']) return '<p>The film still comes from the server itself, over one connection. Write the address of one of the relays into the file.</p>';
        if (ok['from-is-r1']) return '<p>The film comes over the relay on r1 now, and it is as slow as before. Which links does the connection from r1 to the server cross?</p>';
        if (!ok['from-is-r2']) return '<p>The file needs one address and nothing else: that of r1, or that of r2.</p>';
        return `<p>The address is right, but the film does not arrive yet. ${WAIT}</p>`;
      },
      answer: `<p>With the relay on r1, the second connection crosses link-2 and link-3, so it has the loss and the long way, as before. With the one on r2, each connection has only one of them. On the pc:</p>${block('echo 10.7.2.2 > /etc/load/from')}`,
      question: {
        accept: /^c$/,
        replies: [
          [/^a$/, '<p><strong>Not this one.</strong> The film crosses the same three links with each relay, and without one.</p>'],
          [/^b$/, '<p><strong>Not this one.</strong> A relay does not mend a link. Send 200 requests to r2 again: the loss is still there.</p>'],
          [/^d$/, '<p><strong>Not this one.</strong> r1 passes the packets on at once, with a relay on r2 and without one.</p>'],
        ],
        other: '<p><strong>Not this one.</strong> Which of the links does each connection cross?</p>',
        answer: '<p>It is C. Over the relay on r2, the loss is in one connection and the long way in the other.</p>',
        right: '<p><strong>Right.</strong> The losses keep the congestion window at a few packets. Over link-2 alone a round trip is short, so many small windows go over in a second. Over link-3 nothing gets lost, so nothing makes the congestion window small there. Before, one connection had both.</p>',
      },
      passed: '<p><strong>Step 2 is done.</strong> The film comes at least twice as fast, and nobody has mended a link.</p>',
    },
    {
      start: ['done-1', 'done-2'],
      hosts: ['pc'], chips: ['cat /srv/speed.txt'],
      checks: ['from-is-r2', 'speed-is-right'], hintChecks: ['speed-is-a-number', 'speed-is-as-now', 'speed-is-one-way', 'speed-is-the-link', 'speed-is-in-bytes', 'speed-is-in-small-units'],
      hint(ok) {
        if (!ok['from-is-r2']) return NOT_R2;
        if (!ok['speed-is-a-number']) return '<p>The file needs one number, such as 1.5, and nothing else.</p>';
        if (ok['speed-is-as-now']) return '<p>About 2 Mbit/s is the speed of today. A round trip will take longer. What does the server do when it has sent one window?</p>';
        if (ok['speed-is-one-way']) return '<p>Not yet. 200 ms is the time for the way there and back together. And the speed does not follow from the 4 Mbit/s of the link.</p>';
        if (ok['speed-is-the-link']) return '<p>link-3 can carry 4 Mbit/s, but today the film does not use all of it. The server sends one window and then waits for an answer. How often can it do that in one second?</p>';
        if (ok['speed-is-in-bytes']) return '<p>Nearly: this is the number of megabytes per second. Mbit/s counts bits, and a byte has eight.</p>';
        if (ok['speed-is-in-small-units']) return '<p>The speed is right, but in a smaller unit. Write it in Mbit/s: a million bits per second.</p>';
        return '<p>This is not the speed after the move. Speed = window ÷ round-trip time. Take the time in seconds, 200 ms are 0.2, and turn the bytes into bits: times 8.</p>';
      },
      passed: '<p><strong>Step 3 is done.</strong> The long way decides. It has five round trips in a second, and 20 000 bytes go over in each. That makes 100 000 bytes, or 0.8 Mbit/s.</p>',
      answer: `<p>20 000 bytes × 8 bits ÷ 0.2 s = 800 000 bits per second:</p>${block('echo 0.8 > /etc/report/speed')}`,
    },
    {
      begin: 'begin-4', start: ['done-1', 'done-2', 'done-3', 'begin-4'],
      hosts: ['pc', 'r1', 'r2'], chips: ['cat /srv/speed.txt'],
      // r2-uses-the-window comes first, because it waits for the next download.
      checks: ['r2-uses-the-window', 'film-arrives', 'from-is-r2', 'pc-has-room'], hintChecks: ['r2-has-a-number', 'r2-is-as-at-first', 'r2-is-large-enough', 'r1-has-more', 'pc-has-more'],
      hint(ok) {
        if (!ok['from-is-r2']) return NOT_R2;
        if (!ok['pc-has-room']) return NO_ROOM;
        if (!ok['r2-has-a-number']) return '<p>The relay on r2 cannot use its file. It needs one number of at least 3000, without points, spaces or a unit.</p>';
        if (ok['r2-is-as-at-first'] && ok['pc-has-more']) return '<p>The pc has more room now, but the film is not faster. How long is a round trip between the pc and the relay on r2? Which host takes in what comes over link-3?</p>';
        if (ok['r2-is-as-at-first'] && ok['r1-has-more']) return '<p>r1 has more room now, but the film does not use the relay on r1. Which host takes the film from the server?</p>';
        if (ok['r2-is-as-at-first']) return '<p>The window that holds the film back is as it was. Measure the round trip on each of the two connections. On which one do 20 000 bytes not make 3 Mbit/s?</p>';
        if (!ok['r2-is-large-enough']) return '<p>r2 is the right host, but its window is not large enough for 3 Mbit/s. Window = speed × round-trip time. 3 Mbit/s are 3 000 000 bits per second, the time is 0.2 seconds, and a byte has eight bits.</p>';
        return `<p>The number on r2 is right, but the film does not come with it yet. ${WAIT}</p>`;
      },
      question: {
        accept: /^b$/,
        replies: [
          [/^a$/, '<p><strong>Not this one.</strong> The three hosts are equally fast, and each can take far more than this.</p>'],
          [/^c$/, '<p><strong>Not this one.</strong> This window says how much room a receiver has. The one that sends has to keep to it.</p>'],
          [/^d$/, '<p><strong>Not this one.</strong> The connection over link-2 loses packets, and still it is fast enough. How long is its round trip?</p>'],
        ],
        other: '<p><strong>Not this one.</strong> How long is a round trip on each of the two connections?</p>',
        answer: '<p>It is B. Work out the speed that 20 000 bytes allow on each of the two connections.</p>',
        right: '<p><strong>Right.</strong> The film does not use the relay on r1. Between the pc and r2, even with 0.02 seconds for a round trip, 20 000 bytes would make 8 Mbit/s, and the link carries only 4. Over link-3 a round trip takes 0.2 seconds, and r2 is the host that receives there.</p>',
      },
      passed: '<p><strong>Step 4 is done.</strong> The long way needs a large window at its receiving end. Look at <code>/srv/speed.txt</code> again after 30 seconds.</p>',
      answer: `<p>From the pc to r2 a round trip takes a few milliseconds, and from r2 to the server 200. Over the long link r2 receives. 3 000 000 × 0.2 ÷ 8 = 75 000 bytes. On r2:</p>${block('echo 75000 > /etc/relay/window')}`,
    },
    {
      begin: 'begin-5', start: ['done-1', 'done-2', 'done-3', 'begin-4', 'done-4', 'begin-5'],
      hosts: ['pc'], chips: ['cat /srv/watch.txt'],
      checks: ['watch-asks-for-first-byte'], hintChecks: ['format-has-the-word', 'format-is-as-at-first', 'format-has-another-time'],
      hint(ok) {
        if (ok['format-has-the-word']) return '<p>The word is right, but curl prints it only with the signs around it: a <code>%</code>, and the word between <code>{</code> and <code>}</code>.</p>';
        if (ok['format-is-as-at-first']) return '<p>The program still writes the whole time. In the manual, search for <em>first byte</em>, and take the word that stands there in place of <em>time_total</em>.</p>';
        if (ok['format-has-another-time']) return '<p>This time ends before the first byte of the list has come. In the manual, look further down in the same list.</p>';
        return '<p>This is not the time until the first byte, or the signs around the word are not right. If curl does not know the word, <code>/srv/watch.txt</code> says so. In the manual, search for <em>first byte</em>.</p>';
      },
      answer: `<p>The word is <em>time_starttransfer</em>. On the pc:</p>${block('echo %{time_starttransfer} > /etc/watch/format')}`,
      question: {
        accept: /^c$/,
        replies: [
          [/^a$/, '<p><strong>Not this one.</strong> A lost packet costs this connection a fraction of a second, and only now and then. The first byte is late every time.</p>'],
          [/^b$/, '<p><strong>Not this one.</strong> A round trip over link-3 takes 0.2 seconds, and only two of them are needed before the first byte. The wait is more than 3 seconds.</p>'],
          [/^d$/, '<p><strong>Not this one.</strong> A window holds back what comes after the first bytes. Here the first byte itself is late.</p>'],
        ],
        other: '<p><strong>Not this one.</strong> Who can need so long before the first byte?</p>',
        answer: '<p>It is C. No link takes 3 seconds for one byte. After the first byte, the rest of the list comes quickly.</p>',
        right: '<p><strong>Right.</strong> The first byte comes after more than 3 seconds, and the round trips take less than half a second of that. The server needs the rest to make the list.</p>',
      },
      passed: '<p><strong>Step 5 is done.</strong> A faster link would not help the list. The archive has to look at its program.</p>',
    },
  ],
});
