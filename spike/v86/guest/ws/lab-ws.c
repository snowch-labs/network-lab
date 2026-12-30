/* lab-ws: a small WebSocket client for the lessons 16.8 and 16.9 of Network Lab. It is made for these labs only. On other
 * computers people use websocat, wscat, or a browser.
 *
 *   lab-ws [-v] [-c COUNT] [-p SECONDS] [-s TEXT] ws://NAME[:PORT]/PATH      or wss://
 *
 *   -v  show the request, the answer, and each ping and pong, with the signs that curl -v uses
 *   -c  say goodbye after this many messages
 *   -p  send a ping every so many seconds
 *   -s  send this message first
 *
 * Each message stands behind the seconds since the connection was open. As curl does, it reads the line "proxy = http://ADDRESS:PORT"
 * in /root/.curlrc. Then it asks this proxy with CONNECT for a tunnel, for ws:// too, as RFC 6455 says in section 4.1.
 * It ends with status 0 after its own goodbye or the server's, 1 when the connection was cut, and 2 when none came about.
 */
#define _GNU_SOURCE
#include "ws.h"
#include <netdb.h>
#include <openssl/err.h>
#include <openssl/ssl.h>
#include <openssl/x509v3.h>
#include <poll.h>
#include <stdarg.h>
#include <sys/random.h>
#include <sys/socket.h>

static int fd = -1, loud;
static SSL *tls;
static struct inbox in;

static void __attribute__((noreturn, format(printf, 1, 2))) fail(const char *form, ...) {
  va_list rest;
  va_start(rest, form);
  printf("lab-ws: ");
  vprintf(form, rest);
  printf("\n");
  exit(2);
}

static void put(const void *data, size_t size) {
  for (const char *at = data; size;) {
    ssize_t n = tls ? SSL_write(tls, at, size) : send(fd, at, size, MSG_NOSIGNAL);
    if (n <= 0) return;                    /* the next read says that the connection has ended */
    at += n;
    size -= n;
  }
}

/* Waits at most so many seconds for more bytes: 1 when some came, 0 when none, -1 at the end. Less than 0 seconds: no limit. */
static int more(double seconds) {
  if (!(tls && SSL_pending(tls))) {
    struct pollfd p = {fd, POLLIN, 0};
    int ready = poll(&p, 1, seconds < 0 ? -1 : (int)(seconds * 1000) + 1);
    if (ready == 0 || (ready < 0 && errno == EINTR)) return 0;
  }
  size_t room = sizeof in.data - in.size;
  if (!room) return -1;
  ssize_t n = tls ? SSL_read(tls, in.data + in.size, room) : recv(fd, in.data + in.size, room, 0);
  if (n <= 0) return tls && SSL_get_error(tls, n) == SSL_ERROR_WANT_READ ? 0 : -1;
  in.size += n;
  return 1;
}

static void show(char sign, const char *head) {
  if (!loud) return;
  for (const char *line = head; *line; line += strcspn(line, "\n") + 1) printf("%c %.*s\n", sign, (int)strcspn(line, "\r\n"), line);
}

/* Sends a request and gives the status of the answer, with its head in answer. */
static int ask(const char *request, char *answer) {
  show('>', request);
  put(request, strlen(request));
  while (!take_head(&in, answer)) if (more(-1) < 0) fail("the connection ended before an answer came");
  show('<', answer);
  return strncmp(answer, "HTTP/1.", 7) ? 0 : atoi(answer + 9);
}

/* The first line of an answer, without the version. */
static const char *status_of(char *answer) {
  answer[strcspn(answer, "\r\n")] = 0;
  return strlen(answer) > 9 ? answer + 9 : answer;
}

static void speak(int kind, const char *text, size_t size) {
  unsigned char mask[4], frame[LONGEST + 16];
  if (getrandom(mask, 4, 0) != 4) exit(2);
  put(frame, make_frame(frame, kind, text, size, mask));
}

int main(int count, char **word) {
  int option, limit = 0;
  double every = 0;
  const char *say = NULL;
  setvbuf(stdout, NULL, _IOLBF, 0);
  while ((option = getopt(count, word, "vc:p:s:")) > 0) {
    if (option == 'v') loud = 1;
    else if (option == 'c') limit = atoi(optarg);
    else if (option == 'p') every = atof(optarg);
    else if (option == 's') say = optarg;
    else return 2;
  }
  char scheme[8] = "", host[128] = "", port[8] = "", path[256] = "/", proxy[128] = "", proxy_port[8] = "", line[800], answer[LONGEST + 1];
  const char *url = optind < count ? word[optind] : "";
  if (sscanf(url, "%7[a-z]://%127[^/:]%n", scheme, host, &option) < 2 || (strcmp(scheme, "ws") && strcmp(scheme, "wss")))
    fail("give an address that begins with ws:// or wss://");
  url += option;
  if (*url == ':') { sscanf(url, ":%7[0-9]", port); url += 1 + strlen(port); }
  if (*url == '/') snprintf(path, sizeof path, "%s", url);
  int secure = !strcmp(scheme, "wss"), usual = !*port;
  if (usual) strcpy(port, secure ? "443" : "80");
  if (say && strlen(say) > 200) fail("this message is too long");

  FILE *settings = fopen("/root/.curlrc", "r");
  while (settings && fgets(line, sizeof line, settings)) {
    char *at = line + strspn(line, " \t-");
    if (strncmp(at, "proxy", 5) || !strchr(" \t=:", at[5])) continue;
    at += 5;
    at += strspn(at, " \t=:\"");
    if (!strncmp(at, "http://", 7)) at += 7;
    sscanf(at, "%127[^:/\"\r\n ]:%7[0-9]", proxy, proxy_port);
    if (!*proxy_port) strcpy(proxy_port, "1080");
  }
  if (settings) fclose(settings);

  const char *to = *proxy ? proxy : host, *to_port = *proxy ? proxy_port : port;
  struct addrinfo wish = {.ai_family = AF_INET, .ai_socktype = SOCK_STREAM}, *found = NULL;
  if (getaddrinfo(to, to_port, &wish, &found)) fail("no address for the name %s", to);
  fd = socket(AF_INET, SOCK_STREAM, 0);
  if (connect(fd, found->ai_addr, found->ai_addrlen)) fail("no connection to %s, port %s: %s", to, to_port, strerror(errno));
  if (loud) printf("* Connected to %s, port %s\n", to, to_port);
  if (*proxy) {
    snprintf(line, sizeof line, "CONNECT %s:%s HTTP/1.1\r\nHost: %s:%s\r\n\r\n", host, port, host, port);
    if (ask(line, answer) / 100 != 2) fail("the proxy opens no tunnel to port %s: %s", port, status_of(answer));
  }
  if (secure) {
    SSL_CTX *all = SSL_CTX_new(TLS_client_method());
    SSL_CTX_load_verify_locations(all, "/etc/ssl/certs/ca-certificates.crt", NULL);
    SSL_CTX_set_verify(all, SSL_VERIFY_PEER, NULL);
    SSL *one = SSL_new(all);
    SSL_set_fd(one, fd);
    SSL_set_tlsext_host_name(one, host);
    SSL_set1_host(one, host);
    if (SSL_connect(one) != 1) {
      long why = SSL_get_verify_result(one);
      if (why != X509_V_OK) fail("the certificate is not good: %s", X509_verify_cert_error_string(why));
      fail("no TLS connection");
    }
    tls = one;
    if (loud) printf("* TLS: the certificate is good for %s\n", host);
  }

  unsigned char random[16];
  char key[32], good[29], got[64];
  if (getrandom(random, 16, 0) != 16) return 2;
  base64(random, 16, key);
  accept_for(key, good);
  snprintf(line, sizeof line, "GET %s HTTP/1.1\r\nHost: %s%s%s\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: %s\r\nSec-WebSocket-Version: 13\r\n\r\n",
           path, host, usual ? "" : ":", usual ? "" : port, key);
  if (ask(line, answer) != 101) {
    printf("lab-ws: no WebSocket. The answer is not 101, but %s\n", status_of(answer));
    /* The page that came with the answer: what is there within a moment. */
    while (in.size < LONGEST && more(1) > 0) {}
    if (loud) { fwrite(in.data, 1, in.size, stdout); if (in.size && in.data[in.size - 1] != '\n') printf("\n"); }
    return 2;
  }
  if (!header(answer, "Sec-WebSocket-Accept", got, sizeof got) || strcmp(got, good)) fail("the answer 101 does not belong to this request");

  double began = now(), pinged = began;
  int seen = 0, leaving = 0;
  char text[LONGEST + 1];
  size_t size;
  if (say) { if (loud) printf("> message: %s\n", say); speak(TEXT, say, strlen(say)); }
  for (;;) {
    int kind;
    while ((kind = take_frame(&in, text, &size))) {
      int second = now() - began + 0.5;
      if (kind == TEXT && !leaving) {
        printf("%3d s  %s\n", second, text);
        if (++seen == limit) {
          if (loud) printf("* %d message%s: lab-ws says goodbye\n", seen, seen == 1 ? "" : "s");
          speak(CLOSE, "\x03\xe8", 2);     /* 1000: all is done */
          leaving = 1;
        }
      } else if (kind == PING) {
        if (loud) printf("< ping, after %d s\n> pong\n", second);
        speak(PONG, text, size);
      } else if (kind == PONG) {
        if (loud) printf("< pong, after %d s\n", second);
      } else if (kind == CLOSE) {
        if (!leaving) { speak(CLOSE, text, size); printf("lab-ws: %s said goodbye after %d s\n", host, second); }
        return 0;
      } else if (kind != TEXT) fail("a message that lab-ws does not know");
    }
    double wait = leaving ? 5 : -1;
    if (every > 0 && !leaving) {
      wait = pinged + every - now();
      if (wait <= 0) {
        if (loud) printf("> ping, after %d s\n", (int)(now() - began + 0.5));
        speak(PING, "", 0);
        pinged = now();
        continue;
      }
    }
    int came = more(wait);
    if (leaving && came <= 0) return 0;    /* our goodbye is out: no need to wait longer for the other one */
    if (came < 0) {
      printf("lab-ws: the connection was cut after %d s, without a goodbye\n", (int)(now() - began + 0.5));
      return 1;
    }
  }
}
