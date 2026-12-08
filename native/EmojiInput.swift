import AppKit
import ApplicationServices

func reply(_ value: [String: Any], code: Int32 = 0) -> Never {
    let data = try! JSONSerialization.data(withJSONObject: value, options: [.sortedKeys])
    FileHandle.standardOutput.write(data)
    exit(code)
}

let args = Array(CommandLine.arguments.dropFirst())
let helperID = "local.echo-mac-deck.emojis"
// Pump AppKit notifications while switching apps; sleeping the main thread
// leaves activation/focus updates pending.
func pump(_ seconds: TimeInterval) {
    let end = Date(timeIntervalSinceNow:seconds)
    repeat { RunLoop.current.run(until:Date(timeIntervalSinceNow:0.01)) } while Date() < end
}
func context() -> [String: Any] {
    guard let front = NSWorkspace.shared.frontmostApplication else { return [:] }
    var result: [String: Any] = ["pid":front.processIdentifier,"app":front.localizedName ?? "App","bundle":front.bundleIdentifier ?? "","helper":front.bundleIdentifier == helperID]
    if AXIsProcessTrusted() {
        let app = AXUIElementCreateApplication(front.processIdentifier)
        var focused: CFTypeRef?
        if AXUIElementCopyAttributeValue(app,kAXFocusedUIElementAttribute as CFString,&focused) == .success, let focused = focused, CFGetTypeID(focused) == AXUIElementGetTypeID() {
            let element = unsafeBitCast(focused,to:AXUIElement.self)
            var role: CFTypeRef?
            if AXUIElementCopyAttributeValue(element,kAXRoleAttribute as CFString,&role) == .success { result["role"] = role as? String ?? "" }
        }
    }
    return result
}
if args == ["--frontmost"] {
    reply(context())
}
final class SearchWindow: NSObject, NSApplicationDelegate, NSSearchFieldDelegate, NSWindowDelegate {
    var window: NSWindow!
    var field: NSSearchField!
    var timer: Timer?
    var sequence = 0
    func applicationDidFinishLaunching(_ notification: Notification) {
        let menu = NSMenu()
        let appItem = NSMenuItem(); let appMenu = NSMenu()
        appMenu.addItem(withTitle:"Fechar busca",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        appItem.submenu = appMenu; menu.addItem(appItem)
        let editItem = NSMenuItem(); let editMenu = NSMenu(title:"Editar")
        editMenu.addItem(withTitle:"Recortar",action:#selector(NSText.cut(_:)),keyEquivalent:"x")
        editMenu.addItem(withTitle:"Copiar",action:#selector(NSText.copy(_:)),keyEquivalent:"c")
        editMenu.addItem(withTitle:"Colar",action:#selector(NSText.paste(_:)),keyEquivalent:"v")
        editMenu.addItem(withTitle:"Selecionar tudo",action:#selector(NSText.selectAll(_:)),keyEquivalent:"a")
        editItem.submenu = editMenu; menu.addItem(editItem); NSApp.mainMenu = menu
        window = NSWindow(contentRect:NSRect(x:0,y:0,width:510,height:180),styleMask:[.titled,.closable,.miniaturizable],backing:.buffered,defer:false)
        window.title = "Buscar emojis · Mac Deck"
        window.delegate = self
        let label = NSTextField(labelWithString:"Digite no Mac e escolha o emoji na Echo.")
        label.frame = NSRect(x:22,y:120,width:466,height:24)
        label.font = NSFont.systemFont(ofSize:17)
        window.contentView?.addSubview(label)
        field = NSSearchField(frame:NSRect(x:22,y:64,width:466,height:40))
        field.placeholderString = "Ex.: coração, festa, cachorro…"
        field.font = NSFont.systemFont(ofSize:22)
        field.delegate = self
        window.contentView?.addSubview(field)
        let note = NSTextField(labelWithString:"O emoji será enviado ao campo usado antes desta busca.")
        note.frame = NSRect(x:22,y:23,width:466,height:22)
        note.textColor = .secondaryLabelColor
        window.contentView?.addSubview(note)
        window.center(); window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps:true); window.makeFirstResponder(field)
        sendQuery("")
    }
    func controlTextDidChange(_ notification: Notification) {
        timer?.invalidate()
        let query = String(field.stringValue.prefix(80))
        timer = Timer.scheduledTimer(withTimeInterval:0.18,repeats:false) { [weak self] _ in self?.sendQuery(query) }
    }
    func sendQuery(_ query: String) {
        guard let base = ProcessInfo.processInfo.environment["MAC_DECK_SEARCH_URL"],
              let token = ProcessInfo.processInfo.environment["MAC_DECK_SEARCH_TOKEN"],
              let url = URL(string:base + "/api/emojis/search") else { return }
        var request = URLRequest(url:url)
        request.httpMethod = "POST"
        request.setValue("application/json",forHTTPHeaderField:"Content-Type")
        request.setValue(base,forHTTPHeaderField:"Origin")
        request.setValue("1",forHTTPHeaderField:"X-Dashboard")
        sequence += 1
        request.httpBody = try? JSONSerialization.data(withJSONObject:["query":query,"token":token,"sequence":sequence])
        URLSession.shared.dataTask(with:request).resume()
    }
    func windowWillClose(_ notification: Notification) { timer?.invalidate(); NSApp.terminate(nil) }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        window.makeKeyAndOrderFront(nil);window.makeFirstResponder(field);return true
    }
}
if args == ["--search"] {
    let app = NSApplication.shared
    let delegate = SearchWindow()
    app.setActivationPolicy(.accessory)
    app.delegate = delegate
    app.run()
    exit(0)
}
if args.count == 2, args[0] == "--show-search", let pid = Int32(args[1]) {
    if let other = NSRunningApplication(processIdentifier:pid), other.bundleIdentifier == helperID, !other.isTerminated {
        other.unhide(); other.activate(options:[.activateAllWindows]); reply(["ok":true])
    }
    reply(["error":"Abra a busca novamente."],code:4)
}
if args == ["--status"] {
    reply(["ready": AXIsProcessTrusted()])
}
if args == ["--authorize"] {
    let options = [kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true] as CFDictionary
    reply(["ready": AXIsProcessTrustedWithOptions(options)])
}
guard (args.count == 2 || args.count == 4), args[0] == "--insert" else {
    reply(["error": "Comando inválido."], code: 2)
}
guard AXIsProcessTrusted() else {
    reply(["error": "Autorize a versão atual do Mac Deck Emojis no controle de apps do Mac.", "permissionRequired": true], code: 3)
}
// The catalog is bundled with the helper: no arbitrary text or keyboard commands.
guard let catalogURL = Bundle.main.url(forResource: "emoji-catalog", withExtension: "json"),
      let data = try? Data(contentsOf: catalogURL),
      let catalog = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
      let entries = catalog["emojis"] as? [[String: Any]],
      let entry = entries.first(where: { $0["id"] as? String == args[1] }),
      let emoji = entry["emoji"] as? String else {
    reply(["error": "Emoji fora do catálogo."], code: 2)
}
var front = NSWorkspace.shared.frontmostApplication
var returnedFromSearch = false
if front?.bundleIdentifier == helperID {
    guard args.count == 4, args[2] == "--target", let pid = Int32(args[3]),
          let previous = NSRunningApplication(processIdentifier:pid), !previous.isTerminated else {
        reply(["error":"Selecione o campo de texto no Mac e toque novamente no emoji."],code:4)
    }
    front?.hide()
    previous.activate(options:[])
    let deadline = Date(timeIntervalSinceNow:1.0)
    repeat { pump(0.02) } while !previous.isActive && Date() < deadline
    // App activation and editor first-responder restoration are separate.
    pump(0.04)
    front = NSWorkspace.shared.frontmostApplication
    guard front?.processIdentifier == pid else {
        reply(["error":"Não foi possível voltar ao aplicativo. Selecione o campo no Mac."],code:4)
    }
    returnedFromSearch = true
}
guard let target = front, target.processIdentifier != ProcessInfo.processInfo.processIdentifier else {
    reply(["error": "Selecione um campo de texto no Mac primeiro."], code: 4)
}
// Unicode key events preserve the clipboard, do not activate another app,
// and never press Return. The user keeps the desired text field focused.
let chars = Array(emoji.utf16)
guard !chars.isEmpty, chars.count <= 64,
      let source = CGEventSource(stateID: .privateState),
      let down = CGEvent(keyboardEventSource: source, virtualKey: 0, keyDown: true),
      let up = CGEvent(keyboardEventSource: source, virtualKey: 0, keyDown: false) else {
    reply(["error": "Não foi possível preparar o emoji."], code: 4)
}
guard NSWorkspace.shared.frontmostApplication?.processIdentifier == target.processIdentifier else {
    reply(["error": "O aplicativo mudou. Toque novamente no emoji."], code: 4)
}
down.flags = []; up.flags = []
chars.withUnsafeBufferPointer { buffer in
    down.keyboardSetUnicodeString(stringLength: chars.count, unicodeString: buffer.baseAddress!)
    up.keyboardSetUnicodeString(stringLength: chars.count, unicodeString: buffer.baseAddress!)
}
// Use the normal HID event stream for the foreground app. PID-directed events
// could report success without reaching the focused editor in real tests.
down.post(tap:.cghidEventTap)
up.post(tap:.cghidEventTap)
pump(0.03)
var result = context()
result["ok"] = true
result["destination"] = target.localizedName ?? "App"
result["targetPid"] = target.processIdentifier
result["returnedFromSearch"] = returnedFromSearch
result["method"] = "unicode-hid"
reply(result)
