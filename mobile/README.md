# Octo Mobile · iOS & Android

## 1. 立即可用的手机端（免商店、免安装包，支持公网远程）

在 iOS Safari 或 Android Chrome / Edge 打开：

- `https://auth.octodesk.cn/mobile`

登录与电脑端相同的 Octo 账号即可随时查看 Done / Chat / Plan 并远程发送指令（**不要求同一 Wi-Fi，4G/5G 公网直连**；计算与文件留在你的电脑主机上）。

- **iPhone / iPad**：Safari 打开后点底部分享按钮 → **「添加到主屏幕」**，即作为独立全屏 App 运行。
- **Android**：Chrome / Edge 打开后点提示的 **「安装 Octo」**（或菜单「添加到主屏幕 / 安装应用」）。

## 2. 原生 `.apk` / `.ipa` 打包工程（Capacitor）

如需编译上架用 Android APK 或 iOS IPA，可在安装有 Android Studio SDK（Android）或完整版 Xcode（iOS）的环境下执行：

```sh
cd mobile
npm install
npx cap add android   # 生成 Android 工程（需 Android SDK）
npx cap add ios       # 生成 iOS 工程（需完整版 Xcode）
npx cap sync
```
