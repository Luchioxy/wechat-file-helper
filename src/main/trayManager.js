const { Tray, Menu, nativeImage, app } = require('electron')
const path = require('path')
const fs = require('fs')

class TrayManager {
  constructor() {
    this.tray = null
    this.mainWindow = null
  }

  initialize(mainWindow) {
    this.mainWindow = mainWindow
    this.createTray()
  }

  createTray() {
    // 创建托盘图标
    let icon = this.loadTrayIcon()

    // macOS需要调整图标大小
    if (process.platform === 'darwin') {
      icon.setTemplateImage(true)
    }

    this.tray = new Tray(icon.resize({ width: 16, height: 16 }))
    this.tray.setToolTip('微信文件传输助手')

    // 创建右键菜单
    this.updateContextMenu()

    // 点击托盘图标显示/隐藏窗口
    this.tray.on('click', () => {
      this.toggleWindow()
    })

    // 双击托盘图标显示窗口（Windows）
    this.tray.on('double-click', () => {
      this.showWindow()
    })

    // 监听窗口事件更新菜单
    this.mainWindow.on('show', () => this.updateContextMenu())
    this.mainWindow.on('hide', () => this.updateContextMenu())
  }

  loadTrayIcon() {
    // 尝试从文件加载图标
    let iconPath
    if (process.platform === 'darwin') {
      iconPath = path.join(__dirname, '../../assets/tray/trayTemplate.png')
    } else {
      iconPath = path.join(__dirname, '../../assets/tray/tray.png')
    }

    if (fs.existsSync(iconPath)) {
      return nativeImage.createFromPath(iconPath)
    }

    // 如果文件不存在，生成一个简单的图标
    return this.createDefaultIcon()
  }

  createDefaultIcon() {
    // 创建一个简单的绿色圆形图标 (16x16 PNG)
    const size = 16
    const canvas = Buffer.alloc(size * size * 4) // RGBA

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4
        const dx = x - size / 2
        const dy = y - size / 2
        const dist = Math.sqrt(dx * dx + dy * dy)

        if (dist < size / 2 - 1) {
          // 微信绿色
          canvas[idx] = 7      // R
          canvas[idx + 1] = 193  // G
          canvas[idx + 2] = 96   // B
          canvas[idx + 3] = 255  // A
        } else {
          canvas[idx] = 0
          canvas[idx + 1] = 0
          canvas[idx + 2] = 0
          canvas[idx + 3] = 0
        }
      }
    }

    return nativeImage.createFromBuffer(canvas, { width: size, height: size })
  }

  updateContextMenu() {
    // 托盘已销毁时不执行
    if (!this.tray) return

    const isVisible = this.mainWindow.isVisible()

    const contextMenu = Menu.buildFromTemplate([
      {
        label: '显示窗口',
        click: () => this.showWindow(),
        visible: !isVisible
      },
      {
        label: '隐藏窗口',
        click: () => this.hideWindow(),
        visible: isVisible
      },
      { type: 'separator' },
      {
        label: '下载管理',
        click: () => {
          this.showWindow()
          this.mainWindow.webContents.send('open-download-panel')
        }
      },
      { type: 'separator' },
      {
        label: '置顶窗口',
        type: 'checkbox',
        checked: this.mainWindow.isAlwaysOnTop(),
        click: (menuItem) => {
          this.mainWindow.setAlwaysOnTop(menuItem.checked)
        }
      },
      { type: 'separator' },
      {
        label: '重置关闭选择',
        click: () => {
          this.mainWindow.webContents.send('reset-close-action')
        }
      },
      {
        label: '关于',
        click: () => this.showAbout()
      },
      { type: 'separator' },
      {
        label: '退出',
        click: () => {
          this.destroy()
          app.quit()
        }
      }
    ])

    this.tray.setContextMenu(contextMenu)
  }

  toggleWindow() {
    if (this.mainWindow.isVisible()) {
      this.hideWindow()
    } else {
      this.showWindow()
    }
  }

  showWindow() {
    if (this.mainWindow.isMinimized()) {
      this.mainWindow.restore()
    }
    this.mainWindow.show()
    this.mainWindow.focus()
  }

  hideWindow() {
    this.mainWindow.hide()
  }

  showAbout() {
    const { dialog } = require('electron')
    dialog.showMessageBox(this.mainWindow, {
      type: 'info',
      title: '关于',
      message: '微信文件传输助手',
      detail: `版本: ${app.getVersion()}\n基于Electron构建的桌面客户端`,
      buttons: ['确定']
    })
  }

  destroy() {
    if (this.tray) {
      this.tray.destroy()
      this.tray = null
    }
  }
}

module.exports = TrayManager
