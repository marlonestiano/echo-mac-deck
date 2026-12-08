import AppKit
import CryptoKit

let protectedBundles: Set<String> = ["com.apple.finder", "com.apple.loginwindow", "com.apple.dock", "com.apple.systemuiserver", "local.echo-mac-deck.emojis"]
func reply(_ object: [String:Any], code: Int32 = 0) -> Never {
    FileHandle.standardOutput.write(try! JSONSerialization.data(withJSONObject:object,options:[.sortedKeys]))
    exit(code)
}
func stamp(_ app: NSRunningApplication) -> String {
    guard let date=app.launchDate else {return ""}
    return String(Int64(date.timeIntervalSince1970*1000))
}
func eligible(_ app: NSRunningApplication) -> Bool {
    app.activationPolicy == .regular && !app.isTerminated && app.bundleURL != nil && app.processIdentifier != getpid()
}
func icon(_ url: URL, directory: String) -> String? {
    let key=SHA256.hash(data:Data(url.path.utf8)).map{String(format:"%02x",$0)}.joined()
    let file=URL(fileURLWithPath:directory).appendingPathComponent(key+".png")
    if FileManager.default.fileExists(atPath:file.path){return key}
    let source=NSWorkspace.shared.icon(forFile:url.path)
    guard let bitmap=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:64,pixelsHigh:64,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0),let context=NSGraphicsContext(bitmapImageRep:bitmap) else {return nil}
    NSGraphicsContext.saveGraphicsState();NSGraphicsContext.current=context
    source.draw(in:NSRect(x:0,y:0,width:64,height:64),from:.zero,operation:.copy,fraction:1)
    NSGraphicsContext.restoreGraphicsState()
    guard let data=bitmap.representation(using:.png,properties:[:]) else{return nil}
    do{try data.write(to:file,options:.atomic);return key}catch{return nil}
}
let args=Array(CommandLine.arguments.dropFirst())
if args.count==3,args[0]=="--icons" {
    guard let data=try? Data(contentsOf:URL(fileURLWithPath:args[1])),let config=try? JSONSerialization.jsonObject(with:data) as? [String:Any],let apps=config["apps"] as? [[String:Any]] else {reply(["error":"Configuração inválida"],code:2)}
    let fm=FileManager.default
    try? fm.createDirectory(atPath:args[2],withIntermediateDirectories:true)
    for app in apps {
        guard let id=app["id"] as? String,id.range(of:"^[a-z0-9-]+$",options:.regularExpression) != nil,let path=app["path"] as? String,!path.isEmpty,fm.fileExists(atPath:path),let key=icon(URL(fileURLWithPath:path),directory:args[2]) else {continue}
        let source=URL(fileURLWithPath:args[2]).appendingPathComponent(key+".png"),target=URL(fileURLWithPath:args[2]).appendingPathComponent(id+".png")
        try? fm.removeItem(at:target);try? fm.copyItem(at:source,to:target);try? fm.removeItem(at:source)
    }
    reply(["ok":true])
}
if args.count==2,args[0]=="--list" {
    do{try FileManager.default.createDirectory(atPath:args[1],withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])}catch{reply(["error":"Não foi possível preparar os ícones."],code:2)}
    let rows=NSWorkspace.shared.runningApplications.filter(eligible).map { app -> [String:Any] in
        let url=app.bundleURL!,bundle=app.bundleIdentifier ?? "",started=stamp(app)
        return ["pid":app.processIdentifier,"name":app.localizedName ?? url.deletingPathExtension().lastPathComponent,"bundle":bundle,"path":url.path,"started":started,"icon":icon(url,directory:args[1]) as Any? ?? NSNull(),"canQuit":!protectedBundles.contains(bundle.lowercased()) && !started.isEmpty]
    }
    reply(["apps":rows])
}
if args.count==5,args[0]=="--quit",let pid=Int32(args[1]),pid>1,
   let app=NSRunningApplication(processIdentifier:pid),eligible(app),
   !protectedBundles.contains((app.bundleIdentifier ?? "").lowercased()),
   !args[2].isEmpty,stamp(app)==args[2],app.bundleIdentifier==args[3],app.bundleURL?.path==args[4] {
    // A regular quit request allows the app to ask the user to save documents.
    // Never SIGKILL, forceTerminate, or target a process selected only by PID.
    guard app.terminate() else {reply(["error":"O app não aceitou encerrar. Verifique se há uma janela aberta no Mac."],code:3)}
    reply(["requested":true,"message":"Pedido enviado. Se houver arquivos abertos, confirme no Mac." ])
}
reply(["error":"O aplicativo mudou ou não pode ser encerrado. Atualize a lista."],code:2)
