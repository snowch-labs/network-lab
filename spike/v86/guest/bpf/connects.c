// connects: counts, for each address and port, the TCP connections that programs try to open, and those that open (chapter 30).
// SPDX-License-Identifier: MIT OR GPL-2.0-only
// The kernel gives some of its functions only to programs under the GPL. So each program here may be used under either licence.
#include <linux/bpf.h>
#include <bpf/bpf_helpers.h>
#include <bpf/bpf_endian.h>

struct to { __u8 address[4]; __u32 port; };
struct seen { __u32 tried, opened; };

struct {
  __uint(type, BPF_MAP_TYPE_HASH);
  __uint(max_entries, 256);
  __type(key, struct to);
  __type(value, struct seen);
} connects SEC(".maps");

SEC("sockops")
int see_connects(struct bpf_sock_ops *event)
{
  struct seen none = {}, *seen;
  struct to to = {};
  __u32 address = event->remote_ip4;

  if (event->family != 2)                       // IPv4 only
    return 1;
  if (event->op != BPF_SOCK_OPS_TCP_CONNECT_CB &&
      event->op != BPF_SOCK_OPS_ACTIVE_ESTABLISHED_CB)
    return 1;

  __builtin_memcpy(to.address, &address, 4);
  to.port = bpf_ntohl(event->remote_port);
  bpf_map_update_elem(&connects, &to, &none, BPF_NOEXIST);
  seen = bpf_map_lookup_elem(&connects, &to);
  if (!seen)
    return 1;
  if (event->op == BPF_SOCK_OPS_TCP_CONNECT_CB)
    __sync_fetch_and_add(&seen->tried, 1);
  else
    __sync_fetch_and_add(&seen->opened, 1);
  return 1;
}

char LICENSE[] SEC("license") = "Dual MIT/GPL";
