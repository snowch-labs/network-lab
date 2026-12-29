// Lesson 24.4, A tunnel for one port. The steps and the hosts are in lesson-form.mjs.
import { mountLesson } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

mountLesson({
  id: 'tunnels-4',
  name: 'Lesson 24.4',
  machine,
  right: 'B',
  example: {
    network: ['tun-ssh-localhost', 'the network of the example'], hosts: ['pc', 'gate'], host: 'pc',
    command: 'wget -qO - 127.0.0.1:8080',
    ran: /^This page is on gate\.\n/,
    chips: ['wget -qO - 127.0.0.1', 'pgrep -a ssh', 'pkill ssh', 'wget -qO - 127.0.0.1:8080', 'ssh -f -N -o ExitOnForwardFailure=yes -L 8080:localhost:80 gate'],
  },
  fix: {
    network: ['tun-ssh-forward', 'the network to fix', 'leads-to-gate'], hosts: ['pc', 'gate', 'web'],
    chips: ['wget -qO - 127.0.0.1:8080', 'pgrep -a ssh', 'ssh -f -N -o ExitOnForwardFailure=yes -L '],
    checks: ['pc-gets-the-rota', 'gate-passes-nothing-on', 'gate-has-no-web-server', 'gate-gets-the-rota', 'gate-takes-logins'],
    hintChecks: ['something-listens', 'old-forward-runs', 'another-forward-runs'],
    notYet: 'Not fixed yet: no rota comes out at port 8080 of the pc, or something changed that was right.',
    hint(ok, wrong) {
      if (!ok['gate-passes-nothing-on'] || !ok['gate-has-no-web-server'] || !ok['gate-gets-the-rota'] || !ok['gate-takes-logins']) return '<p>Something on gate or web is not as it was, and it was right. Choose <strong>Reset network</strong>, and change only the forward on the pc.</p>';
      if (ok['old-forward-runs'] && wrong < 3) return '<p>A forward still leads to gate itself, and gate has no web server. Look at what stands after <code>-L</code>. Which host makes the connection to the target, and what is <em>localhost</em> there?</p>';
      if (ok['old-forward-runs']) return '<p>The target has to be web, 10.7.2.80, at port 80. The old forward still has port 8080. End it first, with <em>pkill ssh</em>.</p>';
      if (!ok['something-listens'] && ok['another-forward-runs']) return '<p>A forward runs, but not at port 8080 of the pc. The first number after <code>-L</code> is the port on the pc. End this ssh, and start it with 8080.</p>';
      if (!ok['something-listens']) return '<p>No forward runs on the pc now. Start one. If ssh printed an error, read its first line. If you left out <code>-f</code>, the forward ended when you chose Stop or <strong>Check</strong>.</p>';
      return '<p>ssh listens at port 8080, but no rota comes out. On the pc, <em>pgrep -a ssh</em> shows the target. It has to be 10.7.2.80, and the port 80. If it is, choose <strong>Reset network</strong>, and change only the forward.</p>';
    },
    answer: '<p>The forward led to <em>localhost</em>, and at the far end that is gate itself. On the pc:</p><pre class="code-block code-form">pkill ssh</pre><pre class="code-block code-form">ssh -f -N -o ExitOnForwardFailure=yes -L 8080:10.7.2.80:80 gate</pre>',
    passed: 'gate connects to web, and the pc gets the rota at its own port 8080.',
  },
});
