#!/usr/bin/env bash
# Compares everything listed in files.txt with its source under ~/github.
#   ./sync.sh          report what's new, changed, missing or stale
#   ./sync.sh --copy   also copy changed files in and upload changed release files
# Then check `git status`, commit and push.
#
# files.txt: one line per item, tab-separated, "-" for an empty column:
#   destination   source (under ~/github, may use * )   watch   skip
# destination: a path in this repo (a trailing / copies a whole folder), or
#   release:NAME for a file attached to the "files" GitHub release.
# watch: a folder of sources; the item is stale if anything there is newer.
#   PDFs watch the .tex files next to them by default.
# skip: space-separated name patterns left out of folder copies.
set -euo pipefail
cd "$(dirname "$0")"
SRC=${SRC_ROOT:-$HOME/github}
COPY=0; [[ ${1:-} == --copy ]] && COPY=1
REPO=ordotools/doodles TAG=files
IFS=$'\n'

assets=$(gh api "repos/$REPO/releases/tags/$TAG" --jq '.assets[] | "\(.name) \(.digest // "")"' 2>/dev/null || true)
ok=0 todo=0
say() { printf '%-8s %s\n' "$1" "$2"; [[ $1 == same ]] && ok=$((ok+1)) || todo=$((todo+1)); }

while IFS=$'\t' read -r dest src watch skip <&3; do
  [[ -z $dest || $dest == \#* ]] && continue
  # ponytail: picks the last glob match by name, so 0.10 sorts before 0.9; fine until versions reach two digits
  m=( $SRC/$src ); s=${m[${#m[@]}-1]}
  [[ -e $s ]] || { say missing "$dest  (no $src)"; continue; }

  ref=$s; [[ -d $s ]] && ref=$s/index.html
  # a minute's grace: git checks out a file and its build within the same second
  since=$(date -r $(( $(stat -f %m "$ref") + 60 )) '+%Y-%m-%d %H:%M:%S'); newer=""
  if [[ $watch != - ]]; then
    newer=$(find "$SRC/$watch" -type f -newermt "$since" -not -path '*/.git/*' -not -path '*/node_modules/*' | head -1)
  elif [[ $s == *.pdf ]]; then
    newer=$(find "$(dirname "$s")" -name '*.tex' -newermt "$since" | head -1)
  fi
  [[ -n $newer ]] && say stale "$dest  (${newer#$SRC/} is newer: rebuild ${src})"

  case $dest in
    release:*)
      name=${dest#release:}
      have=$(printf '%s\n' "$assets" | awk -v n="$name" '$1==n {print $2; f=1} END {if (!f) print "none"}')
      want="sha256:$(shasum -a 256 "$s" | cut -d' ' -f1)"
      if [[ $have == "$want" ]]; then say same "$dest"; continue; fi
      [[ $have == none ]] && say new "$dest" || say changed "$dest"
      if ((COPY)); then
        gh release view "$TAG" -R "$REPO" >/dev/null 2>&1 ||
          gh release create "$TAG" -R "$REPO" --title "Files" --notes "Downloads linked from https://ordotools.github.io/doodles/"
        tmp=$(mktemp -d); cp "$s" "$tmp/$name"
        gh release upload "$TAG" "$tmp/$name" -R "$REPO" --clobber; rm -r "$tmp"
      fi ;;
    */)
      x=(-x .git -x .DS_Store); for p in ${skip// /$'\n'}; do [[ $p != - ]] && x+=(-x "$p"); done
      if [[ -d $dest ]] && diff -rq "${x[@]}" "$s" "$dest" >/dev/null; then say same "$dest"; continue; fi
      [[ -d $dest ]] && say changed "$dest" || say new "$dest"
      if ((COPY)); then
        rm -rf "$dest"; cp -R "$s" "$dest"; rm -rf "$dest/.git"
        for p in .DS_Store ${skip// /$'\n'}; do [[ $p != - ]] && find "$dest" -name "$p" -prune -exec rm -rf {} +; done
      fi ;;
    *)
      if cmp -s "$s" "$dest"; then say same "$dest"; continue; fi
      [[ -e $dest ]] && say changed "$dest" || say new "$dest"
      ((COPY)) && { mkdir -p "$(dirname "$dest")"; cp "$s" "$dest"; } ;;
  esac
done 3< files.txt

echo "$ok up to date, $todo to look at."
((COPY)) && git status --short
exit 0
