// Lesson 16.8, A connection that stays open. The steps and the hosts are in lesson-form.mjs, and lab-ws and lab-live in ../../ws-tools/.
import { mountLesson } from '../../lesson-form.mjs';
import { programs } from '../../programs.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'http-tls-8',
  name: 'Lesson 16.8',
  machine: {...machine, tools: programs('ws-tools', 'the programs for WebSocket')},
  right: 'B',
  example: {
    network: ['ws-live-score', 'the network of the example'], hosts: ['pc', 'web'], host: 'pc',
    command: 'lab-ws -v -c 3 ws://www.match.test/live',
    ran: /> GET \/live HTTP\/1\.1\n[^]*< HTTP\/1\.1 101 [^]*\n +\d+ s  Kick-off\. 0:0\n +\d+ s  Goal! 1:0\n +\d+ s  Goal! 1:1\n/,
    chips: ['lab-ws -v -c 3 ws://www.match.test/live', 'curl http://www.match.test', 'curl -v http://www.match.test/live', 'lab-ws -v -s Hello -c 4 ws://www.match.test/live', 'cat /srv/site/live.txt'],
  },
  fix: {
    network: ['ws-behind-a-proxy', 'the network to fix', 'no-switch'], hosts: ['visitor', 'proxy', 'web'],
    chips: ['curl http://www.ferry.test', 'lab-ws -v ws://www.ferry.test/live', 'cat /srv/site/request.txt', 'cat /etc/nginx/conf.d/proxy.conf', 'nginx -s reload'],
    checks: ['visitor-gets-the-times', 'visitor-gets-the-page', 'web-as-it-was'],
    hintChecks: ['settings-are-right', 'settings-are-there', 'proxy-listens', 'file-has-upgrade', 'file-has-connection', 'file-has-version'],
    notYet: 'Not fixed yet: the visitor does not get the live times.',
    hint(ok, wrong) {
      if (!ok['web-as-it-was']) return `<p>The program on web, or its list of ferries, is not as it was at first, and both were right. Choose <strong>Reset network</strong>, and change only the settings of the proxy.</p>`;
      if (!ok['settings-are-right']) return `<p>nginx cannot read its settings now. This command, on the proxy, names the line. If the file is lost, choose <strong>Reset network</strong>.</p><pre class="code-block code-form">nginx -t</pre>`;
      if (!ok['settings-are-there']) return `<p>The settings of the proxy have lost the line with <em>listen</em> or the one with <em>proxy_pass</em>. The page needs both. Choose <strong>Reset network</strong>, and take away only the sign <code>#</code>.</p>`;
      if (!ok['proxy-listens']) return `<p>nginx does not listen at port 80 of the proxy any more, and at first it did. Start it there. If that does not help, choose <strong>Reset network</strong>.</p><pre class="code-block code-form">nginx</pre>`;
      if (!ok['visitor-gets-the-page']) return `<p>The visitor does not get the page any more, and at first it came. Choose <strong>Reset network</strong>, and take away only the sign <code>#</code>.</p>`;
      if (ok['file-has-upgrade'] && ok['file-has-connection'] && ok['file-has-version']) return `<p>The three lines are on now, but nginx may still have the old settings. Tell it to read them again. If that does not help, choose <strong>Reset network</strong>.</p><pre class="code-block code-form">nginx -s reload</pre>`;
      if (!ok['file-has-upgrade'] && !ok['file-has-connection'] && !ok['file-has-version'] && wrong < 3) return `<p>The page comes, so the way to web is open. The visitor sends <em>Upgrade: websocket</em>. Is this line in the request that arrived on web?</p>`;
      if (!ok['file-has-upgrade']) return `<p>web never hears that the visitor wants to switch: the proxy leaves out the line <em>Upgrade</em>. Turn on the setting that writes it.</p>`;
      if (!ok['file-has-connection']) return `<p>The setting for the line <em>Upgrade</em> is on now. web needs the line <em>Connection</em> with the word <em>upgrade</em> too, and the proxy still writes <em>close</em> there. Turn on that setting.</p>`;
      return `<p>The settings for the lines <em>Upgrade</em> and <em>Connection</em> are on now. But the proxy still asks web in version 1.0 of HTTP, and a WebSocket needs 1.1. Turn on that setting.</p>`;
    },
    answer: `<p>The proxy makes a request of its own (16.5), and left out the lines that ask for the switch. If you have changed the file in another way, choose <strong>Reset network</strong> first. On the proxy:</p><pre class="code-block code-form">sed -i s/#proxy_http/proxy_http/ /etc/nginx/conf.d/proxy.conf</pre><pre class="code-block code-form">sed -i s/#proxy_set/proxy_set/ /etc/nginx/conf.d/proxy.conf</pre><pre class="code-block code-form">nginx -s reload</pre>`,
    passed: 'The live times come through the proxy. The line <em>Upgrade</em> is only for the next program on the way, so a proxy leaves it out, unless its settings say otherwise.',
  },
});
