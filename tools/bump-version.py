#!/usr/bin/env python3
"""Sella la misma versión en private.html y version.json. Ejecutar antes de cada commit/deploy."""
import re,time
b=time.strftime('%Y%m%d%H%M%S')
p='private.html'; s=open(p,encoding='utf-8').read()
s,n=re.subn(r'(var B=")[0-9]+(";try\{fetch\("version\.json)',r'\g<1>'+b+r'\g<2>',s,count=1)
assert n==1,'no encontré el sello de versión en private.html'
open(p,'w',encoding='utf-8').write(s)
open('version.json','w').write('{"b":"%s"}\n'%b)
print('versión',b)
