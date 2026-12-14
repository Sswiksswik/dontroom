#!/bin/sh
# 배포 전에 실행: 모든 js/css 주소의 ?v= 버전을 갱신해서 휴대폰 캐시 때문에 옛 파일이 섞이지 않게 한다.
V=$(date +%Y%m%d%H%M%S)
cd "$(dirname "$0")/.."
sed -i -E "s#(\.(js|css))\?v=[0-9]+#\1?v=$V#g" index.html music.html js/*.js
printf '{"v":"%s"}\n' "$V" > version.json
echo "version $V"
