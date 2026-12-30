#!/bin/sh
# Syntax of every module, as a module (plain `node --check` lets ES module mistakes through),
# then names that are used but never declared (tools/names.mjs),
# then names that are imported from where they are not (tools/links.mjs).
cd "$(dirname "$0")/.." && for f in $(find src dev -name '*.js' -o -name '*.mjs' | grep -v archive); do node --input-type=module --check < "$f" 2>/tmp/_chk || { echo "BAD $f"; head -5 /tmp/_chk; }; done; rm -f /tmp/_chk; node --no-warnings --expose-internals tools/names.mjs && node --no-warnings --experimental-vm-modules tools/links.mjs && echo checked
