// The practice page of Part 3 end to end in a real browser, with the real hosts: see practice.cjs.
//   node tests/find-the-fault-programs-browser.cjs .work/web [390-light 1200-dark ...]
require('./practice.cjs').testPractice({folder: 'find-the-fault-programs', port: 8193, walk: 'sales-rule', number: {'web-refused': /dport 80 reject.*handle (\d+)/}, wrong: {
  'stock-port': {run: [['store', 'sed -i s/6020/6002/ /etc/stock/stock.conf']], says: /^It does not work yet\..*stock reads it only when it starts/},
  'sales-rule': {run: [['r1', 'nft add rule ip shield transit ip saddr 10.7.3.20 accept']], says: /^It does not work yet\..*the till gets the books now/, hint: /^Firewall: .*the till gets the books now/},
}});
