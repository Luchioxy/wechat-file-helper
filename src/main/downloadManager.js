const { ipcMain, session, shell, dialog } = require('electron')
const Store = require('electron-store')
const { v4: uuidv4 } = require('uuid')
const path = require('path')
const fs = require('fs')

class DownloadManager {
  constructor() {
    this.store = new Store({ name: 'download-history' })
    this.activeDownloads = new Map()
    this.mainWindow = null
    this.downloadDir = null
  }

  initialize(mainWindow) {
    this.mainWindow = mainWindow
    this.downloadDir = this.store.get('downloadDir') || this.getDefaultDownloadDir()

    // 确保下载目录存在
    if (!fs.existsSync(this.downloadDir)) {
      fs.mkdirSync(this.downloadDir, { recursive: true })
    }

    // 监听下载事件
    this.setupDownloadListener()

    // 注册IPC处理
    this.registerIPC()
  }

  getDefaultDownloadDir() {
    const { app } = require('electron')
    return path.join(app.getPath('downloads'), '微信文件传输助手')
  }

  setupDownloadListener() {
    session.defaultSession.on('will-download', (event, item) => {
      const downloadId = uuidv4()

      // 设置保存路径
      const fileName = item.getFilename()
      let savePath = path.join(this.downloadDir, fileName)

      // 处理文件名冲突
      savePath = this.getUniqueFilePath(savePath)
      item.setSavePath(savePath)

      // 创建下载记录
      const download = {
        id: downloadId,
        filename: path.basename(savePath),
        url: item.getURL(),
        totalBytes: item.getTotalBytes(),
        receivedBytes: 0,
        startTime: Date.now(),
        status: 'progressing',
        path: savePath,
        speed: 0,
        lastBytes: 0,
        lastTime: Date.now()
      }

      this.activeDownloads.set(downloadId, { item, download })

      // 通知渲染进程下载开始
      this.sendToRenderer('download-start', download)

      // 下载进度更新
      item.on('updated', (event, state) => {
        if (state === 'progressing') {
          const now = Date.now()
          const timeDiff = (now - download.lastTime) / 1000
          const bytesDiff = item.getReceivedBytes() - download.lastBytes

          download.receivedBytes = item.getReceivedBytes()
          download.speed = timeDiff > 0 ? bytesDiff / timeDiff : 0
          download.lastBytes = item.getReceivedBytes()
          download.lastTime = now

          this.sendToRenderer('download-progress', {
            id: downloadId,
            receivedBytes: download.receivedBytes,
            totalBytes: download.totalBytes,
            speed: download.speed,
            progress: download.totalBytes > 0
              ? (download.receivedBytes / download.totalBytes * 100).toFixed(1)
              : 0
          })
        }
      })

      // 下载完成
      item.once('done', (event, state) => {
        download.status = state
        download.endTime = Date.now()
        download.speed = 0

        if (state === 'completed') {
          this.sendToRenderer('download-complete', download)
          this.showNotification(download)
        } else if (state === 'cancelled') {
          this.sendToRenderer('download-cancelled', download)
        } else if (state === 'interrupted') {
          this.sendToRenderer('download-error', download)
        }

        // 保存到历史记录
        this.saveToHistory(download)

        // 从活动下载中移除
        this.activeDownloads.delete(downloadId)
      })
    })
  }

  getUniqueFilePath(filePath) {
    if (!fs.existsSync(filePath)) {
      return filePath
    }

    const dir = path.dirname(filePath)
    const ext = path.extname(filePath)
    const name = path.basename(filePath, ext)

    let counter = 1
    let newPath = filePath

    while (fs.existsSync(newPath)) {
      newPath = path.join(dir, `${name} (${counter})${ext}`)
      counter++
    }

    return newPath
  }

  registerIPC() {
    // 暂停下载
    ipcMain.handle('pause-download', (event, downloadId) => {
      const download = this.activeDownloads.get(downloadId)
      if (download) {
        download.item.pause()
        download.download.status = 'paused'
        this.sendToRenderer('download-paused', { id: downloadId })
        return true
      }
      return false
    })

    // 继续下载
    ipcMain.handle('resume-download', (event, downloadId) => {
      const download = this.activeDownloads.get(downloadId)
      if (download) {
        download.item.resume()
        download.download.status = 'progressing'
        this.sendToRenderer('download-resumed', { id: downloadId })
        return true
      }
      return false
    })

    // 取消下载
    ipcMain.handle('cancel-download', (event, downloadId) => {
      const download = this.activeDownloads.get(downloadId)
      if (download) {
        download.item.cancel()
        this.activeDownloads.delete(downloadId)
        return true
      }
      return false
    })

    // 获取下载历史
    ipcMain.handle('get-download-history', () => {
      return this.store.get('history', [])
    })

    // 清空下载历史
    ipcMain.handle('clear-download-history', () => {
      this.store.set('history', [])
      return true
    })

    // 删除单条历史记录
    ipcMain.handle('delete-download-record', (event, recordId) => {
      const history = this.store.get('history', [])
      const filtered = history.filter(r => r.id !== recordId)
      this.store.set('history', filtered)
      return true
    })

    // 获取下载目录
    ipcMain.handle('get-download-dir', () => {
      return this.downloadDir
    })

    // 设置下载目录
    ipcMain.handle('set-download-dir', async () => {
      const result = await dialog.showOpenDialog(this.mainWindow, {
        properties: ['openDirectory'],
        defaultPath: this.downloadDir
      })

      if (!result.canceled && result.filePaths.length > 0) {
        this.downloadDir = result.filePaths[0]
        this.store.set('downloadDir', this.downloadDir)
        return this.downloadDir
      }
      return null
    })

    // 获取活动下载列表
    ipcMain.handle('get-active-downloads', () => {
      const downloads = []
      this.activeDownloads.forEach(({ download }) => {
        downloads.push(download)
      })
      return downloads
    })

    // 打开文件（验证路径在下载目录内）
    ipcMain.handle('open-download-file', (event, filePath) => {
      if (!this.isPathInDownloadDir(filePath)) {
        console.warn('安全警告：尝试打开下载目录外的文件:', filePath)
        return false
      }
      if (fs.existsSync(filePath)) {
        shell.openPath(filePath)
        return true
      }
      return false
    })

    // 打开文件所在文件夹（验证路径在下载目录内）
    ipcMain.handle('show-download-in-folder', (event, filePath) => {
      if (!this.isPathInDownloadDir(filePath)) {
        console.warn('安全警告：尝试访问下载目录外的文件:', filePath)
        return false
      }
      if (fs.existsSync(filePath)) {
        shell.showItemInFolder(filePath)
        return true
      }
      return false
    })
  }

  // 验证路径是否在下载目录内（安全检查）
  isPathInDownloadDir(filePath) {
    if (!filePath || !this.downloadDir) return false
    const resolvedPath = path.resolve(filePath)
    const resolvedDownloadDir = path.resolve(this.downloadDir)
    return resolvedPath.startsWith(resolvedDownloadDir + path.sep) || resolvedPath === resolvedDownloadDir
  }

  saveToHistory(download) {
    let history = this.store.get('history', [])
    history.unshift({
      id: download.id,
      filename: download.filename,
      url: download.url,
      path: download.path,
      totalBytes: download.totalBytes,
      status: download.status,
      startTime: download.startTime,
      endTime: download.endTime
    })

    // 只保留最近100条记录
    if (history.length > 100) {
      history = history.slice(0, 100)
    }

    this.store.set('history', history)
  }

  showNotification(download) {
    const { Notification } = require('electron')

    if (Notification.isSupported()) {
      const iconPath = path.join(__dirname, '../../assets/icons/icon.png')
      const hasIcon = fs.existsSync(iconPath)

      const notification = new Notification({
        title: '下载完成',
        body: `${download.filename} 已下载完成`,
        icon: hasIcon ? iconPath : undefined
      })

      notification.on('click', () => {
        shell.showItemInFolder(download.path)
      })

      notification.show()
    }
  }

  sendToRenderer(channel, data) {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send(channel, data)
    }
  }

  // 清理资源：取消所有活动下载
  cleanup() {
    this.activeDownloads.forEach(({ item, download }) => {
      try {
        item.cancel()
        download.status = 'cancelled'
        this.saveToHistory(download)
      } catch (err) {
        console.error('取消下载失败:', err)
      }
    })
    this.activeDownloads.clear()
  }
}

module.exports = DownloadManager
