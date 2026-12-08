import json, subprocess, re, plistlib, os, time, sys, pathlib

def run(*args):
    return subprocess.check_output(args,timeout=1).decode()

def disk(path, label):
    try:
        if not path: return {'label':label,'available':False}
        p=plistlib.loads(subprocess.check_output(['/usr/sbin/diskutil','info','-plist',path],timeout=5))
        if p.get('MountPoint') != path and path != '/': return {'label':label,'available':False}
        total=p.get('APFSContainerSize') or p.get('TotalSize')
        free=p.get('APFSContainerFree')
        if free is None: free=os.statvfs(path).f_bavail*os.statvfs(path).f_frsize
        return {'label':label,'available':True,'total':total,'free':free,'used':total-free}
    except Exception: return {'label':label,'available':False}

def storage():
    config=json.loads((pathlib.Path(__file__).parent/'config.json').read_text())
    return {'sampledAt':int(time.time()*1000),'disks':[disk(d.get('path'),d['label']) for d in config['disks']]}

if '--storage' in sys.argv:
    print(json.dumps(storage()))
    sys.exit(0)

r={'sampledAt':int(time.time()*1000),'temperature':None,'temperatureNote':'Sensor de CPU indisponível sem coletor adicional'}
try:
    vm=run('/usr/bin/vm_stat'); size=int(re.search(r'page size of (\d+)',vm)[1])
    pages={k:int(v) for k,v in re.findall(r'^([^:\n]+):\s+(\d+)',vm,re.M)}
    # App memory + wired + compressor; excludes file cache (reclaimable).
    used=(pages['Anonymous pages']+pages['Pages wired down']+pages['Pages occupied by compressor'])*size
    swap=run('/usr/sbin/sysctl','-n','vm.swapusage')
    r['ram']={'used':used,'total':int(os.environ['MAC_DECK_MEMORY']) if 'MAC_DECK_MEMORY' in os.environ else int(run('/usr/sbin/sysctl','-n','hw.memsize')),'swap':float(re.search(r'used = ([\d.]+)M',swap)[1])*1024**2}
except Exception: r['ram']=None
try:
    gpu=run('/usr/sbin/ioreg','-r','-c','AGXAccelerator','-l','-d','1')
    r['gpu']=int(re.search(r'"Device Utilization %"=(\d+)',gpu)[1])
except Exception: r['gpu']=None
if '--fast' not in sys.argv:
    r['disks']=storage()['disks']
print(json.dumps(r))
