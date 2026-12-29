using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;

namespace OctoLauncher {
  static class Program {
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern int MessageBoxW(IntPtr hWnd, string text, string caption, uint type);

    [STAThread]
    static void Main() {
      string dir = AppDomain.CurrentDomain.BaseDirectory;
      string bundledNode = Path.Combine(dir, "runtime", "node.exe");
      string node = File.Exists(bundledNode) ? bundledNode : "node.exe";
      string launch = Path.Combine(dir, "windows", "launch.mjs");
      if (!File.Exists(launch)) {
        MessageBoxW(IntPtr.Zero, "找不到启动文件 windows\\launch.mjs，请重新安装 Octo。", "Octo", 0x10);
        return;
      }
      var psi = new ProcessStartInfo {
        FileName = node,
        Arguments = "\"" + launch + "\"",
        WorkingDirectory = dir,
        UseShellExecute = false,
        CreateNoWindow = true
      };
      try {
        Process.Start(psi);
      } catch (Exception ex) {
        MessageBoxW(IntPtr.Zero, "无法启动 Octo：\n" + ex.Message, "Octo", 0x10);
      }
    }
  }
}
