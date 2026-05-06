import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';

export interface ElectronAPI {
  selectDirectory: () => Promise<any>;
  selectTargetDirectory: () => Promise<any>;
  startScan: (dirPath: string) => Promise<any>;
  calculateMD5: (filePath: string) => Promise<any>;
  trashItems: (paths: string[]) => Promise<any>;
  saveJsonReport: (data: any) => Promise<any>;
  getDisks: () => Promise<any>;
  copyFile: (src: string, dest: string) => Promise<any>;
  onScanProgress: (callback: (data: any) => void) => () => void;
  onScanReset: (callback: () => void) => () => void;
  onScanChunk: (callback: (chunk: any) => void) => () => void;
  onScanDone: (callback: (data: any) => void) => () => void;
}

const electronAPI: ElectronAPI = {
  selectDirectory: () => ipcRenderer.invoke('select-directory'),
  selectTargetDirectory: () => ipcRenderer.invoke('select-target-directory'),
  startScan: (dirPath: string) => ipcRenderer.invoke('start-scan', dirPath),
  calculateMD5: (filePath: string) => ipcRenderer.invoke('calculate-md5', filePath),
  trashItems: (paths: string[]) => ipcRenderer.invoke('trash-items', paths),
  saveJsonReport: (data: any) => ipcRenderer.invoke('save-json-report', data),
  getDisks: () => ipcRenderer.invoke('get-disks'),
  copyFile: (src: string, dest: string) => ipcRenderer.invoke('copy-file', src, dest),

  onScanProgress: (callback: (data: any) => void) => {
    const listener = (_: IpcRendererEvent, data: any) => callback(data);
    ipcRenderer.on('scan-progress', listener);
    return () => ipcRenderer.removeListener('scan-progress', listener);
  },

  onScanReset: (callback: () => void) => {
    const listener = () => callback();
    ipcRenderer.on('scan-reset', listener);
    return () => ipcRenderer.removeListener('scan-reset', listener);
  },

  onScanChunk: (callback: (chunk: any) => void) => {
    const listener = (_: IpcRendererEvent, chunk: any) => callback(chunk);
    ipcRenderer.on('scan-chunk', listener);
    return () => ipcRenderer.removeListener('scan-chunk', listener);
  },

  onScanDone: (callback: (data: any) => void) => {
    const listener = (_: IpcRendererEvent, data: any) => callback(data);
    ipcRenderer.on('scan-done', listener);
    return () => ipcRenderer.removeListener('scan-done', listener);
  }
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);