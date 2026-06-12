/**
 * 应用主逻辑
 * 处理窗口控制、主题切换、全局事件等
 */

class App {
  constructor() {
    this.isDark = false
    this.isMaximized = false

    this.init()
  }

  async init() {
    // 检测平台
    this.setupPlatform()

    // 初始化主题
    await this.initTheme()

    // 初始化窗口控制
    this.initWindowControls()

    // 初始化拖拽上传
    this.initDragAndDrop()

    // 初始化通知系统
    this.initNotifications()

    // 添加全局错误处理
    this.setupErrorHandling()

    // 监听系统主题变化
    this.watchThemeChanges()

    // 监听窗口状态变化
    this.watchWindowState()

    // 监听关闭对话框请求
    this.watchCloseDialog()
  }

  // 检测平台并添加对应class
  setupPlatform() {
    const platform = window.electronAPI.platform
    document.body.classList.add(`platform-${platform}`)
  }

  // 初始化主题
  async initTheme() {
    this.isDark = await window.electronAPI.theme.get()
    this.applyTheme(this.isDark)
  }

  // 应用主题
  applyTheme(isDark) {
    this.isDark = isDark
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light')
  }

  // 监听系统主题变化
  watchThemeChanges() {
    window.electronAPI.theme.onChange((isDark) => {
      this.applyTheme(isDark)
    })
  }

  // 全局错误处理
  setupErrorHandling() {
    window.addEventListener('error', (event) => {
      console.error('未捕获的错误:', event.error)
      this.showNotification('error', '应用错误', event.message || '发生未知错误')
    })

    window.addEventListener('unhandledrejection', (event) => {
      console.error('未处理的Promise拒绝:', event.reason)
      this.showNotification('error', '操作失败', event.reason?.message || '操作未能完成')
    })
  }

  // 初始化窗口控制按钮
  initWindowControls() {
    const btnMinimize = document.getElementById('btn-minimize')
    const btnMaximize = document.getElementById('btn-maximize')
    const btnClose = document.getElementById('btn-close')

    if (btnMinimize) {
      btnMinimize.addEventListener('click', () => {
        window.electronAPI.window.minimize()
      })
    }

    if (btnMaximize) {
      btnMaximize.addEventListener('click', () => {
        window.electronAPI.window.maximize()
      })
    }

    if (btnClose) {
      btnClose.addEventListener('click', () => {
        window.electronAPI.window.close()
      })
    }

    // 双击标题栏最大化/还原
    const titlebar = document.getElementById('titlebar')
    if (titlebar) {
      titlebar.addEventListener('dblclick', (e) => {
        // 排除按钮区域
        if (!e.target.closest('.titlebar-controls')) {
          window.electronAPI.window.maximize()
        }
      })
    }
  }

  // 监听窗口最大化状态（通过主进程推送，替代轮询）
  watchWindowState() {
    // 使用主进程推送的事件，而非轮询
    if (window.electronAPI.window.onMaximizeChange) {
      window.electronAPI.window.onMaximizeChange((isMaximized) => {
        this.isMaximized = isMaximized
        this.updateMaximizeButton(isMaximized)
      })
    }
  }

  // 更新最大化按钮状态
  updateMaximizeButton(isMaximized) {
    const btnMaximize = document.getElementById('btn-maximize')
    if (btnMaximize) {
      btnMaximize.classList.toggle('maximized', isMaximized)
      btnMaximize.title = isMaximized ? '还原' : '最大化'
    }

    // Windows平台：最大化时去掉圆角
    if (window.electronAPI.platform === 'win32') {
      document.body.classList.toggle('maximized', isMaximized)
    }
  }

  // 监听关闭对话框请求
  watchCloseDialog() {
    // 防止重复注册
    if (this._closeDialogWatched) return
    this._closeDialogWatched = true

    if (window.electronAPI.closeDialog?.onShow) {
      window.electronAPI.closeDialog.onShow(() => {
        // 检查是否已记住用户选择
        const savedAction = localStorage.getItem('closeAction')
        if (savedAction === 'minimize') {
          // 直接执行记住的选择（最小化到托盘），不弹出对话框
          window.electronAPI.closeDialog.sendChoice('minimize')
        } else {
          // 没有记住的选择，或之前选择的是退出，显示对话框
          this.showCloseDialog()
        }
      })
    }

    // 监听重置关闭选择的请求
    if (window.electronAPI.closeDialog?.onReset) {
      window.electronAPI.closeDialog.onReset(() => {
        localStorage.removeItem('closeAction')
        this.showNotification('info', '已重置', '关闭选择已重置，下次关闭时将重新询问')
      })
    }
  }

  // 显示关闭选择对话框
  showCloseDialog() {
    // 检查是否已存在对话框
    if (document.getElementById('close-dialog')) return

    const dialog = document.createElement('div')
    dialog.id = 'close-dialog'
    dialog.className = 'dialog-overlay'
    dialog.innerHTML = `
      <div class="dialog-box">
        <h3 class="dialog-title">关闭窗口</h3>
        <p class="dialog-message">您希望如何处理窗口？</p>
        <div class="dialog-buttons">
          <button class="dialog-btn secondary" id="btn-minimize-to-tray">最小化到托盘</button>
          <button class="dialog-btn primary" id="btn-exit-app">退出应用</button>
        </div>
        <label class="dialog-checkbox">
          <input type="checkbox" id="remember-choice">
          <span>记住我的选择</span>
        </label>
      </div>
    `

    document.body.appendChild(dialog)

    // 添加事件监听
    const btnMinimize = document.getElementById('btn-minimize-to-tray')
    const btnExit = document.getElementById('btn-exit-app')
    const rememberCheckbox = document.getElementById('remember-choice')

    btnMinimize.addEventListener('click', () => {
      if (rememberCheckbox.checked) {
        localStorage.setItem('closeAction', 'minimize')
      }
      window.electronAPI.closeDialog.sendChoice('minimize')
      dialog.remove()
    })

    btnExit.addEventListener('click', () => {
      // 退出时清除记住的选择，下次打开时重新询问
      localStorage.removeItem('closeAction')
      window.electronAPI.closeDialog.sendChoice('exit')
      dialog.remove()
    })

    // 点击遮罩层关闭对话框
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) {
        dialog.remove()
      }
    })

    // ESC键关闭对话框
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        dialog.remove()
        document.removeEventListener('keydown', handleEsc)
      }
    }
    document.addEventListener('keydown', handleEsc)
  }

  // 初始化拖拽上传
  initDragAndDrop() {
    const overlay = document.getElementById('drag-overlay')
    let dragCounter = 0

    // 阻止默认拖拽行为
    document.addEventListener('dragover', (e) => {
      e.preventDefault()
      e.stopPropagation()
    })

    document.addEventListener('dragenter', (e) => {
      e.preventDefault()
      e.stopPropagation()
      dragCounter++
      if (dragCounter === 1) {
        overlay.classList.remove('hidden')
      }
    })

    document.addEventListener('dragleave', (e) => {
      e.preventDefault()
      e.stopPropagation()
      dragCounter--
      if (dragCounter === 0) {
        overlay.classList.add('hidden')
      }
    })

    document.addEventListener('drop', (e) => {
      e.preventDefault()
      e.stopPropagation()
      dragCounter = 0
      overlay.classList.add('hidden')

      // 获取拖拽的文件
      const files = Array.from(e.dataTransfer.files)
      if (files.length > 0) {
        this.handleDroppedFiles(files)
      }
    })
  }

  // 处理拖拽的文件
  handleDroppedFiles(files) {
    const webview = document.getElementById('webview')
    if (!webview) return

    // 通知用户文件已接收
    this.showNotification('info', '文件已接收', `正在上传 ${files.length} 个文件...`)

    // 通过webview注入脚本来触发上传
    // 注意：这需要webview加载完成并且网页支持文件上传
    webview.executeJavaScript(`
      // 尝试触发文件选择器或上传功能
      console.log('接收到 ${files.length} 个文件');
    `).catch(err => {
      console.error('上传触发失败:', err)
    })
  }

  // 初始化通知系统
  initNotifications() {
    this.notificationContainer = document.getElementById('notification-container')
  }

  // HTML转义（防止XSS）
  escapeHtml(str) {
    if (!str) return ''
    const div = document.createElement('div')
    div.textContent = str
    return div.innerHTML
  }

  // 显示通知
  showNotification(type, title, message, duration = 3000) {
    const notification = document.createElement('div')
    notification.className = `notification ${type}`

    const iconSvg = this.getNotificationIcon(type)

    notification.innerHTML = `
      <div class="notification-icon">${iconSvg}</div>
      <div class="notification-content">
        <div class="notification-title">${this.escapeHtml(title)}</div>
        <div class="notification-message">${this.escapeHtml(message)}</div>
      </div>
      <button class="notification-close" onclick="this.parentElement.remove()">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="18" y1="6" x2="6" y2="18"/>
          <line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    `

    this.notificationContainer.appendChild(notification)

    // 自动移除
    if (duration > 0) {
      setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease forwards'
        setTimeout(() => notification.remove(), 300)
      }, duration)
    }
  }

  // 获取通知图标
  getNotificationIcon(type) {
    const icons = {
      success: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#07c160" stroke-width="2">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
        <polyline points="22 4 12 14.01 9 11.01"/>
      </svg>`,
      error: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fa5151" stroke-width="2">
        <circle cx="12" cy="12" r="10"/>
        <line x1="15" y1="9" x2="9" y2="15"/>
        <line x1="9" y1="9" x2="15" y2="15"/>
      </svg>`,
      info: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#10aeff" stroke-width="2">
        <circle cx="12" cy="12" r="10"/>
        <line x1="12" y1="16" x2="12" y2="12"/>
        <line x1="12" y1="8" x2="12.01" y2="8"/>
      </svg>`
    }
    return icons[type] || icons.info
  }
}

// 创建全局应用实例
window.app = new App()
