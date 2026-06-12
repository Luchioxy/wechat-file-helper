/**
 * WebView预加载脚本
 * 注入到微信文件传输助手网页中
 */

// 初始化拖拽和粘贴事件监听
function initFileHandlers() {
  console.log('[文件助手] 预加载脚本已注入')

  // 阻止默认的拖拽行为，以便我们可以处理文件
  document.addEventListener('dragover', (e) => {
    e.preventDefault()
    e.stopPropagation()
  })

  document.addEventListener('drop', (e) => {
    e.preventDefault()
    e.stopPropagation()

    const files = Array.from(e.dataTransfer.files)
    if (files.length > 0) {
      console.log('[文件助手] 接收到文件:', files.map(f => f.name))

      // 尝试触发文件上传
      triggerFileUpload(files)
    }
  })

  // 监听粘贴事件（支持Ctrl+V粘贴文件）
  document.addEventListener('paste', (e) => {
    const items = Array.from(e.clipboardData.items)
    const fileItems = items.filter(item => item.kind === 'file')

    if (fileItems.length > 0) {
      console.log('[文件助手] 从剪贴板粘贴文件')
      const files = fileItems.map(item => item.getAsFile()).filter(Boolean)
      triggerFileUpload(files)
    }
  })
}

// 处理 DOMContentLoaded 时序问题
// 如果 preload 在 DOMContentLoaded 之后注入，直接执行初始化
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initFileHandlers)
} else {
  initFileHandlers()
}

// 触发文件上传
function triggerFileUpload(files) {
  // 查找文件输入元素
  const fileInput = document.querySelector('input[type="file"]')

  if (fileInput) {
    // 如果找到文件输入元素，设置文件并触发change事件
    const dataTransfer = new DataTransfer()
    files.forEach(file => dataTransfer.items.add(file))
    fileInput.files = dataTransfer.files

    fileInput.dispatchEvent(new Event('change', { bubbles: true }))
    console.log('[文件助手] 已触发文件上传')
  } else {
    // 如果没有找到文件输入元素，尝试查找上传按钮
    const uploadBtn = document.querySelector('[class*="upload"], [class*="send-file"], [data-action="upload"]')

    if (uploadBtn) {
      uploadBtn.click()
      console.log('[文件助手] 已点击上传按钮')
    } else {
      console.log('[文件助手] 未找到上传控件，请手动上传文件')
    }
  }
}

// 不暴露全局API给第三方网页，确保安全性
