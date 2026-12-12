const { app, BrowserWindow, ipcMain, net, session, shell } = require('electron')
const path = require('node:path')

const CHANNEL_ID = 'UCBQ81AuwsepfMNIi_FuUjEA'
const ALLOWED_EXTERNAL_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com'])

async function getChannelFeed() {
  const feedResponse = await net.fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36' },
  })
  if (!feedResponse.ok) throw new Error(`YouTube RSS HTTP ${feedResponse.status}`)
  const xml = await feedResponse.text()
  const decodeXml = (value) => value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')

  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 20).map(([, entry]) => {
    const videoId = entry.match(/<yt:videoId>([\s\S]*?)<\/yt:videoId>/)?.[1]
    const title = entry.match(/<title>([\s\S]*?)<\/title>/)?.[1]
    const publishedAt = entry.match(/<published>([\s\S]*?)<\/published>/)?.[1]
    const link = entry.match(/<link[^>]+href=["']([^"']+)["']/)?.[1]
    if (!videoId || !title) return null
    const decodedTitle = decodeXml(title)
    const isShort = /(?:^|[\s_-])#?shorts?(?:$|[\s_-])/i.test(decodedTitle)
      || /\/shorts\//i.test(link || '')
      || /short/i.test(decodedTitle)
    return {
      videoId: decodeXml(videoId),
      title: decodedTitle,
      publishedAt: decodeXml(publishedAt || ''),
      url: `https://www.youtube.com/watch?v=${encodeURIComponent(decodeXml(videoId))}`,
      shortsUrl: `https://www.youtube.com/shorts/${encodeURIComponent(decodeXml(videoId))}`,
      embedUrl: `https://youtube.com/embed/${encodeURIComponent(decodeXml(videoId))}?rel=0&modestbranding=1`,
      thumbnailUrl: `https://i.ytimg.com/vi/${encodeURIComponent(decodeXml(videoId))}/hqdefault.jpg`,
      isShort,
    }
  }).filter(Boolean)
}

ipcMain.handle('youtube:feed', getChannelFeed)
ipcMain.handle('external:open', async (_event, target) => {
  let url
  try {
    url = new URL(target)
  } catch {
    throw new Error('Bağlantı adresi geçersiz.')
  }
  if (url.protocol !== 'https:' || !ALLOWED_EXTERNAL_HOSTS.has(url.hostname)) {
    throw new Error('Yalnızca güvenli YouTube bağlantıları açılabilir.')
  }
  await shell.openExternal(url.toString())
  return true
})

function createWindow() {
  session.defaultSession.webRequest.onBeforeSendHeaders({
    urls: [
      'https://youtube.com/embed/*',
      'https://www.youtube.com/embed/*',
    ],
  }, (details, callback) => {
    callback({
      requestHeaders: {
        ...details.requestHeaders,
        Referer: 'https://youtube.com',
        Origin: 'https://youtube.com',
      },
    })
  })

  const window = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1040,
    minHeight: 700,
    title: 'Radyo Akın',
    autoHideMenuBar: true,
    backgroundColor: '#0d0e10',
    devTools: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: false,
    },
  })
  window.removeMenu()
  window.webContents.on('before-input-event', (event, input) => {
    if (input.control && input.shift && input.key.toLowerCase() === 'i') event.preventDefault()
    if (input.key === 'F12') event.preventDefault()
  })

  window.webContents.setWindowOpenHandler(({ url }) => {
    const parsed = new URL(url)
    if (parsed.protocol === 'https:' && ALLOWED_EXTERNAL_HOSTS.has(parsed.hostname)) {
      shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  if (!app.isPackaged) {
    window.loadURL('http://127.0.0.1:5173')
  } else {
    window.loadFile(path.join(__dirname, 'dist', 'index.html'))
  }
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
