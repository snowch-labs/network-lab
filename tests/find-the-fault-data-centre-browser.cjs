// The practice page of Part 6 end to end in a real browser, with the real hosts: see practice.cjs.
//   node tests/find-the-fault-data-centre-browser.cjs .work/web [390-light 1200-dark ...]
require('./practice.cjs').testPractice({folder: 'find-the-fault-data-centre', port: 8213, walk: 'one-way', slower: 2, wrong: {
  'web2-number': {run: [['web2', 'sed -i s/65010/65020/ /etc/bird/leaf2.conf']], says: /^It does not work yet\..*BIRD reads a file only when you tell it to/, hint: /^Session: .*On web2, run birdc configure/},
  'one-way': {run: [['leaf1', 'ip route add 10.7.2.0/24 nexthop via 10.7.11.1 nexthop via 10.7.21.1']], says: /^It works again, but not everything is as the plan says\..*leaf1 has a route that somebody typed/},
  'typed-route': {run: [['spine1', 'ip route replace 10.7.50.0/24 via 10.7.12.2']], says: /^It works again, but not everything is as the plan says\..*spine1 still has a route that somebody typed/},
}});
