#!/usr/bin/env python3
"""Install a private, per-user copy. Never needs sudo."""
import argparse, json, os, pathlib, plistlib, secrets, shutil, socket, subprocess, sys
from build import build
ROOT=pathlib.Path(__file__).resolve().parent
LABEL='local.echo-mac-deck'
DEFAULT=pathlib.Path.home()/'Library/Application Support/EchoMacDeck'

def installed_apps():
    roots=[pathlib.Path('/Applications'),pathlib.Path('/System/Applications'),pathlib.Path.home()/'Applications']
    found=[]
    for root in roots:
        if root.exists():
            found.extend(root.glob('*.app'));found.extend(root.glob('*/*.app'))
    return sorted(set(found),key=lambda p:p.name,reverse=True)

def detect_apps(config):
    choices=installed_apps()
    names={'photoshop':'Adobe Photoshop','illustrator':'Adobe Illustrator','capcut':'CapCut','safari':'Safari','calculator':'Calculator'}
    for app in config['apps']:
        if app.get('path'):continue
        match=next((p for p in choices if p.stem.startswith(names.get(app['id'],app['label']))),None)
        if match:app['path']=str(match)
    return config

def check_port(port):
    with socket.socket() as sock:
        try:sock.bind(('127.0.0.1',port))
        except OSError:raise SystemExit('Porta ocupada. Pare a instalação existente ou use --port com outra porta.')

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--destination',type=pathlib.Path,default=DEFAULT)
    parser.add_argument('--config',type=pathlib.Path)
    parser.add_argument('--port',type=int)
    parser.add_argument('--interface',help='auto, en0, en1 ou none (somente neste Mac)')
    parser.add_argument('--no-start',action='store_true')
    parser.add_argument('--non-interactive',action='store_true')
    parser.add_argument('--dry-run',action='store_true')
    args=parser.parse_args()
    if sys.platform!='darwin':raise SystemExit('O servidor requer macOS. A demonstração funciona em outros sistemas com Node.js.')
    if os.getuid()==0:raise SystemExit('Execute como seu usuário normal, sem sudo.')
    node=shutil.which('node')
    if not node:raise SystemExit('Instale Node.js 22 ou superior em https://nodejs.org/')
    if int(subprocess.check_output([node,'-p','process.versions.node.split(".")[0]']).strip())<22:raise SystemExit('Node.js 22 ou superior necessário.')
    destination=args.destination.expanduser().resolve()
    if destination==ROOT or destination in ROOT.parents:raise SystemExit('Use uma pasta de instalação separada do código-fonte.')
    existing=destination/'config.json';source=args.config or (existing if existing.exists() else ROOT/'config.example.json')
    config=detect_apps(json.loads(source.read_text()))
    config['python']=sys.executable
    if args.port is not None:config['port']=args.port
    if not isinstance(config['port'],int) or not 1024<=config['port']<=65535:raise SystemExit('Escolha uma porta entre 1024 e 65535.')
    if args.interface:config['interface']=args.interface
    if not args.non_interactive and not existing.exists():
        print('\nEcho Mac Deck · configuração local\nOs apps disponíveis foram detectados automaticamente.')
        external=input('Caminho do SSD externo (Enter para nenhum): ').strip()
        if external:
            folder=pathlib.Path(external).expanduser()
            if not folder.is_dir():raise SystemExit('SSD não encontrado. Conecte-o e confira o caminho.')
            config['disks'][1]['path']=str(folder);config['disks'][1]['label']='SSD externo'
        if input('Ativar avisos opcionais do Codex? [s/N]: ').strip().lower()=='s':config['codexAlerts']=True
    if args.dry_run:
        print('Verificação concluída. Nenhum arquivo instalado; nenhum serviço iniciado.');return
    # Reinstall may use the port of this same service; any other listener is refused.
    agent=pathlib.Path.home()/'Library/LaunchAgents'/f'{LABEL}.plist'
    own=False
    if agent.exists():
        try:own=plistlib.loads(agent.read_bytes()).get('WorkingDirectory')==str(destination)
        except Exception:pass
    if not args.no_start:
        if destination!=DEFAULT.resolve():raise SystemExit('Instalação alternativa requer --no-start para não substituir o serviço padrão.')
        if not own:check_port(config['port'])
    compiled=build(ROOT/'.build/native')
    destination.mkdir(parents=True,exist_ok=True);destination.chmod(0o700)
    modules=[p for p in ROOT.glob('*.mjs') if not p.name.endswith('.test.mjs') and p.name not in ['demo.mjs','test-codex-alert.mjs']]
    for item in modules+[ROOT/'collect.py',ROOT/'package.json']:shutil.copy2(item,destination/item.name)
    shutil.copytree(ROOT/'public',destination/'public',dirs_exist_ok=True)
    shutil.copytree(compiled,destination/'native',dirs_exist_ok=True)
    existing.write_text(json.dumps(config,indent=2,ensure_ascii=False)+'\n');existing.chmod(0o600)
    if not (destination/'pairing.json').exists():
        code=f'{secrets.randbelow(100000000):08d}';salt=secrets.token_hex(16)
        script="let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{const p=JSON.parse(s);process.stdout.write(require('crypto').scryptSync(p.code,p.salt,32).toString('hex'))})"
        hashed=subprocess.check_output([node,'-e',script],input=json.dumps({'code':code,'salt':salt}).encode()).decode()
        settings={'salt':salt,'hash':hashed,'key':secrets.token_hex(32)}
        for name,value in [('pairing.json',json.dumps(settings)),('pairing-code.txt',code+'\n')]:
            target=destination/name;target.write_text(value);target.chmod(0o600)
    subprocess.run([str(destination/'native/RunningApps'),'--icons',str(existing),str(destination/'public/icons')],check=True,capture_output=True)
    if not args.no_start:
        agent.parent.mkdir(exist_ok=True)
        plist={'Label':LABEL,'ProgramArguments':[node,str(destination/'server.mjs')],'WorkingDirectory':str(destination),'RunAtLoad':True,'KeepAlive':True,'ThrottleInterval':10,'ProcessType':'Background','StandardOutPath':str(destination/'service.log'),'StandardErrorPath':str(destination/'error.log'),'EnvironmentVariables':{'PATH':str(pathlib.Path(node).parent)+':/usr/bin:/bin:/usr/sbin:/sbin'},'Umask':63}
        agent.write_bytes(plistlib.dumps(plist));agent.chmod(0o600);domain='gui/'+str(os.getuid())
        subprocess.run(['/bin/launchctl','bootout',domain,str(agent)],capture_output=True)
        subprocess.run(['/bin/launchctl','bootstrap',domain,str(agent)],check=True)
    print('\nInstalado em:',destination)
    print('Código de pareamento:',(destination/'pairing-code.txt').read_text().strip())
    print('Neste Mac: http://127.0.0.1:'+str(config['port']))
    script="const os=require('os'); const c=JSON.parse(process.argv[1]); for(const [name,list] of Object.entries(os.networkInterfaces())) if(c.interface==='auto'?/^en[0-9]+$/.test(name):name===c.interface) for(const n of list) if(n.family==='IPv4'&&!n.internal&&/^(10\\.|192\\.168\\.|172\\.(1[6-9]|2\\d|3[01])\\.)/.test(n.address)) console.log('Na Echo: http://'+n.address+':'+c.port)"
    subprocess.run([node,'-e',script,json.dumps(config)])
    print('Serviço não iniciado (--no-start).' if args.no_start else 'Início automático ao entrar na sua conta do Mac configurado.')
    print('Veja README.md para parear a Echo e autorizar emojis/Photoshop.')
if __name__=='__main__':main()
