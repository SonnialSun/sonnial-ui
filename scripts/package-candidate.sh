#!/bin/sh
set -eu

if [ "$#" -ne 2 ]; then
  printf '%s\n' '用法: sh scripts/package-candidate.sh <Git 提交或标签> <输出目录>' >&2
  exit 2
fi

repo=$(git rev-parse --show-toplevel)
revision=$(git -C "$repo" rev-parse --verify --end-of-options "$1^{commit}")
mkdir -p "$2"
output=$(cd "$2" && pwd)
name="sonnial-ui-$revision.zip"
git -C "$repo" archive --format=zip --prefix=sonnial-ui/ --output="$output/$name" "$revision" \
  ui.css icons.svg ui-panel.js ui-dialog.js ui-card-stack.js ui-range.js ui-section-jump.js ui-date-jump.js README.md ADOPTION.md
(
  cd "$output"
  shasum -a 256 "$name" > "$name.sha256"
)
printf '%s\n' "$output/$name"
