#!/bin/sh
# The old address of the games: every file as it is, and in place of every page one that leads
# to https://theseeker.xyz/.      .github/moved/site.sh <a new folder somewhere else>
set -eu
here=$(dirname "$0")
mkdir "$1"
git archive HEAD | tar -x -C "$1"
rm -rf "$1/.github"
cp "$here/moved.js" "$1/moved.js"
for page in index.html */index.html dweller/dist/dweller.html; do
	[ -e "$page" ] || continue
	title=$(sed -n 's:.*<title>\(.*\)</title>.*:\1:p' "$page" | head -1)
	sed "s|TITLE|$(printf '%s' "$title" | sed 's/[&|\\]/\\&/g')|" "$here/page.html" > "$1/$page"
done
sed "s|TITLE|The Seeker|" "$here/page.html" > "$1/404.html"
