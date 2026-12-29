// count: counts the IPv4 packets of each protocol (chapter 30).
// SPDX-License-Identifier: MIT OR GPL-2.0-only
// The kernel gives some of its functions only to programs under the GPL. So each program here may be used under either licence.
#include <linux/bpf.h>
#include <linux/if_ether.h>
#include <linux/pkt_cls.h>
#include <bpf/bpf_helpers.h>
#include <bpf/bpf_endian.h>

struct {
  __uint(type, BPF_MAP_TYPE_HASH);
  __uint(max_entries, 256);
  __type(key, __u32);
  __type(value, __u64);
} packets SEC(".maps");

SEC("classifier")
int count(struct __sk_buff *packet)
{
  __u32 protocol = 0;
  __u64 one = 1, *n;

  if (packet->protocol != bpf_htons(ETH_P_IP))
    return TC_ACT_UNSPEC;
  bpf_skb_load_bytes(packet, 23, &protocol, 1);

  n = bpf_map_lookup_elem(&packets, &protocol);
  if (n)
    __sync_fetch_and_add(n, 1);
  else
    bpf_map_update_elem(&packets, &protocol, &one, BPF_ANY);
  return TC_ACT_UNSPEC;
}

char LICENSE[] SEC("license") = "Dual MIT/GPL";
