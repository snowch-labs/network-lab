// The first project of "Rebuild real systems", A home router from nothing: its five steps (project.mjs). The text is in
// docs/projects/home-router.md. The network and its checks are in scenarios/home-router.
import { mountProject } from '../../project.mjs';
import { machine } from '../../lessons/machine/machine.mjs';

const block = command => `<pre class="code-block code-form">${command}</pre>`;
const lesson = (id, text = `Lesson ${id.replace('-', '.')}`) => `<a href="../../lessons/${id}/">${text}</a>`;
const FILE = '/etc/dnsmasq.d/home.conf', RESET = 'choose <strong>Reset network</strong>';
const AGAIN = block('pkill dnsmasq\ndnsmasq'), ASK = block('dhclient -r eth0\ndhclient -v eth0');
const LINES = `<p>An older line can still be in the file too. Look at all of them:</p>${block(`cat ${FILE}`)}<p>To begin again, write the first line with one <code>></code>, and the others with two.</p>`;
const NOT_RUNNING = `<p>dnsmasq does not run on the router. Start it there:</p>${block('dnsmasq')}<p>If it prints an error, it names the line of the file where it stopped.</p>${LINES}`;
const OLD_SETTINGS = `<p>The program can still have the old settings, because it reads them only when it starts. On the router, stop it, and start it again:</p>${AGAIN}`;

// What each step leaves, and every later step needs.
const LEASES = ['range-is-right', 'laptop-has-a-lease', 'laptop-uses-the-router', 'printer-has-its-lease', 'printer-uses-the-router', 'printer-always-gets-it'];
const NAMES = ['names-the-printer', 'names-the-news', 'names-all-others'];
const OUT = ['laptop-gets-the-news', 'printer-gets-the-news', 'laptop-pings-out', 'only-outside-changed'];
const INSIDE = ['laptop-gets-the-settings', 'router-reaches-itself', 'router-reaches-web', 'laptop-hears-of-errors', 'router-hears-of-errors'];
const CLOSED = ['outside-reaches-the-router', 'outside-reaches-the-house', 'a-port-opens-no-door', 'no-rule-for-a-sender-port', 'nor-does-the-provider'];
const SETTLED = ['names-settled'];
const all = (ok, names) => names.every(name => ok[name]);

// What was right after the steps before, and is not any more. null when it is.
function changedRouter(ok) {
  if (!ok['router-is-set-up']) return `<p>The router no longer has just its two addresses, its default route and forwarding from step 1. They were right. Put them back, or ${RESET}.</p>`;
  if (!ok['dnsmasq-runs']) return NOT_RUNNING;
  return null;
}
function changedLeases(ok) {
  if (!ok['has-a-range']) return `<p>The range of step 2 is gone from the router's settings. With one <code>></code>, <em>echo</em> puts its line in place of the whole file. Write the lines of step 2 again, or ${RESET}.</p>`;
  if (!all(ok, LEASES)) return `<p>The laptop or the printer no longer gets from the router what step 2 says. The lines of step 2 were right: put them back, start dnsmasq again, and ask again on both hosts. Or ${RESET}.</p>`;
  return null;
}

// What comes before each step: the learner's work on the steps before it. Step 5 also brings the neighbour's route and the lists of rules.
const TO_2 = ['done-1'], TO_3 = [...TO_2, 'done-2'], TO_4 = [...TO_3, 'done-3'], TO_5 = [...TO_4, 'done-4', 'begin-5'];

mountProject({
  id: 'rebuild-1-project',
  name: 'A home router from nothing',
  place: 'the house',
  machine,
  scenario: 'home-router',
  steps: [
    {
      start: [],
      hosts: ['router'], chips: ['ip addr', 'ip route'],
      checks: ['home-address', 'outside-address', 'no-other-address', 'default-route', 'forwards', 'router-reaches-web'], hintChecks: ['address-on-wrong-side'],
      hint(ok) {
        if (ok['address-on-wrong-side']) return '<p>An address is on the wrong side. <code>eth0</code> is the house, and <code>eth1</code> is the line to the provider.</p>';
        if (!ok['home-address']) return '<p><code>eth0</code> does not have the router\'s address in the house yet. It is the first address that a host can have in 192.168.8.0/24, with this prefix.</p>';
        if (!ok['outside-address']) return '<p><code>eth1</code> does not have the address from the provider\'s letter yet, with its prefix.</p>';
        if (!ok['no-other-address']) return `<p>Both addresses are there, and another one as well. Find it, and take it away:</p>${block('ip addr')}`;
        if (!ok['default-route']) return '<p>The router has its two addresses. But what is for the rest of the world does not go to the provider\'s router yet. The letter has the address of that router.</p>';
        if (!ok.forwards) return `<p>The router has its addresses and its default route. But it drops packets that are for others, in place of passing them on. ${lesson('5-4')} has the setting.</p>`;
        return `<p>The addresses, the route and the setting are right, but the router gets no reply from the internet. Something else changed: ${RESET}, and do this step again.</p>`;
      },
      passed: '<p><strong>Step 1 is done.</strong> The router stands with one foot in the house, and with the other on the internet.</p>',
      answer: `<p>The first address of 192.168.8.0/24 that a host can have is 192.168.8.1. On the router:</p>${block('ip addr add 192.168.8.1/24 dev eth0\nip addr add 203.0.113.20/24 dev eth1\nip route add default via 203.0.113.1\nsysctl -w net.ipv4.ip_forward=1')}<p>If an interface has another address too, take that one away with <code>del</code> in place of <code>add</code>.</p>`,
    },
    {
      start: TO_2,
      hosts: ['router', 'laptop', 'printer'], chips: [`cat ${FILE}`, 'pkill dnsmasq', 'dnsmasq', 'dhclient -r eth0', 'dhclient -v eth0', 'man dnsmasq'],
      first: SETTLED,
      checks: ['router-is-set-up', ...LEASES], hintChecks: ['dnsmasq-runs', 'has-a-range', 'settings-name-the-20', 'laptop-has-the-20', 'laptop-has-an-address', 'printer-has-an-address', 'printer-has-a-lease'],
      hint(ok) {
        if (!ok['router-is-set-up']) return changedRouter(ok);
        if (!ok['has-a-range']) return `<p>The router's settings have no range of addresses yet. The line for it is in ${lesson('8-2', 'lesson 8.2')}. Look at what your file has now:</p>${block(`cat ${FILE}`)}`;
        if (!ok['range-is-right']) return '<p>The range in the router\'s settings does not go from 192.168.8.100 to 192.168.8.199. The order is: the first address, a comma, the last address.</p>' + LINES;
        if (!ok['dnsmasq-runs']) return NOT_RUNNING;
        if (ok['laptop-has-the-20'] && ok['settings-name-the-20']) return `<p>The laptop has the address of the printer. Whose hardware address is in your line? It has to be the printer's. Mend the line, and start dnsmasq again. Then, on the laptop:</p>${ASK}`;
        if (!ok['laptop-has-a-lease']) return ok['laptop-has-an-address']
          ? `<p>The laptop has an address, but the router did not give it one from this range. If you typed the address, take it away. If the router gave it, dnsmasq had other settings then. Start it again:</p>${AGAIN}<p>Then, on the laptop:</p>${ASK}`
          : `<p>The settings have the right range, and the laptop has no address yet. Ask for one there:</p>${block('dhclient -v eth0')}<p>If nobody answers: did you change the file while dnsmasq was running? It reads the file only when it starts.</p>`;
        if (!ok['laptop-uses-the-router']) return `<p>The laptop has its address, but not the router as its gateway and its server for names. Without a line about them, dnsmasq names itself for both. If your file has such lines, write it again without them, the first line with one <code>></code>, and start dnsmasq again. Then, on the laptop:</p>${ASK}`;
        if (!ok['printer-has-its-lease']) {
          if (ok['printer-has-a-lease']) return ok['settings-name-the-20']
            ? `<p>The settings name 192.168.8.20 now, but the printer has another address. Perhaps it still has what it got before. Start dnsmasq again, and then, on the printer:</p>${ASK}<p>If it gets another address again, compare your line with the hardware address of the printer.</p>`
            : `<p>The laptop is ready. The printer has an address from the router too, but not 192.168.8.20. The router needs one more setting, for this one host. Look for it in the manual:</p>${block('man dnsmasq')}`;
          if (ok['printer-has-an-address']) return '<p>The laptop is ready. The printer has an address that somebody typed there. After the next start it is gone. Take it away: the printer has to get its address from the router, as the laptop does.</p>';
          return ok['settings-name-the-20']
            ? `<p>The laptop is ready, and the settings name 192.168.8.20. The printer has no address yet. If dnsmasq was running while you wrote the line, start it again. Then, on the printer:</p>${block('dhclient -v eth0')}`
            : `<p>The laptop is ready. For the printer, the settings have no line yet that gives it 192.168.8.20. Look for this setting in the manual:</p>${block('man dnsmasq')}`;
        }
        if (!ok['printer-uses-the-router']) return `<p>The printer has its address, but not the router as its gateway and its server for names. Something changed there. Ask again on the printer:</p>${ASK}`;
        return `<p>The printer has 192.168.8.20 now. But when it gives this address back and asks again, it does not get it. Look at the line for the printer, and start dnsmasq again.</p>`;
      },
      passed: '<p><strong>Step 2 is done.</strong> Whatever joins the house gets an address by itself, and the printer is always at the same one.</p>',
      answer: `<p>On the printer, this shows its hardware address, 5a:10:00:00:00:20:</p>${block('ip link')}<p>The setting is <code>dhcp-host</code>. On the router:</p>${block(`echo dhcp-range=192.168.8.100,192.168.8.199,1h > ${FILE}\necho dhcp-host=5a:10:00:00:00:20,192.168.8.20 >> ${FILE}\npkill dnsmasq\ndnsmasq`)}<p>Then, on the laptop and on the printer:</p>${ASK}<p>If you typed an address on one of them, take it away first.</p>`,
    },
    {
      start: TO_3,
      hosts: ['router', 'laptop', 'printer'], chips: [`cat ${FILE}`, 'pkill dnsmasq', 'dnsmasq', 'dig printer.home.test', 'dig www.news.test'],
      first: SETTLED,
      checks: ['router-is-set-up', ...LEASES, ...NAMES], hintChecks: ['dnsmasq-runs', 'has-a-range', 'printer-has-two-addresses', 'settings-name-the-printer', 'settings-name-the-provider'],
      hint(ok) {
        const changed = changedRouter(ok) ?? changedLeases(ok);
        if (changed) return changed;
        if (ok['printer-has-two-addresses']) return `<p>The router gives two addresses for <em>printer.home.test</em>, because two lines in its settings have this name.</p>${LINES}<p>Then start dnsmasq again.</p>`;
        if (!ok['names-the-printer']) return ok['settings-name-the-printer'] ? `<p>The settings have the printer's name now, but the router does not give it.</p>${OLD_SETTINGS}`
          : `<p>The router does not give the address 192.168.8.20 for <em>printer.home.test</em> yet. One line in its settings gives a name its address. You have seen such a line in the ${lesson('8-task', 'task of chapter 8')}.</p>`;
        if (!ok['names-all-others']) {
          if (ok['settings-name-the-provider']) return `<p>The settings name the provider's server now, but the router does not ask it.</p>${OLD_SETTINGS}`;
          return ok['names-the-news'] ? '<p>The router gives the address of <em>www.news.test</em>, but not those of other names on the internet. The provider\'s server has them all. Let the router ask it for every name that it does not know itself.</p>'
            : '<p>The router knows the printer\'s name. But it does not get answers about names on the internet: its settings do not name the provider\'s server yet. The address is in the letter of step 1.</p>';
        }
        return '<p>The router gets answers from the provider\'s server. But for <em>www.news.test</em> it gives a wrong address, because its own settings have a line for this name.</p>' + LINES + '<p>Leave this line out, and start dnsmasq again.</p>';
      },
      passed: '<p><strong>Step 3 is done.</strong> The house asks only the router, for names inside and outside. The router keeps the answers for a while, so the next question is faster.</p>',
      answer: `<p>On the router:</p>${block(`echo host-record=printer.home.test,192.168.8.20 >> ${FILE}\necho server=203.0.113.1 >> ${FILE}\npkill dnsmasq\ndnsmasq`)}<p>If your file has other lines for these names, write it again without them first, with the two lines of step 2.</p>`,
    },
    {
      start: TO_4,
      hosts: ['router', 'laptop', 'printer'], chips: ['nft list ruleset', 'wget -qO - www.news.test'],
      first: SETTLED,
      checks: ['router-is-set-up', ...LEASES, ...NAMES, ...OUT], hintChecks: ['dnsmasq-runs', 'has-a-range', 'rule-for-outside'],
      hint(ok) {
        const changed = changedRouter(ok) ?? changedLeases(ok);
        if (changed) return changed;
        if (!all(ok, NAMES)) return `<p>The router no longer answers all names, as it did after step 3. The settings of step 3 were right: put them back, and start dnsmasq again. Or ${RESET}.</p>`;
        if (!ok['only-outside-changed']) return `<p>A rule is not only for what leaves on the provider's side. Packets that go into the house have to keep their sender. Empty the list, and add a rule for the provider's side only:</p>${block('nft flush chain ip nat postrouting')}`;
        if (ok['laptop-gets-the-news'] && ok['printer-gets-the-news']) return `<p>The page comes, but not every host outside replies to a ping of the laptop. The rule names something more than the side on which the packets leave. Empty the list, and add a rule that fits all of them:</p>${block('nft flush chain ip nat postrouting')}`;
        if (ok['laptop-gets-the-news']) return '<p>The laptop gets the page, but the printer does not. A rule for one host helps only this host. The rule has to fit everything that leaves on the provider\'s side.</p>';
        if (ok['rule-for-outside']) return `<p>A rule for what leaves through <code>eth1</code> is there, but the page does not come. The rule can name something more that does not fit, or something else changed: ${RESET}, and add only this rule.</p>`;
        return `<p>The laptop's packets get to the web server. But they carry an address of the house, and nobody out there has a route to it. So the answers are lost. ${lesson('9-1')} shows what the router can do about it.</p>`;
      },
      passed: '<p><strong>Step 4 is done.</strong> For the internet, the whole house is one address, 203.0.113.20.</p>',
      answer: `<p>The router puts its own address into what leaves through <code>eth1</code>. On the router:</p>${block('nft flush chain ip nat postrouting\nnft add rule ip nat postrouting oifname eth1 masquerade')}`,
    },
    {
      begin: 'begin-5', start: TO_5,
      hosts: ['router', 'laptop', 'printer', 'neighbour'], chips: ['nft -a list ruleset', 'wget -qO - 203.0.113.20', 'wget -qO - 192.168.8.20', 'wget -qO - www.news.test'],
      first: SETTLED,
      checks: ['router-is-set-up', ...LEASES, ...NAMES, ...OUT, ...INSIDE, ...CLOSED], hintChecks: ['dnsmasq-runs', 'has-a-range', 'a-rule-translates', 'lists-are-there'],
      hint(ok, wrong) {
        const changed = changedRouter(ok), incoming = 'nft flush chain ip guard incoming', passing = 'nft flush chain ip guard passing';
        if (changed) return changed;
        if (!ok['lists-are-there']) return `<p>The table <em>guard</em> has lost one of its two lists. To take rules away, empty the list, and leave it there. Now ${RESET}.</p>`;
        if (!ok['has-a-range']) return changedLeases(ok);
        if (!ok['router-reaches-itself']) return `<p>The router does not reach itself any more, at 127.0.0.1. A rule in <em>incoming</em> drops what comes in through <code>lo</code> too. Only what comes from outside should be dropped. To begin again with this list:</p>${block(incoming)}<p>If the list is empty and this still fails, something else changed: ${RESET}.</p>`;
        if (!ok['laptop-gets-the-settings'] || !ok['printer-always-gets-it'] || !ok['names-the-printer']) return `<p>The house does not get everything from the router any more: its page, addresses and names. A rule in <em>incoming</em> also drops what comes from the house. Which interface is the outside? To begin again with this list:</p>${block(incoming)}<p>If the list is empty and this still fails, something else changed: ${RESET}.</p>`;
        if (!all(ok, LEASES)) return changedLeases(ok);
        if (!all(ok, NAMES) || !ok['router-reaches-web']) return '<p>The house reaches the router. But the router itself does not get every answer from outside, for a name that it asks for, or for a ping. Its own questions need replies too, and these meet the list <em>incoming</em>. Which rule lets replies in, and does it stand above the one that drops?</p>';
        if (!ok['only-outside-changed']) return `<p>A rule for address translation changes packets that go into the house now. That was right after step 4: ${RESET}.</p>`;
        if (!ok['laptop-gets-the-news'] || !ok['printer-gets-the-news'] || !ok['laptop-pings-out']) return ok['a-rule-translates']
          ? '<p>The router gets its own answers. But the house does not get every page and every reply to a ping: the list <em>passing</em> drops something that it needs. Which rule lets replies in, and does it stand above the one that drops? And does a rule drop what comes from the house, too?</p>'
          : `<p>The rule for address translation from step 4 is gone, so the house gets no page. Put it back, or ${RESET}.</p>`;
        if (!ok['laptop-hears-of-errors']) return `<p>Replies come in. But the messages of other routers about the house's own packets do not, and <em>traceroute</em> on the laptop needs them. Which state do they have? The table is in ${lesson('10-3', 'lesson 10.3')}.</p>`;
        if (!ok['router-hears-of-errors']) return `<p>The house gets everything. But the messages of other routers about the router's own packets are dropped in <em>incoming</em>. Which state do they have? The table is in ${lesson('10-3', 'lesson 10.3')}.</p>`;
        if (!ok['outside-reaches-the-router'] && !ok['outside-reaches-the-house']) return wrong < 3
          ? '<p>The house works. But the neighbour still gets answers, from the router and from the printer. Packets to the router itself meet one list, and packets that it passes on meet the other one. Which is which? Look at the word after <em>hook</em>.</p>'
          : '<p>The house works, but the neighbour still gets in. Each of the two lists needs two rules, in this order: accept the replies that come in through <code>eth1</code>, and then drop the rest that comes in through <code>eth1</code>.</p>';
        if (!ok['outside-reaches-the-router']) return '<p>The neighbour gets nothing from the printer any more. But the router itself still answers something: a page, a name or a ping. The list for packets to the router is <em>incoming</em>. A rule for one port leaves all the others open.</p>';
        if (!ok['outside-reaches-the-house']) return '<p>The router itself is closed. But the neighbour still gets something from the printer: a page, a reply to a ping, or its port 631 for print jobs. What the router passes on meets the list <em>passing</em>. A rule for one port leaves all the others open.</p>';
        if (!ok['nor-does-the-provider']) return '<p>The neighbour gets nothing any more, but the provider\'s own router still does. A rule for an address is only about this one. Let in only replies, and drop the rest that comes in through <code>eth1</code>, from whatever address.</p>';
        if (ok['a-port-opens-no-door']) return '<p>A rule in <em>guard</em> accepts packets by the port that they come from. A sender can choose this port. Take the rule away: the rule for the state is enough.</p>';
        return '<p>Somebody outside can still get in: by sending from a port that a rule names, such as 53 or 80, or from an address that no rule names. A sender can choose both. A rule for the state lets in replies, and nothing else. So accept only by the state, and drop the rest that comes in through <code>eth1</code>.</p>';
      },
      passed: '<p><strong>Step 5 is done.</strong> The house gets what it asks for, and nobody outside gets in.</p>',
      answer: `<p>The outside is <code>eth1</code>. Each list first accepts the replies, and then drops the rest. On the router:</p>${block('nft flush chain ip guard incoming\nnft flush chain ip guard passing\nnft add rule ip guard incoming iifname eth1 ct state established,related accept\nnft add rule ip guard incoming iifname eth1 drop\nnft add rule ip guard passing iifname eth1 ct state established,related accept\nnft add rule ip guard passing iifname eth1 drop')}`,
    },
  ],
});
