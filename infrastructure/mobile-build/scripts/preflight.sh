#!/usr/bin/env bash
set -Eeuo pipefail

MASTER_ROOT="${MOBILE_MASTER_ROOT:-$(cd "$(dirname "$0")/../../.." && pwd)/apps/mobile}"

printf 'cpu_count='; nproc 2>/dev/null || echo unknown
printf 'memory_gb='
awk '/MemTotal/{printf "%.1f\n",$2/1024/1024}' /proc/meminfo
printf 'disk_free_gb='
df -BG /tmp | awk 'NR==2{print $4}'
printf 'node='; node --version 2>/dev/null || echo unavailable
printf 'pnpm='; pnpm --version 2>/dev/null || echo unavailable
printf 'java='; java -version 2>&1 | head -n 1 || echo unavailable
printf 'android_sdk='; test -n "${ANDROID_SDK_ROOT:-}" && test -d "$ANDROID_SDK_ROOT" && echo available || echo unavailable
printf 'expo='; pnpm --dir "$MASTER_ROOT" exec expo --version 2>/dev/null || echo unavailable
