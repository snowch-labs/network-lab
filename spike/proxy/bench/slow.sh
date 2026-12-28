#!/bin/sh
# The runs that stand in for a phone, one after another: two at once slow each other down.
# 2x is about a Galaxy S22 Ultra: the six-router ring takes 14.8 s to build here at 2x, and took 14.0 s there.
cd "$(dirname "$0")/.."
m() { node bench/measure.mjs "$@" >/dev/null 2>&1; }
for x in 1 2 3; do m --state up --ring 1 --throttle $x --out results/ring-${x}x.txt; done
for x in 1 2; do m --state running --throttle $x --out results/restore-${x}x.txt --first "on visitor curl -s http://shop.example/; on visitor curl -s http://shop.example:81/"; done
m --state running --run behave --throttle 2 --out results/behave-2x.txt
m --state running --run commands --throttle 2 --out results/commands-2x.txt
m --state running --run tls --throttle 2 --out results/tls-2x.txt
m --state running --run reload --throttle 1 --out results/reload.txt
m --state running --run reload --throttle 2 --out results/reload-2x.txt
m --state running --run behave --throttle 4 --out results/behave-4x.txt
m --state running --run rsa-key --out results/rsa-key.txt
m --image lean --patch proxy-lab --up proxy-lab --run setup --save lean-running --out results/snapshot-lean-running.txt
echo done > out/slow.done
