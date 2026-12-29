import Cocoa
import WebKit

@main
class Desk: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler {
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
    let output=Pipe()
    let queue=DispatchQueue(label:"octo.write")
    func applicationDidFinishLaunching(_ notification: Notification) {
        let bar = NSMenu()
        NSApp.mainMenu = bar
        for (title,items) in [("Octo",[("退出 Octo","terminate:","q")]), ("编辑",[("撤销","undo:","z"),("剪切","cut:","x"),("拷贝","copy:","c"),("粘贴","paste:","v"),("全选","selectAll:","a")])] {
            let menu = NSMenu(title:title)
            bar.addItem(withTitle:title,action:nil,keyEquivalent:"").submenu=menu
            for (t,s,k) in items {menu.addItem(withTitle:t,action:Selector(s),keyEquivalent:k)}
        }
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.add(self,name:"printDocument")
        config.userContentController.add(self,name:"octo")
        config.userContentController.addScriptMessageHandler(workspace,contentWorld:.page,name:"desk")
        web=WKWebView(frame:.zero,configuration:config)
        web.uiDelegate=self
        web.navigationDelegate=self
        window=NSWindow(contentRect:NSMakeRect(0,0,1220,795),styleMask:[.titled,.closable,.resizable,.miniaturizable],backing:.buffered,defer:false)
        window.title="Octo"
        window.appearance=NSAppearance(named:.darkAqua)
        window.backgroundColor=NSColor(calibratedWhite:0.13,alpha:1)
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
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool {true}
    func applicationWillTerminate(_ notification: Notification){if worker.isRunning {worker.terminate()}}
}
