// The practice page of Part 4 end to end in a real browser, with the real hosts: see practice.cjs. BGP and OSPF need some seconds after each change.
//   node tests/find-the-fault-routing-browser.cjs .work/web [390-light 1200-dark ...]
require('./practice.cjs').testPractice({folder: 'find-the-fault-routing', port: 8211, walk: 'open-door', slower: 2, wrong: {
  'left-out': {run: [['r1', 'sed -i s/eth3/eth0/ /etc/bird/ospf.conf']], says: /^It does not work yet\..*BIRD on r1 goes on with its old settings/},
  'says-nothing': {run: [['r2', 'sed -i s/10.7.11.0/10.7.1.0/ /etc/bird/r3.conf']], says: /^It does not work yet\..*BIRD on r2 goes on with its old settings/, hint: /goes on with its old settings/},
  'leak': {run: [['r2', 'sed -i s/accept/reject/ /etc/bird/r3.conf'], ['r2', 'birdc configure']], says: /^It does not work yet\..*does not let the firm’s own network out any more/},
  'open-door': {run: [['r2', 'sed -i 6s/accept/reject/ /etc/bird/r3.conf'], ['r2', 'birdc configure']], says: /^It works again, but not everything is as the plan says\..*still not that of the plan/, hint: /still not that of the plan/},
  'wrong-favourite': {run: [['r2', 'sed -i s/300/200/ /etc/bird/r3.conf'], ['r2', 'birdc configure']], says: /^It does not work yet\..*the same local preference on r2/},
}});
