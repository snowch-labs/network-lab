// The project of Part 5, Build a container network by hand: its five steps (project.mjs). The text is in
// docs/projects/container-network.md. The network and its checks are in scenarios/container-network.
import { mountProject } from '../../project.mjs';
import { machine } from '../../lessons/machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command.replace(/</g, '&lt;')}</pre>`;
const p = text => `<p>${text}</p>`;
const RESET = 'choose <strong>Reset network</strong>';
const ALL = ['web', 'db', 'mail'], each = name => ALL.map(host => `${host}-${name}`);

const SWITCH = ['switch-is-there', 'switch-has-its-address', 'box-keeps-its-cable'], SWITCH_WHY = ['address-is-elsewhere', 'switch-is-on', 'ports-are-on'];
const parts = host => ['is-there', 'is-plugged-in', 'has-its-address', 'reaches-itself', 'reaches-box'].map(name => `${host}-${name}`);
const why = host => ['has-an-end', 'has-any-address', 'has-one-address', 'end-is-on'].map(name => `${host}-${name}`);
const NAMES = ['web-knows-db', 'only-web-knows-db'];
const RIGHT = [...SWITCH, ...each('has-one-address'), ...each('is-on-the-network'), 'addresses-differ', ...NAMES, 'laptop-as-it-was', 'laptop-has-its-pages'];
const OUT = ['nat-lists-are-there', 'box-forwards', ...each('gets-the-laptops-page'), 'containers-see-the-sender'], OUT_WHY = [...each('knows-the-way-out'), 'a-rule-for-the-sender'];
const PORT = ['web-gives-its-page', 'only-web-gives-a-page', 'laptop-gets-the-page', 'box-gets-the-page', 'containers-get-port-8080', 'box-gets-port-8080', 'other-ports-stay-closed'];
const PORT_WHY = ['visitors-rule-names-web', 'visitors-rule-names-80', 'visitors-rule-names-db', 'own-rule-names-web', 'own-rule-names-db', 'own-rule-names-an-interface'];

const cable = ok => ok['box-keeps-its-cable'] ? null : p(`<code>eth1</code> of box is not as it was. It has to be on, with the address 192.0.2.10/24, and in no switch. Put it back, or ${RESET}.`);

// Steps 1 and 2: the switch, box on it, and each container in turn. built: the hosts that were right when the step began.
function build(ok, hosts, built = []) {
  const was = built.length ? ` It was right after step 1. Put it back, or ${RESET}.` : '';
  if (cable(ok)) return cable(ok);
  if (!ok['switch-is-there'] && hosts.every(host => !ok[`${host}-is-there`])) return p(built.length ? `Nothing of step 1 is there any more. ${RESET[0].toUpperCase() + RESET.slice(1)}.` : 'Nothing is there yet. Begin with the switch, or with the namespace web.');
  if (!ok['switch-is-there']) return p(`There is no switch on box${built.length ? ' any more' : ' yet'}.${was}`);
  if (!ok['switch-has-its-address']) return ok['address-is-elsewhere']
    ? p('box has 172.18.0.1, but not as an address of the switch with <code>/24</code>. Look at the addresses of box: on which interface is it, and with which prefix? Take it away there, and give it to the switch.') + block('ip addr')
    : p(`box is not on the network of the containers. It joins when its switch has the address 172.18.0.1, with <code>/24</code>.${was}`);
  for (const host of hosts) {
    const again = built.includes(host) ? was : '';
    if (!ok[`${host}-is-there`]) return p(built.length && !again ? `There is no namespace with the name ${host} yet. The file <code>/lab/run.sh</code> makes one, or you make it by hand as in step 1.` : `There is no namespace with the name ${host}${again ? ' any more' : ' yet'}.${again}`);
    if (!ok[`${host}-has-an-end`]) return p(`${host} has only its loopback. It needs one end of a cable.${again}`);
    if (!ok[`${host}-is-plugged-in`]) return p(`${host} has an end of a cable, but the other end is not in a switch on box. This lists the ends that are:`) + block('bridge link');
    if (!ok[`${host}-has-any-address`]) return p(`${host} is plugged in, but the end of the cable in ${host} has no address yet.`);
    if (!ok[`${host}-has-one-address`]) return p(`${host} has more than one address beside 127.0.0.1. One is enough. Take the others away.`);
    if (!ok[`${host}-has-its-address`]) return p(`The address of ${host} does not fit. It has to be in 172.18.0.0/24, with this prefix. The first and the last address of the network are not for hosts, and 172.18.0.1 is box.`);
    if (!ok[`${host}-end-is-on`]) return p(`In ${host}, the interface with the address is off.`);
  }
  if (!ok['switch-is-on']) return p('A switch on box is off. A new one always is.');
  if (!ok['ports-are-on']) return p('An end of a cable is in the switch, but it is off. This says <em>state disabled</em> there:') + block('bridge link');
  const deaf = hosts.find(host => !ok[`${host}-reaches-itself`]);
  if (deaf) return p(`${deaf} does not reach itself at 127.0.0.1. Look at its loopback.`);
  if (!ok['addresses-differ'] && hosts.length > 1) return p('Two containers have the same address. Give one of them another one.');
  const lost = hosts.find(host => !ok[`${host}-reaches-box`]);
  if (lost) return p(`All parts are there and on, but ${lost} gets no reply from box. Something is there twice, such as a switch or an address. If you do not find it, ${RESET}, and build this step again.`);
  return null;
}

// Steps 3 to 5: what was right before the step, and has to stay right. names: also the two checks of step 2's names.
function changed(ok, names) {
  if (!ok['laptop-as-it-was'] || !ok['laptop-has-its-pages']) return p('The laptop is not as it was. It belongs to somebody else. Choose <strong>Reset network</strong>, and change only box and the containers.');
  if (cable(ok)) return cable(ok);
  if (!ok['nat-lists-are-there']) return p('A list of the table <em>nat</em> is gone. Choose <strong>Reset network</strong>. To take a rule away, empty its list, and leave the list where it is.');
  if (!ok['switch-is-there'] || !ok['switch-has-its-address']) return p(`The switch on box is gone, or it has lost the address 172.18.0.1/24. Both were right. Put them back, or ${RESET}.`);
  const many = ALL.find(host => !ok[`${host}-has-one-address`]);
  if (many) return p(`${many} has no address beside 127.0.0.1, or more than one. It needs exactly one:`) + block(`ip -n ${many} addr`);
  if (!ok['addresses-differ']) return p('Two containers have the same address. Give one of them another one.');
  const lost = ALL.find(host => !ok[`${host}-is-on-the-network`]);
  if (lost) return p(`${lost} does not reach box or itself any more, or its address does not fit. This was right when the step began. Put it back, or ${RESET}.`);
  if (names && !NAMES.every(name => ok[name])) return p(`The names are not right any more. In web, db has to lead to db, and box and mail must not know this name. This was right after step 2. Put it back, or ${RESET}.`);
  return null;
}
// The way out. later: it was right when the step began.
function out(ok, later) {
  const stuck = ALL.find(host => !ok[`${host}-knows-the-way-out`]), without = ALL.find(host => !ok[`${host}-gets-the-laptops-page`]);
  if (stuck) return p(`${stuck} does not know the way to the laptop. Which address is its router? Look at its routes:`) + block(`ip -n ${stuck} route`);
  if (!ok['box-forwards']) return p(later ? 'box does not pass packets on any more. It did after step 3.' : 'The containers send their packets to box now. But box drops what is not for itself. Which setting makes a host a router?');
  if (without && !ok['a-rule-for-the-sender']) return p('The packets can reach the laptop now. But they carry the address of a container, and the laptop has no way back to it. What did the router of the office do about this in chapter 9?');
  if (without) return p(later
    ? `${without} does not get the page of the laptop at port 80 any more, and it did after step 3. A new rule catches these packets, or the one in <em>postrouting</em> has changed.`
    : `A rule in <em>postrouting</em> changes the sender, but ${without} does not get the page. Look at the rule: is it for what leaves through <code>eth1</code>? Empty the list, and add the right one.`);
  if (!ok['containers-see-the-sender']) return p('The laptop\'s page arrives in all three. But the rule in <em>postrouting</em> also changes what goes to the containers, so web does not see who sent it. Empty this list, and add a rule that is only for what leaves through <code>eth1</code>.');
  return null;
}
// The web server, and what a rule catches that it should not.
function around(ok) {
  if (!ok['only-web-gives-a-page']) return p('A web server runs in the wrong place: on box itself, in db or in mail. Only web may have one. This stops all of them. Then start the one in web again:') + block('pkill httpd');
  if (!ok['web-gives-its-page']) return p('web does not give the page at port 80. The program has to run in the namespace web, with the folder <code>/srv/web</code>. This shows whether a program listens there:') + block('ip netns exec web ss -ltn') + p('If one runs there with another folder, stop it first:') + block('pkill httpd');
  if (!ok['containers-get-port-8080']) return p('When mail asks the laptop for the page at port 8080 of 192.0.2.50, it does not get it: your rule catches these packets too. Empty <em>prerouting</em>, and add a rule that is only for packets to 192.0.2.10, or for those that come in through <code>eth1</code>.');
  if (!ok['box-gets-port-8080']) return p('When box asks the laptop for the page at port 8080 of 192.0.2.50, it does not get it: your rule in <em>output</em> catches these packets too. Empty this list, and add a rule that is only for packets to 192.0.2.10.');
  if (!ok['other-ports-stay-closed']) return p('The laptop gets the page at a port that is not 8080. The rule in <em>prerouting</em> has to name port 8080, and no other.');
  return null;
}
function port(ok) {
  if (!ok['laptop-gets-the-page']) {
    if (!ok['visitors-rule-names-web']) return p('web gives its page, but no rule in <em>prerouting</em> sends visitors to the address of web.');
    if (!ok['visitors-rule-names-80']) return p('A rule sends visitors to web, but not to port 80, where its program listens. <a href="../../lessons/9-3/">Lesson 9.3</a> has the form with two ports.');
    return p('A rule in <em>prerouting</em> sends visitors to port 80 of web, but the laptop does not get in. Is the rule for port 8080? Does another rule above it fit first? Empty the list, and add only the right one.');
  }
  if (!ok['box-gets-the-page']) {
    if (!ok['own-rule-names-web']) return p('The laptop gets the page. box itself does not yet: what box itself sends uses the list <em>output</em>, and no rule there leads to the address of web.');
    if (ok['own-rule-names-an-interface']) return p('The laptop gets the page. The rule in <em>output</em> names an interface where packets come in. What box itself sends does not come in anywhere, so the rule never fits. Look at another part of the packet.');
    return p('The laptop gets the page, and a rule in <em>output</em> names web. But box does not get in. Look at this rule: the address that box asks, the port 8080, and the port of web. Does another rule above it fit first?');
  }
  return null;
}
const rest = p(`Something else changed. ${RESET[0].toUpperCase() + RESET.slice(1)}, and do this step again.`);

// What comes before each step: the learner's work on the steps before it, and what changed when each began.
const TO_2 = ['done-1', 'begin-2'], TO_3 = [...TO_2, 'done-2'], TO_4 = [...TO_3, 'done-3'], TO_5 = [...TO_4, 'done-4', 'begin-5'];
const HOSTS = ['box', 'laptop'];
const RULES = address => ['prerouting', 'output'].map(list => `nft add rule ip nat ${list} ip daddr 192.0.2.10 tcp dport 8080 dnat to ${address}:80`).join('\n');
const EMPTY = 'nft flush chain ip nat prerouting\nnft flush chain ip nat output';

mountProject({
  id: 'part-5-project',
  name: 'The project of Part 5',
  machine,
  scenario: 'container-network',
  steps: [
    {
      start: [],
      hosts: HOSTS, chips: ['ip addr', 'ip netns', 'bridge link'],
      checks: [...SWITCH, ...parts('web')], hintChecks: [...SWITCH_WHY, ...why('web')],
      hint: ok => build(ok, ['web']) ?? rest,
      passed: '<p><strong>Step 1 is done.</strong> web runs on box, and has a network of its own.</p><p><strong>In Docker,</strong> the first network has a switch with the name <code>docker0</code>, and the host has an address on it, as box has here. When you start a container, Docker makes the namespace and the cable, and chooses a free address.</p>',
      answer: `<p>The names br0 and v-web, and the address 172.18.0.2, are only examples. On box:</p>${block(`ip link add br0 type bridge
ip link set br0 up
ip addr add 172.18.0.1/24 dev br0
ip netns add web
ip -n web link set lo up
ip link add v-web type veth peer name eth0 netns web
ip link set v-web master br0 up
ip -n web addr add 172.18.0.2/24 dev eth0
ip -n web link set eth0 up`)}<p>If you have made some of this before, ${RESET} first.</p>`,
    },
    {
      begin: 'begin-2', start: TO_2,
      hosts: HOSTS, chips: ['cat /lab/run.sh', 'bridge link', 'man ip-netns'],
      checks: [...SWITCH, ...ALL.flatMap(parts), 'addresses-differ', 'containers-reach-each-other', ...NAMES],
      hintChecks: [...SWITCH_WHY, ...ALL.flatMap(why), 'box-knows-db', 'web-has-a-list'],
      hint(ok) {
        const missing = build(ok, ALL, ['web']);
        if (missing) return missing;
        if (!ok['containers-reach-each-other']) return p('Every container reaches box, but not every other container. Are they all on the same switch?') + block('bridge link');
        if (ok['box-knows-db']) return p('box itself knows the name db now, so mail knows it too. The name is in the list of box, and only web may have it. This writes the list of box again, without db:') + block('echo 127.0.0.1 localhost > /etc/hosts');
        if (!ok['only-web-knows-db']) return p('mail knows the name db too. Only web may have it. Take the list of mail away.');
        if (!ok['web-has-a-list']) return p('The three containers are there. But web does not know the name db yet. The manual of <em>ip netns</em> says where a namespace has files of its own.');
        if (!ok['web-knows-db']) return p('web has a list of its own now, but the name db does not lead to db there. Compare the address in the list with the one that db has. In a line, the address comes first, and then the name.');
        return rest;
      },
      passed: '<p><strong>Step 2 is done.</strong> web finds db by its name.</p><p><strong>In Docker,</strong> the command for a new container is <em>docker run</em>. In a network that you make yourself there, all containers find each other by name. For this, Docker has a small name server, which knows the address of each container.</p>',
      answer: `<p>On box, with the name of your switch in place of br0. If web already has one of these addresses, choose another free one:</p>${block('sh /lab/run.sh db 172.18.0.3 br0\nsh /lab/run.sh mail 172.18.0.4 br0')}<p>The files for web are in the folder <code>/etc/netns/web</code>:</p>${block('mkdir /etc/netns/web\necho 172.18.0.3 db > /etc/netns/web/hosts')}<p>If db has another address, write that one.</p>`,
    },
    {
      start: TO_3,
      hosts: HOSTS, chips: ['ip route', 'nft list ruleset'],
      checks: [...RIGHT, ...OUT], hintChecks: OUT_WHY,
      hint: ok => changed(ok, true) ?? out(ok, false) ?? rest,
      passed: '<p><strong>Step 3 is done.</strong> The containers share the address of box when they go out.</p><p><strong>In Docker,</strong> these three things are there from the start. Docker lets the host pass packets on, gives each container a default route, and adds a rule that translates what leaves its network.</p>',
      answer: `<p>On box:</p>${block(`${ALL.map(host => `ip -n ${host} route add default via 172.18.0.1`).join('\n')}
sysctl -w net.ipv4.ip_forward=1
nft add rule ip nat postrouting oifname eth1 masquerade`)}<p>If you have added another rule before, empty its list first:</p>${block('nft flush chain ip nat postrouting')}`,
    },
    {
      start: TO_4,
      hosts: HOSTS, chips: ['nft list ruleset', 'ss -ltn'],
      checks: [...RIGHT, ...OUT, ...PORT], hintChecks: [...OUT_WHY, ...PORT_WHY],
      hint: ok => changed(ok, true) ?? out(ok, true) ?? around(ok) ?? port(ok) ?? rest,
      passed: '<p><strong>Step 4 is done.</strong> One port of box leads to one container.</p><p><strong>In Docker,</strong> all of this is the option <em>-p 8080:80</em>. Docker adds rules for both ways too. There, 127.0.0.1:8080 works on the host as well. Your rules leave that out, and box says <em>Connection refused</em>. For 127.0.0.1, Docker starts a small program of its own, which passes the bytes on.</p>',
      answer: `<p>On box, with the address of your web in place of 172.18.0.2:</p>${block(`ip netns exec web httpd -h /srv/web\n${RULES('172.18.0.2')}`)}<p>If you have added other rules before, empty both lists first:</p>${block(EMPTY)}`,
    },
    {
      begin: 'begin-5', start: TO_5,
      hosts: HOSTS, chips: ['nft list ruleset', 'ip netns'],
      checks: [...RIGHT, ...OUT, ...PORT], hintChecks: [...OUT_WHY, ...PORT_WHY, 'db-leads-to-web'],
      hint(ok, wrong) {
        const other = changed(ok, false) ?? out(ok, true) ?? around(ok);
        if (other) return other;
        const above = list => p(`There is a rule for web in <em>${list}</em> now, but the old one still stands above it. The first rule that fits wins. Empty the list, and add only the right one.`);
        if (!ok['laptop-gets-the-page'] && ok['visitors-rule-names-db']) {
          if (ok['visitors-rule-names-web']) return above('prerouting');
          return p(wrong < 3 ? 'The rule for visitors still sends them to an address. Which container has this address now?'
            : 'web and db have each other\'s address since the night. So the rule leads to db, where no web server runs. Empty the lists <em>prerouting</em> and <em>output</em>, and add the rules again with the new address of web.');
        }
        if (ok['laptop-gets-the-page'] && !ok['box-gets-the-page'] && ok['own-rule-names-db']) return ok['own-rule-names-web'] ? above('output') : p('The laptop gets the page again. box itself does not: its own rule, in <em>output</em>, still has the old address.');
        const page = port(ok);
        if (page) return page;
        if (ok['db-leads-to-web']) return p('The page is back. But in web, the name db leads to web itself. The address in web\'s list of names is old too. Only one line there may have the name db.');
        if (!ok['web-knows-db']) return p('The page is back. But in web, the name db does not lead to db. Compare the address in web\'s list of names with the one that db has.');
        if (!ok['only-web-knows-db']) return p(`Only web may know the name db, but box or mail knows it too. The list belongs to web alone. Put this right, or ${RESET}.`);
        return rest;
      },
      passed: '<p><strong>Step 5 is done.</strong> Every rule and every name leads to the right container again.</p><p><strong>In Docker,</strong> a container can get another address when it starts again. Docker then writes the rules and the names again. So use the name of a container, and do not write its address into a file.</p>',
      answer: `<p>web and db have each other's address. This shows it, on box:</p>${block('ip -n web addr\nip -n db addr\ncat /etc/netns/web/hosts\nnft list ruleset')}<p>With the addresses of the earlier answers, web has 172.18.0.3 now, and db has 172.18.0.2. If yours are others, use yours:</p>${block(`${EMPTY}\n${RULES('172.18.0.3')}\necho 172.18.0.2 db > /etc/netns/web/hosts`)}<p>It is also right to give web and db their old addresses back. A container that has lost its address has lost its default route too, so add this again.</p>`,
    },
  ],
});
