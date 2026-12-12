set -e
cd "$(dirname "$0")"
python3 build_html.py >/dev/null
python3 - <<'PY'
o=open('src/app.orig.js',encoding='utf-8').read().split('\n')
g=lambda a,b:'\n'.join(o[a-1:b])
m=open('src/app.main.js',encoding='utf-8').read()
m=m.replace('/*LOGO*/',open('build/logo.js',encoding='utf-8').read())
m=m.replace('/*PARTY*/',g(1415,1445)+'\n'+g(1453,1471)+'\n'+g(1499,1514))
m+='\n'+g(262,346)+'\n'+g(449,469)+'\n'+g(1721,1726)+'\n'
open('build/app.js','w',encoding='utf-8').write(m)
PY
cat src/fonts.css src/input.css src/custom.css src/extra.css > build/_all.css
npx tailwindcss -c tailwind.config.js -i build/_all.css -o build/app.css --minify 2>&1 | tail -2
NODE_PATH=/home/claude/pos/node_modules npx esbuild src/native/index.ts --bundle --format=iife --minify --target=es2020 --outfile=build/native.js --log-level=error
node --check build/app.js
