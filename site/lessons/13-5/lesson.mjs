// Lesson 13.5, After a power cut. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'tcp-connections-5',
  name: 'Lesson 13.5',
  machine,
  right: 'A',
  example: {
    network: ['tcp-power-cut', 'the network of the example', 'power-cut'], hosts: ['phone', 'server'], host: 'phone',
    command: 'ss -tan',
    ran: /\nESTAB /,
    chips: ['ss -tan', 'echo hello > /srv/say.txt'],
  },
  fix: {
    network: ['tcp-forgotten', 'the network to fix', 'silent-app'], hosts: ['phone', 'r1', 'server'],
    chips: ['sysctl net.netfilter.nf_conntrack_tcp_timeout_established', 'cat /etc/app/app.conf', 'pkill app', 'ss -tno', 'cat /srv/bell.txt'],
    checks: ['app-runs', 'phone-hears-the-bell', 'r1-lets-nobody-in', 'r1-forgets-after-five'],
    hintChecks: ['file-says-yes', 'file-asks-in-time', 'app-asks'],
    notYet: 'Not fixed yet: the phone does not hear the bell, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['r1-lets-nobody-in'] || !ok['r1-forgets-after-five']) return `<p>r1 is not as it was. Choose <strong>Reset network</strong>, and change only the settings of the app.</p>`;
      if (!ok['file-says-yes'] && wrong < 3) return `<p>The connection is quiet for ten seconds between two rings, and by then r1 has forgotten it. Which setting of the app makes the kernel ask now and then?</p>`;
      if (!ok['file-says-yes']) return `<p>The file still has <em>keepalive=no</em>. It needs <em>keepalive=yes</em>, and a number after <em>idle=</em> that is smaller than the time of r1.</p>`;
      if (!ok['file-asks-in-time']) return `<p>Keepalive is on in the file, but the number after <em>idle=</em> does not fit. r1 forgets a connection after 5 seconds, and the question has to come before that: after 1 to 4 seconds.</p>`;
      if (!ok['app-runs']) return `<p>The app has no connection to the server now. Wait a few seconds, and choose <strong>Check</strong> again. If it stays so, choose <strong>Reset network</strong>.</p>`;
      if (!ok['app-asks']) return `<p>The file is right now, but the app still has the old settings. Stop it, and it starts again by itself:</p><pre class="code-block code-form">pkill app</pre>`;
      return `<p>The file is right. If you changed it after you stopped the app, stop it once more:</p><pre class="code-block code-form">pkill app</pre><p>If the phone still hears nothing, choose <strong>Reset network</strong>.</p>`;
    },
    answer: `<p>r1 forgets a connection after 5 seconds of silence, and the app did not ask. If you have changed the file already, choose <strong>Reset network</strong> first. On the phone:</p><pre class="code-block code-form">sed -i s/keepalive=no/keepalive=yes/ /etc/app/app.conf</pre><pre class="code-block code-form">sed -i s/idle=60/idle=3/ /etc/app/app.conf</pre><pre class="code-block code-form">pkill app</pre>`,
    passed: 'The app asks before r1 forgets, and the phone hears the bell.',
  },
});
