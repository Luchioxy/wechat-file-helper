const { globalShortcut, ipcMain } = require('electron')

class Shortcuts {
  constructor() {
    this.mainWindow = null
    this.registeredShortcuts = new Map()
  }

  initialize(mainWindow) {
    this.mainWindow = mainWindow
    this.registerGlobalShortcuts()
    this.registerIPC()
  }

  registerGlobalShortcuts() {
    // 快速唤起/隐藏窗口
    this.register('CommandOrControl+Shift+H', () => {
      this.toggleWindow()
    })

    // 打开下载管理面板
    this.register('CommandOrControl+Shift+D', () => {
      this.showDownloadPanel()
    })
  }

  register(accelerator, callback) {
    try {
      const success = globalShortcut.register(accelerator, callback)
      if (success) {
        this.registeredShortcuts.set(accelerator, callback)
        console.log(`快捷键注册成功: ${accelerator}`)
      } else {
        console.error(`快捷键注册失败: ${accelerator}`)
      }
      return success
    } catch (error) {
      console.error(`快捷键注册错误: ${accelerator}`, error)
      return false
    }
  }

  unregister(accelerator) {
    globalShortcut.unregister(accelerator)
    this.registeredShortcuts.delete(accelerator)
  }

  unregisterAll() {
    globalShortcut.unregisterAll()
    this.registeredShortcuts.clear()
  }

  registerIPC() {
    // 获取已注册的快捷键列表
    ipcMain.handle('get-registered-shortcuts', () => {
      return Array.from(this.registeredShortcuts.keys())
    })

    // 检查快捷键是否已注册
    ipcMain.handle('is-shortcut-registered', (event, accelerator) => {
      return globalShortcut.isRegistered(accelerator)
    })
  }

  toggleWindow() {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return

    if (this.mainWindow.isVisible()) {
      this.mainWindow.hide()
    } else {
      if (this.mainWindow.isMinimized()) {
        this.mainWindow.restore()
      }
      this.mainWindow.show()
      this.mainWindow.focus()
    }
  }

  showDownloadPanel() {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return

    if (!this.mainWindow.isVisible()) {
      this.mainWindow.show()
    }
    this.mainWindow.focus()
    this.mainWindow.webContents.send('open-download-panel')
  }
}

module.exports = Shortcuts
