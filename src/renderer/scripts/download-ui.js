/**
 * 下载管理UI脚本
 * 处理下载面板的显示、下载列表的渲染和交互
 */

class DownloadUI {
  constructor() {
    this.panel = null
    this.downloadList = null
    this.badge = null
    this.activeTab = 'active'
    this.activeDownloads = new Map()
    this.downloadHistory = []

    this.init()
  }

  init() {
    this.panel = document.getElementById('download-panel')
    this.downloadList = document.getElementById('download-list')
    this.badge = document.getElementById('download-badge')

    this.setupEventListeners()
    this.setupDownloadEvents()
    this.loadDownloadHistory()
  }

  setupEventListeners() {
    // 打开下载面板按钮
    const btnDownloadPanel = document.getElementById('btn-download-panel')
    if (btnDownloadPanel) {
      btnDownloadPanel.addEventListener('click', () => this.togglePanel())
    }

    // 关闭面板按钮
    const btnClosePanel = document.getElementById('btn-close-panel')
    if (btnClosePanel) {
      btnClosePanel.addEventListener('click', () => this.hidePanel())
    }

    // 清空历史按钮
    const btnClearHistory = document.getElementById('btn-clear-history')
    if (btnClearHistory) {
      btnClearHistory.addEventListener('click', () => this.clearHistory())
    }

    // 下载设置按钮
    const btnDownloadSettings = document.getElementById('btn-download-settings')
    if (btnDownloadSettings) {
      btnDownloadSettings.addEventListener('click', () => this.openSettings())
    }

    // 标签页切换
    const tabBtns = document.querySelectorAll('.tab-btn')
    tabBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.switchTab(e.target.dataset.tab)
      })
    })

    // 监听主进程打开下载面板的请求
    window.electronAPI.panel.onOpenDownload(() => {
      this.showPanel()
    })
  }

  setupDownloadEvents() {
    // 下载开始
    window.electronAPI.download.onStart((download) => {
      this.activeDownloads.set(download.id, download)
      this.updateBadge()
      this.renderDownloadItem(download)
      window.app.showNotification('info', '开始下载', download.filename)
    })

    // 下载进度更新
    window.electronAPI.download.onProgress((data) => {
      const download = this.activeDownloads.get(data.id)
      if (download) {
        Object.assign(download, data)
        this.updateDownloadProgress(data)
      }
    })

    // 下载完成
    window.electronAPI.download.onComplete((download) => {
      this.activeDownloads.delete(download.id)
      this.downloadHistory.unshift(download)
      this.updateBadge()
      this.updateDownloadItemStatus(download.id, 'completed')
      window.app.showNotification('success', '下载完成', download.filename)
    })

    // 下载取消
    window.electronAPI.download.onCancelled((download) => {
      this.activeDownloads.delete(download.id)
      this.updateBadge()
      this.removeDownloadItem(download.id)
    })

    // 下载错误
    window.electronAPI.download.onError((download) => {
      this.activeDownloads.delete(download.id)
      this.updateBadge()
      this.updateDownloadItemStatus(download.id, 'error')
      window.app.showNotification('error', '下载失败', download.filename)
    })

    // 下载暂停
    window.electronAPI.download.onPaused((data) => {
      this.updateDownloadItemStatus(data.id, 'paused')
    })

    // 下载继续
    window.electronAPI.download.onResumed((data) => {
      this.updateDownloadItemStatus(data.id, 'progressing')
    })
  }

  // 加载下载历史
  async loadDownloadHistory() {
    try {
      this.downloadHistory = await window.electronAPI.download.getHistory()
      this.renderDownloadList()
    } catch (err) {
      console.error('加载下载历史失败:', err)
    }
  }

  // 切换面板显示/隐藏
  togglePanel() {
    if (this.panel.classList.contains('hidden')) {
      this.showPanel()
    } else {
      this.hidePanel()
    }
  }

  // 显示面板
  showPanel() {
    this.panel.classList.remove('hidden')
    this.renderDownloadList()
  }

  // 隐藏面板
  hidePanel() {
    this.panel.classList.add('hidden')
  }

  // 切换标签页
  switchTab(tab) {
    this.activeTab = tab

    // 更新标签按钮状态
    const tabBtns = document.querySelectorAll('.tab-btn')
    tabBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tab)
    })

    this.renderDownloadList()
  }

  // 更新徽章数字
  updateBadge() {
    const count = this.activeDownloads.size
    if (count > 0) {
      this.badge.textContent = count
      this.badge.style.display = 'block'
    } else {
      this.badge.style.display = 'none'
    }
  }

  // 渲染下载列表
  renderDownloadList() {
    if (!this.downloadList) return

    let items = []

    if (this.activeTab === 'active') {
      items = Array.from(this.activeDownloads.values())
    } else {
      items = this.downloadHistory
    }

    if (items.length === 0) {
      this.downloadList.innerHTML = `
        <div class="empty-state">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          <p>${this.activeTab === 'active' ? '暂无下载任务' : '暂无下载历史'}</p>
        </div>
      `
      return
    }

    this.downloadList.innerHTML = items.map(item => this.createDownloadItemHTML(item)).join('')
    this.attachItemEventListeners()
  }

  // 创建下载项HTML
  createDownloadItemHTML(download) {
    const isActive = this.activeDownloads.has(download.id)
    const isCompleted = download.status === 'completed'
    const isError = download.status === 'error' || download.status === 'interrupted'
    const isPaused = download.status === 'paused'

    const statusClass = isCompleted ? 'completed' : isError ? 'error' : ''
    const progress = download.totalBytes > 0
      ? ((download.receivedBytes || 0) / download.totalBytes * 100).toFixed(1)
      : 0

    const progressClass = isCompleted ? 'complete' : isError ? 'error' : isPaused ? 'paused' : ''

    return `
      <div class="download-item ${statusClass}" data-id="${download.id}">
        <div class="download-item-header">
          <div class="download-item-icon">
            ${this.getFileIcon(download.filename)}
          </div>
          <div class="download-item-info">
            <div class="download-item-name" title="${this.escapeHtml(download.filename)}">${this.escapeHtml(download.filename)}</div>
            <div class="download-item-meta">
              <span>${this.formatFileSize(download.receivedBytes || 0)} / ${this.formatFileSize(download.totalBytes)}</span>
              ${isActive && download.speed ? `<span>${this.formatSpeed(download.speed)}</span>` : ''}
              ${isCompleted ? `<span>${this.formatDate(download.endTime)}</span>` : ''}
            </div>
          </div>
          <div class="download-item-actions">
            ${isActive ? `
              ${isPaused ? `
                <button class="download-action-btn resume-btn" data-id="${download.id}" title="继续">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <polygon points="5 3 19 12 5 21 5 3"/>
                  </svg>
                </button>
              ` : `
                <button class="download-action-btn pause-btn" data-id="${download.id}" title="暂停">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="6" y="4" width="4" height="16"/>
                    <rect x="14" y="4" width="4" height="16"/>
                  </svg>
                </button>
              `}
              <button class="download-action-btn cancel-btn danger" data-id="${download.id}" title="取消">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            ` : `
              ${isCompleted ? `
                <button class="download-action-btn open-btn" data-path="${this.escapeHtml(download.path)}" title="打开文件">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
                  </svg>
                </button>
                <button class="download-action-btn folder-btn" data-path="${this.escapeHtml(download.path)}" title="打开文件夹">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
                    <line x1="9" y1="14" x2="15" y2="14"/>
                  </svg>
                </button>
              ` : ''}
              <button class="download-action-btn delete-btn danger" data-id="${download.id}" title="删除记录">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="3 6 5 6 21 6"/>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                </svg>
              </button>
            `}
          </div>
        </div>
        ${isActive ? `
          <div class="download-progress">
            <div class="progress-bar">
              <div class="progress-fill ${progressClass}" style="width: ${progress}%"></div>
            </div>
            <div class="progress-info">
              <span>${progress}%</span>
              <span>${isPaused ? '已暂停' : '下载中...'}</span>
            </div>
          </div>
        ` : ''}
      </div>
    `
  }

  // 获取文件图标
  getFileIcon(filename) {
    const ext = filename.split('.').pop().toLowerCase()
    const iconMap = {
      pdf: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
        <polyline points="14 2 14 8 20 8"/>
      </svg>`,
      doc: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
        <polyline points="14 2 14 8 20 8"/>
      </svg>`,
      jpg: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
        <circle cx="8.5" cy="8.5" r="1.5"/>
        <polyline points="21 15 16 10 5 21"/>
      </svg>`,
      png: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
        <circle cx="8.5" cy="8.5" r="1.5"/>
        <polyline points="21 15 16 10 5 21"/>
      </svg>`,
      mp4: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polygon points="23 7 16 12 23 17 23 7"/>
        <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
      </svg>`,
      mp3: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M9 18V5l12-2v13"/>
        <circle cx="6" cy="18" r="3"/>
        <circle cx="18" cy="16" r="3"/>
      </svg>`,
      zip: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
      </svg>`
    }

    return iconMap[ext] || `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/>
      <polyline points="13 2 13 9 20 9"/>
    </svg>`
  }

  // 附加下载项事件监听
  attachItemEventListeners() {
    // 暂停按钮
    document.querySelectorAll('.pause-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id
        window.electronAPI.download.pause(id)
      })
    })

    // 继续按钮
    document.querySelectorAll('.resume-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id
        window.electronAPI.download.resume(id)
      })
    })

    // 取消按钮
    document.querySelectorAll('.cancel-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id
        window.electronAPI.download.cancel(id)
      })
    })

    // 打开文件按钮
    document.querySelectorAll('.open-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const path = e.currentTarget.dataset.path
        window.electronAPI.download.openFile(path)
      })
    })

    // 打开文件夹按钮
    document.querySelectorAll('.folder-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const path = e.currentTarget.dataset.path
        window.electronAPI.download.showInFolder(path)
      })
    })

    // 删除记录按钮
    document.querySelectorAll('.delete-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id
        this.deleteRecord(id)
      })
    })
  }

  // 更新下载进度
  updateDownloadProgress(data) {
    const item = document.querySelector(`.download-item[data-id="${data.id}"]`)
    if (!item) return

    const progressFill = item.querySelector('.progress-fill')
    const progressInfo = item.querySelector('.progress-info')

    if (progressFill) {
      progressFill.style.width = `${data.progress}%`
    }

    if (progressInfo) {
      progressInfo.innerHTML = `
        <span>${data.progress}%</span>
        <span>${this.formatSpeed(data.speed)}</span>
      `
    }

    // 更新大小信息
    const meta = item.querySelector('.download-item-meta')
    if (meta) {
      meta.innerHTML = `
        <span>${this.formatFileSize(data.receivedBytes)} / ${this.formatFileSize(data.totalBytes)}</span>
        <span>${this.formatSpeed(data.speed)}</span>
      `
    }
  }

  // 更新下载项状态
  updateDownloadItemStatus(id, status) {
    const item = document.querySelector(`.download-item[data-id="${id}"]`)
    if (item) {
      item.className = `download-item ${status === 'completed' ? 'completed' : status === 'error' ? 'error' : ''}`
    }

    // 重新渲染列表以更新按钮
    if (status === 'completed' || status === 'error') {
      setTimeout(() => this.renderDownloadList(), 500)
    }
  }

  // 移除下载项
  removeDownloadItem(id) {
    const item = document.querySelector(`.download-item[data-id="${id}"]`)
    if (item) {
      item.style.animation = 'slideOut 0.3s ease forwards'
      setTimeout(() => item.remove(), 300)
    }
  }

  // 删除记录
  async deleteRecord(id) {
    await window.electronAPI.download.deleteRecord(id)
    this.downloadHistory = this.downloadHistory.filter(item => item.id !== id)
    this.renderDownloadList()
  }

  // 清空历史
  async clearHistory() {
    await window.electronAPI.download.clearHistory()
    this.downloadHistory = []
    this.renderDownloadList()
    window.app.showNotification('info', '已清空', '下载历史已清空')
  }

  // 打开设置
  async openSettings() {
    const newDir = await window.electronAPI.download.setDir()
    if (newDir) {
      window.app.showNotification('success', '设置成功', `下载目录已更改为: ${newDir}`)
    }
  }

  // 格式化文件大小
  formatFileSize(bytes) {
    if (!bytes || bytes === 0) return '0 B'

    const units = ['B', 'KB', 'MB', 'GB', 'TB']
    const k = 1024
    const i = Math.floor(Math.log(bytes) / Math.log(k))

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + units[i]
  }

  // 格式化下载速度
  formatSpeed(bytesPerSecond) {
    if (!bytesPerSecond || bytesPerSecond === 0) return '0 B/s'

    const units = ['B/s', 'KB/s', 'MB/s', 'GB/s']
    const k = 1024
    const i = Math.floor(Math.log(bytesPerSecond) / Math.log(k))

    return parseFloat((bytesPerSecond / Math.pow(k, i)).toFixed(2)) + ' ' + units[i]
  }

  // 格式化日期
  formatDate(timestamp) {
    if (!timestamp) return ''

    const date = new Date(timestamp)
    const now = new Date()
    const diff = now - date

    // 今天内
    if (diff < 86400000 && date.getDate() === now.getDate()) {
      return `今天 ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`
    }

    // 昨天
    const yesterday = new Date(now)
    yesterday.setDate(yesterday.getDate() - 1)
    if (date.getDate() === yesterday.getDate() && date.getMonth() === yesterday.getMonth()) {
      return `昨天 ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`
    }

    // 更早
    return `${date.getMonth() + 1}/${date.getDate()} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`
  }

  // HTML转义（防止XSS）
  escapeHtml(str) {
    if (!str) return ''
    const div = document.createElement('div')
    div.textContent = str
    return div.innerHTML
  }
}

// 创建全局下载UI实例
window.downloadUI = new DownloadUI()
