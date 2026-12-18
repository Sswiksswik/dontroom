#!/bin/sh
# 배포 전에 실행: 모든 js/css 주소의 ?v= 버전을 갱신해서 휴대폰 캐시 때문에 옛 파일이 섞이지 않게 한다.
V=$(date +%Y%m%d%H%M%S)
cd "$(dirname "$0")/.."
sed -i -E "s#(\.(js|css))\?v=[0-9]+#\1?v=$V#g" index.html music.html js/*.js
C=$(( $(git rev-list --count HEAD 2>/dev/null || echo 0) + 1 )) # 이번 커밋까지 센 수 (AI 사용 고지에 표시)
L=$(cat js/*.js css/*.css index.html music.html | wc -l | tr -d ' ')
printf '{"v":"%s","commits":%s,"lines":%s}\n' "$V" "$C" "$L" > version.json
echo "version $V"
