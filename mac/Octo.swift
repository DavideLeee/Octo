import Cocoa
import UserNotifications
import WebKit

@main
class Desk: NSObject, NSApplicationDelegate, NSWindowDelegate, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler, UNUserNotificationCenterDelegate {
    static func main() {
        let app=NSApplication.shared
        let delegate=Desk()
        app.setActivationPolicy(.regular)
        app.delegate=delegate
        withExtendedLifetime(delegate) {app.run()}
    }
    let workspace=Workspace()
    let worker = Process()
    let input = Pipe()
    var window: NSWindow!
    var web: WKWebView!
    var statusItem: NSStatusItem?
    var trayStatusMenuItem: NSMenuItem?
    let output=Pipe()
    let queue=DispatchQueue(label:"octo.write")
    var allowQuit=false

    func showMainWindow() {
        if !window.isVisible { window.makeKeyAndOrderFront(nil) }
        if window.isMiniaturized { window.deminiaturize(nil) }
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps:true)
    }

    @objc func handleTrayOpen() { showMainWindow() }
    @objc func handleTrayQuit() { allowQuit=true; NSApp.terminate(nil) }

    func makeTrayIcon() -> NSImage {
        let size = NSSize(width: 18, height: 18)
        let img = NSImage(size: size, flipped: true) { _ in
            let s: CGFloat = 18.0 / 64.0
            let path = NSBezierPath()
            path.move(to: NSPoint(x: 12*s, y: 34*s))
            path.line(to: NSPoint(x: 12*s, y: 25*s))
            path.curve(to: NSPoint(x: 52*s, y: 25*s), controlPoint1: NSPoint(x: 12*s, y: 0), controlPoint2: NSPoint(x: 52*s, y: 0))
            path.line(to: NSPoint(x: 52*s, y: 34*s))
            path.curve(to: NSPoint(x: 59*s, y: 41*s), controlPoint1: NSPoint(x: 52*s, y: 41*s), controlPoint2: NSPoint(x: 57*s, y: 41*s))
            path.curve(to: NSPoint(x: 43*s, y: 46*s), controlPoint1: NSPoint(x: 58*s, y: 55*s), controlPoint2: NSPoint(x: 47*s, y: 50*s))
            path.curve(to: NSPoint(x: 48*s, y: 54*s), controlPoint1: NSPoint(x: 43*s, y: 50*s), controlPoint2: NSPoint(x: 46*s, y: 52*s))
            path.curve(to: NSPoint(x: 32*s, y: 49*s), controlPoint1: NSPoint(x: 38*s, y: 61*s), controlPoint2: NSPoint(x: 34*s, y: 53*s))
            path.curve(to: NSPoint(x: 16*s, y: 54*s), controlPoint1: NSPoint(x: 30*s, y: 53*s), controlPoint2: NSPoint(x: 26*s, y: 61*s))
            path.curve(to: NSPoint(x: 21*s, y: 46*s), controlPoint1: NSPoint(x: 18*s, y: 52*s), controlPoint2: NSPoint(x: 21*s, y: 50*s))
            path.curve(to: NSPoint(x: 5*s, y: 41*s), controlPoint1: NSPoint(x: 17*s, y: 50*s), controlPoint2: NSPoint(x: 6*s, y: 55*s))
            path.curve(to: NSPoint(x: 12*s, y: 34*s), controlPoint1: NSPoint(x: 7*s, y: 41*s), controlPoint2: NSPoint(x: 12*s, y: 41*s))
            path.close()
            NSColor.black.setFill()
            path.fill()
            NSGraphicsContext.current?.cgContext.setBlendMode(.clear)
            NSBezierPath(ovalIn: NSRect(x: 21.8*s, y: 26.2*s, width: 6.4*s, height: 8.8*s)).fill()
            NSBezierPath(ovalIn: NSRect(x: 35.8*s, y: 26.2*s, width: 6.4*s, height: 8.8*s)).fill()
            return true
        }
        img.isTemplate = true
        return img
    }

    func setupTray() {
        let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        if let btn = item.button {
            btn.image = makeTrayIcon()
            btn.imagePosition = .imageLeading
            btn.toolTip = "Octo · 后台运行中"
        }
        let menu = NSMenu()
        let openItem = NSMenuItem(title: "显示 Octo 窗口", action: #selector(handleTrayOpen), keyEquivalent: "")
        openItem.target = self
        menu.addItem(openItem)
        let statusLine = NSMenuItem(title: "当前空闲 · 后台就绪", action: nil, keyEquivalent: "")
        statusLine.isEnabled = false
        menu.addItem(statusLine)
        menu.addItem(NSMenuItem.separator())
        let quitItem = NSMenuItem(title: "退出 Octo", action: #selector(handleTrayQuit), keyEquivalent: "q")
        quitItem.target = self
        menu.addItem(quitItem)
        item.menu = menu
        statusItem = item
        trayStatusMenuItem = statusLine
    }

    func updateTray(running: Int, label: String) {
        DispatchQueue.main.async {
            if let btn = self.statusItem?.button {
                btn.title = running > 0 ? " \(running)" : ""
                btn.toolTip = label.isEmpty ? "Octo" : "Octo · \(label)"
            }
            self.trayStatusMenuItem?.title = label.isEmpty ? (running > 0 ? "运行中：\(running) 个项目" : "当前空闲 · 后台就绪") : label
        }
    }

    func setupNotifications() {
        guard Bundle.main.bundleIdentifier != nil else { return }
        let center = UNUserNotificationCenter.current()
        center.delegate = self
        center.requestAuthorization(options: [.alert, .sound, .badge]) { _, _ in }
    }

    func postNotification(title: String, body: String, projectId: String) {
        guard Bundle.main.bundleIdentifier != nil else { return }
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        if !projectId.isEmpty { content.userInfo = ["projectId": projectId] }
        let req = UNNotificationRequest(identifier: "octo-\(UUID().uuidString)", content: content, trigger: nil)
        UNUserNotificationCenter.current().add(req) { _ in }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .sound])
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler completionHandler: @escaping () -> Void) {
        let projectId = response.notification.request.content.userInfo["projectId"] as? String ?? ""
        DispatchQueue.main.async {
            self.showMainWindow()
            if !projectId.isEmpty, let data = try? JSONSerialization.data(withJSONObject: projectId), let jsArg = String(data: data, encoding: .utf8) {
                self.web.evaluateJavaScript("window.octoOpenProject?.(\(jsArg))")
            }
        }
        completionHandler()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        let bar = NSMenu()
        NSApp.mainMenu = bar
        for (title,items) in [("Octo",[("隐藏窗口","performClose:","w"),("退出 Octo","terminate:","q")]), ("编辑",[("撤销","undo:","z"),("剪切","cut:","x"),("拷贝","copy:","c"),("粘贴","paste:","v"),("全选","selectAll:","a")])] {
            let menu = NSMenu(title:title)
            bar.addItem(withTitle:title,action:nil,keyEquivalent:"").submenu=menu
            for (t,s,k) in items {menu.addItem(withTitle:t,action:Selector(s),keyEquivalent:k)}
        }
        workspace.onTrayUpdate = { [weak self] running, label in self?.updateTray(running: running, label: label) }
        workspace.onNotify = { [weak self] title, body, pid in self?.postNotification(title: title, body: body, projectId: pid) }
        setupTray()
        setupNotifications()

        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.add(self,name:"printDocument")
        config.userContentController.add(self,name:"octo")
        config.userContentController.addScriptMessageHandler(workspace,contentWorld:.page,name:"desk")
        web=WKWebView(frame:.zero,configuration:config)
        web.uiDelegate=self
        web.navigationDelegate=self
        window=NSWindow(contentRect:NSMakeRect(0,0,1220,795),styleMask:[.titled,.closable,.resizable,.miniaturizable],backing:.buffered,defer:false)
        window.delegate=self
        window.isReleasedWhenClosed=false
        window.title="Octo"
        window.appearance=NSAppearance(named:.darkAqua)
        window.backgroundColor=NSColor(calibratedWhite:0.06,alpha:1)
        window.titlebarAppearsTransparent=true
        window.contentView=web
        window.minSize=NSMakeSize(850,580)
        window.center()
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps:true)
        do {
            let fm=FileManager.default
            let data=try fm.url(for:.applicationSupportDirectory,in:.userDomainMask,appropriateFor:nil,create:true).appendingPathComponent("Octo/Projects")
            let bundledNode=Bundle.main.bundleURL.appendingPathComponent("Contents/Helpers/node").path
            let node=[bundledNode,"/usr/local/bin/node","/opt/homebrew/bin/node"].first(where:fm.isExecutableFile(atPath:))
            guard let node else {throw NSError(domain:"Octo",code:1,userInfo:[NSLocalizedDescriptionKey:"需要安装 Node.js 22.18 或更高版本"])}
            worker.executableURL=URL(fileURLWithPath:node)
            worker.arguments=[Bundle.main.resourceURL!.appendingPathComponent("src/server.mjs").path]
            worker.environment=["HOME":fm.homeDirectoryForCurrentUser.path,"OCTO_HOME":data.path,"OCTO_NATIVE":"1"]
            worker.standardInput=input
            worker.standardOutput=output
            try worker.run()
            let reader=output.fileHandleForReading
            DispatchQueue.global().async {
                var buffer=Data()
                while true {
                    let chunk=reader.availableData
                    if chunk.isEmpty { break }
                    buffer.append(chunk)
                    while let end=buffer.firstIndex(of:10) {
                        let data=Data(buffer[..<end]).base64EncodedString()
                        buffer.removeSubrange(...end)
                        DispatchQueue.main.async { self.web.evaluateJavaScript("window.octoReceive('"+data+"')") }
                    }
                }
                DispatchQueue.main.async { self.web.evaluateJavaScript("window.octoStopped?.()") }
            }
            let page=Bundle.main.resourceURL!.appendingPathComponent("web/desktop.html")
            web.loadFileURL(page,allowingReadAccessTo:page)
        } catch {NSAlert(error:error).runModal();NSApp.terminate(nil)}
    }
    func windowShouldClose(_ sender: NSWindow) -> Bool {
        if allowQuit { return true }
        sender.orderOut(nil)
        return false
    }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        showMainWindow()
        return true
    }
    func webView(_ webView: WKWebView, decidePolicyFor n: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy)->Void){
        let url=n.request.url
        decisionHandler(url?.isFileURL==true && url?.lastPathComponent=="desktop.html" ? .allow:.cancel)
    }
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?)->Void) {
        let panel=NSOpenPanel()
        panel.directoryURL=workspace.root
        panel.allowsMultipleSelection=parameters.allowsMultipleSelection
        panel.beginSheetModal(for:window){ result in completionHandler(result == .OK ? panel.urls:nil) }
    }
    func userContentController(_ userContentController: WKUserContentController,didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame else {return}
        if message.name=="octo" {
            guard let body=message.body as? String, !body.contains("\n") else {return}
            guard var request=try? JSONSerialization.jsonObject(with:Data(body.utf8)) as? [String:Any],
                let nonce=request["nonce"] as? Int,let payload=request["data"] as? [String:Any] else {return}
            do {
                if payload["action"] as? String=="restoreKey" {
                    var info=try workspace.restore()
                    info["id"]=payload["id"]
                    request["data"]=info
                }else if payload["action"] as? String=="config",payload["remember"] as? Bool==true {
                    try workspace.remember(payload)
                }
                var bytes=try JSONSerialization.data(withJSONObject:request)
                bytes.append(10)
                let line=bytes
                queue.async {try? self.input.fileHandleForWriting.write(contentsOf:line)}
            } catch {
                if let data=try? JSONSerialization.data(withJSONObject:["nonce":nonce,"data":["error":error.localizedDescription]]) {
                    web.evaluateJavaScript("window.octoReceive('"+data.base64EncodedString()+"')")
                }
            }
            return
        }
        let op=web.printOperation(with:NSPrintInfo.shared)
        op.runModal(for:window,delegate:nil,didRun:nil,contextInfo:nil)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool {false}
    func applicationWillTerminate(_ notification: Notification){allowQuit=true; if worker.isRunning {worker.terminate()}}
}
