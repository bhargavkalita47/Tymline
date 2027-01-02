import {splashCSS,splashHTML} from './splash.mjs'
import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
mkdirSync('dist',{recursive:true})
const js=(await build({entryPoints:['src/main.jsx'],write:false,jsx:'automatic',bundle:true,minify:true,
  target:'chrome70',legalComments:'eof',define:{'process.env.NODE_ENV':'"production"'}})).outputFiles[0].text
const utilities=execFileSync('node_modules/.bin/tailwindcss',['-i','src/glass.css','--minify'],{encoding:'utf8'})
const font=read('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2').toString('base64')
const css=read('src/style.css','utf8')
const licenses=['src/components/liquid-glass/LICENSE','node_modules/@fontsource-variable/inter/LICENSE',
  'node_modules/react/LICENSE','node_modules/react-dom/LICENSE','node_modules/lucide-react/LICENSE',
  'node_modules/@ui-sdk/core/LICENSE','node_modules/@ui-sdk/react/LICENSE','node_modules/tailwindcss/LICENSE']
const notice=licenses.map(p=>p+'\n'+read(p,'utf8')).join('\n').replaceAll('--','—')
write('dist/index.html',`<!doctype html><html lang="en" class="dark"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">
<title>Tymline · Daily planner</title><meta name="theme-color" content="#0d0e12"><meta name="robots" content="noindex">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Ccircle cx='20' cy='20' r='15' fill='%230d0e12' stroke='%23488aff' stroke-width='7' stroke-dasharray='43 6 18 5 16 6'/%3E%3C/svg%3E">
<style>@font-face{font-family:Inter;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 900;font-display:swap}
${utilities}
${css}
${splashCSS}</style></head><body>${splashHTML}<div id="root"></div><script>${js.replaceAll("</script", "<" + String.fromCharCode(92) + "/script")}</script><!--\n${notice}\n--></body></html>`)
write('dist/_headers','/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  Cache-Control: no-cache\n')
