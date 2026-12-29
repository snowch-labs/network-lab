// drop_blocked: drops every IPv4 packet whose sender is in the map "blocked", and counts it there (chapter 31).
// SPDX-License-Identifier: MIT OR GPL-2.0-only
#include <linux/bpf.h>
#include <linux/if_ether.h>
#include <linux/ip.h>
#include <bpf/bpf_helpers.h>
#include <bpf/bpf_endian.h>

struct sender { __u8 address[4]; };
struct count { __u32 dropped; };

struct {
  __uint(type, BPF_MAP_TYPE_HASH);
  __uint(max_entries, 256);
  __type(key, struct sender);
  __type(value, struct count);
} blocked SEC(".maps");

SEC("xdp")
int drop_blocked(struct xdp_md *packet)
{
  void *start = (void *)(long)packet->data;
  void *end = (void *)(long)packet->data_end;
  struct ethhdr *eth = start;
  struct iphdr *ip = start + sizeof *eth;
  struct sender sender;
  struct count *entry;

  if ((void *)(ip + 1) > end)
    return XDP_PASS;
  if (eth->h_proto != bpf_htons(ETH_P_IP))
    return XDP_PASS;

  __builtin_memcpy(&sender, &ip->saddr, 4);
  entry = bpf_map_lookup_elem(&blocked, &sender);
  if (!entry)
    return XDP_PASS;
  __sync_fetch_and_add(&entry->dropped, 1);
  return XDP_DROP;
}

char LICENSE[] SEC("license") = "Dual MIT/GPL";
