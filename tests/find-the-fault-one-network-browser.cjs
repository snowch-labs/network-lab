// The practice page of Part 1 end to end in a real browser, with the real hosts: see practice.cjs.
//   node tests/find-the-fault-one-network-browser.cjs .work/web [390-light 1200-dark ...]
require('./practice.cjs').testPractice({folder: 'find-the-fault-one-network', port: 8210, walk: 'spare-on', wrong: {
  'pump-moved': {run: [['pump', 'ip addr add 10.6.8.40/25 dev eth0']], says: /^It works again, but not everything is as the plan says\..*still has another address beside it/},
  'scales-twin': {run: [['scales', 'ip addr add 10.6.8.20/25 dev eth0']], says: /^It works again, but not everything is as the plan says\..*still have the camera’s/},
  'spare-on': {run: [['switch-1', 'ip link set eth2 down']], says: /^It works again, but not everything is as the plan says\..*Turn off the spare cable first/, hint: /^Link: The loop is gone\./},
}});
