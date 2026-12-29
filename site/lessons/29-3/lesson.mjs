// Lesson 29.3 One page is off. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'load-balancing-3',
  name: 'Lesson 29.3',
  machine,
  right: 'B',
  example: {
    network: ['svc-page-off', 'the network of the example', 'page-off'], hosts: ['visitors', 'leaf1', 'web1', 'web2'], host: 'visitors',
    command: 'curl -K /etc/visitors',
    ran: /^(?=[^]*This is web1)(?=[^]*Failed to connect)(?:Hello, 10\.0\.9\.\d+\. This is web1\.\s*|curl: \(7\) Failed to connect to 10\.0\.50\.1 port 80 after \d+ ms: Couldn't connect to server\s*){12}$/,
    chips: ['curl -K /etc/visitors', 'ip route', 'ping -c 1 10.0.1.12', 'curl http://10.0.1.12', 'ip addr del 10.0.50.1/32 dev lo'],
  },
  fix: {
    network: ['svc-wrong-question', 'the network to fix', 'asks-the-wrong-thing'], hosts: ['visitors', 'leaf1', 'web1', 'web2'],
    chips: ['curl -K /etc/visitors', 'cat /etc/watch/question', 'echo QUESTION > /etc/watch/question', 'ip route'],
    checks: ['web2-is-taken-out', 'web2-asks-for-its-page', 'every-visitor-gets-a-page', 'web2-page-is-still-off', 'leaf1-has-the-way-to-web1', 'web1-watch-runs', 'web2-watch-runs', 'web1-watch-is-unchanged', 'web2-watch-is-unchanged', 'web1-page-runs', 'nobody-typed-a-route-on-leaf1'],
    hintChecks: ['web2-asks-at-the-shared-address', 'leaf1-runs-bird', 'web1-runs-bird', 'web2-runs-bird'],
    notYet: 'Not fixed yet: a visitor still gets an error, the watch on web2 does not ask for its page, or something has changed that was right.',
    hint(ok, wrong) {
      if (Object.keys(ok).some(name => name.endsWith('-runs-bird') && !ok[name])) return '<p>BIRD does not run on every host any more. Without BIRD, a server gets no visitors, but somebody has to remember to start it again. The watch should do this work. Start BIRD on the host where this prints nothing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>To start it, type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>. Otherwise count to ten, and choose <strong>Check</strong> again.</p>';
      if (!ok['web1-watch-runs'] || !ok['web2-watch-runs'] || !ok['web1-watch-is-unchanged'] || !ok['web2-watch-is-unchanged'] || !ok['web1-page-runs'] || !ok['leaf1-has-the-way-to-web1'] || !ok['nobody-typed-a-route-on-leaf1']) return '<p>Something has changed that was right: a watch, web1, or the routes of leaf1. Choose <strong>Reset network</strong>, and change only the question on web2.</p>';
      if (!ok['web2-page-is-still-off']) return '<p>The web server on web2 runs. Its pages are being repaired, so it has to stay off until tonight. On web2, stop it:</p><pre class="code-block code-form">pkill nginx</pre>';
      if (ok['web2-asks-at-the-shared-address']) return '<p>The watch on web2 asks at 10.7.50.1, and web1 has this address too. When web2 loses the address, the question goes to web1, and web1 answers well. So the address on web2 comes and goes. Ask at the own address of web2, 10.7.1.12.</p>';
      if (ok['web2-asks-for-its-page']) return '<p>The question on web2 is right now, and the watch asks once a second. Count to three, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      if (ok['web2-is-taken-out']) return '<p>web2 gets no visitors now. But the file should have one line only: a curl that asks web2 for its page. Another question can fail for another reason, or succeed when there is no page. The question on web1 shows how to ask. The address of web2 is 10.7.1.12. The sign <code>&gt;</code> writes the file anew.</p>';
      if (wrong < 3) return '<p>The web server on web2 is off, and the watch there still notices nothing. What does its question ask? Who gives the answer, the web server or the host?</p>';
      return '<p>At the start, the question on web2 was a ping. The host answers a ping, whether its web server runs or not. Write a question like the one on web1, with the address of web2, 10.7.1.12.</p>';
    },
    answer: '<p>The watch on web2 pings, and the host answers a ping without its web server. On web2:</p><pre class="code-block code-form">echo curl -s -f http://10.7.1.12 &gt; /etc/watch/question</pre>',
    passed: 'The watch asks for the page itself, so web2 is out while its page is off.',
  },
});
