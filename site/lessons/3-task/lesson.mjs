// The chapter 3 task, Plan three networks: three hosts to give addresses, and a sign to find in
// the manual (lesson-form.mjs). The task is done when both parts are.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
// Each host, in the order of the hints: how many hosts its network has to hold, and where it begins.
const HOSTS = [['desk', 100, '192.168.20.0'], ['till', 50, '192.168.20.128'], ['provider', 2, '192.168.20.192']];

mountTask({
  id: 'subnets-task',
  name: 'The chapter 3 task',
  machine,
  fix: {
    network: ['subnets-task', 'the network to set up', 'no-addresses'], hosts: ['desk', 'till', 'provider', 'router'],
    chips: ['ip addr', 'man ip-address'],
    checks: ['desk-has-address', 'desk-has-one', 'desk-reaches-router', 'till-has-address', 'till-has-one', 'till-reaches-router', 'provider-has-address', 'provider-has-one', 'provider-reaches-router', 'router-addresses-unchanged'],
    hintChecks: ['desk-has-any', 'desk-has-prefix', 'till-has-any', 'till-has-prefix', 'provider-has-any', 'provider-has-prefix'],
    word: 'Right.',
    notYet: 'Not done yet: desk, till and provider do not all have the right address and a reply from the router.',
    hint(ok) {
      if (!ok['router-addresses-unchanged']) return '<p>The router\'s addresses changed, and they were right. Choose <strong>Reset network</strong>, and give addresses only to desk, till and provider.</p>';
      for (const [host, size, begin] of HOSTS) {
        if (!ok[`${host}-has-any`]) return `<p>${host} has no address yet. Its network has to hold ${size} hosts, and two more addresses that are not for hosts.</p>`;
        if (ok[`${host}-has-address`] && !ok[`${host}-has-one`]) return `<p>${host} has the right address, and another one as well. Take the other one away.</p>`;
        if (!ok[`${host}-has-prefix`]) return `<p>${host} does not have the right prefix yet. Its network needs ${size + 2} addresses. Which is the smallest of 4, 8, 16, 32, 64, 128 and 256 that is enough? <a href="../3-2/">Lesson 3.2</a> has the prefix for each.</p>`;
        if (!ok[`${host}-has-address`]) return `<p>${host} has an address with the right prefix, but it is not the last one that a host can have. The network begins at <code>${begin}</code>. Add the number of addresses in it, and you are at the start of the next network. The address before that is the broadcast address, and the one before that is yours.</p>`;
      }
      return '<p>All three hosts have the right address, but one gets no reply from the router. Something else changed. Choose <strong>Reset network</strong>, and give each host its address again.</p>';
    },
    answer: `<p>The office needs 102 addresses, so 128: <code>/25</code>. Sales needs 52, so 64: <code>/26</code>. The link needs 4: <code>/30</code>. On desk:</p>${block('ip addr add 192.168.20.126/25 dev eth0')}<p>On till:</p>${block('ip addr add 192.168.20.190/26 dev eth0')}<p>On provider:</p>${block('ip addr add 192.168.20.194/30 dev eth0')}<p>If a host has another address already, take that one away with <code>del</code> in place of <code>add</code>.</p>`,
    passed: 'The office is <code>192.168.20.0/25</code>, sales is <code>192.168.20.128/26</code> and the link is <code>192.168.20.192/30</code>.',
  },
  question: {
    // The sign alone, after brd, or in a whole command. A phone can turn straight quotation marks into curly ones.
    accept: /^(?:["'\u2018\u2019\u201c\u201d]?\+["'\u2018\u2019\u201c\u201d]?|["'\u2018\u2019\u201c\u201d]?(?:.* )?(?:brd|broadcast) ["'\u2018\u2019\u201c\u201d]?\+["'\u2018\u2019\u201c\u201d]?(?: .*)?)$/,
    replies: [
      [/^(?:["'\u2018\u2019\u201c\u201d]?[-\u2013\u2212]["'\u2018\u2019\u201c\u201d]?|["'\u2018\u2019\u201c\u201d]?(?:.* )?(?:brd|broadcast) ["'\u2018\u2019\u201c\u201d]?[-\u2013\u2212]["'\u2018\u2019\u201c\u201d]?(?: .*)?)$/, '<p><strong>Not this one.</strong> It sets the host bits to 0, and that gives the first address. In the broadcast address, every host bit is 1.</p>'],
      [/^(?:(?:brd|broadcast) )?\d+(?:\.\d+){3}(?:\/\d+)?$/, '<p><strong>That is an address.</strong> It works, but the manual names a sign that you can write in its place.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the manual, look at the entry for <em>broadcast</em> under <em>ip address add</em>. It names two special symbols.</p>',
    answer: '<p>The sign is <code>+</code>.</p>',
    right: '<p><strong>Right: +.</strong> It sets every host bit to 1, and that is the last address of the network. With it, <code>ip</code> shows this on desk:</p><pre class="output output-fixed">inet 192.168.20.126/25 brd 192.168.20.127 scope global eth0</pre>',
  },
});
