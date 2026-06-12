const { app, BrowserWindow, ipcMain, session, nativeTheme, shell } = require('electron')
const path = require('path')
const DownloadManager = require('./downloadManager')
const TrayManager = require('./trayManager')
const Shortcuts = require('./shortcuts')

class FileHelperApp {
  constructor() {
    this.mainWindow = null
    this.downloadManager = new DownloadManager()
    this.trayManager = new TrayManager()
    this.shortcuts = new Shortcuts()
    this.isDev = process.argv.includes('--dev')

    // 计算 webview preload 的绝对路径（打包后也能正确解析）
    this.webviewPreloadPath = path.join(__dirname, '../preload/webview-preload.js')
  }

  async createWindow() {
    // 创建主窗口
    this.mainWindow = new BrowserWindow({
      width: 1200,
      height: 800,
      minWidth: 800,
      minHeight: 600,
      frame: false,
      titleBarStyle: 'hidden',
      trafficLightPosition: { x: 16, y: 16 }, // macOS交通灯位置
      backgroundColor: '#00000000',
      vibrancy: 'under-window', // macOS毛玻璃
      visualEffectState: 'active',
      roundedCorners: true,
      webPreferences: {
        preload: path.join(__dirname, '../preload/preload.js'),
        webviewTag: true,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    })

    // 加载主页面
    await this.mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))

    // 开发模式打开DevTools
    if (this.isDev) {
      this.mainWindow.webContents.openDevTools()
    }

    // 初始化下载管理器
    this.downloadManager.initialize(this.mainWindow)

    // 初始化系统托盘
    this.trayManager.initialize(this.mainWindow)

    // 初始化快捷键
    this.shortcuts.initialize(this.mainWindow)

    // 监听 webview 创建事件，动态设置 preload 路径和安全限制
    this.mainWindow.webContents.on('did-attach-webview', (event, webContents) => {
      // 限制新窗口打开：只允许微信文件传输助手域名
      webContents.setWindowOpenHandler(({ url }) => {
        if (this.isAllowedUrl(url)) {
          return { action: 'allow' }
        }
        // 其他链接在默认浏览器中打开
        shell.openExternal(url)
        return { action: 'deny' }
      })

      // 限制 webview 内部导航：防止重定向到恶意网站
      webContents.on('will-navigate', (event, url) => {
        if (!this.isAllowedUrl(url)) {
          event.preventDefault()
          console.warn('webview 导航被拦截:', url)
        }
      })
    })

    // 拦截窗口关闭事件，询问用户选择最小化到托盘还是退出
    this.mainWindow.on('close', (event) => {
      // 如果是强制退出（如系统关机、任务管理器），直接退出
      if (this.isForceQuit) {
        return
      }

      // 阻止默认关闭行为
      event.preventDefault()

      // 通知渲染进程显示关闭选择对话框
      this.mainWindow.webContents.send('show-close-dialog')
    })

    // 窗口关闭事件
    this.mainWindow.on('closed', () => {
      this.mainWindow = null
    })

    // 监听窗口最大化状态变化（替代渲染进程轮询）
    let lastMaximized = this.mainWindow.isMaximized()
    this.mainWindow.on('resize', () => {
      const isMaximized = this.mainWindow.isMaximized()
      if (isMaximized !== lastMaximized) {
        lastMaximized = isMaximized
        this.mainWindow.webContents.send('window-maximize-change', isMaximized)
      }
    })

    // 发送系统主题到渲染进程
    this.sendThemeToRenderer()

    // 监听系统主题变化
    nativeTheme.on('updated', () => {
      this.sendThemeToRenderer()
    })
  }

  sendThemeToRenderer() {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('theme-change', nativeTheme.shouldUseDarkColors)
    }
  }

  // 验证 URL 是否允许访问（精确匹配域名）
  isAllowedUrl(url) {
    try {
      const parsedUrl = new URL(url)
      // 只允许 https 协议和微信文件传输助手域名
      return parsedUrl.protocol === 'https:' && parsedUrl.hostname === 'filehelper.weixin.qq.com'
    } catch {
      return false
    }
  }

  setupIPC() {

    // 窗口控制
    ipcMain.handle('window-minimize', () => {
      this.mainWindow?.minimize()
    })

    ipcMain.handle('window-maximize', () => {
      if (this.mainWindow?.isMaximized()) {
        this.mainWindow.unmaximize()
      } else {
        this.mainWindow?.maximize()
      }
    })

    ipcMain.handle('window-close', () => {
      this.mainWindow?.close()
    })

    ipcMain.handle('window-is-maximized', () => {
      return this.mainWindow?.isMaximized() || false
    })

    // 获取系统主题
    ipcMain.handle('get-system-theme', () => {
      return nativeTheme.shouldUseDarkColors
    })

    // 获取 webview preload 路径
    ipcMain.handle('get-webview-preload-path', () => {
      return this.webviewPreloadPath
    })

    // 打开外部链接
    ipcMain.handle('open-external', (event, url) => {
      // 安全验证：只允许 http/https 链接
      if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
        shell.openExternal(url)
      }
    })

    // 打开文件
    ipcMain.handle('open-file', (event, filePath) => {
      shell.openPath(filePath)
    })

    // 打开文件所在文件夹
    ipcMain.handle('show-in-folder', (event, filePath) => {
      shell.showItemInFolder(filePath)
    })

    // 处理关闭对话框选择
    ipcMain.handle('close-dialog-choice', (event, choice) => {
      if (choice === 'minimize') {
        // 最小化到托盘
        this.mainWindow?.hide()
      } else if (choice === 'exit') {
        // 退出应用
        this.isForceQuit = true
        app.quit()
      }
    })
  }

  async initialize() {
    // 单实例锁：只允许运行一个实例
    const gotLock = app.requestSingleInstanceLock()
    if (!gotLock) {
      // 已有实例在运行，退出当前实例
      app.quit()
      return
    }

    // 第二个实例启动时，激活已有窗口
    app.on('second-instance', () => {
      if (this.mainWindow) {
        if (this.mainWindow.isMinimized()) {
          this.mainWindow.restore()
        }
        if (!this.mainWindow.isVisible()) {
          this.mainWindow.show()
        }
        this.mainWindow.focus()
      }
    })

    // 等待应用就绪
    await app.whenReady()

    // 设置IPC处理
    this.setupIPC()

    // 创建窗口
    await this.createWindow()

    // macOS: 点击dock图标时重新创建窗口
    app.on('activate', async () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        await this.createWindow()
      }
    })

    // 所有窗口关闭时的处理
    app.on('window-all-closed', () => {
      // macOS上不退出应用，保留在托盘
      if (process.platform !== 'darwin') {
        app.quit()
      }
    })

    // 应用退出前清理
    app.on('before-quit', () => {
      this.downloadManager.cleanup()
      this.trayManager.destroy()
      this.shortcuts.unregisterAll()
    })
  }
}

// 创建并启动应用
const fileHelperApp = new FileHelperApp()
fileHelperApp.initialize().catch(console.error)
