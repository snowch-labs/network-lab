# An RSA key of 2048 bits, a few times: the time depends on luck, and is long.
. /root/pbench/lib.sh
# A restored guest repeats its random numbers, so each run needs a seed of its own.
for i in 1 2 3; do t rsa-2048-key 1 "openssl genrsa -rand /tmp/seed -out /tmp/k 2048"; echo $i >> /tmp/seed; done
