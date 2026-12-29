// Lesson 16.2, One request, four layers. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'http-tls-2',
  name: 'Lesson 16.2',
  machine,
  right: 'C',
  example: {
    network: ['http-four-layers', 'the network of the example'], hosts: ['web', 'r1', 'pc'], host: 'web',
    command: 'tcpdump -n -e -c 1 dst port 80 and greater 100',
    ran: /, length 131: 10\.0\.1\.10\.\d+ > 10\.0\.2\.80\.80: [^\n]*, length 77: HTTP: GET \/ HTTP\/1\.1/,
    chips: ['tcpdump -n -e -c 1 dst port 80 and greater 100', 'tcpdump -n -A -c 1 dst port 80 and greater 100', 'tcpdump -n -e -i eth0 -c 1 dst port 80 and greater 100', 'tcpdump -n -e -i eth1 -c 1 dst port 80 and greater 100', 'ip neigh'],
  },
  fix: {
    network: ['http-page-not-loading', 'the network to fix', 'listens-at-8080'], hosts: ['pc', 'r1', 'web'],
    chips: ['ping -c 1 www.school.test', 'ip neigh', 'curl http://www.school.test', 'ss -ltn', 'cat /etc/nginx/conf.d/school.conf', 'nginx -s reload'],
    checks: ['pc-gets-the-page', 'pc-reaches-web'],
    hintChecks: ['web-listens-at-80', 'a-web-server-runs', 'file-has-80', 'file-is-right', 'settings-are-there'],
    notYet: 'Not fixed yet: the pc does not get the page, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['pc-reaches-web']) return `<p>The pc does not even get a reply to its ping, and at first it did. Choose <strong>Reset network</strong>, and change only the settings of the web server.</p>`;
      if (!ok['file-is-right']) return `<p>nginx cannot read its settings now. This command names the line. If the file is lost, choose <strong>Reset network</strong>.</p><pre class="code-block code-form">nginx -t</pre>`;
      if (!ok['settings-are-there']) return `<p>The settings of nginx on web have no line with <em>listen</em> any more. Without it, nginx serves nothing. Choose <strong>Reset network</strong>, and change only the port.</p>`;
      if (!ok['a-web-server-runs']) return `<p>nginx does not run on web any more. Start it:</p><pre class="code-block code-form">nginx</pre>`;
      if (ok['file-has-80'] && !ok['web-listens-at-80']) return `<p>The settings are right now, but nginx still has the old ones. Tell it to read them again:</p><pre class="code-block code-form">nginx -s reload</pre>`;
      if (ok['web-listens-at-80']) return `<p>A program listens at port 80 of web now, and still the page does not come. Something else changed. Choose <strong>Reset network</strong>, and change only the port in the settings.</p>`;
      if (wrong < 3) return `<p>The ping works, so layers 2 and 3 are fine. Next is layer 4. curl asks at port 80 when you name no other. Which port does ss show on web?</p><pre class="code-block code-form">ss -ltn</pre>`;
      return `<p>The pc asks at port 80, and no program on web listens there for others. In the settings, the port stands alone after <em>listen</em>. It has to be 80. Then let nginx read the file again.</p>`;
    },
    answer: `<p>nginx listened at port 8080, and the pc asks at port 80. On web:</p><pre class="code-block code-form">sed -i s/8080/80/ /etc/nginx/conf.d/school.conf</pre><pre class="code-block code-form">nginx -s reload</pre>`,
    passed: 'The fault was in layer 4, and the page loads again.',
  },
});
