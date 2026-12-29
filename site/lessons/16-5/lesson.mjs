// Lesson 16.5, A proxy in front of the server. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'http-tls-5',
  name: 'Lesson 16.5',
  machine,
  right: 'B',
  example: {
    network: ['proxy-two-servers', 'the network of the example'], hosts: ['visitor', 'proxy', 'web-1', 'web-2'], host: 'visitor',
    command: 'curl http://www.shop.test',
    ran: /^Hello, 10\.0\.1\.1\. This is web-[12]\.\n/,
    chips: ['curl http://www.shop.test', 'cat /var/log/nginx/access.log', 'cat /etc/nginx/conf.d/proxy.conf'],
  },
  fix: {
    network: ['proxy-every-second', 'the network to fix', 'one-server-is-off'], hosts: ['visitor', 'proxy', 'web-1', 'web-2'],
    chips: ['curl http://www.tickets.test', 'cat /etc/nginx/conf.d/proxy.conf', 'curl http://10.7.1.81', 'curl http://10.7.1.82', 'ss -ltn'],
    checks: ['every-request-is-answered', 'both-share-the-work', 'proxy-names-both'],
    hintChecks: ['proxy-listens', 'web-1-answers', 'web-2-answers'],
    notYet: 'Not fixed yet: some requests still fail, or the two servers do not share the work.',
    hint(ok, wrong) {
      if (!ok['proxy-names-both']) return `<p>The settings of the proxy do not name both servers any more. Choose <strong>Reset network</strong>, and leave the proxy as it is.</p>`;
      if (!ok['proxy-listens']) return `<p>The proxy itself does not listen at port 80 any more, and at first it did. Start nginx there. If that does not help, choose <strong>Reset network</strong>:</p><pre class="code-block code-form">nginx</pre>`;
      if (!ok['web-1-answers']) return `<p>web-1 does not answer the proxy, and at first it did. Choose <strong>Reset network</strong>, and leave web-1 as it is.</p>`;
      if (!ok['web-2-answers'] && wrong < 3) return `<p>The proxy sends the error, so the proxy works. Ask both servers from the proxy, at 10.7.1.81 and at 10.7.1.82. Which one does not answer?</p>`;
      if (!ok['web-2-answers']) return `<p>web-2 does not answer. On web-2, ss shows no program at port 80. The web server there is nginx, as on the other hosts, and its name is also the command that starts it. If that does not help, choose <strong>Reset network</strong>.</p>`;
      return `<p>Both servers answer the proxy now, but something on the way changed. Choose <strong>Reset network</strong>, and change only the server that does not answer.</p>`;
    },
    answer: `<p>No program listened on web-2, so every second request failed. On web-2:</p><pre class="code-block code-form">nginx</pre>`,
    passed: 'Both servers answer, and the proxy shares the work between them.',
  },
});
