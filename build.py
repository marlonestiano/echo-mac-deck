#!/usr/bin/env python3
"""Compile native helpers locally. No prebuilt binaries are distributed."""
import argparse, pathlib, plistlib, shutil, subprocess
ROOT=pathlib.Path(__file__).resolve().parent

def build(destination):
    destination=pathlib.Path(destination);destination.mkdir(parents=True,exist_ok=True)
    compiler=shutil.which('swiftc')
    if not compiler: raise SystemExit('Instale as ferramentas da Apple: xcode-select --install')
    cache=ROOT/'.build/swift-cache';cache.mkdir(parents=True,exist_ok=True)
    app=destination/'Mac Deck Emojis.app';contents=app/'Contents'
    (contents/'MacOS').mkdir(parents=True,exist_ok=True);(contents/'Resources').mkdir(exist_ok=True)
    for source,output in [('RunningApps.swift',destination/'RunningApps'),('EmojiInput.swift',contents/'MacOS/MacDeckEmojis')]:
        subprocess.run([compiler,'-O','-module-cache-path',str(cache),str(ROOT/'native'/source),'-o',str(output)],check=True)
    plist={'CFBundleDisplayName':'Mac Deck Emojis','CFBundleExecutable':'MacDeckEmojis','CFBundleIdentifier':'local.echo-mac-deck.emojis','CFBundleName':'Mac Deck Emojis','CFBundlePackageType':'APPL','CFBundleShortVersionString':'1.0.0','CFBundleVersion':'1','LSUIElement':True,'NSHighResolutionCapable':True}
    (contents/'Info.plist').write_bytes(plistlib.dumps(plist));shutil.copy2(ROOT/'public/emoji-catalog.json',contents/'Resources/emoji-catalog.json')
    subprocess.run(['/usr/bin/codesign','--force','--deep','--sign','-',str(app)],check=True)
    subprocess.run(['/usr/bin/codesign','--verify','--deep','--strict',str(app)],check=True)
    return destination
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--output',type=pathlib.Path,default=ROOT/'.build/native');args=p.parse_args();print(build(args.output))
