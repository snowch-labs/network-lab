// waits: measures the time between a question and its answer, at the place where the program hangs (chapter 30).
// SPDX-License-Identifier: MIT OR GPL-2.0-only
// The kernel gives some of its functions only to programs under the GPL. So each program here may be used under either licence.
//
// A question is an echo request, or a UDP packet to a port below 32768. Its answer is the echo reply, or the packet back from that port.
// Attach it for both directions of an interface: the two then share their maps, which are pinned under their names.
#include <linux/bpf.h>
#include <linux/if_ether.h>
#include <linux/in.h>
#include <linux/ip.h>
#include <linux/udp.h>
#include <linux/icmp.h>
#include <linux/pkt_cls.h>
#include <bpf/bpf_helpers.h>
#include <bpf/bpf_endian.h>

struct who { __u8 address[4]; __u32 port; };
struct wait { __u32 asked, answered, last_us; };
struct question { __u32 from, to; __u32 port, number; };

struct {
  __uint(type, BPF_MAP_TYPE_HASH);
  __uint(max_entries, 64);
  __type(key, struct who);
  __type(value, struct wait);
  __uint(pinning, LIBBPF_PIN_BY_NAME);
} waits SEC(".maps");

struct {
  __uint(type, BPF_MAP_TYPE_LRU_HASH);
  __uint(max_entries, 256);
  __type(key, struct question);
  __type(value, __u64);
  __uint(pinning, LIBBPF_PIN_BY_NAME);
} open_questions SEC(".maps");

SEC("classifier")
int see_waits(struct __sk_buff *packet)
{
  struct question question = {};
  struct wait none = {}, *wait;
  struct who who = {};
  struct iphdr ip;
  __u64 now = bpf_ktime_get_ns(), *then;
  int answer, at;

  if (packet->protocol != bpf_htons(ETH_P_IP) ||
      bpf_skb_load_bytes(packet, ETH_HLEN, &ip, sizeof ip) < 0)
    return TC_ACT_UNSPEC;
  at = ETH_HLEN + ip.ihl * 4;

  if (ip.protocol == IPPROTO_ICMP) {
    struct icmphdr icmp;
    if (bpf_skb_load_bytes(packet, at, &icmp, sizeof icmp) < 0 ||
        (icmp.type != ICMP_ECHO && icmp.type != ICMP_ECHOREPLY))
      return TC_ACT_UNSPEC;
    answer = icmp.type == ICMP_ECHOREPLY;
    question.number = icmp.un.gateway;          // the identifier and the sequence number
  } else if (ip.protocol == IPPROTO_UDP) {
    struct udphdr udp;
    if (bpf_skb_load_bytes(packet, at, &udp, sizeof udp) < 0)
      return TC_ACT_UNSPEC;
    __u32 from = bpf_ntohs(udp.source), to = bpf_ntohs(udp.dest);
    answer = from < 32768 && to >= 32768;
    who.port = question.port = answer ? from : to;
    question.number = answer ? to : from;
    // The first two bytes of a question about a name come back in its answer. One program can ask twice from one port.
    if (who.port == 53) {
      __u16 name = 0;
      bpf_skb_load_bytes(packet, at + sizeof udp, &name, 2);
      question.number |= (__u32)name << 16;
    }
  } else {
    return TC_ACT_UNSPEC;
  }
  question.from = answer ? ip.daddr : ip.saddr;
  question.to = answer ? ip.saddr : ip.daddr;
  __builtin_memcpy(who.address, &question.to, 4);

  if (!answer) {
    bpf_map_update_elem(&open_questions, &question, &now, BPF_ANY);
    bpf_map_update_elem(&waits, &who, &none, BPF_NOEXIST);
  }
  wait = bpf_map_lookup_elem(&waits, &who);
  if (!wait)
    return TC_ACT_UNSPEC;
  if (!answer) {
    __sync_fetch_and_add(&wait->asked, 1);
    return TC_ACT_UNSPEC;
  }
  then = bpf_map_lookup_elem(&open_questions, &question);
  if (!then)
    return TC_ACT_UNSPEC;
  wait->last_us = (now - *then) / 1000;
  __sync_fetch_and_add(&wait->answered, 1);
  bpf_map_delete_elem(&open_questions, &question);
  return TC_ACT_UNSPEC;
}

char LICENSE[] SEC("license") = "Dual MIT/GPL";
