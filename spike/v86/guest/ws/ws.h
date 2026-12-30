/* What lab-ws.c and lab-live.c share: the parts of RFC 6455 that these two small programs need. */
#include <errno.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <time.h>
#include <unistd.h>

enum { TEXT = 1, CLOSE = 8, PING = 9, PONG = 10 };
#define LONGEST 4000                       /* the longest message, and the longest request or answer */

static double now(void) {
  struct timespec t;
  clock_gettime(CLOCK_MONOTONIC, &t);
  return t.tv_sec + t.tv_nsec / 1e9;
}

/* SHA-1 (RFC 3174) of a short text. */
static void sha1(const char *text, unsigned char out[20]) {
  uint32_t h[5] = {0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0}, w[80];
  unsigned char block[192] = {0};
  size_t size = strlen(text), all = (size + 9 + 63) / 64 * 64;
  if (all > sizeof block) abort();
  memcpy(block, text, size);
  block[size] = 0x80;
  for (int i = 0; i < 4; i++) block[all - 1 - i] = (uint64_t)size * 8 >> 8 * i;
#define ROLL(x, n) ((x) << (n) | (x) >> (32 - (n)))
  for (size_t at = 0; at < all; at += 64) {
    for (int i = 0; i < 16; i++) w[i] = (uint32_t)block[at + 4 * i] << 24 | block[at + 4 * i + 1] << 16 | block[at + 4 * i + 2] << 8 | block[at + 4 * i + 3];
    for (int i = 16; i < 80; i++) w[i] = ROLL(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    uint32_t a = h[0], b = h[1], c = h[2], d = h[3], e = h[4];
    for (int i = 0; i < 80; i++) {
      uint32_t f = i < 20 ? (b & c) | (~b & d) : i < 40 || i >= 60 ? b ^ c ^ d : (b & c) | (b & d) | (c & d);
      uint32_t k = i < 20 ? 0x5A827999 : i < 40 ? 0x6ED9EBA1 : i < 60 ? 0x8F1BBCDC : 0xCA62C1D6;
      uint32_t t = ROLL(a, 5) + f + e + k + w[i];
      e = d; d = c; c = ROLL(b, 30); b = a; a = t;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e;
  }
  for (int i = 0; i < 20; i++) out[i] = h[i / 4] >> (24 - 8 * (i % 4));
}

static void base64(const unsigned char *in, size_t size, char *out) {
  static const char sign[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  for (size_t i = 0; i < size; i += 3) {
    uint32_t v = in[i] << 16 | (i + 1 < size ? in[i + 1] << 8 : 0) | (i + 2 < size ? in[i + 2] : 0);
    *out++ = sign[v >> 18];
    *out++ = sign[v >> 12 & 63];
    *out++ = i + 1 < size ? sign[v >> 6 & 63] : '=';
    *out++ = i + 2 < size ? sign[v & 63] : '=';
  }
  *out = 0;
}

/* The answer to a key: the server proves with it that it has read the request as one for a WebSocket. */
static void accept_for(const char *key, char out[29]) {
  char text[128];
  unsigned char digest[20];
  snprintf(text, sizeof text, "%.60s258EAFA5-E914-47DA-95CA-C5AB0DC85B11", key);
  sha1(text, digest);
  base64(digest, 20, out);
}

/* The value of a header line, or NULL. head is the whole request or answer. */
static char *header(const char *head, const char *name, char *value, size_t room) {
  size_t length = strlen(name);
  for (const char *line = strstr(head, "\r\n"); line; line = strstr(line, "\r\n")) {
    line += 2;
    if (strncasecmp(line, name, length) || line[length] != ':') continue;
    line += length + 1;
    line += strspn(line, " \t");
    snprintf(value, room, "%.*s", (int)strcspn(line, "\r\n"), line);
    return value;
  }
  return NULL;
}

/* Bytes that have come and are not used yet. */
struct inbox { unsigned char data[LONGEST + 200]; size_t size; };

static void used(struct inbox *in, size_t count) {
  memmove(in->data, in->data + count, in->size - count);
  in->size -= count;
}

/* The whole request or answer up to its empty line, or NULL when it is not all there. */
static char *take_head(struct inbox *in, char *head) {
  unsigned char *end = memmem(in->data, in->size, "\r\n\r\n", 4);
  if (!end) return NULL;
  size_t size = end + 4 - in->data;
  if (size > LONGEST) return NULL;
  memcpy(head, in->data, size);
  head[size] = 0;
  used(in, size);
  return head;
}

/* The next frame: its kind, and its text in text. 0 when it is not all there, and -1 when it is none that we know. */
static int take_frame(struct inbox *in, char *text, size_t *size) {
  unsigned char *d = in->data;
  if (in->size < 2) return 0;
  size_t length = d[1] & 127, at = 2, masked = d[1] >> 7;
  if (length == 126) {
    if (in->size < 4) return 0;
    length = d[2] << 8 | d[3];
    at = 4;
  }
  if (length > LONGEST || !(d[0] & 128) || (d[0] & 0x70)) return -1;
  if (in->size < at + 4 * masked + length) return 0;
  unsigned char *mask = d + at;
  at += 4 * masked;
  for (size_t i = 0; i < length; i++) text[i] = d[at + i] ^ (masked ? mask[i % 4] : 0);
  text[length] = 0;
  *size = length;
  int kind = d[0] & 15;
  used(in, at + length);
  return kind;
}

/* Writes a frame into out and gives its size. A client masks what it sends, and a server does not. */
static size_t make_frame(unsigned char *out, int kind, const char *text, size_t size, const unsigned char *mask) {
  size_t at = 0;
  out[at++] = 128 | kind;
  if (size < 126) out[at++] = (mask ? 128 : 0) | size;
  else { out[at++] = (mask ? 128 : 0) | 126; out[at++] = size >> 8; out[at++] = size; }
  if (mask) { memcpy(out + at, mask, 4); at += 4; }
  for (size_t i = 0; i < size; i++) out[at++] = text[i] ^ (mask ? mask[i % 4] : 0);
  return at;
}
