// Lesson 16.6, A proxy on the client's side. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'http-tls-6',
  name: 'Lesson 16.6',
  machine,
  right: 'B',
  example: {
    network: ['proxy-only-way-out', 'the network of the example'], hosts: ['pc', 'proxy', 'web'], host: 'pc',
    command: 'ping -c 1 203.0.113.80',
    ran: /^ping: connect: Network is unreachable\n/,
    chips: ['ping -c 1 203.0.113.80', 'curl http://www.news.test', 'curl -v http://www.news.test', 'curl https://www.news.test', 'ip route', 'cat /var/log/nginx/access.log'],
  },
  fix: {
    network: ['proxy-for-everything', 'the network to fix', 'no-exception'], hosts: ['pc', 'files', 'proxy', 'web'],
    chips: ['curl http://files.office.test', 'curl -v http://files.office.test', 'curl http://www.weather.test', 'cat /root/.curlrc', 'ping -c 1 files.office.test'],
    checks: ['pc-gets-the-files', 'pc-asks-files-itself', 'pc-gets-the-weather'],
    hintChecks: ['file-names-the-proxy', 'file-has-an-exception', 'proxy-runs', 'files-listens'],
    notYet: 'Not fixed yet: the pc does not ask files itself, or it does not get the page from the internet.',
    hint(ok, wrong) {
      if (!ok['proxy-runs'] || !ok['files-listens']) return `<p>The program on the proxy or on files does not run any more, and both did. Choose <strong>Reset network</strong>, and change only the settings of curl on the pc.</p>`;
      if (!ok['file-names-the-proxy']) return `<p>The settings of curl do not name the proxy any more, and the pc has no other way to the internet. The sign <code>&gt;</code> writes a file anew, and <code>&gt;&gt;</code> adds a line. Choose <strong>Reset network</strong>, and add the line.</p>`;
      if (!ok['pc-gets-the-weather']) return `<p>The page from the internet does not come any more. The line with <em>noproxy</em> fits too much, or something else changed. Choose <strong>Reset network</strong>, and name only the office's own server.</p>`;
      if (ok['pc-gets-the-files'] && !ok['pc-asks-files-itself']) return `<p>The page comes now, but it still goes through the proxy. The proxy belongs to the provider, and what stays in the office is not its business. Choose <strong>Reset network</strong>, and mend it on the pc.</p>`;
      if (!ok['file-has-an-exception'] && wrong < 3) return `<p>The last line of the error says who sent it. With <code>-v</code>, curl shows to which address it connects. Is that files?</p>`;
      if (!ok['file-has-an-exception']) return `<p>curl gives every request to the proxy, and the proxy does not know the name files.office.test. The settings of curl need one more line, with <em>noproxy</em> and this name.</p>`;
      return `<p>There is a line with <em>noproxy</em> now, but curl does not ask files itself. The line needs the name as it stands in the address, files.office.test. If that does not help, choose <strong>Reset network</strong>.</p>`;
    },
    answer: `<p>curl sent this request to the proxy too, and the proxy does not know the office's own names. On the pc:</p><pre class="code-block code-form">echo noproxy = files.office.test &gt;&gt; /root/.curlrc</pre>`,
    passed: 'curl asks the office\'s own server itself, and gives the rest to the proxy.',
  },
});
