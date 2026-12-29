// no_icmp: drops every ICMP packet that comes in, and lets all others go on (chapter 31).
// SPDX-License-Identifier: MIT OR GPL-2.0-only
#include <linux/bpf.h>
#include <linux/if_ether.h>
#include <linux/in.h>
#include <linux/ip.h>
#include <bpf/bpf_helpers.h>
#include <bpf/bpf_endian.h>

SEC("xdp")
int no_icmp(struct xdp_md *packet)
{
  void *start = (void *)(long)packet->data;
  void *end = (void *)(long)packet->data_end;
  struct ethhdr *eth = start;
  struct iphdr *ip = start + sizeof *eth;

  if ((void *)(ip + 1) > end)
    return XDP_PASS;
  if (eth->h_proto != bpf_htons(ETH_P_IP))
    return XDP_PASS;

  if (ip->protocol == IPPROTO_ICMP)
    return XDP_DROP;
  return XDP_PASS;
}

char LICENSE[] SEC("license") = "Dual MIT/GPL";
