#!/usr/bin/env python3
"""Manage the per-user Echo Mac Deck service."""
import argparse, datetime, os, pathlib, subprocess
ROOT=pathlib.Path.home()/'Library/Application Support/EchoMacDeck'
LABEL='local.echo-mac-deck'
AGENT=pathlib.Path.home()/'Library/LaunchAgents'/f'{LABEL}.plist'
DOMAIN='gui/'+str(os.getuid())
p=argparse.ArgumentParser(description=__doc__);p.add_argument('action',choices=['status','start','stop','restart','code','uninstall']);a=p.parse_args()
if a.action=='code':print((ROOT/'pairing-code.txt').read_text().strip())
elif a.action=='uninstall':
    if input('Parar e mover a instalação e a configuração para a Lixeira? [s/N]: ').lower()!='s':raise SystemExit('Cancelado.')
    subprocess.run(['launchctl','bootout',DOMAIN,str(AGENT)],capture_output=True)
    trash=pathlib.Path.home()/'.Trash';trash.mkdir(exist_ok=True);stamp=datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
    for item in [ROOT,AGENT]:
        if item.exists():item.rename(trash/(item.name+'-'+stamp))
    print('Instalação movida para a Lixeira. O código-fonte foi mantido.')
else:
    command={'status':['print',DOMAIN+'/'+LABEL],'start':['bootstrap',DOMAIN,str(AGENT)],'stop':['bootout',DOMAIN,str(AGENT)],'restart':['kickstart','-k',DOMAIN+'/'+LABEL]}[a.action]
    subprocess.run(['launchctl',*command],check=True)
