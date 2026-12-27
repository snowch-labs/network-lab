#!/bin/sh
# run a command in an i386 Alpine container via the session proxy
exec docker run --rm --platform linux/386 --network host \
  -e HTTPS_PROXY=$HTTPS_PROXY -e https_proxy=$HTTPS_PROXY -e http_proxy=$HTTPS_PROXY \
  -v /root/.ccr/ca-bundle.crt:/etc/ssl/certs/ca-certificates.crt:ro \
  -v $PWD/out:/out "$@"
