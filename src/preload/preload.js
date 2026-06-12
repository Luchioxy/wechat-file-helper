const { contextBridge, ipcRenderer } = require('electron')

// 安全地暴露API给渲染进程
contextBridge.exposeInMainWorld('electronAPI', {
  // ===== 窗口控制 =====
  window: {
    minimize: () => ipcRenderer.invoke('window-minimize'),
    maximize: () => ipcRenderer.invoke('window-maximize'),
    close: () => ipcRenderer.invoke('window-close'),
    isMaximized: () => ipcRenderer.invoke('window-is-maximized'),
    // 窗口最大化状态变化通知（替代轮询）
    onMaximizeChange: (callback) => {
      const handler = (event, isMaximized) => callback(isMaximized)
      ipcRenderer.on('window-maximize-change', handler)
      return () => ipcRenderer.removeListener('window-maximize-change', handler)
    }
  },

  // ===== 主题 =====
  theme: {
    get: () => ipcRenderer.invoke('get-system-theme'),
    onChange: (callback) => {
      const handler = (event, isDark) => callback(isDark)
      ipcRenderer.on('theme-change', handler)
      return () => ipcRenderer.removeListener('theme-change', handler)
    }
  },

  // ===== 打开外部链接 =====
  shell: {
    openExternal: (url) => ipcRenderer.invoke('open-external', url)
  },

  // ===== 下载管理 =====
  download: {
    // 获取活动下载
    getActive: () => ipcRenderer.invoke('get-active-downloads'),

    // 获取下载历史
    getHistory: () => ipcRenderer.invoke('get-download-history'),

    // 暂停下载
    pause: (id) => ipcRenderer.invoke('pause-download', id),

    // 继续下载
    resume: (id) => ipcRenderer.invoke('resume-download', id),

    // 取消下载
    cancel: (id) => ipcRenderer.invoke('cancel-download', id),

    // 清空历史
    clearHistory: () => ipcRenderer.invoke('clear-download-history'),

    // 删除单条记录
    deleteRecord: (id) => ipcRenderer.invoke('delete-download-record', id),

    // 获取下载目录
    getDir: () => ipcRenderer.invoke('get-download-dir'),

    // 设置下载目录
    setDir: () => ipcRenderer.invoke('set-download-dir'),

    // 打开文件
    openFile: (filePath) => ipcRenderer.invoke('open-download-file', filePath),

    // 打开文件所在文件夹
    showInFolder: (filePath) => ipcRenderer.invoke('show-download-in-folder', filePath),

    // 事件监听（返回清理函数，防止内存泄漏）
    onStart: (callback) => {
      const handler = (event, data) => callback(data)
      ipcRenderer.on('download-start', handler)
      return () => ipcRenderer.removeListener('download-start', handler)
    },
    onProgress: (callback) => {
      const handler = (event, data) => callback(data)
      ipcRenderer.on('download-progress', handler)
      return () => ipcRenderer.removeListener('download-progress', handler)
    },
    onComplete: (callback) => {
      const handler = (event, data) => callback(data)
      ipcRenderer.on('download-complete', handler)
      return () => ipcRenderer.removeListener('download-complete', handler)
    },
    onCancelled: (callback) => {
      const handler = (event, data) => callback(data)
      ipcRenderer.on('download-cancelled', handler)
      return () => ipcRenderer.removeListener('download-cancelled', handler)
    },
    onError: (callback) => {
      const handler = (event, data) => callback(data)
      ipcRenderer.on('download-error', handler)
      return () => ipcRenderer.removeListener('download-error', handler)
    },
    onPaused: (callback) => {
      const handler = (event, data) => callback(data)
      ipcRenderer.on('download-paused', handler)
      return () => ipcRenderer.removeListener('download-paused', handler)
    },
    onResumed: (callback) => {
      const handler = (event, data) => callback(data)
      ipcRenderer.on('download-resumed', handler)
      return () => ipcRenderer.removeListener('download-resumed', handler)
    }
  },

  // ===== 文件操作 =====
  file: {
    open: (filePath) => ipcRenderer.invoke('open-file', filePath),
    showInFolder: (filePath) => ipcRenderer.invoke('show-in-folder', filePath)
  },

  // ===== 面板控制 =====
  panel: {
    onOpenDownload: (callback) => {
      const handler = () => callback()
      ipcRenderer.on('open-download-panel', handler)
      return () => ipcRenderer.removeListener('open-download-panel', handler)
    }
  },

  // ===== 关闭对话框 =====
  closeDialog: {
    // 监听显示关闭对话框的请求
    onShow: (callback) => {
      const handler = () => callback()
      ipcRenderer.on('show-close-dialog', handler)
      return () => ipcRenderer.removeListener('show-close-dialog', handler)
    },
    // 发送用户选择
    sendChoice: (choice) => ipcRenderer.invoke('close-dialog-choice', choice),
    // 监听重置关闭选择的请求
    onReset: (callback) => {
      const handler = () => callback()
      ipcRenderer.on('reset-close-action', handler)
      return () => ipcRenderer.removeListener('reset-close-action', handler)
    }
  },

  // ===== 快捷键 =====
  shortcuts: {
    getRegistered: () => ipcRenderer.invoke('get-registered-shortcuts'),
    isRegistered: (accelerator) => ipcRenderer.invoke('is-shortcut-registered', accelerator)
  },

  // ===== Webview配置 =====
  webview: {
    getPreloadPath: () => ipcRenderer.invoke('get-webview-preload-path')
  },

  // ===== 平台信息 =====
  platform: process.platform
})
