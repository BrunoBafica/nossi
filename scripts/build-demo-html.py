#!/usr/bin/env python3
"""Junta o build de demonstração (dist/demo/browser) em um único HTML. Uso: npm run build:demo && python3 scripts/build-demo-html.py saida.html"""
import base64, os, re, sys
b = 'dist/demo/browser/'
h = open(b + 'index.html').read()
css = open(b + 'styles.css').read()
js = open(b + 'main.js').read().replace('</script>', '<\\/script>')
fav = base64.b64encode(open(b + 'icons/favicon.svg', 'rb').read()).decode()
h = re.sub(r'<link rel="icon"[^>]*>', '<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,%s">' % fav, h)
h = re.sub(r'<link rel="alternate icon"[^>]*>|<link rel="manifest"[^>]*>|<link rel="apple-touch-icon"[^>]*>', '', h)
h = re.sub(r'<link rel="stylesheet" href="styles.css"[^>]*>', lambda m: '<style>' + css + '</style>', h)
h = re.sub(r'<noscript><link[^>]*></noscript>', '', h)
h = h.replace('<script src="main.js" type="module"></script>', '')
h = h.replace('</body>', '<script type="module">' + js + '</script></body>')
open(sys.argv[1] if len(sys.argv) > 1 else 'demo.html', 'w').write(h)
