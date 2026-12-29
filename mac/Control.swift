import Cocoa
import ApplicationServices

func finish(_ obj:[String:Any]) -> Never {
    FileHandle.standardOutput.write(try! JSONSerialization.data(withJSONObject:obj))
    exit(0)
}
func fail(_ message:String) -> Never { finish(["error":message]) }
func attr(_ el:AXUIElement,_ key:String)->CFTypeRef? {
    var v:CFTypeRef?
    guard AXUIElementCopyAttributeValue(el,key as CFString,&v) == .success else{return nil}
    return v
}
func string(_ el:AXUIElement,_ key:String)->String { (attr(el,key) as? String) ?? "" }
func childList(_ el:AXUIElement)->[AXUIElement]{
    return (attr(el,"AXChildren") as? [AXUIElement]) ?? []
}
let data=FileHandle.standardInput.readDataToEndOfFile()
guard let req=try? JSONSerialization.jsonObject(with:data) as? [String:Any],
      let bundle=req["bundle"] as? String, let op=req["op"] as? String else {fail("操作格式不正确")}
guard let url=NSWorkspace.shared.urlForApplication(withBundleIdentifier:bundle) else {fail("找不到指定应用")}
if op=="open"{
    let config=NSWorkspace.OpenConfiguration()
    NSWorkspace.shared.openApplication(at:url,configuration:config){ app,error in
        if error != nil {fail("未能启动应用")}
        finish(["result":"已启动指定应用"])
    }
    RunLoop.main.run()
}
guard AXIsProcessTrusted() else {fail("请在系统设置 → 隐私与安全性 → 辅助功能中允许 Octo 控制应用，再重试。")}
guard let app=NSRunningApplication.runningApplications(withBundleIdentifier:bundle).first else {fail("请先打开选中的应用")}
let root=AXUIElementCreateApplication(app.processIdentifier)
AXUIElementSetMessagingTimeout(root,1)
guard let win=attr(root,"AXFocusedWindow") else {fail("找不到应用窗口，请先打开文档或窗口")}
let window=win as! AXUIElement
let title=string(window,"AXTitle")
var nodes=[[String:Any]](), elements=[AXUIElement]()
var visited=0
func visit(_ el:AXUIElement,_ path:String,_ depth:Int){
    if depth>14 || visited>=500 || nodes.count>=100 {return}
    visited+=1
    let role=string(el,"AXRole"), sub=string(el,"AXSubrole")
    if sub=="AXSecureTextField" || role=="AXSecureTextField" {return}
    let label=[string(el,"AXTitle"),string(el,"AXDescription")].filter{!$0.isEmpty}.joined(separator:" ")
    let value=String(string(el,"AXValue").prefix(180))
    var actions:CFArray?
    AXUIElementCopyActionNames(el,&actions)
    let press=((actions as? [String]) ?? []).contains("AXPress")
    var settable:DarwinBoolean=false
    AXUIElementIsAttributeSettable(el,"AXValue" as CFString,&settable)
    let edit=settable.boolValue && ["AXTextField","AXTextArea","AXComboBox"].contains(role)
    if press || edit || !value.isEmpty || !label.isEmpty {
        nodes.append(["id":nodes.count,"path":path,"role":role,"label":String(label.prefix(100)),"value":value,"press":press,"edit":edit])
        elements.append(el)
    }
    for (i,c) in childList(el).prefix(150).enumerated(){visit(c,path+"."+String(i),depth+1)}
}
visit(window,"0",0)
let state:[String:Any]=["window":title,"pid":Int(app.processIdentifier),"nodes":nodes]
if op=="inspect" { finish(state) }
guard let expected=req["expected"] as? [String:Any],let id=expected["id"] as? Int,
      id>=0,id<nodes.count,req["window"] as? String==title,req["pid"] as? Int==Int(app.processIdentifier),
      NSDictionary(dictionary:nodes[id]).isEqual(to:expected) else {fail("窗口内容已变化，请重新查看窗口后再操作")}
let el=elements[id]
if op=="press",nodes[id]["press"] as? Bool==true {
    guard AXUIElementPerformAction(el,"AXPress" as CFString) == .success else {fail("点击未得到确认，请核对应用")}
    finish(["result":"应用接受了点击操作，请检查新窗口状态"])
}
if op=="fill",nodes[id]["edit"] as? Bool==true,let value=req["text"] as? String {
    guard AXUIElementSetAttributeValue(el,"AXValue" as CFString,value as CFString) == .success else {fail("应用未确认写入，请核对输入框")}
    finish(["result":"已请求替换输入框内容，请检查新窗口状态"])
}
fail("当前控件不支持此操作")
