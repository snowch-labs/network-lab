/* lab-live: a small WebSocket server for the lessons 16.8 and 16.9 of Network Lab. It is made for these labs only.
 *
 *   lab-live PORT FOLDER
 *
 * A normal request for / gets the page FOLDER/index.html. A WebSocket at /live gets the lines of FOLDER/live.txt, one after the
 * other, from the first one on. At the end of the file it waits, and a new line goes out at once. A message from a client becomes such a line.
 * The settings are in /etc/live/live.conf, and each new connection reads them:
 *   pause=2       seconds between two lines
 *   ping=0        seconds between two pings; 0 is no ping
 * The newest request for /live stands in FOLDER/request.txt, as it came. Each connection has a process of its own.
 */
#define _GNU_SOURCE
#include "ws.h"
#include <arpa/inet.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <poll.h>
#include <signal.h>
#include <sys/socket.h>
#include <sys/stat.h>

static int fd;
static struct inbox in;

static void put(const void *data, size_t size) {
  for (const char *at = data; size;) {
    ssize_t n = send(fd, at, size, MSG_NOSIGNAL);
    if (n <= 0) exit(0);
    at += n;
    size -= n;
  }
}

static void speak(int kind, const char *text, size_t size) {
  unsigned char frame[LONGEST + 16];
  put(frame, make_frame(frame, kind, text, size, NULL));
}

static void __attribute__((noreturn)) answer(const char *status, const char *extra, const char *body) {
  char text[LONGEST + 400];
  int size = snprintf(text, sizeof text, "HTTP/1.1 %s\r\nServer: lab-live\r\n%sContent-Type: text/plain\r\nContent-Length: %zu\r\nConnection: close\r\n\r\n%s",
                      status, extra, strlen(body), body);
  put(text, size);
  shutdown(fd, SHUT_WR);
  while (recv(fd, text, sizeof text, 0) > 0) {}
  exit(0);
}

static double setting(const char *name, double usual) {
  char line[128];
  FILE *file = fopen("/etc/live/live.conf", "r");
  while (file && fgets(line, sizeof line, file)) {
    size_t length = strlen(name);
    if (!strncmp(line, name, length) && line[length] == '=') usual = atof(line + length + 1);
  }
  if (file) fclose(file);
  return usual < 0 ? 0 : usual;
}

/* 1 when more bytes came, 0 when the time is up, -1 at the end. */
static int more(double seconds) {
  struct pollfd p = {fd, POLLIN, 0};
  int ready = poll(&p, 1, seconds < 0 ? -1 : (int)(seconds * 1000) + 1);
  if (ready <= 0) return 0;
  ssize_t n = recv(fd, in.data + in.size, sizeof in.data - in.size, 0);
  if (n <= 0) return -1;
  in.size += n;
  return 1;
}

static void serve(void) {
  char head[LONGEST + 1], value[256], key[64], good[29], text[LONGEST + 1];
  double began = now();
  while (!take_head(&in, head)) if (in.size == sizeof in.data || now() - began > 60 || more(10) < 0) exit(0);
  char method[8] = "", path[256] = "", version[16] = "";
  sscanf(head, "%7s %255s %15s", method, path, version);
  if (strcmp(method, "GET")) answer("405 Method Not Allowed", "Allow: GET\r\n", "This server knows only GET.\n");
  if (!strcmp(path, "/")) {
    FILE *page = fopen("index.html", "r");
    if (!page) answer("404 Not Found", "", "There is no page here.\n");
    size_t size = fread(text, 1, LONGEST, page);
    text[size] = 0;
    answer("200 OK", "", text);
  }
  if (strcmp(path, "/live")) answer("404 Not Found", "", "There is no such page here.\n");
  FILE *note = fopen("request.new", "w");
  if (note) {
    for (char *at = head; *at; at++) if (*at != '\r') fputc(*at, note);
    fclose(note);
    rename("request.new", "request.txt");
  }
  /* The tests of RFC 6455, section 4.2.1. Another server can choose another status. */
  if (!header(head, "Upgrade", value, sizeof value) || !strcasestr(value, "websocket"))
    answer("426 Upgrade Required", "Upgrade: websocket\r\n", "Only WebSocket here, and this request does not ask for one.\n");
  if (!header(head, "Connection", value, sizeof value) || !strcasestr(value, "upgrade"))
    answer("400 Bad Request", "", "The line Connection of the request does not say Upgrade.\n");
  if (strcmp(version, "HTTP/1.1")) answer("400 Bad Request", "", "A WebSocket needs HTTP/1.1, and the request has an older version.\n");
  if (!header(head, "Sec-WebSocket-Version", value, sizeof value) || strcmp(value, "13"))
    answer("426 Upgrade Required", "Upgrade: websocket\r\nSec-WebSocket-Version: 13\r\n", "This server knows only version 13 of WebSocket.\n");
  if (!header(head, "Sec-WebSocket-Key", key, sizeof key) || strlen(key) != 24) answer("400 Bad Request", "", "The request has no good key.\n");
  accept_for(key, good);
  int size = snprintf(text, sizeof text, "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: %s\r\n\r\n", good);
  put(text, size);

  double pause = setting("pause", 2), every = setting("ping", 0), next = now(), pinged = next;
  FILE *lines = fopen("live.txt", "r");
  if (!lines) exit(1);
  for (;;) {
    double t = now();
    if (t >= next) {
      long at = ftell(lines);
      if (fgets(text, 1000, lines) && strchr(text, '\n')) {
        *strchr(text, '\n') = 0;
        speak(TEXT, text, strlen(text));
        next = t + pause;
      } else {                             /* the end, or half a line: look again soon */
        clearerr(lines);
        fseek(lines, at, SEEK_SET);
        next = t + 0.3;
      }
    }
    if (every > 0 && t >= pinged + every) { speak(PING, "", 0); pinged = t; }
    double wait = next;
    if (every > 0 && pinged + every < wait) wait = pinged + every;
    wait -= now();
    if (more(wait > 0 ? wait : 0) < 0) exit(0);
    int kind;
    size_t length;
    while ((kind = take_frame(&in, text, &length))) {
      if (kind == PING) speak(PONG, text, length);
      else if (kind == CLOSE) { speak(CLOSE, text, length); exit(0); }
      else if (kind == TEXT && length <= 200) {
        char line[256];
        for (char *c = text; *c; c++) if ((unsigned char)*c < 32) *c = ' ';
        int out = open("live.txt", O_WRONLY | O_APPEND), n = snprintf(line, sizeof line, "A visitor says: %s\n", text);
        if (out >= 0) { if (write(out, line, n) < 0) exit(1); close(out); }
      } else if (kind != PONG) exit(0);
    }
  }
}

int main(int count, char **word) {
  if (count != 3 || chdir(word[2])) { fprintf(stderr, "lab-live PORT FOLDER\n"); return 2; }
  int door = socket(AF_INET, SOCK_STREAM, 0), on = 1;
  struct sockaddr_in here = {.sin_family = AF_INET, .sin_port = htons(atoi(word[1]))};
  setsockopt(door, SOL_SOCKET, SO_REUSEADDR, &on, sizeof on);
  if (bind(door, (struct sockaddr *)&here, sizeof here) || listen(door, 16)) { perror("lab-live"); return 1; }
  if (daemon(1, 0)) return 1;
  signal(SIGCHLD, SIG_IGN);
  for (;;) {
    fd = accept(door, NULL, NULL);
    if (fd < 0) continue;
    if (fork() == 0) { close(door); serve(); }
    close(fd);
  }
}
