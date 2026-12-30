import Cocoa
import CoreImage
import Security
import WebKit

final class Workspace: NSObject, WKScriptMessageHandlerWithReply {
    var root: URL?
    var onTrayUpdate: ((Int, String) -> Void)?
    var onNotify: ((String, String, String) -> Void)?
    private var keyQuery: [String: Any] {
        [kSecClass as String:kSecClassGenericPassword,
         kSecAttrService as String:"local.octodesk.Octo.direct",
         kSecAttrAccount as String:"DeepSeek"]
    }
    func remember(_ request:[String:Any]) throws {
        guard let base=request["base"] as? String,
              let url=URL(string:base),url.scheme=="https",url.host=="api.deepseek.com",
              url.user==nil,url.password==nil,url.port==nil,url.query==nil,url.fragment==nil,
              let model=request["model"] as? String, !model.isEmpty,
              let key=request["key"] as? String, !key.isEmpty else {throw failure("请输入有效的 DeepSeek 官方地址、模型名和密钥。")}
        let data=try JSONSerialization.data(withJSONObject:["model":model,"base":base,"key":key])
        let patch=[kSecValueData as String:data]
        var status=SecItemUpdate(keyQuery as CFDictionary,patch as CFDictionary)
        if status==errSecItemNotFound {
            var query=keyQuery
            query[kSecAttrAccessible as String]=kSecAttrAccessibleWhenUnlockedThisDeviceOnly
            query[kSecValueData as String]=data
            status=SecItemAdd(query as CFDictionary,nil)
        }
        if status != errSecSuccess { throw failure("钥匙串未保存。可以取消勾选后重试。") }
    }
    func restore() throws -> [String:Any] {
        var query=keyQuery
        query[kSecReturnData as String]=true
        var result:CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary,&result)==errSecSuccess,
            let data=result as? Data, let info=try JSONSerialization.jsonObject(with:data) as? [String:String],
            let base=info["base"], URL(string:base)?.host=="api.deepseek.com",
            let model=info["model"],let key=info["key"]
            else {throw failure("未读取到保存的 DeepSeek 信息，请手动填写。")}
        return ["action":"config","base":base,"model":model,"key":key]
    }
    func failure(_ message:String) -> NSError {
        NSError(domain:"Octo",code:3,userInfo:[NSLocalizedDescriptionKey:message])
    }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage, replyHandler reply: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame,let params=message.body as? [String:String] else{reply(nil,"未知操作");return}
        switch params["action"] {
        case "validate":
            let path=((params["path"] ?? "") as NSString).expandingTildeInPath
            var directory: ObjCBool=false
            let fm=FileManager.default
            guard path.hasPrefix("/"),fm.fileExists(atPath:path,isDirectory:&directory),directory.boolValue,
                  fm.isWritableFile(atPath:path) else {reply(nil,"请选一个存在且可写的文件夹。");return}
            let confirmed=URL(fileURLWithPath:path,isDirectory:true).resolvingSymlinksInPath()
            root=confirmed
            reply(confirmed.path,nil)
        case "folder":
            guard let window=message.webView?.window else{reply(nil,"窗口未就绪");return}
            let picker=NSOpenPanel()
            picker.canChooseFiles=false
            picker.canChooseDirectories=true
            picker.allowsMultipleSelection=false
            picker.canCreateDirectories=true
            picker.prompt="选择项目文件夹"
            picker.message="Octo 将在这里新建独立的成果目录，不会自动上传目录中的文件。"
            picker.directoryURL=root
            picker.beginSheetModal(for:window){response in
                if response == .OK, let url=picker.url {
                    self.root=url
                    reply(url.path,nil)
                } else {reply("",nil)}
            }
        case "theme":
            guard let window=message.webView?.window,let theme=params["theme"],["dark","light"].contains(theme) else{reply(nil,"主题无效");return}
            window.appearance=NSAppearance(named:theme=="light" ? .aqua : .darkAqua)
            window.backgroundColor=NSColor(calibratedWhite:theme=="light" ? 0.96 : 0.13,alpha:1)
            reply(true,nil)
        case "openReleases":
            reply(NSWorkspace.shared.open(URL(string:"https://github.com/DavideLeee/Octo/releases")!),nil)
        case "openWebsite":
            reply(NSWorkspace.shared.open(URL(string:"https://octodesk.cn")!),nil)
        case "openAuth":
            guard let raw=params["url"],let url=URL(string:raw),
                  let parts=URLComponents(url:url,resolvingAgainstBaseURL:false),
                  parts.user==nil,parts.password==nil,parts.fragment==nil,
                  parts.path=="/login",parts.queryItems?.contains(where:{$0.name=="session" && !($0.value ?? "").isEmpty})==true,
                  parts.scheme=="https" || (parts.scheme=="http" && ["127.0.0.1","localhost","::1","[::1]"].contains(parts.host ?? "")) else {
                reply(nil,"无效的账户授权地址");return
            }
            reply(NSWorkspace.shared.open(url),nil)
        case "mobileQR":
            guard let raw=params["url"],raw.utf8.count<1000,let url=URL(string:raw),
                  let parts=URLComponents(url:url,resolvingAgainstBaseURL:false),parts.scheme=="https",
                  parts.host != nil,parts.user==nil,parts.password==nil,parts.query==nil,parts.fragment==nil,parts.path=="/mobile",
                  let filter=CIFilter(name:"CIQRCodeGenerator") else {reply(nil,"无效的手机工作台地址");return}
            filter.setValue(Data(raw.utf8),forKey:"inputMessage")
            filter.setValue("M",forKey:"inputCorrectionLevel")
            guard let out=filter.outputImage else {reply(nil,"无法生成二维码");return}
            let scaled=out.transformed(by:CGAffineTransform(scaleX:8,y:8))
            guard let image=CIContext().createCGImage(scaled,from:scaled.extent),
                  let png=NSBitmapImageRep(cgImage:image).representation(using:.png,properties:[:]) else {reply(nil,"无法生成二维码");return}
            reply(png.base64EncodedString(),nil)
        case "openMobile":
            guard let raw=params["url"],let url=URL(string:raw),
                  let parts=URLComponents(url:url,resolvingAgainstBaseURL:false),
                  parts.user==nil,parts.password==nil,parts.fragment==nil,parts.query==nil,parts.path=="/mobile",
                  parts.scheme=="https" || (parts.scheme=="http" && ["127.0.0.1","localhost","::1","[::1]"].contains(parts.host ?? "")) else {
                reply(nil,"无效的手机工作台地址");return
            }
            reply(NSWorkspace.shared.open(url),nil)
        case "openTranscript":
            let path=params["path"] ?? ""
            let fm=FileManager.default
            let base=fm.urls(for:.applicationSupportDirectory,in:.userDomainMask).first!.appendingPathComponent("Octo/Projects/.browser").resolvingSymlinksInPath()
            let url=URL(fileURLWithPath:path).resolvingSymlinksInPath()
            guard url.deletingLastPathComponent().path==base.path,url.pathExtension=="html",fm.fileExists(atPath:url.path) else{reply(nil,"无效的本地对话文件");return}
            reply(NSWorkspace.shared.open(url),nil)
        case "reveal":
            let path=params["path"] ?? ""
            guard path.hasPrefix("/"), FileManager.default.fileExists(atPath:path) else{reply(nil,"找不到文件或文件夹");return}
            let url=URL(fileURLWithPath:path)
            NSWorkspace.shared.activateFileViewerSelecting([url])
            reply(true,nil)
        case "trayStatus":
            let running = Int(params["running"] ?? "0") ?? 0
            let label = params["label"] ?? ""
            onTrayUpdate?(running, label)
            reply(true, nil)
        case "notify":
            let title = params["title"] ?? "Octo"
            let body = params["body"] ?? ""
            let projectId = params["projectId"] ?? ""
            onNotify?(title, body, projectId)
            reply(true, nil)
        case "pickFilesOrFolders":
            guard let window=message.webView?.window else{reply(nil,"窗口未就绪");return}
            let picker=NSOpenPanel()
            picker.canChooseFiles=true
            picker.canChooseDirectories=true
            picker.allowsMultipleSelection=true
            picker.prompt="接入到项目"
            picker.message="小文件自动附入项目，大文件与文件夹以零拷贝方式只读引用。"
            picker.directoryURL=root
            picker.beginSheetModal(for:window){response in
                if response == .OK {
                    reply(picker.urls.map{$0.resolvingSymlinksInPath().path},nil)
                } else {reply([],nil)}
            }
        case "pickSkill":
            guard let window=message.webView?.window else{reply(nil,"窗口未就绪");return}
            let picker=NSOpenPanel()
            picker.canChooseFiles=true
            picker.canChooseDirectories=true
            picker.allowsMultipleSelection=false
            picker.prompt="选择 Skill"
            picker.message="请选择 SKILL.md 文件或包含 SKILL.md 的文件夹。"
            picker.directoryURL=root
            picker.beginSheetModal(for:window){response in
                if response == .OK, let url=picker.url {
                    reply(url.resolvingSymlinksInPath().path,nil)
                } else {reply("",nil)}
            }
        case "applyUpdate":
            let zipPath = params["zipPath"] ?? ""
            let fm = FileManager.default
            guard zipPath.hasSuffix(".zip"), fm.fileExists(atPath: zipPath),
                  (zipPath.hasPrefix(NSTemporaryDirectory()) || zipPath.hasPrefix("/tmp/") || zipPath.hasPrefix("/private/tmp/") || zipPath.hasPrefix("/var/folders/") || zipPath.hasPrefix("/private/var/folders/")) else {
                reply(nil, "无效的更新包路径"); return
            }
            let currentApp = Bundle.main.bundleURL.path
            guard currentApp.hasSuffix(".app") else { reply(nil, "仅支持已打包的桌面应用自动更新"); return }
            let parentDir = Bundle.main.bundleURL.deletingLastPathComponent().path
            if !fm.isWritableFile(atPath: parentDir) {
                NSWorkspace.shared.activateFileViewerSelecting([URL(fileURLWithPath: zipPath)])
                reply(nil, "当前安装目录不可直接覆盖，已在访达中定位更新包，请手动解压覆盖。"); return
            }
            let stageDir = NSTemporaryDirectory() + "octo-update-stage-\(UUID().uuidString)"
            let unzip = Process()
            unzip.executableURL = URL(fileURLWithPath: "/usr/bin/ditto")
            unzip.arguments = ["-xk", zipPath, stageDir]
            do {
                try unzip.run(); unzip.waitUntilExit()
                let stagedApp = stageDir + "/Octo.app"
                guard unzip.terminationStatus == 0, fm.fileExists(atPath: stagedApp + "/Contents/MacOS/Octo") else {
                    try? fm.removeItem(atPath: stageDir)
                    reply(nil, "更新包解压失败"); return
                }
                let q: (String) -> String = { "'" + $0.replacingOccurrences(of: "'", with: "'\\''") + "'" }
                let script = "sleep 0.9 && rm -rf \(q(currentApp)) && /usr/bin/ditto \(q(stagedApp)) \(q(currentApp)) && rm -rf \(q(stageDir)) && rm -f \(q(zipPath)) && /usr/bin/open \(q(currentApp))"
                let helper = Process()
                helper.executableURL = URL(fileURLWithPath: "/bin/sh")
                helper.arguments = ["-c", script]
                try helper.run()
                reply(true, nil)
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { NSApp.terminate(nil) }
            } catch {
                try? fm.removeItem(atPath: stageDir)
                reply(nil, "自动安装失败：\(error.localizedDescription)")
            }
        case "forget":
            let status=SecItemDelete(keyQuery as CFDictionary)
            if status==errSecSuccess || status==errSecItemNotFound {reply(true,nil)}else{reply(nil,"钥匙串删除失败")}
        default: reply(nil,"未知操作")
        }
    }
}
