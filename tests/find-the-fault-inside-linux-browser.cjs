// The practice page of Part 5 end to end in a real browser, with the real hosts: see practice.cjs.
//   node tests/find-the-fault-inside-linux-browser.cjs .work/web [390-light 1200-dark ...]
require('./practice.cjs').testPractice({folder: 'find-the-fault-inside-linux', port: 8212, walk: 'web-unplugged', number: {}, wrong: {
  'web-unplugged': {run: [['box', 'ip link set v-web master sw']], says: /^It does not work yet\..*a port that leaves its switch also loses its VLANs/},
  'orders-in-20': {run: [['box', 'bridge vlan add dev v-orders vid 10 pvid untagged']], says: /^It works again, but not everything is as the plan says\..*take it out of the one that is wrong/},
  'small-bucket': {run: [['r1', 'tc qdisc del dev eth1 root']], says: /^It works again, but not everything is as the plan says\..*r1 has no limit/, hint: /^Queue: .*r1 has no limit/},
}});
