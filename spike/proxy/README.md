# nginx and HAProxy in the browser guest

Measured on 2026-12-28, before the plan for a course on load balancing
([docs/load-balancing-plan.md](../../docs/load-balancing-plan.md)). The first part is about the two programs. "Load
balancing" below is a second round with more programs.

**Result: both work in the course's 128 MB guest.** nginx, HAProxy and three small web servers run at once
with about 20 MB free. The faults that such a course needs show clearly within seconds. RSA keys take too
long to make, so the course should use ECDSA keys.

## How it was measured

- The course's own guest (Debian 12, 32-bit, v86 0.5.530) in headless Chromium on a 4-core cloud machine, with
  nginx 1.22.1-9+deb12u12, HAProxy 2.6.12-1+deb12u4 and OpenSSL 3.0.22.
- A network in the shared scenario format: `visitor`, `proxy`, and `web1` to `web3`, which are small nginx servers.
- Commands run through `on HOST`, as a lesson's terminal runs them.
- **"Slowed 2x" is an estimate for a phone, not a phone test.** Chromium slows the page's processor. At 2x the
  spike's six-router lab takes 14.0 s and 14.8 s to build; on the Galaxy S22 Ultra it took 14.0 s. It took
  6.0 s and 6.8 s here at full speed. Memory, heat and other phones are not covered by this.

## Size

| Image | Packed | Unpacked | Saved state with a small network, gzipped |
|---|---|---|---|
| The course's own | 11.4 MB | 34 MB | 24.9 MB |
| + nginx | 12.2 MB | 37 MB | 26.0 MB |
| + HAProxy | 13.7 MB | 41 MB | 27.9 MB |
| + both | 14.1 MB | 43 MB | not measured |
| + both, curl, openssl and socat | 17.0 MB | 51 MB | 32.2 MB |
| The same, trimmed | 16.1 MB | 48 MB | 30.9 MB; 32.9 MB with all five servers running |

- "Trimmed" leaves out BIRD, iperf3, ethtool, traceroute and the kernel modules for tunnels and VLANs.
- More could go. Debian's `curl` brings about 10 MB of libraries (GnuTLS, Kerberos, LDAP, SSH) that no lesson
  would use. Not tried.
- **A larger image needs `rootfstype=ramfs` on the kernel's command line.** Without it the root file system
  may use only half of the memory, and the image with everything does not start at 128 MB.

## Memory

The guest has 95 MB of its 128 MB to use. Figures are MemAvailable, with the file cache dropped.

| Running | Test image | Trimmed image |
|---|---|---|
| Five hosts, no servers | 27.9 MB | 34.1 MB |
| + three web servers | 25.9 MB | 31.7 MB |
| + nginx | 24.5 MB | 30.2 MB |
| + HAProxy (and no nginx) | 23.1 MB | 28.9 MB |
| + both | 22.4 MB | 28.2 MB |
| Least seen under load (10 requests at once) | 19.7 MB | not measured |

The files of the image take most of the memory, not the programs: one nginx uses about 1 to 1.5 MB and HAProxy
about 3.5 to 4 MB. So 192 and 256 MB were not tried. The browser tab uses about 470 MB after a restore and
500 to 660 MB after the measurements. The course's own lab was measured at 500 to 630 MB.

## Time

The range of all runs. The first run of a command is usually the slowest.

| | Full speed (measured) | Slowed 2x (estimate for a phone) |
|---|---|---|
| A command that does nothing, on a host | 0.11–0.18 s | 0.24–0.53 s |
| `nginx -t` | 0.34–1.2 s | 1.1–2.7 s |
| `haproxy -c` | 1.1–1.4 s | 2.7–3.9 s |
| nginx: start, until it answers | 0.41–0.54 s | 1.1–1.7 s |
| HAProxy: start, until it answers | 1.1–1.4 s | 2.8–3.6 s |
| nginx: reload, until the new configuration answers | 0.69–0.98 s | 2.9–3.4 s |
| HAProxy: reload, until the new configuration answers | 1.2–1.3 s | 3.5–4.4 s |
| `curl` through a proxy | 0.21–0.38 s | 0.57–0.77 s |
| `curl` with HTTPS, ECDSA certificate | 0.38–0.51 s | 1.3–1.8 s |
| `curl` with HTTPS, RSA certificate | 0.53–0.74 s | 1.8–2.5 s |
| Full TLS handshakes per second, ECDSA | 5–9 | 2–3 |
| Full TLS handshakes per second, RSA 2048 | 3–4 | about 1 |
| Requests per second, 1 to 10 at once: nginx | 68–105 | not measured |
| Requests per second, 1 to 10 at once: HAProxy | 62–87 | 20 (one run, 10 at once) |
| Make an ECDSA key and certificate | 0.28–2.4 s | not measured |
| Make an RSA 2048 key | **24, 32, 35 and 39 s** | not measured |
| Restore a state with everything running (local file) | 0.5 s | 1.2 s |

The proxies still answer after a restore, with no other step. The first two requests, one through each, came back
2.1 s after the restore, and 4.9 s at 2x. A real start adds the download.

## Behaviour

HAProxy checked each server every second, and called it down after two failures.

| | Full speed | Slowed 2x | Slowed 4x |
|---|---|---|---|
| A server stops: HAProxy shows it as DOWN after | 2.5 s | 3.8 s | 5.9 s |
| It comes back: UP after | 2.3 s | 3.3 s | 6.1 s |
| A server accepts but never answers: DOWN after | 5.8 s | 6.3 s | 7.0 s |
| Take a server out (`state drain`) | 0.1 s | 0.6 s | 1.4 s |

- **HAProxy, one server stopped:** the visitor sees one slow 503 (3.2 s), and then only the other two servers. HAProxy
  tries the same server again until its retries are used up, unless `option redispatch` is set.
- **nginx, one server stopped:** the visitor sees no error, because nginx tries the next server. With only one
  server it answers 502, and 504 after `proxy_read_timeout` when the server accepts but stays silent.
- **Reload under load:** two reloads during 800 requests lost none, for both programs, at 1x and at 2x.
- **False alarms:** none in 15 s of load, at 1x and at 2x.
- **Faults for lessons** (`results/faults.txt`): each of these showed what it should. A configuration with an error (the
  old one goes on), the wrong site for an unknown name, a rate limit (503), a cache (MISS, then HIT), one visitor
  kept on one server, a redirect loop and its repair, and an expired certificate. A renewed certificate is used
  only after a reload.

## Load balancing: the second round

Another network, `balance/`: a visitor, a name server, two balancers that share an address, and three web servers. The image
adds keepalived, IPVS, dnsmasq, Redis and the kernel's NFS server. Results: `results/balance.txt`, `balance2.txt` and
`protocols.txt`, and the runs slowed 2x, `balance-2x.txt` and `balance2-2x.txt`.

**Keeping the files compressed.** This image is 73 MB unpacked, which cannot run in 128 MB. In `initrd-balance-sq.img` the
same files stay in a compressed file system (SquashFS) with a layer in memory above it for changes. It has 45 MB free with
the eight hosts up, and 33 MB with Redis and NFS too. It starts in 18 s, against 31 s for the unpacked one (one start each).
The saved state is about as large: 44 MB gzipped. Network Lab's own guest could use the same change; not tried.

| Tried | Result |
|---|---|
| In turn, by weight, by hash, by cookie, TCP mode, a limit for each visitor (429) | As the manual says. By hash, only the paths of the stopped server moved |
| One server 0.4 s slower, 6 visitors for 8 s | In turn: 96 answers, 0.51 s on average. Fewest connections: 131 answers, 0.35 s. Slowed 2x: 55 answers each way, so the difference in speed is gone, though the slow server still gets fewer |
| One request at a time on each server, 18 visitors at once | 9 answers after 1 to 2.7 s, and 9 get a 503 after 2 s in the queue. Slowed 2x: 12 and 6 |
| Gradual release: 0, 10, 50, 100 % of a server's weight | 0, 1, 4 and 6 of 20 requests |
| DNS with three addresses, one of them dead | Two visits in six waited 2.2 to 4.2 s |
| HAProxy dies on the first balancer: the second holds the address | 5.0 to 5.6 s; 6.2 to 7.8 s at 2x |
| The first balancer's link is cut | 3.0 to 3.2 s; 3.6 to 4.9 s at 2x |
| IPVS and nftables share connections | 3, 3 and 3 of 9. With a server stopped, a third of the connections fail: nothing checks it |
| Redis in TCP mode | One connection for each command: in turn. Six commands on one connection: one server |
| DNS over UDP with IPVS | Six questions, in turn |
| NFS 4 through HAProxy in TCP mode | Mounted in about 3 s. After its server stopped, reading went on from another one after about 4 s, and a file written before was not there |
| A request signed for S3 (curl), through nginx | By default the host name that was signed is replaced. With `proxy_set_header Host $http_host` it stays. No S3 server was tried |

## Two things about saved states

- **Two guests restored from one state, and given the same commands, made the same private key.** The guest's random
  numbers are part of the state. With a different random line sent to each guest, the keys differed (one try
  each). The page should send some of the browser's random bytes after a restore. This also matters for
  Network Lab's lessons that make keys, such as WireGuard.
- **The guest's clock goes on from the time of the saved state,** not from today. So a certificate in the state does
  not expire by itself, and one that has expired stays so. Lessons can rely on their dates.

## Not measured

A real phone; an iPhone; a phone with little memory; two or more runs of the behaviour table at each speed.

## Run it again

Needs Docker as `../README.md` says, and the shared scenario compiler (`.work/shared`, see the main README).

```sh
cd spike/proxy
./build.sh                                   # compiles the network, builds the images in out/ and web/
node ../v86/bench/server.mjs web 8087 &
node bench/measure.mjs --image test --up proxy-lab --save up --out results/up.txt
node bench/measure.mjs --state up --run setup --save running --out results/setup.txt
for s in commands load tls behave faults; do node bench/measure.mjs --state running --run $s --out results/$s.txt; done
ONLY=balance ./build.sh                      # the image for load balancing
node bench/measure.mjs --image balance-sq --up balance-lab --save balance-sq --out results/balance-up-128.txt
for s in balance balance2 protocols; do node bench/measure.mjs --state balance-sq --run $s --out results/$s.txt; done
bench/slow.sh                                # the slowed runs, reload, and the RSA keys: about 20 minutes
```

Run the timings one at a time: three at once made the 2x run half as slow again.
