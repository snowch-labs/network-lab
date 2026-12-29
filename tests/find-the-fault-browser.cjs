// The practice page of Part 2 end to end in a real browser, with the real hosts: see practice.cjs.
//   node tests/find-the-fault-browser.cjs .work/web [390-light 1200-dark ...]
require('./practice.cjs').testPractice({folder: 'find-the-fault', port: 8192, walk: 'no-answers', number: {'early-drop': /dport 80 drop.*handle (\d+)/}, wrong: {
  'printer-moved': {run: [['printer', 'ip addr add 10.7.1.30/24 dev eth0']], says: /^It works again, but not everything is as the plan says\..*still has another address beside it/},
  'pc-prefix': {run: [['pc', 'ip addr del 10.7.1.10/16 dev eth0'], ['pc', 'ip addr add 10.7.1.10/24 dev eth0']], says: /^It does not work yet\..*needs its default route again/},
}});
