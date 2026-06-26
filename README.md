# ClipNest

ClipNest 是一个轻量、快速、本地优先的 Windows 剪贴板历史工具。它平时藏在系统托盘里，会把复制过的文字保存到本地 SQLite 数据库，并可以通过 `Ctrl+Shift+V` 打开一个极简命令面板风格的历史窗口。

## 功能

- Windows 托盘小工具
- `Ctrl+Shift+V` 全局快捷键
- 使用本地 SQLite 保存剪贴板文字历史
- 支持搜索历史记录
- 支持收藏常用片段
- 点击或按 Enter 即可重新复制某条记录
- 可在托盘菜单中暂停或恢复记录
- 支持清空非收藏记录
- 本地隐私优先：无云同步、无上传、无需账号

## 环境要求

- Windows
- 推荐 Node.js 20 或更新版本
- npm

## 本地开发

```powershell
npm install
npm start
```

运行测试：

```powershell
npm test
```

打包 Windows 免安装版：

```powershell
npm run dist
```

如果 Electron 下载较慢，可以先设置镜像：

```powershell
$env:ELECTRON_MIRROR='https://npmmirror.com/mirrors/electron/'
$env:ELECTRON_BUILDER_BINARIES_MIRROR='https://npmmirror.com/mirrors/electron-builder-binaries/'
npm run dist
```

## 隐私说明

ClipNest 只会在本地记录文字剪贴板内容。它不会上传剪贴板数据，也不需要登录账号。

## 许可证

MIT
