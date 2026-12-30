// old-device ADDRESS PORT TEXT: sends one short UDP message four times a second, for the device in the project at the end of Part 7.
// SPDX-License-Identifier: MIT
// One process that sleeps. A loop in the shell starts a new process for each wait, and that leaves a slow guest little time for anything else.
// The rate is fixed, and no option changes it.
#include <arpa/inet.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <unistd.h>

int main(int argc, char **argv) {
  struct sockaddr_in to = {.sin_family = AF_INET};
  char text[64];
  if (argc != 4 || !inet_aton(argv[1], &to.sin_addr)) { fprintf(stderr, "Usage: old-device ADDRESS PORT TEXT\n"); return 1; }
  to.sin_port = htons(atoi(argv[2]));
  int s = socket(AF_INET, SOCK_DGRAM, 0), n = snprintf(text, sizeof text, "%s\n", argv[3]);
  if (s < 0 || n >= (int)sizeof text) { perror("old-device"); return 1; }
  for (;; usleep(250000)) sendto(s, text, n, 0, (struct sockaddr *)&to, sizeof to);
}
