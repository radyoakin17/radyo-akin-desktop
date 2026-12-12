const { app, BrowserWindow, ipcMain, net, shell } = require('electron')
const path = require('node:path')

const CHANNEL_URL = 'https://www.youtube.com/@radyoakin'
const ALLOWED_EXTERNAL_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com'])

async function getChannelFeed() {
  const channelResponse = await net.fetch(CHANNEL_URL)
  if (!channelResponse.ok) throw new Error(`YouTube HTTP ${channelResponse.status}`)
  const html = await channelResponse.text()
  const channelId = html.match(/(?:externalId|channelId)["']?\s*:\s*["'](UC[\w-]{22})/)?.[1]
    || html.match(/itemprop=["']channelId["']\s+content=["'](UC[\w-]{22})/)?.[1]

  if (!channelId) throw new Error('Kanal RSS kimliği bulunamadı.')

  const feedResponse = await net.fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`)
  if (!feedResponse.ok) throw new Error(`YouTube RSS HTTP ${feedResponse.status}`)
  const xml = await feedResponse.text()
  const decodeXml = (value) => value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')

  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 8).map(([, entry]) => {
    const videoId = entry.match(/<yt:videoId>([\s\S]*?)<\/yt:videoId>/)?.[1]
    const title = entry.match(/<title>([\s\S]*?)<\/title>/)?.[1]
    const publishedAt = entry.match(/<published>([\s\S]*?)<\/published>/)?.[1]
    if (!videoId || !title) return null
    return {
      videoId: decodeXml(videoId),
      title: decodeXml(title),
      publishedAt: decodeXml(publishedAt || ''),
      url: `https://www.youtube.com/watch?v=${encodeURIComponent(decodeXml(videoId))}`,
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
  const window = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1040,
    minHeight: 700,
    title: 'Radyo Akın',
    autoHideMenuBar: true,
    backgroundColor: '#0d0e10',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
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
