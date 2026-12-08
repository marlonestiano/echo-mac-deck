#!/usr/bin/env python3
"""Read-only prerequisite report. Does not install, launch helpers or read secrets."""
import argparse, json, pathlib, platform, shutil, subprocess, sys

def command_version(command):
    try:
        result=subprocess.run(command,capture_output=True,text=True,timeout=15)
        return {'ok':result.returncode==0,'version':(result.stdout or result.stderr).strip().splitlines()[0] if (result.stdout or result.stderr).strip() else ''}
    except Exception:return {'ok':False,'version':''}

def report():
    node=shutil.which('node');swift=shutil.which('swiftc')
    node_status=command_version([node,'--version']) if node else {'ok':False,'version':''}
    try:node_ok=node_status['ok'] and int(node_status['version'].lstrip('v').split('.')[0])>=22
    except Exception:node_ok=False
    swift_status=command_version([swift,'--version']) if swift else {'ok':False,'version':''}
    installed=pathlib.Path.home()/'Library/Application Support/EchoMacDeck/config.json'
    result={'platform':sys.platform,'architecture':platform.machine(),'macOS':platform.mac_ver()[0] or None,'python':platform.python_version(),'pythonSupported':sys.version_info>=(3,9),'node':node_status,'nodeSupported':node_ok,'swift':swift_status,'existingInstallation':installed.exists()}
    result['readyForInstall']=sys.platform=='darwin' and result['pythonSupported'] and node_ok and swift_status['ok']
    return result
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--json',action='store_true');args=parser.parse_args();result=report()
    if args.json:print(json.dumps(result,ensure_ascii=False,indent=2))
    else:
        for key,value in result.items():print(f'{key}: {value}')
    raise SystemExit(0 if result['readyForInstall'] else 1)
