// clock ADDRESS PORT: tells the time to everybody who sends it a UDP message, for the server of the project at the end of Part 7.
// SPDX-License-Identifier: MIT
// One process with one loop. socat with fork, which other labs use, loses an answer now and then when several questions come at once, and
// this project counts whether every visitor gets one.
#include <arpa/inet.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/socket.h>
#include <time.h>

int main(int argc, char **argv) {
  struct sockaddr_in me = {.sin_family = AF_INET}, who;
  char text[512];
  if (argc != 3 || !inet_aton(argv[1], &me.sin_addr)) { fprintf(stderr, "Usage: clock ADDRESS PORT\n"); return 1; }
  me.sin_port = htons(atoi(argv[2]));
  int s = socket(AF_INET, SOCK_DGRAM, 0);
  if (s < 0 || bind(s, (struct sockaddr *)&me, sizeof me) < 0) { perror("clock"); return 1; }
  for (;;) {
    socklen_t length = sizeof who;
    if (recvfrom(s, text, sizeof text, 0, (struct sockaddr *)&who, &length) < 0) continue;
    time_t now = time(NULL);
    size_t n = strftime(text, sizeof text, "%H:%M:%S\n", localtime(&now));
    sendto(s, text, n, 0, (struct sockaddr *)&who, length);
  }
}
