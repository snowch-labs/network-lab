// The task of chapter 29, A service in two cities. The form is in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

// What was typed, without quotation marks, a prompt or words around it. A phone can turn one dash or two into a longer one.
const plain = typed => typed.replace(/["'`\u00ab\u00bb\u2018\u2019\u201c\u201d()?[\]]/g, '').replace(/[\u2010-\u2015\u2212]{2}/g, '--').replace(/[\u2010-\u2015\u2212](?=[a-z]{2})/g, '--').replace(/[\u2010-\u2015\u2212]/g, '-')
  .replace(/[.;:!]$/, '').replace(/^[\w-]*# ?/, '').replace(/^(?:use |with )?(?:the )?(?:option )?/i, '').replace(/^(?:sudo )?(?:\S*\/)?curl /i, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

mountTask({
  id: 'load-balancing-task',
  name: 'The chapter 29 task',
  machine,
  fix: {
    network: ['svc-task', 'the network of the service', 'not-finished'], hosts: ['visitors', 'r1', 'web1', 'web2', 'r2', 'web3'],
    chips: ['curl -K /etc/visitors', 'ip addr show dev lo', 'ip route', 'cat /etc/bird/r1.conf', 'ip addr add ', 'ip addr del '],
    checks: ['web2-has-a-session', 'r1-has-both-ways-in-oslo', 'oslo-answers-oslo', 'r1-still-knows-the-way-to-rome', 'web2-has-the-planned-address', 'web3-has-the-planned-address', 'web2-file-is-as-planned', 'web1-page-runs', 'web1-has-the-planned-address', 'web2-page-runs', 'web3-page-runs', 'web1-keeps-its-files', 'web3-keeps-its-files', 'r1-keeps-its-files', 'r2-keeps-its-files', 'nobody-typed-a-route-on-r1', 'nobody-typed-a-route-on-r2', 'r1-has-no-service-address', 'r2-has-no-service-address', 'visitors-have-no-service-address'],
    hintChecks: ['web2-form-is-filled', 'web2-file-has-no-mistake', 'r1-runs-bird', 'r2-runs-bird', 'web1-runs-bird', 'web2-runs-bird', 'web3-runs-bird'],
    word: 'Right.',
    notYet: 'Not yet: the visitors in Oslo are not shared by web1 and web2, a server is not as in the plan, or something has changed that was right.',
    hint(ok, wrong) {
      if (['r1', 'r2', 'web1', 'web3'].some(host => !ok[`${host}-runs-bird`])) return '<p>BIRD does not run any more on a host where it ran at the start. This prints nothing where it is missing:</p><pre class="code-block code-form">pgrep -a bird</pre><p>Start it there: type <code>bird</code>. If that prints <em>syntax error</em>, there is a mistake in a file, so choose <strong>Reset network</strong>. Otherwise count to ten, and choose <strong>Check</strong> again.</p>';
      if (!ok['nobody-typed-a-route-on-r1'] || !ok['nobody-typed-a-route-on-r2']) return '<p>A router has a route that somebody typed. The servers should announce the ways. Choose <strong>Reset network</strong>, and begin again.</p>';
      if (!ok['r1-has-no-service-address'] || !ok['r2-has-no-service-address'] || !ok['visitors-have-no-service-address']) return '<p>The shared address is on a router or on visitors now. It belongs only to the servers. Choose <strong>Reset network</strong>, and look at the name before the line where you type.</p>';
      if (!ok['web1-keeps-its-files'] || !ok['web3-keeps-its-files'] || !ok['r1-keeps-its-files'] || !ok['r2-keeps-its-files']) return '<p>A file of BIRD has changed that was right. Only the one on web2 is not finished. Choose <strong>Reset network</strong>, and begin again.</p>';
      if (!ok['web1-has-the-planned-address'] || !ok['web2-page-runs'] || !ok['web3-page-runs']) return '<p>Something has changed that was right at the start: the shared address of web1, or the web server on web2 or web3. Choose <strong>Reset network</strong>, and begin again.</p>';
      if (!ok['web3-has-the-planned-address']) return '<p>web3 should be only the reserve. r1 has a way to web1 that is shorter, and yet it sent everybody to Rome. What decides before the length of the path? Compare the shared address of web3 with the plan, digit by digit. It stands on <code>lo</code>, and nowhere else.</p>';
      if (!ok['web1-page-runs'] && wrong < 3) return '<p>r1 can send the visitors in Oslo to web1 now. What do they get there? Let them ask, and think of what an announcement does not say.</p>';
      if (!ok['web1-page-runs']) return '<p>No program listens at port 80 of web1. The web server is nginx, and its name is also the command that starts it.</p>';
      if (!ok['web2-form-is-filled']) return '<p>In the file on web2, there is still a word in capitals. The plan has what belongs in its place.</p>';
      if (!ok['web2-file-has-no-mistake']) return '<p>BIRD cannot read the file on web2. When you start BIRD, its message names the line and the place. Read this line. If you do not find it, choose <strong>Reset network</strong>.</p>';
      if (!ok['web2-file-is-as-planned']) return '<p>In the file on web2, the first line has the number of the service. The second line has the address and the number of r1. The third line stays as it was. Compare them with the plan.</p>';
      if (!ok['web2-runs-bird']) return '<p>The file on web2 is right. But no BIRD runs there to read it. Start it on web2: type <code>bird</code>.</p>';
      if (!ok['web2-has-the-planned-address']) return '<p>BIRD on web2 is ready. But BIRD announces only what the server has on <code>lo</code>, and the shared address belongs nowhere else. Compare web2 with web1, digit by digit.</p>';
      if (!ok['web2-has-a-session']) return '<p>The file on web2 is right, but BIRD may still use what it read before. Let it read the file again:</p><pre class="code-block code-form">birdc configure</pre><p>Then count to ten, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
      return '<p>Everything is as in the plan now. The routers may need a moment, so count to ten, and choose <strong>Check</strong> again. If that does not help, choose <strong>Reset network</strong>.</p>';
    },
    answer: '<p>web3 announces half of the network, so everybody goes there. On web3:</p><pre class="code-block code-form">ip addr del 10.7.50.1/25 dev lo</pre><pre class="code-block code-form">ip addr add 10.7.50.1/24 dev lo</pre><p>The web server on web1 does not run. On web1:</p><pre class="code-block code-form">nginx</pre><p>web2 needs the shared address, the values of the plan, and BIRD. On web2:</p><pre class="code-block code-form">ip addr add 10.7.50.1/24 dev lo</pre><pre class="code-block code-form">sed -i s/MY-AS/65060/ /etc/bird/r1.conf</pre><pre class="code-block code-form">sed -i s/THEIR-ADDRESS/10.7.1.1/ /etc/bird/r1.conf</pre><pre class="code-block code-form">sed -i s/THEIR-AS/65010/ /etc/bird/r1.conf</pre><pre class="code-block code-form">bird</pre><p>If you have changed something else before, choose <strong>Reset network</strong> first.</p>',
    passed: 'Oslo has two servers that share the visitors, and Rome is the reserve.',
  },
  question: {
    // The option alone, with a number, or in a whole command, with other options and an address around it.
    keepCase: true,
    accept: when(/^(?:(?!--).* )?(?:-[sfSLvgik]*m ?[\d.]*|--max-time(?:[ =][\d.]+)?)(?:[ ,/].*)?$/),
    replies: [
      [when(/^(?:m|--m|-{0,2} ?max[- ]?time)\b/i), '<p><strong>Almost.</strong> A short option begins with one dash, and a long one with two. Type it as the manual writes it.</p>'],
      [when(/^(?:-M|--manual)\b/), '<p><strong>Not this one.</strong> Capitals matter here: this option prints curl\'s whole manual.</p>'],
      [when(/^-?-?connect-timeout\b/), '<p><strong>Not this one.</strong> It counts only until the connection is up. A web server that hangs still gets its connections, because Linux takes them. Look for an option that is about the whole transfer.</p>'],
      [when(/^-?-?retry/), '<p><strong>Not this one.</strong> It is about trying again after a failure.</p>'],
      [when(/^(?:-[yY]\b|-?-?speed-(?:time|limit))/), '<p><strong>Not this one.</strong> It ends a transfer that is slow for a while. Look for an option that is about the whole transfer.</p>'],
      [when(/^-/), '<p><strong>Not this one.</strong> Look for an option whose text begins with the words <em>Maximum time</em>.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> Search the page for <em>maximum time</em>. More than one option has these words. Which one is about the whole transfer?</p>',
    answer: '<p>The option is <code>-m</code>, or <code>--max-time</code>.</p>',
    right: '<p><strong>Right: <code>-m</code>.</strong> Its long name is <code>--max-time</code>. The number after it is in seconds. Try it on visitors:</p><pre class="code-block code-form">curl -m 2 http://10.7.50.1</pre><p>This server answers at once, so you see no difference. When curl gives up, it counts as a failure, and the watch takes the server out.</p>',
  },
});
