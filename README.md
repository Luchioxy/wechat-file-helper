# 微信文件传输助手桌面客户端

一个独立运行在后台的微信文件传输助手桌面客户端，基于 Electron 构建。

## ✨ 功能特性

- 🖥️ **独立桌面应用** - 无需打开浏览器，独立运行在后台
- 📁 **完整下载管理** - 支持下载进度、暂停/继续、下载历史
- 🎨 **现代化界面** - 毛玻璃效果、圆角窗口、自适应深色/浅色主题
- ⌨️ **快捷键支持** - 全局快捷键快速唤起窗口
- 🖱️ **拖拽上传** - 支持拖拽文件到窗口上传
- 🔔 **系统托盘** - 最小化到托盘，后台常驻运行
- 🔒 **安全可靠** - 完善的安全策略和路径验证

## 📦 安装

### 克隆项目

```bash
git clone https://github.com/Luchioxy/wechat-file-helper.git
cd wechat-file-helper
```

### 安装依赖

```bash
npm install
```

### 运行

```bash
# 开发模式（带调试工具）
npm run dev

# 正常模式
npm start
```

### 打包

```bash
# 打包 Windows 版本
npm run build:win
```

打包后的文件在 `dist/` 目录下。

## ⌨️ 快捷键

### 全局快捷键

| 快捷键 | 功能 |
|--------|------|
| `Ctrl + Shift + H` | 快速唤起/隐藏窗口 |
| `Ctrl + Shift + D` | 打开下载管理面板 |

### 窗口内快捷键

| 快捷键 | 功能 |
|--------|------|
| `Ctrl + V` | 粘贴文件触发上传 |
| `Esc` | 关闭弹窗 |

## 📁 项目结构

```
wechat-file-helper/
├── src/
│   ├── main/                # 主进程
│   │   ├── index.js        # 应用入口
│   │   ├── downloadManager.js  # 下载管理
│   │   ├── trayManager.js  # 系统托盘
│   │   └── shortcuts.js    # 快捷键管理
│   ├── renderer/           # 渲染进程
│   │   ├── index.html      # 主页面
│   │   ├── scripts/        # JavaScript
│   │   └── styles/         # CSS 样式
│   └── preload/            # 预加载脚本
│       ├── preload.js      # 主预加载
│       └── webview-preload.js  # WebView 预加载
├── assets/                 # 资源文件
├── package.json            # 项目配置
└── README.md               # 说明文档
```

## 🛠️ 技术栈

- [Electron](https://www.electronjs.org/) - 跨平台桌面应用框架
- [electron-store](https://github.com/sindresorhus/electron-store) - 数据持久化
- [uuid](https://www.npmjs.com/package/uuid) - 唯一标识符生成

## 📋 功能说明

### 关闭窗口选择

点击关闭按钮时，可以选择：
- **最小化到托盘** - 应用继续在后台运行
- **退出应用** - 完全退出

勾选"记住我的选择"可跳过询问，通过托盘菜单可重置选择。

### 下载管理

- 自动捕获文件下载
- 显示下载进度和速度
- 支持暂停/继续/取消
- 下载历史记录

### 主题切换

自动跟随系统深色/浅色模式，也可手动切换。

## 📄 许可证

[MIT License](LICENSE)

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！
