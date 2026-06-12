/**
 * WebView控制脚本
 * 处理微信文件传输助手网页的加载和交互
 */

class WebviewController {
  constructor() {
    this.webview = null
    this.isLoading = true
    this.retryCount = 0
    this.maxRetries = 3

    this.init()
  }

  init() {
    this.webview = document.getElementById('webview')
    if (!this.webview) {
      console.error('WebView元素未找到')
      return
    }

    this.setupWebviewEvents()
    this.setupWebviewConfig()
  }

  async setupWebviewConfig() {
    // 设置UserAgent（模拟现代浏览器）
    const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    this.webview.setAttribute('useragent', userAgent)

    // 动态设置 preload 路径（打包后也能正确解析）
    try {
      const preloadPath = await window.electronAPI.webview.getPreloadPath()
      if (preloadPath) {
        this.webview.setAttribute('preload', preloadPath)
      }
    } catch (err) {
      console.warn('设置 webview preload 路径失败:', err)
    }
  }

  setupWebviewEvents() {
    // WebView加载完成
    this.webview.addEventListener('dom-ready', () => {
      console.log('WebView DOM加载完成')
      this.isLoading = false
      this.retryCount = 0

      // 注入自定义CSS美化网页
      this.injectCustomStyles()

      // 注入文件拖拽处理脚本
      this.injectDragDropHandler()
    })

    // WebView开始加载
    this.webview.addEventListener('did-start-loading', () => {
      this.isLoading = true
      console.log('WebView开始加载...')
    })

    // WebView加载完成
    this.webview.addEventListener('did-finish-load', () => {
      this.isLoading = false
      console.log('WebView加载完成')
    })

    // WebView加载失败
    this.webview.addEventListener('did-fail-load', (event) => {
      this.isLoading = false
      console.error('WebView加载失败:', event.errorDescription)

      // 重试逻辑
      if (this.retryCount < this.maxRetries) {
        this.retryCount++
        console.log(`正在重试... (${this.retryCount}/${this.maxRetries})`)
        setTimeout(() => {
          this.webview.reload()
        }, 2000)
      } else {
        window.app.showNotification('error', '加载失败', '无法加载微信文件传输助手，请检查网络连接')
      }
    })

    // 控制台消息（调试用）
    this.webview.addEventListener('console-message', (event) => {
      console.log('[WebView]', event.message)
    })

    // 页面标题变化
    this.webview.addEventListener('page-title-updated', (event) => {
      // 可以更新标题栏显示的标题
      console.log('页面标题:', event.title)
    })
  }

  // 注入自定义CSS样式
  injectCustomStyles() {
    const customCSS = `
      /* 隐藏不需要的元素 */
      .header,
      .footer,
      .sidebar-ad,
      .advertisement {
        display: none !important;
      }

      /* 优化滚动条 */
      ::-webkit-scrollbar {
        width: 6px;
        height: 6px;
      }

      ::-webkit-scrollbar-track {
        background: transparent;
      }

      ::-webkit-scrollbar-thumb {
        background: rgba(0, 0, 0, 0.2);
        border-radius: 3px;
      }

      ::-webkit-scrollbar-thumb:hover {
        background: rgba(0, 0, 0, 0.35);
      }

      /* 深色模式适配 */
      @media (prefers-color-scheme: dark) {
        body {
          background-color: #1a1a1a;
          color: #ffffff;
        }

        ::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.2);
        }

        ::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.35);
        }
      }
    `

    this.webview.insertCSS(customCSS).catch(err => {
      console.error('注入CSS失败:', err)
    })
  }

  // 注入文件拖拽处理脚本
  injectDragDropHandler() {
    const script = `
      // 监听文件拖拽事件
      document.addEventListener('drop', (e) => {
        e.preventDefault();
        const files = Array.from(e.dataTransfer.files);
        if (files.length > 0) {
          // 发送消息给主窗口
          window.postMessage({
            type: 'file-dropped',
            fileCount: files.length,
            fileNames: files.map(f => f.name)
          }, '*');
        }
      });

      document.addEventListener('dragover', (e) => {
        e.preventDefault();
      });

      // 监听来自主窗口的消息
      window.addEventListener('message', (event) => {
        if (event.data && event.data.type === 'upload-files') {
          // 处理文件上传
          console.log('接收到上传请求:', event.data);
        }
      });
    `

    this.webview.executeJavaScript(script).catch(err => {
      console.error('注入脚本失败:', err)
    })
  }

  // 重新加载页面
  reload() {
    if (this.webview) {
      this.webview.reload()
    }
  }

  // 后退
  goBack() {
    if (this.webview && this.webview.canGoBack()) {
      this.webview.goBack()
    }
  }

  // 前进
  goForward() {
    if (this.webview && this.webview.canGoForward()) {
      this.webview.goForward()
    }
  }

  // 获取当前URL
  getURL() {
    return this.webview ? this.webview.getURL() : ''
  }

  // 执行JavaScript
  executeJavaScript(code) {
    if (this.webview) {
      return this.webview.executeJavaScript(code)
    }
    return Promise.reject(new Error('WebView未初始化'))
  }
}

// 创建全局WebView控制器实例
window.webviewController = new WebviewController()
