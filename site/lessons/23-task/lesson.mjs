// The task of chapter 23, Split an office into three VLANs. The text and the hints are those of
// docs/chapters/vlans.md. The steps and the hosts are in lesson-form.mjs.
import { mountTask } from '../../lesson-form.mjs';
import { machine } from '../machine/machine.mjs';

// What was typed, without quotation marks, a prompt, a full stop and the rest of the command.
const plain = typed => typed.replace(/["'`<>[\]\u00ab\u00bb\u2018\u2019\u201c\u201d]/g, '').replace(/[\u2013\u2014\u2212]/g, '-').replace(/[.;:!]$/, '').replace(/^\S*[#$] ?/, '')
  .replace(/^(?:the |it )?(?:option )?(?:is )?/, '').replace(/^(?:sudo )?bridge /, '').replace(/ vlan\b.*$/, '').trim();
const when = pattern => ({test: typed => pattern.test(plain(typed))});

// The hints of one host, in the order of the work.
function hostHint(ok, host, n, port) {
  if (!ok[`${host}-port-only-in-${n}`] && ok[`${host}-port-is-for-a-host`]) return `<p>The port of the ${host} is in VLAN ${n} now, but still in another VLAN too. Take it out of that one. <a href="../23-1/">Lesson 23.1</a> has the command.</p>`;
  if (!ok[`${host}-port-only-in-${n}`] && ok[`${host}-port-has-${n}`]) return `<p>The port of the ${host} has VLAN ${n}, but not as a port for a host: <em>bridge vlan</em> does not show both PVID and Egress Untagged after the ${n}. <a href="../23-1/">Lesson 23.1</a> has the command with both words.</p>`;
  if (!ok[`${host}-port-only-in-${n}`]) return `<p>The port of the ${host}, <code>${port}</code>, is not in VLAN ${n} yet. <a href="../23-1/">Lesson 23.1</a> has the command.</p>`;
  if (!ok[`router-port-tags-${n}`] && ok[`router-port-has-${n}`]) return `<p>The trunk, eth3, has VLAN ${n}, but with PVID or Egress Untagged. On a trunk, the frames keep their tag. Add VLAN ${n} again, as in <a href="../23-2/">lesson 23.2</a>, without these words.</p>`;
  if (!ok[`router-port-tags-${n}`]) return `<p>The port of the ${host} is right. But the trunk to r1, eth3, does not carry VLAN ${n} yet. <a href="../23-2/">Lesson 23.2</a> has the command.</p>`;
  if (ok[`r1-has-${host}-address`]) return `<p>r1 has 10.23.${n}.10, and that is the address of the ${host}. So r1 replies in its place. Take the address away with <em>ip addr del 10.23.${n}.10/24 dev INTERFACE</em>, with the number after the slash that <em>ip addr</em> shows. r1 gets 10.23.${n}.1/24.</p>`;
  if (!ok[`r1-has-vlan-${n}`] && ok[`r1-name-${n}-is-taken`]) return `<p>r1 has an interface with the name eth0.${n}, but it is not for VLAN ${n} on eth0. The number after <code>id</code> decides. Take it away with <em>ip link del eth0.${n}</em>, and make it again.</p>`;
  if (!ok[`r1-has-vlan-${n}`]) return `<p>The switch is ready for the ${host}. But r1 has no interface for VLAN ${n} yet. <a href="../23-3/">Lesson 23.3</a> has the command.</p>`;
  if (ok[`r1-address-${n}-elsewhere`]) return `<p>r1 has 10.23.${n}.1 on another interface than the one for VLAN ${n}. Take it away there with <em>ip addr del 10.23.${n}.1/24 dev INTERFACE</em>, with the number after the slash that <em>ip addr</em> shows.</p>`;
  if (!ok[`r1-vlan-${n}-has-address`] && ok[`r1-vlan-${n}-has-no-24`]) return `<p>r1 has 10.23.${n}.1 in VLAN ${n}, but without <code>/24</code>: <em>ip addr</em> shows <code>/32</code> there. Give it once more, with <code>/24</code> straight after the address.</p>`;
  if (!ok[`r1-vlan-${n}-has-address`]) return `<p>r1 has an interface for VLAN ${n}, but not the address in the picture yet.</p>`;
  if (!ok[`r1-vlan-${n}-is-on`]) return `<p>On r1, the interface for VLAN ${n} is off. A new one always is. Turn it on.</p>`;
  return '';
}

mountTask({
  id: 'vlans-task',
  name: 'The chapter 23 task',
  machine,
  fix: {
    network: ['vlan-task', 'the network to build', 'only-the-desk-is-done'], hosts: ['switch', 'r1', 'desk', 'phone', 'guest'],
    chips: ['bridge vlan', 'ip addr', 'ping -c 1 10.23.20.10', 'ping -c 1 10.23.30.10', 'man bridge'],
    checks: ['ports-on-switch', 'desk-reaches-phone', 'desk-reaches-guest', 'phone-reaches-guest', 'phone-reaches-desk', 'guest-reaches-desk',
      'phone-port-only-in-20', 'guest-port-only-in-30', 'r1-vlan-20-has-address', 'r1-vlan-30-has-address', 'desk-port-unchanged',
      'switch-looks-at-vlans', 'desk-address-unchanged', 'phone-address-unchanged', 'guest-address-unchanged'],
    hintChecks: ['router-port-tags-10', 'r1-has-vlan-10-as-before', 'phone-port-has-20', 'phone-port-is-for-a-host', 'router-port-has-20',
      'router-port-tags-20', 'r1-has-phone-address', 'r1-has-vlan-20', 'r1-name-20-is-taken', 'r1-address-20-elsewhere', 'r1-vlan-20-has-no-24',
      'r1-vlan-20-is-on', 'guest-port-has-30', 'guest-port-is-for-a-host', 'router-port-has-30', 'router-port-tags-30', 'r1-has-guest-address',
      'r1-has-vlan-30', 'r1-name-30-is-taken', 'r1-address-30-elsewhere', 'r1-vlan-30-has-no-24', 'r1-vlan-30-is-on'],
    word: 'Right.',
    notYet: 'Not yet: a part of the plan is missing.',
    hint(ok) {
      if (['desk', 'phone', 'guest'].some(host => !ok[`${host}-address-unchanged`])) return '<p>A host has another address or another default gateway than before, or its <code>eth0</code> is off. All that was right. Choose <strong>Reset network</strong>, and work only on the switch and on r1.</p>';
      if (!ok['ports-on-switch'] || !ok['switch-looks-at-vlans']) return '<p>A port is off or not on the switch any more, or the switch does not look at VLANs. All that was right. Choose <strong>Reset network</strong>, and change only VLANs.</p>';
      if (!ok['desk-port-unchanged'] || !ok['router-port-tags-10'] || !ok['r1-has-vlan-10-as-before']) return '<p>Something of VLAN 10 changed: the desk\'s port, the trunk or the interface on r1. It was ready. Choose <strong>Reset network</strong>, and leave VLAN 10 as it is.</p>';
      return hostHint(ok, 'phone', 20, 'eth1') || hostHint(ok, 'guest', 30, 'eth2') ||
        '<p>All three VLANs are there, on the switch and on r1. But a host still gets no reply from another one, so something else changed. Did a command for r1 run on another host? Choose <strong>Reset network</strong>, and do the 12 commands again.</p>';
    },
    answer: '<p>For the phone, on the switch:</p><pre class="code-block code-form">bridge vlan add dev eth1 vid 20 pvid untagged</pre><pre class="code-block code-form">bridge vlan del dev eth1 vid 1</pre><pre class="code-block code-form">bridge vlan add dev eth3 vid 20</pre><p>Then on r1:</p><pre class="code-block code-form">ip link add link eth0 name eth0.20 type vlan id 20</pre><pre class="code-block code-form">ip addr add 10.23.20.1/24 dev eth0.20</pre><pre class="code-block code-form">ip link set eth0.20 up</pre><p>For the guest, the same six with <code>eth2</code> in the first two, and with 30 in place of 20 everywhere. If a command says <em>File exists</em>, you have done that part already.</p>',
    passed: 'The office has three VLANs, and r1 joins them.',
  },
  question: {
    // bridge takes any beginning of the long word.
    accept: when(/^-*s(?:t(?:a(?:t(?:i(?:s(?:t(?:i(?:cs?)?)?)?)?|s)?)?)?)?$/),
    replies: [
      [when(/(?:^| )-*d(?:e(?:t(?:a(?:i(?:ls?)?)?)?)?)?$/), '<p><strong>Not this one.</strong> It shows the settings of each VLAN, and not how much goes through. The next paragraph in the manual names another option.</p>'],
      [when(/(?:^| )-*(?:j(?:son)?|p(?:retty)?|c(?:olor)?|o(?:neline)?)$/), '<p><strong>Not this one.</strong> It changes only how the output looks.</p>'],
      [when(/(?:^| )(?:monitor|link|fdb|mdb|vni)$/), '<p><strong>Not this one.</strong> It stands in the place of <code>vlan</code>. The option begins with a dash and stands before it.</p>'],
      [when(/(?:^| )(?:show|tunnelshow|global)$/), '<p><strong>Not this one.</strong> It is a command, and it stands after <code>vlan</code>. The option begins with a dash and stands before it.</p>'],
    ],
    other: '<p><strong>Not this one.</strong> In the manual, look for <em>bridge vlan show</em>. One sentence there is about the traffic of each VLAN.</p>',
    answer: '<p>The option is <code>-statistics</code>, or <code>-s</code> for short.</p>',
    right: '<p><strong>Right: <code>-statistics</code>.</strong> The short form is <code>-s</code>. To try it, ping the phone from the desk, and then run this on the switch:</p><pre class="code-block code-form">bridge -s vlan</pre><p>Under each VLAN of a port stand two lines. RX counts what came in at this port, and TX what went out.</p>',
  },
});
