// What bpf-cc knows from the headers of Linux and libbpf (<linux/bpf.h>, <linux/if_ether.h>, <linux/ip.h>, <bpf/bpf_helpers.h> and so on):
// the names and the layouts that a small program for packets needs. They are written down here anew, as facts of the kernel's interface.
// SPDX-License-Identifier: MIT
typedef unsigned char __u8; typedef unsigned short __u16; typedef unsigned int __u32; typedef unsigned long long __u64;
typedef signed char __s8; typedef short __s16; typedef int __s32; typedef long long __s64;
typedef unsigned short __be16; typedef unsigned int __be32; typedef unsigned short __sum16; typedef unsigned int __wsum;
typedef unsigned long size_t;
#define NULL ((void *)0)

struct xdp_md { __u32 data; __u32 data_end; __u32 data_meta; __u32 ingress_ifindex; __u32 rx_queue_index; __u32 egress_ifindex; };
#define XDP_ABORTED 0
#define XDP_DROP 1
#define XDP_PASS 2
#define XDP_TX 3
#define XDP_REDIRECT 4

struct __sk_buff {
  __u32 len; __u32 pkt_type; __u32 mark; __u32 queue_mapping; __u32 protocol; __u32 vlan_present; __u32 vlan_tci; __u32 vlan_proto;
  __u32 priority; __u32 ingress_ifindex; __u32 ifindex; __u32 tc_index; __u32 cb[5]; __u32 hash; __u32 tc_classid; __u32 data; __u32 data_end;
};
#define TC_ACT_UNSPEC (-1)
#define TC_ACT_OK 0
#define TC_ACT_SHOT 2

struct ethhdr { __u8 h_dest[6]; __u8 h_source[6]; __be16 h_proto; };
#define ETH_ALEN 6
#define ETH_HLEN 14
#define ETH_P_IP 0x0800
#define ETH_P_ARP 0x0806
#define ETH_P_IPV6 0x86DD

struct iphdr {
  __u8 ihl:4; __u8 version:4; __u8 tos; __be16 tot_len; __be16 id; __be16 frag_off; __u8 ttl; __u8 protocol; __sum16 check;
  __be32 saddr; __be32 daddr;
};
#define IPPROTO_ICMP 1
#define IPPROTO_TCP 6
#define IPPROTO_UDP 17

struct udphdr { __be16 source; __be16 dest; __be16 len; __sum16 check; };
struct tcphdr {
  __be16 source; __be16 dest; __be32 seq; __be32 ack_seq;
  __u16 res1:4; __u16 doff:4; __u16 fin:1; __u16 syn:1; __u16 rst:1; __u16 psh:1; __u16 ack:1; __u16 urg:1; __u16 ece:1; __u16 cwr:1;
  __be16 window; __sum16 check; __be16 urg_ptr;
};
struct icmphdr { __u8 type; __u8 code; __sum16 checksum; union { struct { __be16 id; __be16 sequence; } echo; __be32 gateway; } un; };
#define ICMP_ECHOREPLY 0
#define ICMP_ECHO 8

#define BPF_MAP_TYPE_HASH 1
#define BPF_MAP_TYPE_ARRAY 2
#define BPF_MAP_TYPE_PERCPU_HASH 5
#define BPF_MAP_TYPE_PERCPU_ARRAY 6
#define BPF_MAP_TYPE_LRU_HASH 9
#define BPF_ANY 0
#define BPF_NOEXIST 1
#define BPF_EXIST 2
