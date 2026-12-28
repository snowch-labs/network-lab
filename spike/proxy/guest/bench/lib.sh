# Sourced by the measuring scripts. They run in the guest in bash, in the visitor's network, so that a
# request needs no new process:  nsenter --net=/run/netns/visitor bash /root/pbench/NAME.sh
P=10.0.1.1
us() { REPLY=${EPOCHREALTIME/./}; }
say() { printf '#> %s\n' "$*"; }          # a result line; the driver keeps these
t() { # t NAME TIMES COMMAND: milliseconds for each run
  local n=$1 k=$2 i a b out=; shift 2
  for ((i = 0; i < k; i++)); do us; a=$REPLY; eval "$*" >/tmp/t.out 2>&1 || out+=" FAIL"; us; b=$REPLY
    out+=" $(((b - a) / 1000)).$((((b - a) / 100) % 10))"; done
  say "ms $n$out"
}
# req PORT [PATH]: one request with bash alone. Sets CODE, CONF (the X-Config header) and BODY.
req() {
  CODE=000 CONF= BODY=
  exec 3<>/dev/tcp/$P/$1 || return
  printf 'GET %s HTTP/1.1\r\nHost: shop.example\r\nConnection: close\r\n\r\n' "${2:-/}" >&3
  local l; read -r -t 20 l <&3; l=${l#* }; CODE=${l%% *}; [ -n "$CODE" ] || CODE=000
  while read -r -t 20 l <&3; do l=${l%$'\r'}; [ -z "$l" ] && break; case ${l,,} in x-config:*) CONF=${l#*: };; esac; done
  read -r -t 20 l <&3; BODY=$l; exec 3<&- 3>&-
}
ha() { on proxy "echo '$1' | socat stdio /run/haproxy.sock"; }
until_conf() { local i; for ((i = 0; i < 400; i++)); do req $1 2>/dev/null; [ "$CONF" = $2 ] && return; done; return 1; }
memnow() { # MemFree and MemAvailable in MB, with the file cache dropped, and the PSS of each program
  sync; echo 3 > /proc/sys/vm/drop_caches; sleep 1
  say "mem $1 $(awk '/^Mem(Total|Free|Available)/ {printf "%s=%.1f ", $1, $2/1024}' /proc/meminfo)$(for p in nginx haproxy; do s=0; k=0
    for q in $(pgrep -x $p); do s=$((s + $(awk '/^Pss:/ {print $2}' /proc/$q/smaps_rollup))); k=$((k + 1)); done; echo -n "$p=${s}kB/$k "; done)"
}
