// The practice page of Part 7 end to end in a real browser, with the real hosts: see practice.cjs.
//   node tests/find-the-fault-ebpf-browser.cjs .work/web [390-light 1200-dark ...]
const blocked = (verb, address, more = '') => ['gate', `bpftool map ${verb} name blocked key ${address}${more}`], ZEROS = ' value 0 0 0 0';
require('./practice.cjs').testPractice({folder: 'find-the-fault-ebpf', port: 8214, walk: 'page-rule', number: {'page-rule': /dport 8000 .*handle (\d+)/}, wrong: {
  'receiver-in-the-map': {run: [blocked('update', '10 7 2 63', ZEROS)], says: /^It works again, but not everything is as the plan says\..*the address of web is still there too/},
  'only-pings': {run: [['gate', 'ip link set dev eth1 xdp off'], ['gate', 'ip link set dev eth1 xdp obj /srv/blocked.o sec xdp']], says: /^It does not work yet\..*its map is empty/, hint: /^XDP: .*its map is empty/},
  'page-rule': {run: [['gate', 'nft add rule ip wall passing ip saddr 10.7.2.36 accept']], says: /^It does not work yet\..*the guest gets the page for the staff now/},
  'counts-the-house': {run: [['gate', 'tc filter add dev eth1 ingress bpf da obj /srv/count.o']], says: /^It works again, but not everything is as the plan says\..*still attached at another place/},
}});
