#!/bin/sh
# Opens every page twice, so that visitors get what the admin panel has published: the image is built without it,
# and the first request to a page only starts its renewal. Run on the server after each new image.
# Next.js itself: nginx would answer with a redirect to https.
B=http://127.0.0.1:3000
list() {
  curl -s "$B/sitemap_index.xml" | grep -o '<loc>[^<]*' | sed 's|<loc>https*://[^/]*||' | while read -r m; do
    curl -s "$B$m" | grep -o '<loc>[^<]*' | sed "s|<loc>https*://[^/]*|$B|"
  done
  printf '%s\n' "$B/" "$B/ru/home/" "$B/en/home-english/"
}
# A page counts as fresh for 5 minutes after the image was built.
echo 'waiting 5 minutes'; sleep 300
for i in 1 2; do
  list | sort -u | xargs -P 6 -n 1 curl -s -o /dev/null -w '%{http_code}\n' | sort | uniq -c
  sleep 5
done
