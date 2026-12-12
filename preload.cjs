const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('radyoAkin', {
  getChannelFeed: () => ipcRenderer.invoke('youtube:feed'),
  openExternal: (url) => ipcRenderer.invoke('external:open', url),
})
