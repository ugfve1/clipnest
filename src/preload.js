const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('clipnest', {
  search: (query) => ipcRenderer.invoke('clips:search', query),
  copy: (id) => ipcRenderer.invoke('clips:copy', id),
  favorite: (id, favorite) => ipcRenderer.invoke('clips:favorite', id, favorite),
  clearNonFavorites: () => ipcRenderer.invoke('clips:clear-non-favorites'),
  hide: () => ipcRenderer.invoke('app:hide'),
  isPaused: () => ipcRenderer.invoke('app:paused'),
  onClipsUpdated: (callback) => {
    ipcRenderer.on('clips-updated', callback);
  }
});
