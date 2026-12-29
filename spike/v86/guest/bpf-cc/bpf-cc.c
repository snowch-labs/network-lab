// bpf-cc: a small compiler that makes BPF programs from a small part of C, for the project at the end of Part 7.
// SPDX-License-Identifier: MIT
//
//   bpf-cc -o /srv/count.o /srv/count.c
//
// Clang is what people use for this (clang -target bpf -O2 -g). It does not fit into the machine of this course. bpf-cc reads the same source, and
// what it makes is an object file like clang's: a section for each program, the maps in .maps with their types in .BTF, and in .BTF.ext the line of
// the source for each instruction, which the kernel's verifier prints. So a program that bpf-cc takes also compiles with clang.
//
// What it knows: whole numbers, pointers, arrays, structs, unions and bit fields (to read), if, else, for, while, do, break, continue, return, every operator
// but the comma, casts, sizeof, maps with __uint and __type, #define NAME VALUE, #include "FILE", and the helpers in the list below. It has the common names of
// <linux/...> and <bpf/...> in itself (headers.h), so it only passes over an #include <FILE>. It says so when it meets something else.
//
// Every variable has its place on the stack, and an expression is worked out in r0. The kernel's verifier keeps track of pointers on the stack, so
// nothing here has to be clever about registers.
#include <errno.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static const char headers[] =
#include "headers.inc"
;

typedef int64_t i64;
static void *grow(size_t n) { void *p = calloc(1, n ? n : 1); if (!p) { fprintf(stderr, "bpf-cc: no memory left\n"); exit(1); } return p; }
#define NEW(T) ((T *)grow(sizeof(T)))

// ---- Messages. In the form of tcc: FILE:LINE: error: WHAT
static const char *file_now = "";
static int line_now;
static void fail_at(const char *file, int line, const char *what, ...) {
  va_list ap; va_start(ap, what);
  fprintf(stderr, "%s:%d: error: ", file, line); vfprintf(stderr, what, ap); fputc('\n', stderr);
  va_end(ap); exit(1);
}

// ---- Words of the source
enum { T_END, T_NAME, T_NUMBER, T_STRING, T_SIGN };
typedef struct Token { int kind, line; const char *text, *file; i64 value; int wide, uns; struct Token *next; } Token;
typedef struct Define { const char *name; Token *body; int busy; struct Define *next; } Define;
static Define *defines;
static const char *source_file; static char **source_lines; static int source_count;

static char *copy(const char *s, size_t n) { char *p = grow(n + 1); memcpy(p, s, n); return p; }
static int letter(int c) { return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_'; }
static int digit(int c) { return c >= '0' && c <= '9'; }

static char *read_file(const char *path, const char *from, int line) {
  FILE *f = fopen(path, "rb"); size_t n = 0, room = 4096; char *text = grow(room);
  if (!f) { if (from) fail_at(from, line, "cannot open '%s': %s", path, strerror(errno)); fprintf(stderr, "bpf-cc: cannot open '%s': %s\n", path, strerror(errno)); exit(1); }
  for (size_t got; (got = fread(text + n, 1, room - n - 1, f)) > 0;) { n += got; if (n + 1 == room) { char *more = grow(room * 2); memcpy(more, text, n); text = more; room *= 2; } }
  if (ferror(f)) { fprintf(stderr, "bpf-cc: cannot read '%s'\n", path); exit(1); }
  fclose(f); text[n] = 0; return text;
}

static int escape(const char **p) {
  int c = *(*p)++;
  if (c != '\\') return c;
  c = *(*p)++;
  return c == 'n' ? '\n' : c == 't' ? '\t' : c == 'r' ? '\r' : c == '0' ? 0 : c;
}

static Token **words(const char *path, const char *p, Token **tail, int depth);
// A line that begins with #.
static const char *directive(const char *path, const char *p, int line, Token ***tail, int depth) {
  const char *end = p + strcspn(p, "\n"), *name = p + 1 + strspn(p + 1, " \t"); size_t n = 0;
  while (letter(name[n])) n++;
  const char *rest = name + n + strspn(name + n, " \t");
  if (n == 7 && !strncmp(name, "include", 7)) {
    if (*rest == '<') return end;                 // headers.h has what is needed of it
    const char *stop = *rest == '"' ? strchr(rest + 1, '"') : NULL, *slash = strrchr(path, '/');
    if (!stop || stop > end) fail_at(path, line, "#include needs a file name in \"\" or <>");
    if (depth > 8) fail_at(path, line, "too many files include each other");
    char *inner = copy(rest + 1, stop - rest - 1), *full = grow(strlen(path) + strlen(inner) + 2);
    if (*inner != '/' && slash) memcpy(full, path, slash - path + 1);
    strcat(full, inner);
    *tail = words(full, read_file(full, path, line), *tail, depth + 1);
    return end;
  }
  if (n == 6 && !strncmp(name, "define", 6)) {
    size_t m = 0; while (letter(rest[m]) || digit(rest[m])) m++;
    if (!m) fail_at(path, line, "#define needs a name");
    if (rest[m] == '(') fail_at(path, line, "bpf-cc does not know #define with parentheses");
    Define *d = NEW(Define); d->name = copy(rest, m); d->next = defines;
    char *body = copy(rest + m, end - rest - m); Token **t = words(path, body, &d->body, depth); *t = NULL;
    for (Token *b = d->body; b; b = b->next) b->line = line;
    defines = d; return end;
  }
  if (n == 6 && !strncmp(name, "pragma", 6)) return end;
  fail_at(path, line, "bpf-cc does not know #%.*s", (int)n, name);
  return end;
}

static Token **words(const char *path, const char *p, Token **tail, int depth) {
  static const char *signs[] = {"<<=", ">>=", "...", "->", "++", "--", "<<", ">>", "<=", ">=", "==", "!=", "&&", "||", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", NULL};
  int line = 1, fresh = 1;
  while (*p) {
    if (*p == '\n') { line++; p++; fresh = 1; continue; }
    if (*p == ' ' || *p == '\t' || *p == '\r') { p++; continue; }
    if (*p == '\\' && p[1] == '\n') { line++; p += 2; continue; }
    if (p[0] == '/' && p[1] == '/') { p += strcspn(p, "\n"); continue; }
    if (p[0] == '/' && p[1] == '*') {
      const char *stop = strstr(p + 2, "*/"); if (!stop) fail_at(path, line, "this comment has no end: */ is missing");
      for (; p < stop + 2; p++) if (*p == '\n') line++;
      continue;
    }
    if (*p == '#' && fresh) { p = directive(path, p, line, &tail, depth); continue; }
    fresh = 0;
    Token *t = NEW(Token); t->line = line; t->file = path; const char *from = p;
    if (letter(*p)) { while (letter(*p) || digit(*p)) p++; t->kind = T_NAME; }
    else if (digit(*p)) {
      char *stop; errno = 0; uint64_t v = strtoull(p, &stop, 0); if (errno) fail_at(path, line, "this number is too large");
      int hex = p[0] == '0', longs = 0; p = stop; t->kind = T_NUMBER; t->value = (i64)v;
      for (;; p++) { if (*p == 'u' || *p == 'U') t->uns = 1; else if (*p == 'l' || *p == 'L') longs = 1; else break; }
      if (letter(*p) || digit(*p) || *p == '.') fail_at(path, line, "this is not a number that bpf-cc knows: %.*s", (int)(strcspn(from, " \t\n;,)")), from);
      if (longs || v > 0xffffffffu) t->wide = 1; else if (v > 0x7fffffffu) { if (hex || t->uns) t->uns = 1; else t->wide = 1; }
      if (v >> 63) t->uns = 1;
    } else if (*p == '\'') {
      p++; t->value = escape(&p); t->kind = T_NUMBER; if (*p++ != '\'') fail_at(path, line, "one sign was expected between ' and '");
    } else if (*p == '"') {
      p++; char *s = grow(strcspn(p, "\n") + 1), *q = s;
      while (*p != '"') { if (!*p || *p == '\n') fail_at(path, line, "this text has no end: \" is missing"); *q++ = escape(&p); }
      p++; t->kind = T_STRING; t->text = s; t->value = q - s; goto add;
    } else {
      int i = 0; while (signs[i] && strncmp(p, signs[i], strlen(signs[i]))) i++;
      if (!signs[i] && !strchr("+-*/%&|^~!<>=()[]{};:,.?", *p)) fail_at(path, line, (*p & 0x80) ? "a sign that C does not know" : "a sign that C does not know: %c", *p);
      p += signs[i] ? strlen(signs[i]) : 1; t->kind = T_SIGN;
    }
    t->text = copy(from, p - from);
  add:
    *tail = t; tail = &t->next;
  }
  return tail;
}

static Token *tok;                                // the word that comes next, with every #define worked out
static void settle_words(void) {
  while (tok->kind == T_NAME) {
    Define *d = defines; while (d && strcmp(d->name, tok->text)) d = d->next;
    if (!d) return;
    if (d->busy++ > 10000) fail_at(tok->file, tok->line, "#define %s goes round in circles", d->name);
    Token *first = tok->next, **t = &first;
    for (Token *b = d->body; b; b = b->next) { Token *c = NEW(Token); *c = *b; c->line = tok->line; c->file = tok->file; *t = c; t = &c->next; }
    *t = tok->next; tok = first;
  }
}
static const char *before_file = ""; static int before_line = 1;   // where the last word was
static void next(void) { before_file = tok->file; before_line = tok->line; if (tok->kind != T_END) { tok = tok->next; settle_words(); } }
#define FAIL(...) fail_at(tok->file, tok->line, __VA_ARGS__)
static int is(const char *s) { return (tok->kind == T_SIGN || tok->kind == T_NAME) && !strcmp(tok->text, s); }
static int take(const char *s) { if (!is(s)) return 0; next(); return 1; }
static const char *seen(void) { return tok->kind == T_END ? "the end of the file" : tok->text; }
static void need(const char *s) {
  if (take(s)) return;
  // A missing ; is on the line before, so say that line.
  if (tok->line != before_line && !strcmp(tok->file, before_file)) fail_at(before_file, before_line, "'%s' expected at the end of this line", s);
  FAIL("'%s' expected (got \"%s\")", s, seen());
}
static const char *need_name(void) { if (tok->kind != T_NAME) FAIL("a name expected (got \"%s\")", seen()); const char *s = tok->text; next(); return s; }

// ---- Types
enum { K_VOID, K_INT, K_PTR, K_ARRAY, K_STRUCT };
typedef struct Type Type;
typedef struct Member { const char *name; Type *type; int at, bit, bits; struct Member *next; } Member;
struct Type { int kind, size, align, uns, len, is_union, done; const char *name; Type *base, *to; Member *members; int btf; Type *all; };
static Type t_void = {K_VOID, 1, 1, 0, 0, 0, 1, "void"}, t_char = {K_INT, 1, 1, 0, 0, 0, 1, "char"}, t_schar = {K_INT, 1, 1, 0, 0, 0, 1, "signed char"}, t_uchar = {K_INT, 1, 1, 1, 0, 0, 1, "unsigned char"},
  t_short = {K_INT, 2, 2, 0, 0, 0, 1, "short"}, t_ushort = {K_INT, 2, 2, 1, 0, 0, 1, "unsigned short"}, t_int = {K_INT, 4, 4, 0, 0, 0, 1, "int"}, t_uint = {K_INT, 4, 4, 1, 0, 0, 1, "unsigned int"},
  t_long = {K_INT, 8, 8, 0, 0, 0, 1, "long"}, t_ulong = {K_INT, 8, 8, 1, 0, 0, 1, "unsigned long"}, t_llong = {K_INT, 8, 8, 0, 0, 0, 1, "long long"}, t_ullong = {K_INT, 8, 8, 1, 0, 0, 1, "unsigned long long"};
typedef struct Named { const char *name; Type *type; struct Named *next; } Named;
static Named *typedefs, *structs;
static Type *find_type(Named *list, const char *name) { for (; list; list = list->next) if (!strcmp(list->name, name)) return list->type; return NULL; }
static void add_type(Named **list, const char *name, Type *type) { Named *n = NEW(Named); n->name = name; n->type = type; n->next = *list; *list = n; }
static Type *pointer(Type *base) { if (!base->to) { Type *t = NEW(Type); t->kind = K_PTR; t->size = t->align = 8; t->uns = t->done = 1; t->base = base; base->to = t; } return base->to; }
static Type *array(Type *base, int len) { Type *t = NEW(Type); t->kind = K_ARRAY; t->size = base->size * len; t->align = base->align; t->len = len; t->base = base; t->done = 1; return t; }
static const char *say_type(Type *t) {
  char *s = grow(128);
  if (t->kind == K_PTR) snprintf(s, 128, "%s *", say_type(t->base)); else if (t->kind == K_ARRAY) snprintf(s, 128, "%s [%d]", say_type(t->base), t->len);
  else if (t->kind == K_STRUCT) snprintf(s, 128, "%s %s", t->is_union ? "union" : "struct", t->name ? t->name : "{...}"); else snprintf(s, 128, "%s", t->name);
  return s;
}

// ---- The program as a tree
enum { N_NUM, N_VAR, N_MAP, N_MEMBER, N_DEREF, N_ADDR, N_NEG, N_INV, N_NOT, N_ADD, N_SUB, N_MUL, N_DIV, N_MOD, N_AND, N_OR, N_XOR, N_SHL, N_SHR, N_EQ, N_NE, N_LT, N_LE, N_GT, N_GE,
  N_ANDAND, N_OROR, N_COND, N_ASSIGN, N_CAST, N_CALL, N_SWAP, N_ATOMIC, N_COPY, N_ZERO, N_BLOCK, N_IF, N_LOOP, N_BREAK, N_CONTINUE, N_RETURN, N_EXPR };
typedef struct Map { const char *name; Type *type; int at, symbol; struct Map *next; } Map;
typedef struct Var { const char *name; Type *type; int at, depth; struct Var *next; } Var;
typedef struct Node { int kind, line; const char *file; Type *type; struct Node *a, *b, *c, *d, *next; i64 value; Var *var; Map *map; Member *member; int helper; } Node;
static Map *maps, **maps_end = &maps;
static Var *vars; static int depth_now, frame;

static Node *node(int kind, Type *type, Node *a, Node *b) { Node *n = NEW(Node); n->kind = kind; n->type = type; n->a = a; n->b = b; n->line = tok->line; n->file = tok->file; if (a) { n->line = a->line; n->file = a->file; } return n; }
static Node *number(i64 v, Type *type) { Node *n = node(N_NUM, type, NULL, NULL); n->value = v; return n; }
static i64 cut(i64 v, Type *t) {
  if (t->kind != K_INT || t->size == 8) return v;
  int s = 64 - 8 * t->size; return t->uns ? (i64)((uint64_t)v << s >> s) : (i64)((uint64_t)v << s) >> s;
}
static int is_num(Node *n) { return n->kind == N_NUM; }
static int counts(Type *t) { return t->kind == K_INT || t->kind == K_PTR; }
#define FAIL_N(n, ...) fail_at((n)->file, (n)->line, __VA_ARGS__)

// Whether working this out changes something, so that it must not be done twice.
static int changes(Node *n) { return n && (n->kind == N_ASSIGN || n->kind == N_COPY || n->kind == N_ATOMIC || n->kind == N_CALL || changes(n->a) || changes(n->b) || changes(n->c)); }

static Node *cast(Node *n, Type *to) {
  if (to->kind == K_VOID) { Node *c = node(N_CAST, to, n, NULL); return c; }
  if (!counts(n->type) || !counts(to)) FAIL_N(n, "%s cannot become %s", say_type(n->type), say_type(to));
  if (n->type == to) return n;
  if (is_num(n)) { Node *c = number(cut(n->value, to), to); c->line = n->line; c->file = n->file; return c; }
  return node(N_CAST, to, n, NULL);
}
static Node *decay(Node *n) {                     // an array stands for the address of its first element
  if (n->type->kind != K_ARRAY) return n;
  return node(N_ADDR, pointer(n->type->base), n, NULL);
}
static Type *promote(Type *t) { return t->size < 4 ? &t_int : t; }
static Type *both(Type *a, Type *b) { a = promote(a); b = promote(b); if (a->size != b->size) return a->size > b->size ? a : b; return a->uns ? a : b; }
static void need_whole(Node *n) { if (n->type->kind != K_INT) FAIL_N(n, "a number expected, and this is %s", say_type(n->type)); }

static Node *binary(int kind, Node *a, Node *b) {
  a = decay(a); b = decay(b);
  if (!counts(a->type)) FAIL_N(a, "a number expected, and this is %s", say_type(a->type));
  if (!counts(b->type)) FAIL_N(b, "a number expected, and this is %s", say_type(b->type));
  int pa = a->type->kind == K_PTR, pb = b->type->kind == K_PTR;
  if (kind == N_ANDAND || kind == N_OROR) return node(kind, &t_int, a, b);
  if (kind >= N_EQ && kind <= N_GE) {
    if (pa || pb) {
      if ((pa && !pb && !(is_num(b) && !b->value)) || (pb && !pa && !(is_num(a) && !a->value))) FAIL_N(a, "an address is compared with a number here. Write * before the address, for the number that is there");
      // The verifier learns whether there is an address only from == 0 and != 0, with the 0 on the right.
      if (is_num(a)) { Node *x = a; a = b; b = x; kind = kind == N_LT ? N_GT : kind == N_GT ? N_LT : kind == N_LE ? N_GE : kind == N_GE ? N_LE : kind; }
      if (is_num(b) && !b->value) kind = kind == N_GT ? N_NE : kind == N_LE ? N_EQ : kind;
      return node(kind, &t_int, a, b);
    }
    Type *t = both(a->type, b->type); a = cast(a, t); b = cast(b, t);
    if (is_num(a) && is_num(b)) {
      i64 x = a->value, y = b->value; uint64_t ux = x, uy = y;
      int r = kind == N_EQ ? x == y : kind == N_NE ? x != y : kind == N_LT ? (t->uns ? ux < uy : x < y) : kind == N_LE ? (t->uns ? ux <= uy : x <= y) : kind == N_GT ? (t->uns ? ux > uy : x > y) : (t->uns ? ux >= uy : x >= y);
      return number(r, &t_int);
    }
    return node(kind, &t_int, a, b);
  }
  if (kind == N_ADD && pb && !pa) { Node *x = a; a = b; b = x; pa = 1; pb = 0; }
  if (pa && pb && kind == N_SUB) {
    Node *n = node(N_SUB, &t_long, a, b); int size = a->type->base->size;
    if (size == 1) return n;
    n->type = &t_ulong; return node(N_DIV, &t_long, n, number(size, &t_ulong));
  }
  if (pa && !pb && (kind == N_ADD || kind == N_SUB)) {
    if (!a->type->base->done) FAIL_N(a, "the size of %s is not known", say_type(a->type->base));
    Node *n = binary(N_MUL, cast(b, &t_long), number(a->type->base->size, &t_long));
    if (is_num(n) && kind == N_SUB) { n->value = -n->value; kind = N_ADD; }
    // (p + 1) + 2 is one step, so that an address in a packet keeps a fixed place.
    if (is_num(n) && a->kind == N_ADD && is_num(a->b)) { n->value += a->b->value; return node(N_ADD, a->type, a->a, n); }
    return node(kind, a->type, a, n);
  }
  if (pa || pb) FAIL_N(a, "this operator does not work with an address");
  Type *t = kind == N_SHL || kind == N_SHR ? promote(a->type) : both(a->type, b->type);
  a = cast(a, t); b = cast(b, kind == N_SHL || kind == N_SHR ? promote(b->type) : t);
  if (is_num(b) && !b->value && (kind == N_DIV || kind == N_MOD)) FAIL_N(a, "this divides by 0");
  if (is_num(a) && is_num(b)) {
    i64 x = a->value, y = b->value, r = 0; uint64_t ux = x, uy = y;
    switch (kind) {
      case N_ADD: r = ux + uy; break; case N_SUB: r = ux - uy; break; case N_MUL: r = ux * uy; break;
      case N_DIV: r = t->uns ? (i64)(ux / uy) : y == -1 ? (i64)-ux : x / y; break; case N_MOD: r = t->uns ? (i64)(ux % uy) : y == -1 ? 0 : x % y; break;
      case N_AND: r = x & y; break; case N_OR: r = x | y; break; case N_XOR: r = x ^ y; break;
      case N_SHL: r = ux << (y & 63); break; case N_SHR: r = t->uns ? (i64)(ux >> (y & 63)) : x >> (y & 63); break;
    }
    return number(cut(r, t), t);
  }
  if ((kind == N_DIV || kind == N_MOD) && !t->uns) {
    // BPF divides only numbers without a sign. A small unsigned number that C has made an int is one too.
    int plain = (a->kind == N_CAST && a->a->type->uns && a->a->type->size < 4) && (is_num(b) ? b->value > 0 : b->kind == N_CAST && b->a->type->uns && b->a->type->size < 4);
    if (!plain) FAIL_N(a, "BPF divides only numbers without a sign. Use __u32 or __u64 here");
  }
  return node(kind, t, a, b);
}

static int is_place(Node *n) { return n->kind == N_VAR || n->kind == N_DEREF || (n->kind == N_MEMBER && is_place(n->a)); }
static Node *deref(Node *n) {
  n = decay(n);
  if (n->type->kind != K_PTR) FAIL_N(n, "an address expected, and this is %s", say_type(n->type));
  if (n->type->base->kind == K_VOID) FAIL_N(n, "void * does not say what is at this address. Give it a type first, such as __u32 *");
  if (!n->type->base->done) FAIL_N(n, "%s is not known", say_type(n->type->base));
  return node(N_DEREF, n->type->base, n, NULL);
}
static Node *fit(Node *n, Type *to, const char *what) {   // a value on its way into a variable, a parameter or the result
  n = decay(n);
  if (to->kind == K_STRUCT || n->type->kind == K_STRUCT) { if (to != n->type) FAIL_N(n, "%s is %s, and this is %s", what, say_type(to), say_type(n->type)); return n; }
  if (n->type->kind == K_VOID) FAIL_N(n, "%s needs a value, and this has none", what);
  if (to->kind == K_PTR && n->type->kind == K_INT && !(is_num(n) && !n->value)) FAIL_N(n, "%s is an address (%s), and this is a number. Is a & missing?", what, say_type(to));
  if (to->kind == K_INT && n->type->kind == K_PTR) FAIL_N(n, "%s is a number (%s), and this is an address. Is a * missing?", what, say_type(to));
  if (to->kind == K_PTR && n->type != to && to->base->kind != K_VOID && n->type->base->kind != K_VOID && n->type->kind == K_PTR
      && !(to->base->kind == K_INT && n->type->base->kind == K_INT && to->base->size == n->type->base->size)) FAIL_N(n, "%s is %s, and this is %s", what, say_type(to), say_type(n->type));
  return cast(n, to);
}
static void once(Node *n) { if (changes(n)) FAIL_N(n, "bpf-cc cannot change a place that is itself worked out with ++, --, = or a function. Use two lines"); }
static Node *assign(Node *a, Node *b) {
  if (!is_place(a)) FAIL_N(a, "nothing can be stored here. Is one = meant to be ==?");
  if (a->kind == N_MEMBER && a->member->bits) FAIL_N(a, "bpf-cc only reads %s, and cannot write it", a->member->name);
  if (a->type->kind == K_ARRAY) FAIL_N(a, "a whole array cannot be stored at once. Use __builtin_memcpy");
  b = fit(b, a->type, "the left side");
  return node(a->type->kind == K_STRUCT ? N_COPY : N_ASSIGN, a->type, a, b);
}

// ---- Reading declarations
static Node *expression(void), *assignment(void);
static i64 constant(void) { Node *n = assignment(); if (!is_num(n)) FAIL_N(n, "a fixed number expected"); return n->value; }

static int starts_type(void) {
  static const char *names[] = {"void", "char", "short", "int", "long", "unsigned", "signed", "struct", "union", "enum", "const", "volatile", "static", "typedef", "__always_inline", NULL};
  if (tok->kind != T_NAME) return 0;
  for (int i = 0; names[i]; i++) if (!strcmp(names[i], tok->text)) return 1;
  for (Var *v = vars; v; v = v->next) if (!strcmp(v->name, tok->text)) return 0;
  return find_type(typedefs, tok->text) != NULL;
}
static Type *base_type(void);
static Type *declarator(Type *t, const char **name) {
  while (take("*")) { while (take("const") || take("volatile")); t = pointer(t); }
  *name = NULL;
  if (is("(")) FAIL("bpf-cc does not know a pointer to an array or to a function");
  if (tok->kind == T_NAME && strcmp(tok->text, "SEC")) *name = need_name();
  int len[4], n = 0;
  while (take("[")) { if (n == 4) FAIL("too many []"); if (is("]")) len[n++] = -1; else { i64 v = constant(); if (v < 0 || v > 65536) FAIL("this is not a length for an array"); len[n++] = v; } need("]"); }
  while (n--) t = array(t, len[n]);
  return t;
}
static void read_members(Type *t) {
  Member **tail = &t->members; int bit_at = -1, bit = 0; Type *unit = NULL;
  while (!take("}")) {
    if (tok->kind == T_END) FAIL("'}' expected (got \"the end of the file\")");
    if (is("__uint") || is("__type")) {           // the two macros of a map: int (*NAME)[VALUE] and TYPE *NAME
      int whole = is("__uint"); next(); need("(");
      Member *m = NEW(Member); m->name = need_name(); need(",");
      if (whole) m->type = pointer(array(&t_int, (int)constant()));
      else { const char *none; Type *of = base_type(); m->type = pointer(declarator(of, &none)); }
      need(")"); need(";");
      m->at = t->size; t->size += 8; t->align = 8; *tail = m; tail = &m->next; continue;
    }
    if (!starts_type()) FAIL("a type expected (got \"%s\")", seen());
    Type *base = base_type();
    do {
      Member *m = NEW(Member); m->type = declarator(base, &m->name);
      if (!m->type->done || m->type->kind == K_VOID) FAIL("the size of %s is not known", say_type(m->type));
      if (take(":")) {
        m->bits = (int)constant(); int room = 8 * m->type->size;
        if (m->type->kind != K_INT || m->bits < 1 || m->bits > room) FAIL("this is not a length for a bit field");
        if (bit_at < 0 || unit->size != m->type->size || bit + m->bits > room) { t->size = (t->size + m->type->align - 1) / m->type->align * m->type->align; bit_at = t->size; bit = 0; unit = m->type; t->size += unit->size; }
        m->at = bit_at; m->bit = bit; bit += m->bits;
      } else {
        bit_at = -1; int at = t->is_union ? 0 : (t->size + m->type->align - 1) / m->type->align * m->type->align;
        m->at = at; if (at + m->type->size > t->size) t->size = at + m->type->size;
      }
      if (m->type->align > t->align) t->align = m->type->align;
      *tail = m; tail = &m->next;
    } while (take(","));
    need(";");
  }
  t->size = (t->size + t->align - 1) / t->align * t->align; t->done = 1;
}
static Type *base_type(void) {
  Type *t = NULL; int uns = 0, sig = 0, longs = 0, shorts = 0, chars = 0, any = 0;
  for (;; next()) {
    if (is("const") || is("volatile") || is("static") || is("__always_inline")) continue;
    if (tok->kind != T_NAME || t) break;
    if (is("unsigned")) uns = any = 1; else if (is("signed")) sig = any = 1; else if (is("long")) { longs++; any = 1; } else if (is("short")) shorts = any = 1;
    else if (is("char")) chars = any = 1; else if (is("int")) any = 1; else if (any) break;
    else if (is("void")) t = &t_void;
    else if (is("enum")) { next(); if (tok->kind == T_NAME) next(); if (is("{")) FAIL("bpf-cc does not know a new enum. Use #define"); return &t_uint; }
    else if (is("struct") || is("union")) {
      int is_union = is("union"); next(); const char *name = NULL;
      if (tok->kind == T_NAME) name = need_name();
      if (name && !(t = find_type(structs, name))) { t = NEW(Type); t->kind = K_STRUCT; t->align = 1; t->name = name; t->is_union = is_union; add_type(&structs, name, t); }
      if (!name) { t = NEW(Type); t->kind = K_STRUCT; t->align = 1; t->is_union = is_union; }
      if (is("{")) { if (t->done) FAIL("%s is there already", say_type(t)); next(); read_members(t); }
      while (take("const") || take("volatile"));
      return t;
    } else if ((t = find_type(typedefs, tok->text))) { }
    else break;
  }
  if (t) return t;
  if (!any) FAIL("a type expected (got \"%s\")", seen());
  if (chars) return uns ? &t_uchar : sig ? &t_schar : &t_char;
  if (shorts) return uns ? &t_ushort : &t_short;
  if (longs) return longs > 1 ? (uns ? &t_ullong : &t_llong) : uns ? &t_ulong : &t_long;
  return uns ? &t_uint : &t_int;
}

// ---- Reading expressions
typedef struct { const char *name; int id, args; Type *result; const char *kinds; } Helper;   // kinds: m a map, p an address, n a number
static Helper helpers[] = {
  {"bpf_map_lookup_elem", 1, 2, NULL, "mp"}, {"bpf_map_update_elem", 2, 4, &t_long, "mppn"}, {"bpf_map_delete_elem", 3, 2, &t_long, "mp"},
  {"bpf_ktime_get_ns", 5, 0, &t_ullong, ""}, {"bpf_get_prandom_u32", 7, 0, &t_uint, ""}, {"bpf_get_smp_processor_id", 8, 0, &t_uint, ""},
  {"bpf_skb_load_bytes", 26, 4, &t_long, "pnpn"}, {NULL, 0, 0, NULL, NULL}};
static Node *new_var(const char *name, Type *type) {
  Var *v = NEW(Var); v->name = name; v->type = type; v->depth = depth_now; v->next = vars; vars = v;
  int align = type->size >= 8 || type->kind == K_INT ? 8 : type->align;  // the verifier follows an address or a number on the stack only at such a place
  frame = (frame + type->size + align - 1) / align * align; v->at = -frame;
  Node *n = node(N_VAR, type, NULL, NULL); n->var = v; return n;
}
static Node *call(const char *name, int line, const char *file) {
  Node *args[6]; int n = 0;
  if (!is(")")) do { if (n == 6) FAIL("too many arguments"); args[n++] = decay(assignment()); } while (take(","));
  need(")");
  static const struct { const char *name; int size, always; } swaps[] = {{"bpf_htons", 2}, {"bpf_ntohs", 2}, {"bpf_htonl", 4}, {"bpf_ntohl", 4}, {"__bpf_htons", 2}, {"__bpf_ntohs", 2}, {"__bpf_htonl", 4}, {"__bpf_ntohl", 4},
    {"bpf_cpu_to_be64", 8}, {"bpf_be64_to_cpu", 8}, {"__builtin_bswap16", 2}, {"__builtin_bswap32", 4}, {"__builtin_bswap64", 8}, {NULL, 0}};
  for (int i = 0; swaps[i].name; i++) if (!strcmp(name, swaps[i].name)) {
    if (n != 1) fail_at(file, line, "%s needs one argument", name);
    Type *t = swaps[i].size == 2 ? &t_ushort : swaps[i].size == 4 ? &t_uint : &t_ullong; Node *a = args[0]; need_whole(a); a = cast(a, t);
    if (is_num(a)) { uint64_t v = a->value, r = 0; for (int k = 0; k < t->size; k++) r = r << 8 | (v >> 8 * k & 255); return number((i64)r, t); }
    return node(N_SWAP, t, a, NULL);
  }
  if (!strcmp(name, "__sync_fetch_and_add")) {
    if (n != 2 || args[0]->type->kind != K_PTR || args[0]->type->base->kind != K_INT || args[0]->type->base->size < 4) fail_at(file, line, "%s needs the address of a __u32 or a __u64, and a number", name);
    return node(N_ATOMIC, &t_void, args[0], cast(args[1], args[0]->type->base));
  }
  if (!strcmp(name, "__builtin_memcpy") || !strcmp(name, "memcpy") || !strcmp(name, "__builtin_memset") || !strcmp(name, "memset")) {
    int set = strstr(name, "set") != NULL;
    if (n != 3 || args[0]->type->kind != K_PTR || !is_num(args[2]) || args[2]->value < 0 || args[2]->value > 256 || (set ? !is_num(args[1]) || args[1]->value : args[1]->type->kind != K_PTR))
      fail_at(file, line, set ? "bpf-cc knows memset with 0 and a fixed length only" : "%s needs two addresses and a fixed length", name);
    Node *c = node(set ? N_ZERO : N_COPY, &t_void, args[0], args[1]); c->value = args[2]->value; c->helper = 1; return c;
  }
  Helper *h = helpers; while (h->name && strcmp(h->name, name)) h++;
  if (!h->name) fail_at(file, line, "bpf-cc does not know the function %s", name);
  if (n != h->args) fail_at(file, line, "%s needs %d arguments, and here it gets %d", name, h->args, n);
  Node *c = node(N_CALL, h->result ? h->result : pointer(&t_void), NULL, NULL), **tail = &c->a; c->helper = h->id; c->line = line; c->file = file;
  Map *map = NULL;
  for (int i = 0; i < n; i++) {
    char what[64], kind = h->kinds[i]; snprintf(what, sizeof what, "argument %d of %s", i + 1, name);
    if (kind == 'm') { if (args[i]->kind != N_ADDR || args[i]->a->kind != N_MAP) FAIL_N(args[i], "%s is the address of a map, such as &%s", what, maps ? maps->name : "packets"); map = args[i]->a->map; }
    if (kind == 'p') {
      if (args[i]->type->kind != K_PTR) FAIL_N(args[i], "%s is an address, and this is a number. Is a & missing?", what);
      if (args[i]->kind == N_ADDR && args[i]->a->kind == N_MAP) FAIL_N(args[i], "%s is not a map", what);
      // The size of what a map takes, which the verifier would call an invalid read from the stack.
      if (map) for (Member *m = map->type->members; m; m = m->next) if (!strcmp(m->name, i == 1 ? "key" : "value")) {
        Type *has = args[i]->type->base, *wants = m->type->base;
        if (has->kind != K_VOID && has->done && has->size != wants->size && has->size < wants->size && args[i]->kind == N_ADDR) FAIL_N(args[i], "%s is too small: the %s of the map is %s, and this is %s", what, m->name, say_type(wants), say_type(has));
      }
    }
    if (kind == 'n') { need_whole(args[i]); args[i] = cast(args[i], &t_ulong); }
    // The arguments stand in a list of their own, because a tree can be used twice.
    Node *box = node(N_EXPR, args[i]->type, args[i], NULL); *tail = box; tail = &box->next;
  }
  return c;
}
static Node *primary(void) {
  if (take("(")) { Node *n = expression(); need(")"); return n; }
  if (tok->kind == T_NUMBER) { Node *n = number(tok->value, tok->wide ? (tok->uns ? &t_ulong : &t_long) : tok->uns ? &t_uint : &t_int); next(); return n; }
  if (tok->kind == T_STRING) FAIL("bpf-cc does not know a text here");
  if (tok->kind != T_NAME) FAIL("a value expected (got \"%s\")", seen());
  Token *at = tok; const char *name = need_name();
  if (take("(")) return call(name, at->line, at->file);
  for (Var *v = vars; v; v = v->next) if (!strcmp(v->name, name)) { Node *n = node(N_VAR, v->type, NULL, NULL); n->var = v; n->line = at->line; n->file = at->file; return n; }
  for (Map *m = maps; m; m = m->next) if (!strcmp(m->name, name)) { Node *n = node(N_MAP, m->type, NULL, NULL); n->map = m; n->line = at->line; n->file = at->file; return n; }
  fail_at(at->file, at->line, "'%s' undeclared", name); return NULL;
}
static Node *member(Node *n, const char *name) {
  if (n->type->kind != K_STRUCT) FAIL_N(n, "only a struct has parts with a name, and this is %s", say_type(n->type));
  if (!n->type->done) FAIL_N(n, "%s is not known", say_type(n->type));
  for (Member *m = n->type->members; m; m = m->next) {
    if (m->name && !strcmp(m->name, name)) { Node *r = node(N_MEMBER, m->type, n, NULL); r->member = m; return r; }
    if (!m->name && m->type->kind == K_STRUCT) for (Member *i = m->type->members; i; i = i->next) if (i->name && !strcmp(i->name, name)) { Node *r = node(N_MEMBER, m->type, n, NULL); r->member = m; return member(r, name); }
  }
  FAIL_N(n, "%s has no part with the name %s", say_type(n->type), name); return NULL;
}
static Node *unary(void);
static Node *postfix(void) {
  Node *n = primary();
  for (;;) {
    if (take("[")) { Node *i = expression(); need("]"); n = deref(binary(N_ADD, n, i)); }
    else if (take(".")) { if (n->type->kind == K_PTR) FAIL("this is an address, so write -> in place of ."); n = member(n, need_name()); }
    else if (take("->")) { if (n->type->kind == K_STRUCT) FAIL("this is no address, so write . in place of ->"); n = member(deref(n), need_name()); }
    else if (is("++") || is("--")) { int k = is("++") ? N_ADD : N_SUB; Type *t = n->type; next(); once(n); n = cast(binary(k == N_ADD ? N_SUB : N_ADD, assign(n, binary(k, n, number(1, &t_int))), number(1, &t_int)), t); }
    else return n;
  }
}
static Node *unary(void) {
  Token *at = tok;
  if (take("++")) { Node *n = unary(); once(n); return assign(n, binary(N_ADD, n, number(1, &t_int))); }
  if (take("--")) { Node *n = unary(); once(n); return assign(n, binary(N_SUB, n, number(1, &t_int))); }
  if (take("*")) return deref(unary());
  if (take("&")) {
    Node *n = unary();
    if (n->kind == N_MAP) return node(N_ADDR, pointer(&t_void), n, NULL);
    if (!is_place(n)) FAIL_N(n, "this has no address");
    if (n->kind == N_MEMBER && n->member->bits) FAIL_N(n, "a bit field has no address");
    return node(N_ADDR, pointer(n->type), n, NULL);
  }
  if (take("+")) { Node *n = unary(); need_whole(n); return cast(n, promote(n->type)); }
  if (take("-")) { Node *n = unary(); need_whole(n); return binary(N_SUB, number(0, promote(n->type)), n); }
  if (take("~")) { Node *n = unary(); need_whole(n); return binary(N_XOR, n, number(-1, &t_int)); }
  if (take("!")) { Node *n = decay(unary()); if (!counts(n->type)) FAIL_N(n, "a number expected"); if (is_num(n)) return number(!n->value, &t_int); return node(N_NOT, &t_int, n, NULL); }
  if (take("sizeof")) {
    Type *t = NULL;
    if (is("(")) { Token *back = tok; next(); if (starts_type()) { const char *none; t = base_type(); t = declarator(t, &none); need(")"); } else tok = back; }
    if (!t) t = unary()->type;
    if (!t->done) FAIL("the size of %s is not known", say_type(t));
    return number(t->size, &t_ulong);
  }
  if (is("(")) {
    next();
    if (starts_type()) { const char *none; Type *t = base_type(); t = declarator(t, &none); need(")"); if (is("{")) FAIL("bpf-cc does not know a struct that is made inside an expression"); return cast(decay(unary()), t); }
    tok = at;
  }
  return postfix();
}
static const struct { const char *sign; int kind, level; } operators[] = {{"*", N_MUL, 10}, {"/", N_DIV, 10}, {"%", N_MOD, 10}, {"+", N_ADD, 9}, {"-", N_SUB, 9}, {"<<", N_SHL, 8}, {">>", N_SHR, 8}, {"<", N_LT, 7}, {"<=", N_LE, 7}, {">", N_GT, 7}, {">=", N_GE, 7},
  {"==", N_EQ, 6}, {"!=", N_NE, 6}, {"&", N_AND, 5}, {"^", N_XOR, 4}, {"|", N_OR, 3}, {"&&", N_ANDAND, 2}, {"||", N_OROR, 1}, {NULL, 0, 0}};
static Node *climb(int level) {
  Node *n = unary();
  for (;;) {
    int i = 0; while (operators[i].sign && !is(operators[i].sign)) i++;
    if (!operators[i].sign || operators[i].level < level) return n;
    next(); n = binary(operators[i].kind, n, climb(operators[i].level + 1));
  }
}
static Node *assignment(void) {
  static const struct { const char *sign; int kind; } more[] = {{"+=", N_ADD}, {"-=", N_SUB}, {"*=", N_MUL}, {"/=", N_DIV}, {"%=", N_MOD}, {"&=", N_AND}, {"|=", N_OR}, {"^=", N_XOR}, {"<<=", N_SHL}, {">>=", N_SHR}, {NULL, 0}};
  Node *n = climb(1);
  if (take("?")) {
    Node *a = decay(expression()); need(":"); Node *b = decay(assignment()), *c = node(N_COND, NULL, a, b); Node *test = decay(n);
    if (!counts(test->type) || !counts(a->type) || !counts(b->type)) FAIL_N(n, "a number expected on each side of :");
    Type *t = a->type->kind == K_PTR ? a->type : b->type->kind == K_PTR ? b->type : both(a->type, b->type);
    c->type = t; c->a = test; c->b = fit(a, t, "this side"); c->c = fit(b, t, "this side"); return c;
  }
  if (take("=")) { Node *r = assign(n, assignment()); if (r->kind == N_ASSIGN) r->value = 1; return r; }   // 1: a plain =, for test()
  for (int i = 0; more[i].sign; i++) if (take(more[i].sign)) { once(n); Node *b = assignment(); Node *sum = binary(more[i].kind, n, b); return assign(n, sum->type->kind == K_INT && n->type->kind == K_INT ? cast(sum, n->type) : sum); }
  return n;
}
static Node *expression(void) { Node *n = assignment(); if (is(",")) FAIL("bpf-cc does not know a comma here"); return n; }

// ---- Reading statements
static Type *result_type;
static Node *test(void) {
  need("("); int twice = is("("); Node *n = expression(); need(")");
  if (n->kind == N_ASSIGN && n->value && !twice) FAIL_N(n, "= stores a value here. To compare, write ==");
  n = decay(n); if (!counts(n->type)) FAIL_N(n, "a number expected, and this is %s", say_type(n->type)); return n; }
static Node *statement(void);
static Node *block(void) {
  Node *b = node(N_BLOCK, &t_void, NULL, NULL), **tail = &b->a; Var *outer = vars; depth_now++;
  while (!take("}")) {
    if (tok->kind == T_END) FAIL("'}' expected (got \"the end of the file\")");
    if (starts_type() && !(tok->next->kind == T_SIGN && !strcmp(tok->next->text, "("))) {
      if (is("static")) FAIL("bpf-cc does not know static here. A number that stays belongs in a map");
      Type *base = base_type();
      if (take(";")) continue;
      do {
        const char *name; int line = tok->line; const char *file = tok->file; Type *t = declarator(base, &name);
        if (!name) FAIL("a name expected (got \"%s\")", seen());
        if (!t->done || t->kind == K_VOID || (t->kind == K_ARRAY && t->len < 0)) fail_at(file, line, "the size of %s is not known", name);
        for (Var *v = vars; v && v->depth == depth_now; v = v->next) if (!strcmp(v->name, name)) fail_at(file, line, "%s is there already", name);
        Node *begin = NULL, *v;
        if (take("=")) {
          if (take("{")) {                        // {} or {A, B}: the rest is 0
            v = new_var(name, t); Node *z = node(N_ZERO, &t_void, node(N_ADDR, pointer(t), v, NULL), NULL); z->value = t->size; z->line = line; z->file = file;
            Node *s = node(N_EXPR, &t_void, z, NULL); *tail = s; tail = &s->next; Member *m = t->members; int i = 0;
            while (!take("}")) {
              if (take(".")) { Node *place = member(v, need_name()); need("="); m = place->member; s = node(N_EXPR, &t_void, assign(place, assignment()), NULL); }
              else if (t->kind == K_STRUCT) { if (!m) FAIL("too many values for %s", say_type(t)); Node *place = node(N_MEMBER, m->type, v, NULL); place->member = m; s = node(N_EXPR, &t_void, assign(place, assignment()), NULL); }
              else if (t->kind == K_ARRAY) { if (i >= t->len) FAIL("too many values for %s", name); s = node(N_EXPR, &t_void, assign(deref(binary(N_ADD, v, number(i, &t_int))), assignment()), NULL); }
              else s = node(N_EXPR, &t_void, assign(v, assignment()), NULL);
              i++; *tail = s; tail = &s->next;
              if (m) m = m->next;
              if (!is("}")) need(",");
            }
            continue;
          }
          begin = assignment();
        }
        v = new_var(name, t); v->line = line; v->file = file;
        if (begin) { Node *s = node(N_EXPR, &t_void, assign(v, begin), NULL); s->line = line; s->file = file; *tail = s; tail = &s->next; }
      } while (take(","));
      need(";"); continue;
    }
    Node *s = statement(); if (s) { *tail = s; tail = &s->next; }
  }
  depth_now--; vars = outer; return b;
}
static int loops;
static Node *statement(void) {
  int line = tok->line; const char *file = tok->file; Node *s;
  if (take(";")) return NULL;
  if (take("{")) return block();
  if (take("if")) { s = node(N_IF, &t_void, NULL, NULL); s->a = test(); s->b = statement(); if (take("else")) s->c = statement(); }
  else if (take("while")) { s = node(N_LOOP, &t_void, NULL, NULL); s->a = test(); loops++; s->b = statement(); loops--; }
  else if (take("do")) { s = node(N_LOOP, &t_void, NULL, NULL); s->value = 1; loops++; s->b = statement(); loops--; need("while"); s->a = test(); need(";"); }
  else if (take("for")) {
    Node *all = node(N_BLOCK, &t_void, NULL, NULL); s = node(N_LOOP, &t_void, NULL, NULL); Var *outer = vars; depth_now++; need("(");
    if (starts_type()) { const char *name; Type *t = declarator(base_type(), &name); if (!name) FAIL("a name expected (got \"%s\")", seen()); need("="); Node *b = assignment(); all->a = node(N_EXPR, &t_void, assign(new_var(name, t), b), NULL); need(";"); }
    else if (!take(";")) { all->a = node(N_EXPR, &t_void, expression(), NULL); need(";"); }
    if (!is(";")) s->a = expression();
    need(";"); if (!is(")")) s->c = expression();
    need(")"); loops++; s->b = statement(); loops--; depth_now--; vars = outer;
    s->line = line; s->file = file; if (all->a) all->a->next = s; else all->a = s; return all;
  } else if (is("break") || is("continue")) { if (!loops) FAIL("%s stands outside a loop", tok->text); s = node(is("break") ? N_BREAK : N_CONTINUE, &t_void, NULL, NULL); next(); need(";"); }
  else if (take("return")) { s = node(N_RETURN, &t_void, NULL, NULL); if (is(";")) FAIL("return needs a value here, such as XDP_PASS"); s->a = fit(expression(), result_type, "the result"); need(";"); }
  else if (is("switch") || is("goto") || is("case") || is("asm")) FAIL("bpf-cc does not know %s", tok->text);
  else if (is("else")) FAIL("there is no if for this else");
  else { s = node(N_EXPR, &t_void, NULL, NULL); s->a = expression(); need(";"); }
  s->line = line; s->file = file; return s;
}

// ---- Making instructions
typedef struct { uint8_t op, regs; int16_t off; int32_t imm; } Ins;
typedef struct { int ins, label; } Jump; typedef struct { int ins, line; const char *file; } Mark; typedef struct { int ins; Map *map; } Use;
#define MOST 4096
typedef struct Program { const char *name, *section; Type *context; Ins code[MOST]; Mark marks[MOST]; Use uses[256]; int count, marked, used, symbol, line, btf, at; struct Program *next; } Program;
static Program *programs, **programs_end = &programs, *P;
static Jump jumps[MOST]; static int jump_count, label_at[MOST], label_used[MOST], label_count, dead, temps, temps_most;
enum { ADD = 0x00, SUB = 0x10, MUL = 0x20, DIV = 0x30, OR = 0x40, AND = 0x50, LSH = 0x60, RSH = 0x70, MOD = 0x90, XOR = 0xa0, MOV = 0xb0, ARSH = 0xc0, REG = 0x08,
  JA = 0x00, JEQ = 0x10, JGT = 0x20, JGE = 0x30, JNE = 0x50, JSGT = 0x60, JSGE = 0x70, JLT = 0xa0, JLE = 0xb0, JSLT = 0xc0, JSLE = 0xd0 };
static int emit(int op, int to, int from, int off, int32_t imm) {
  if (dead) return -1;
  if (P->count >= MOST - 2) fail_at(P->marks[0].file, P->line, "the program is too long for bpf-cc");
  if (off < -32768 || off > 32767) fail_at(P->marks[0].file, line_now, "this is too far away for one instruction");
  P->code[P->count] = (Ins){op, to | from << 4, off, imm}; return P->count++;
}
static void alu(int op, int to, int from) { emit(0x07 | REG | op, to, from, 0, 0); }
static void alu_k(int op, int to, int32_t k) { emit(0x07 | op, to, 0, 0, k); }
static int width(int size) { return size == 1 ? 0x10 : size == 2 ? 0x08 : size == 4 ? 0x00 : 0x18; }
static void load(int to, int base, int off, int size) { emit(0x61 | width(size), to, base, off, 0); }
static void store(int base, int off, int from, int size) { emit(0x63 | width(size), base, from, off, 0); }
static int fits(i64 v) { return v == (int32_t)v; }
static void set(int to, i64 v) {
  if (fits(v)) return alu_k(MOV, to, (int32_t)v);
  emit(0x18, to, 0, 0, (int32_t)v); emit(0, 0, 0, 0, (int32_t)(v >> 32));
}
static int label(void) { if (label_count == MOST) fail_at(file_now, line_now, "the program is too long for bpf-cc"); label_at[label_count] = -1; label_used[label_count] = 0; return label_count++; }
static void put(int l) { if (label_used[l]) dead = 0; label_at[l] = P->count; }
static void jump(int op, int to, int from, int32_t k, int l) { int at = emit(op, to, from, 0, k); if (at < 0) return; if (jump_count == MOST) fail_at(file_now, line_now, "the program is too long for bpf-cc"); label_used[l] = 1; jumps[jump_count++] = (Jump){at, l}; if (op == 0x05) dead = 1; }
static void go(int l) { jump(0x05, 0, 0, 0, l); }
static int push(int r) { temps += 8; if (temps > temps_most) temps_most = temps; int at = -(((frame + 7) & ~7) + temps); store(10, at, r, 8); return at; }
static void pop(int r, int at) { load(r, 10, at, 8); temps -= 8; }
static void mark(Node *n) {
  if (dead || strcmp(n->file, source_file)) return;
  line_now = n->line; file_now = n->file;
  if (P->marked && P->marks[P->marked - 1].line == n->line) return;
  if (P->marked && P->marks[P->marked - 1].ins == P->count) { P->marks[P->marked - 1].line = n->line; return; }
  P->marks[P->marked++] = (Mark){P->count, n->line, n->file};
}
// After an operation in 64 bits, a smaller number has the bits that its type gives it.
static void norm(int r, Type *t) {
  if (t->kind != K_INT || t->size == 8) return;
  if (t->uns && t->size == 4) { emit(0xbc, r, r, 0, 0); return; }
  if (t->uns) { alu_k(AND, r, t->size == 1 ? 0xff : 0xffff); return; }
  alu_k(LSH, r, 64 - 8 * t->size); alu_k(ARSH, r, 64 - 8 * t->size);
}
static void value(Node *n);
typedef struct { int base, off; } Place;
static Place place(Node *n) {                     // where something is: r10 or r0, and a distance
  if (n->kind == N_VAR) return (Place){10, n->var->at};
  if (n->kind == N_MEMBER) { Place p = place(n->a); p.off += n->member->at; return p; }
  Node *a = n->a;                                 // N_DEREF
  if (a->kind == N_ADDR && a->a->kind != N_MAP) return place(a->a);
  if (a->kind == N_ADD && is_num(a->b) && a->b->value > -30000 && a->b->value < 30000) {
    if (a->a->kind == N_ADDR && a->a->a->kind != N_MAP) { Place p = place(a->a->a); p.off += (int)a->b->value; return p; }
    value(a->a); return (Place){0, (int)a->b->value};
  }
  value(a); return (Place){0, 0};
}
static int simple(Node *n) { while (n->kind == N_CAST && (n->type->size == 8 || n->a->type == n->type) && n->a->type->kind != K_VOID) n = n->a; return n->kind == N_VAR && n->type->kind != K_STRUCT && (n->type->uns || n->type->size == 8); }
static void second(Node *n) {                     // n into r1, and r0 stays
  if (is_num(n)) return set(1, n->value);
  if (simple(n)) { while (n->kind == N_CAST) n = n->a; return load(1, 10, n->var->at, n->type->size); }
  int at = push(0); value(n); alu(MOV, 1, 0); pop(0, at);
}
static void jump_if(Node *n, int sense, int l) {  // to l when n is true (sense 1) or not (sense 0). Otherwise on to the next instruction
  mark(n);
  if (is_num(n)) { if (!n->value == !sense) go(l); return; }
  if (n->kind == N_NOT) return jump_if(n->a, !sense, l);
  if (n->kind == N_ANDAND || n->kind == N_OROR) {
    if ((n->kind == N_ANDAND) == !sense) { jump_if(n->a, sense, l); jump_if(n->b, sense, l); }
    else { int skip = label(); jump_if(n->a, !sense, skip); jump_if(n->b, sense, l); put(skip); }
    return;
  }
  if (n->kind >= N_EQ && n->kind <= N_GE) {
    int kind = n->kind, uns = n->a->type->uns || n->b->type->uns;
    if (!sense) kind = kind == N_EQ ? N_NE : kind == N_NE ? N_EQ : kind == N_LT ? N_GE : kind == N_LE ? N_GT : kind == N_GT ? N_LE : N_LT;
    int op = kind == N_EQ ? JEQ : kind == N_NE ? JNE : kind == N_LT ? (uns ? JLT : JSLT) : kind == N_LE ? (uns ? JLE : JSLE) : kind == N_GT ? (uns ? JGT : JSGT) : uns ? JGE : JSGE;
    value(n->a);
    if (is_num(n->b) && fits(n->b->value)) return jump(0x05 | op, 0, 0, (int32_t)n->b->value, l);
    second(n->b); return jump(0x05 | REG | op, 0, 1, 0, l);
  }
  value(n); jump(0x05 | (sense ? JNE : JEQ), 0, 0, 0, l);
}
static void copy_bytes(int to, int to_off, int from, int from_off, int size, int align) {
  for (int at = 0; at < size;) { int step = align > 8 ? 8 : align; while (step > size - at || (at % step)) step /= 2; load(3, from, from_off + at, step); store(to, to_off + at, 3, step); at += step; }
}
static int align_of(Node *n) { Type *t = n->type; return t->kind == K_PTR && t->base->kind != K_VOID ? t->base->align : 1; }
static void value(Node *n) {                      // n into r0
  if (n->kind == N_NUM) return set(0, n->value);
  switch (n->kind) {
    case N_VAR: case N_DEREF: case N_MEMBER: {
      if (n->type->kind == K_STRUCT || n->type->kind == K_ARRAY) FAIL_N(n, "a number expected, and this is %s", say_type(n->type));
      if (n->kind == N_MEMBER && !is_place(n)) FAIL_N(n, "bpf-cc cannot take a part of this");
      Place p = place(n); load(0, p.base, p.off, n->type->size);
      if (n->kind == N_MEMBER && n->member->bits) { if (n->member->bit) alu_k(RSH, 0, n->member->bit); alu_k(AND, 0, (int32_t)((1ull << n->member->bits) - 1)); }
      else if (!n->type->uns) norm(0, n->type);
      return;
    }
    case N_MAP: FAIL_N(n, "a map stands here with & before its name, inside a function such as bpf_map_lookup_elem"); return;
    case N_ADDR:
      if (n->a->kind == N_MAP) { if (P->used == 256) FAIL_N(n, "the program is too long for bpf-cc"); int at = emit(0x18, 0, 0, 0, 0); emit(0, 0, 0, 0, 0); if (at >= 0) P->uses[P->used++] = (Use){at, n->a->map}; return; }
      { Place p = place(n->a); if (p.base) alu(MOV, 0, 10); if (p.off) alu_k(ADD, 0, p.off); } return;
    case N_CAST: value(n->a); if (n->type->kind == K_INT && n->a->type->kind != K_VOID && n->type->size < 8) {
        Type *f = n->a->type, *t = n->type;       // nothing to do when every number of the old type is one of the new type
        if (f->size < t->size ? f->uns || !t->uns : f->size == t->size && f->uns == t->uns) return;
        norm(0, t);
      } return;
    case N_ADD: case N_SUB: case N_MUL: case N_DIV: case N_MOD: case N_AND: case N_OR: case N_XOR: case N_SHL: case N_SHR: {
      static const int ops[] = {ADD, SUB, MUL, DIV, MOD, AND, OR, XOR, LSH, RSH}; int op = ops[n->kind - N_ADD]; if (op == RSH && !n->type->uns) op = ARSH;
      value(n->a); if (is_num(n->b) && fits(n->b->value)) alu_k(op, 0, (int32_t)n->b->value); else { second(n->b); alu(op, 0, 1); }
      norm(0, n->type); return;
    }
    case N_NOT: case N_ANDAND: case N_OROR: case N_EQ: case N_NE: case N_LT: case N_LE: case N_GT: case N_GE: {
      int yes = label(), end = label(); jump_if(n, 1, yes); alu_k(MOV, 0, 0); go(end); put(yes); alu_k(MOV, 0, 1); put(end); return;
    }
    case N_COND: { int no = label(), end = label(); jump_if(n->a, 0, no); value(n->b); go(end); put(no); value(n->c); put(end); return; }
    case N_ASSIGN: {
      value(n->b);
      if (n->a->kind == N_VAR || (n->a->kind == N_MEMBER && ({ Node *r = n->a; while (r->kind == N_MEMBER) r = r->a; r->kind == N_VAR; }))) { Place p = place(n->a); return store(p.base, p.off, 0, n->type->size); }
      int at = push(0); Place p = place(n->a); if (!p.base) alu(MOV, 1, 0); pop(0, at); return store(p.base ? 10 : 1, p.off, 0, n->type->size);
    }
    case N_COPY: case N_ZERO: {
      int size = n->helper || n->kind == N_ZERO ? (int)n->value : n->type->size; Node *a = n->a, *b = n->b;
      if (n->kind == N_ZERO) {
        value(a); alu(MOV, 1, 0); alu_k(MOV, 3, 0); int align = align_of(a);
        for (int at = 0; at < size;) { int step = align > 8 ? 8 : align; while (step > size - at || at % step) step /= 2; store(1, at, 3, step); at += step; }
        return;
      }
      if (n->helper) { int x = align_of(a), y = align_of(b); value(b); int at = push(0); value(a); alu(MOV, 1, 0); pop(2, at); copy_bytes(1, 0, 2, 0, size, x < y ? x : y); return; }
      { Node x = {.kind = N_ADDR, .type = pointer(n->type), .a = b, .line = n->line, .file = n->file}, y = x; y.a = a; value(&x); int at = push(0); value(&y); alu(MOV, 1, 0); pop(2, at); copy_bytes(1, 0, 2, 0, size, n->type->align); } return;
    }
    case N_SWAP: value(n->a); emit(0xdc, 0, 0, 0, 8 * n->type->size); return;
    case N_ATOMIC: { value(n->b); int at = push(0); value(n->a); alu(MOV, 1, 0); pop(0, at); emit(0xc3 | (n->a->type->base->size == 8 ? 0x18 : 0), 1, 0, 0, 0); return; }
    case N_CALL: {
      int at[6], k = 0, count = 0; for (Node *a = n->a; a; a = a->next) count++;
      for (Node *a = n->a; a; a = a->next, k++) { value(a->a); if (k < count - 1) at[k] = push(0); else alu(MOV, k + 1, 0); }
      for (k = count - 2; k >= 0; k--) pop(k + 1, at[k]);
      emit(0x85, 0, 0, 0, n->helper); norm(0, n->type); return;
    }
  }
  FAIL_N(n, "bpf-cc does not know this");
}
static int out_of, back_to;
static void make(Node *s) {
  for (; s; s = s->kind == N_BLOCK || s->kind == N_EXPR || s->kind == N_IF || s->kind == N_LOOP || s->kind == N_RETURN || s->kind == N_BREAK || s->kind == N_CONTINUE ? s->next : NULL) {
    if (s->kind != N_BLOCK) mark(s);
    if (s->kind == N_BLOCK) make(s->a);
    else if (s->kind == N_EXPR) value(s->a);
    else if (s->kind == N_RETURN) { value(s->a); emit(0x95, 0, 0, 0, 0); dead = 1; }
    else if (s->kind == N_BREAK) go(out_of);
    else if (s->kind == N_CONTINUE) go(back_to);
    else if (s->kind == N_IF) { int no = label(), end = label(); jump_if(s->a, 0, no); make(s->b); if (s->c) go(end); put(no); make(s->c); put(end); }
    else if (s->kind == N_LOOP) {
      int top = label(), was_out = out_of, was_back = back_to; out_of = label(); back_to = label(); put(top);
      if (s->a && !s->value) jump_if(s->a, 0, out_of);
      make(s->b); put(back_to); if (s->c) value(s->c);
      if (s->value) jump_if(s->a, 1, top); else go(top);
      put(out_of); out_of = was_out; back_to = was_back;
    }
  }
}

// ---- Reading the whole file
static const char *licence; static int licence_length;
static const char *section(void) { next(); need("("); if (tok->kind != T_STRING) FAIL("SEC needs a name in \"\""); const char *s = tok->text; next(); need(")"); return s; }
static void whole_file(void) {
  while (tok->kind != T_END) {
    if (take(";")) continue;
    const char *in = is("SEC") ? section() : NULL, *name; int line = tok->line; const char *file = tok->file;
    int is_typedef = is("typedef"); if (is_typedef) next();
    if (!starts_type()) FAIL("a type expected (got \"%s\")", seen());
    Type *base = base_type(); if (take(";")) continue;
    Type *t = declarator(base, &name); if (is("SEC")) in = section();
    if (!name) FAIL("a name expected (got \"%s\")", seen());
    if (is_typedef) { add_type(&typedefs, name, t); while (take(",")) { t = declarator(base, &name); add_type(&typedefs, name, t); } need(";"); continue; }
    if (take("(")) {
      if (!in) fail_at(file, line, "bpf-cc knows only programs for a hook, with SEC(\"xdp\") in front of them, and no other functions");
      for (Program *p = programs; p; p = p->next) if (!strcmp(p->section, in)) fail_at(file, line, "bpf-cc takes only one program for SEC(\"%s\")", in);
      P = NEW(Program); P->name = name; P->section = in; P->line = line; *programs_end = P; programs_end = &P->next;
      frame = temps = temps_most = 0; vars = NULL; dead = jump_count = label_count = 0; depth_now = 1; result_type = t;
      if (t->kind != K_INT) fail_at(file, line, "a program gives back a number, so it begins with int");
      const char *arg; Type *of = declarator(base_type(), &arg); if (!arg || of->kind != K_PTR) FAIL("a program has one parameter, such as struct xdp_md *packet");
      need(")"); need("{"); P->context = of; Node *param = new_var(arg, of); Node *body = block();
      P->marks[P->marked++] = (Mark){0, line, file}; store(10, param->var->at, 1, 8); make(body);
      if (!dead) fail_at(file, before_line, "%s can come to its end without a return", name);
      if (((frame + 7) & ~7) + temps_most > 512) fail_at(file, line, "the variables of %s need more than 512 bytes", name);
      for (int i = 0; i < jump_count; i++) { int far = label_at[jumps[i].label] - jumps[i].ins - 1; if (far < -32768 || far > 32767) fail_at(file, line, "a jump is too far"); P->code[jumps[i].ins].off = far; }
      continue;
    }
    if (in && !strcmp(in, "license")) { need("="); if (tok->kind != T_STRING) FAIL("the licence is a text in \"\""); licence = tok->text; licence_length = (int)tok->value + 1; next(); need(";"); continue; }
    if (in && !strcmp(in, ".maps")) {
      int has = 0; if (t->kind != K_STRUCT) fail_at(file, line, "a map is a struct with __uint and __type");
      for (Member *m = t->members; m; m = m->next) has |= strcmp(m->name, "type") ? strcmp(m->name, "key") ? strcmp(m->name, "value") ? strcmp(m->name, "max_entries") ? 0 : 8 : 4 : 2 : 1;
      if (has != 15) fail_at(file, line, "the map %s needs __uint for type and max_entries, and __type for key and value", name);
      Map *m = NEW(Map); m->name = name; m->type = t; *maps_end = m; maps_end = &m->next; need(";"); continue;
    }
    fail_at(file, line, "bpf-cc knows only maps outside a function, with SEC(\".maps\")");
  }
}

// ---- Writing the object file
typedef struct { uint8_t *data; size_t size, room; } Buffer;
static size_t add(Buffer *b, const void *data, size_t n) { if (b->size + n > b->room) { size_t room = (b->size + n) * 2 + 64; uint8_t *more = grow(room); if (b->size) memcpy(more, b->data, b->size); b->data = more; b->room = room; } if (n) memcpy(b->data + b->size, data, n); b->size += n; return b->size - n; }
static void u32(Buffer *b, uint32_t v) { add(b, &v, 4); }
static uint32_t text(Buffer *b, const char *s) { if (!s || !*s) return 0; return (uint32_t)add(b, s, strlen(s) + 1); }
static Buffer types, strings; static int type_count;
static uint32_t info(int kind, int length) { return (uint32_t)kind << 24 | (uint32_t)length; }
static int type_id(Type *t) {
  if (t->kind == K_VOID) return 0;
  if (t->btf) return t->btf;
  if (t->kind == K_INT) { u32(&types, text(&strings, t->name)); u32(&types, info(1, 0)); u32(&types, t->size); u32(&types, (t->uns ? 0 : 1) << 24 | 8 * t->size); }
  else if (t->kind == K_PTR) { int to = type_id(t->base); if (t->btf) return t->btf; u32(&types, 0); u32(&types, info(2, 0)); u32(&types, to); }
  else if (t->kind == K_ARRAY) { int of = type_id(t->base), at = type_id(&t_int); u32(&types, 0); u32(&types, info(3, 0)); u32(&types, 0); u32(&types, of); u32(&types, at); u32(&types, t->len); }
  else {
    int n = 0, i = 0, bits = 0, ids[256];
    for (Member *m = t->members; m; m = m->next) { if (n == 256) { fprintf(stderr, "bpf-cc: a struct has too many parts\n"); exit(1); } ids[n++] = type_id(m->type); bits |= m->bits; }
    u32(&types, text(&strings, t->name)); u32(&types, info(t->is_union ? 5 : 4, n) | (bits ? 1u << 31 : 0)); u32(&types, t->size);
    for (Member *m = t->members; m; m = m->next) { u32(&types, text(&strings, m->name)); u32(&types, ids[i++]); u32(&types, (bits ? (uint32_t)m->bits << 24 : 0) | (uint32_t)(8 * m->at + m->bit)); }
  }
  return t->btf = ++type_count;
}
typedef struct { uint32_t name, type; uint64_t flags, addr, offset, size; uint32_t link, info; uint64_t align, each; } Section;
typedef struct { uint32_t name; uint8_t info, other; uint16_t section; uint64_t value, size; } Symbol;
static Section sections[64]; static Buffer contents[64]; static int section_count = 1; static Buffer names;
static int new_section(const char *name, int type, int flags, int align) { if (section_count == 64) { fprintf(stderr, "bpf-cc: too many programs\n"); exit(1); } Section *s = &sections[section_count]; s->name = text(&names, name); s->type = type; s->flags = flags; s->align = align; return section_count++; }

static void write_object(const char *path) {
  Buffer syms = {0}, words = {0}, out = {0}; int symbol = 1; Symbol none = {0};
  add(&names, "", 1); add(&words, "", 1); add(&strings, "", 1); add(&syms, &none, sizeof none);
  int strtab = new_section(".strtab", 3, 0, 1), symtab = new_section(".symtab", 2, 0, 8);
  int licence_in = new_section("license", 1, 3, 1); add(&contents[licence_in], licence, licence_length);
  int maps_in = 0; Map *m; Program *p;
  if (maps) {
    maps_in = new_section(".maps", 1, 3, 8); int at = 0;
    for (m = maps; m; m = m->next) { m->at = at; m->symbol = symbol++; at += m->type->size; Symbol s = {text(&words, m->name), 0x11, 0, maps_in, m->at, m->type->size}; add(&syms, &s, sizeof s); }
    uint8_t *zero = grow(at); add(&contents[maps_in], zero, at);
  }
  for (p = programs; p; p = p->next) {
    int in = new_section(p->section, 1, 6, 8); add(&contents[in], p->code, p->count * sizeof(Ins)); p->at = in;
    Symbol s = {text(&words, p->name), 0x12, 0, in, 0, p->count * sizeof(Ins)}; add(&syms, &s, sizeof s); symbol++;
    if (p->used) {
      char *name = grow(strlen(p->section) + 5); strcpy(name, ".rel"); strcat(name, p->section); int rel = new_section(name, 9, 0, 8); sections[rel].link = symtab; sections[rel].info = in; sections[rel].each = 16;
      for (int i = 0; i < p->used; i++) { uint64_t r[2] = {(uint64_t)p->uses[i].ins * 8, (uint64_t)p->uses[i].map->symbol << 32 | 1}; add(&contents[rel], r, 16); }
    }
  }
  // The types: those of the maps, and one for each program.
  if (maps) {
    int ids[64], n = 0; for (m = maps; m; m = m->next) { if (n == 64) { fprintf(stderr, "bpf-cc: too many maps\n"); exit(1); } int of = type_id(m->type); u32(&types, text(&strings, m->name)); u32(&types, info(14, 0)); u32(&types, of); u32(&types, 1); ids[n++] = ++type_count; }
    u32(&types, text(&strings, ".maps")); u32(&types, info(15, n)); u32(&types, (uint32_t)contents[maps_in].size); type_count++; n = 0;
    for (m = maps; m; m = m->next) { u32(&types, ids[n++]); u32(&types, m->at); u32(&types, m->type->size); }
  }
  Buffer funcs = {0}, lines = {0}; u32(&funcs, 8); u32(&lines, 16);
  for (p = programs; p; p = p->next) {
    int arg = type_id(p->context), result = type_id(&t_int), arg_name = text(&strings, "packet");
    u32(&types, 0); u32(&types, info(13, 1)); u32(&types, result); u32(&types, arg_name); u32(&types, arg); int proto = ++type_count;
    u32(&types, text(&strings, p->name)); u32(&types, info(12, 1)); u32(&types, proto); p->btf = ++type_count;
    uint32_t in = text(&strings, p->section), file = text(&strings, source_file);
    u32(&funcs, in); u32(&funcs, 1); u32(&funcs, 0); u32(&funcs, p->btf);
    u32(&lines, in); u32(&lines, p->marked);
    for (int i = 0; i < p->marked; i++) {
      const char *s = p->marks[i].line <= source_count ? source_lines[p->marks[i].line - 1] : ""; s += strspn(s, " \t");
      u32(&lines, p->marks[i].ins * 8); u32(&lines, file); u32(&lines, text(&strings, s)); u32(&lines, (uint32_t)p->marks[i].line << 10);
    }
  }
  int btf = new_section(".BTF", 1, 0, 4), ext = new_section(".BTF.ext", 1, 0, 4);
  Buffer *b = &contents[btf]; u32(b, 0x0001eb9f); u32(b, 24); u32(b, 0); u32(b, types.size); u32(b, types.size); u32(b, strings.size); add(b, types.data, types.size); add(b, strings.data, strings.size);
  b = &contents[ext]; u32(b, 0x0001eb9f); u32(b, 24); u32(b, 0); u32(b, funcs.size); u32(b, funcs.size); u32(b, lines.size); add(b, funcs.data, funcs.size); add(b, lines.data, lines.size);
  contents[symtab] = syms; sections[symtab].link = strtab; sections[symtab].info = 1; sections[symtab].each = 24;
  // One table of names for sections and symbols: the symbols come second.
  uint32_t shift = names.size; Symbol *s = (Symbol *)contents[symtab].data; for (int i = 1; i < symbol; i++) s[i].name += shift;
  add(&names, words.data, words.size); contents[strtab] = names;
  uint8_t head[64] = {0x7f, 'E', 'L', 'F', 2, 1, 1}; add(&out, head, 64); static const uint8_t zeros[8];
  for (int i = 1; i < section_count; i++) { add(&out, zeros, -out.size & 7); sections[i].offset = out.size; sections[i].size = contents[i].size; add(&out, contents[i].data, contents[i].size); }
  add(&out, zeros, -out.size & 7); uint64_t table = out.size; add(&out, sections, section_count * sizeof(Section));
  uint16_t half[] = {1, 247}; memcpy(out.data + 16, half, 4); uint32_t one = 1; memcpy(out.data + 20, &one, 4); memcpy(out.data + 40, &table, 8);
  uint16_t rest[] = {64, 0, 0, 64, (uint16_t)section_count, (uint16_t)strtab}; memcpy(out.data + 52, rest, 12);
  FILE *f = fopen(path, "wb");
  if (!f || fwrite(out.data, 1, out.size, f) != out.size || fclose(f)) { fprintf(stderr, "bpf-cc: cannot write '%s': %s\n", path, strerror(errno)); exit(1); }
}

int main(int argc, char **argv) {
  const char *in = NULL, *out = NULL; Token *first = NULL, **tail = &first;
  for (int i = 1; i < argc; i++) {
    if (!strcmp(argv[i], "-o") && i + 1 < argc) out = argv[++i];
    else if (argv[i][0] == '-' || in) { in = NULL; break; }
    else in = argv[i];
  }
  if (!in || !out) { fprintf(stderr, "Usage: bpf-cc -o PROGRAM FILE, such as: bpf-cc -o /srv/count.o /srv/count.c\n"); return 1; }
  char *source = read_file(in, NULL, 0); source_file = in;
  for (char *p = source;; p++) if (*p == '\n' || !*p) { source_count++; if (!*p) break; }
  source_lines = grow((source_count + 1) * sizeof *source_lines); char *again = copy(source, strlen(source)); int n = 0;
  for (char *p = again; n < source_count; n++) { source_lines[n] = p; p += strcspn(p, "\r\n"); if (*p == '\r') *p++ = 0; if (*p) *p++ = 0; }
  tail = words("headers.h", headers, tail, 0); tail = words(in, source, tail, 0);
  Token *end = NEW(Token); end->file = in; end->line = source_count; end->text = ""; *tail = end;
  tok = first; settle_words(); whole_file();
  if (!programs) { fprintf(stderr, "%s: error: this file has no program with SEC(\"xdp\")\n", in); return 1; }
  if (!licence) { fprintf(stderr, "%s: error: the program has no licence: char LICENSE[] SEC(\"license\") = \"GPL\";\n", in); return 1; }
  write_object(out);
  return 0;
}
