import { app, BrowserWindow, ipcMain, dialog, shell } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { FileInfo, ScanResult, IPCResponse, DuplicateGroup } from './types';
import * as crypto from 'crypto';

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      disableBlinkFeatures: 'Auxclick',
    },
    title: 'DiskAnalyzer - 磁盘空间分析器'
  });

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

const MAX_FILES = 500000;
const MAX_FOLDERS = 100000;
const CHUNK_SIZE = 200;           // 减小批次大小，降低单次 IPC 压力
const YIELD_INTERVAL = 50;        // 每处理 50 个文件主动让出主线程
const YIELD_DELAY = 0;            // 让出时延 0ms，仅将控制权交还给事件循环

function sendChunk(type: 'files' | 'folders', data: FileInfo[]) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('scan-chunk', { type, data });
  }
}

async function scanDirectory(
  dirPath: string,
  sendProgress?: (data: { path: string, percent: number }) => void
): Promise<{ files: FileInfo[], folders: FileInfo[], errors: string[] }> {
  const allFilesCount = { value: 0 };
  const errors: string[] = [];

  const queue: string[] = [dirPath];
  const folderStats = new Map<string, { totalSize: number, fileCount: number, folderCount: number }>();

  let processedCount = 0;
  let totalCount = 10000;

  const fileBuffer: FileInfo[] = [];
  const folderBuffer: FileInfo[] = [];

  const flushFileBuffer = () => {
    if (fileBuffer.length > 0) {
      sendChunk('files', [...fileBuffer]);
      fileBuffer.length = 0;
    }
  };

  const flushFolderBuffer = () => {
    if (folderBuffer.length > 0) {
      sendChunk('folders', [...folderBuffer]);
      folderBuffer.length = 0;
    }
  };

  const skipPatterns = [
    /\.asar$/i,
    /\.lock$/i,
    /Thunder.*\.asar$/i,
    /node_modules/i,
    /\.git/i,
    /\.cache/i,
    /__pycache__/i,
  ];

  const skipDirPatterns = [
    /node_modules/i,
    /\.git/i,
    /\.cache/i,
    /__pycache__/i,
    /Program Files/i,
    /Program Files \(x86\)/i,
    /Windows/i,
    /System Volume Information/i,
  ];

  try {
    const items = await fs.promises.readdir(dirPath, { withFileTypes: true });
    totalCount = Math.max(items.length + 1, 10000);
  } catch {
    totalCount = 10000;
  }

  // ====== 第一阶段：扫描所有文件 ======
  while (queue.length > 0) {
    const currentDir = queue.shift()!;

    if (skipDirPatterns.some(pattern => pattern.test(currentDir))) {
      continue;
    }

    if (sendProgress) {
      processedCount++;
      const percent = Math.min(Math.round((processedCount / totalCount) * 100), 99);
      sendProgress({ path: currentDir, percent });

      // 每处理 30 个目录主动让出事件循环，防止窗口卡死
      if (processedCount % 30 === 0) {
        await delay(0);
      }
    }

    try {
      const items = await fs.promises.readdir(currentDir, { withFileTypes: true });

      if (totalCount === 10000) {
        totalCount += items.length;
      }

      for (let idx = 0; idx < items.length; idx++) {
        const item = items[idx];
        const fullPath = path.join(currentDir, item.name);

        // ★ 每处理 YIELD_INTERVAL 个条目，主动让出主线程，防止无响应
        if (idx > 0 && idx % YIELD_INTERVAL === 0) {
          await delay(YIELD_DELAY);
        }

        if (skipPatterns.some(pattern => pattern.test(fullPath))) {
          continue;
        }

        try {
          const stat = await fs.promises.stat(fullPath);

          if (item.isDirectory()) {
            if (!skipDirPatterns.some(pattern => pattern.test(fullPath))) {
              queue.push(fullPath);
            }
          } else {
            if (allFilesCount.value >= MAX_FILES) {
              errors.push(`文件数量过多，已限制为 ${MAX_FILES} 个`);
              continue;
            }

            const fileInfo: FileInfo = {
              name: item.name,
              path: fullPath,
              size: stat.size,
              modifiedTime: stat.mtime.toISOString(),
              isDirectory: false
            };

            fileBuffer.push(fileInfo);
            allFilesCount.value++;

            if (fileBuffer.length >= CHUNK_SIZE) {
              flushFileBuffer();
            }

            let parent = currentDir;
            while (parent) {
              const stats = folderStats.get(parent) || { totalSize: 0, fileCount: 0, folderCount: 0 };
              stats.totalSize += stat.size;
              stats.fileCount += 1;
              folderStats.set(parent, stats);

              if (parent === dirPath) break;
              const parentPath = path.dirname(parent);
              if (parentPath === parent) break;
              parent = parentPath;
            }
          }
        } catch (err) {
          if (!skipPatterns.some(pattern => pattern.test(fullPath))) {
            errors.push(`无法访问 ${fullPath}: ${(err as Error).message}`);
          }
        }
      }
    } catch (err) {
      if (!skipDirPatterns.some(pattern => pattern.test(currentDir))) {
        errors.push(`无法扫描 ${currentDir}: ${(err as Error).message}`);
      }
    }
  }

  flushFileBuffer();

  // ====== 第二阶段：构建文件夹信息 ======
  queue.length = 0;
  queue.push(dirPath);
  const visited = new Set<string>();
  let folderCount = 0;

  while (queue.length > 0) {
    const currentDir = queue.shift()!;
    if (visited.has(currentDir)) continue;
    visited.add(currentDir);

    if (skipDirPatterns.some(pattern => pattern.test(currentDir))) {
      continue;
    }

    try {
      const items = await fs.promises.readdir(currentDir, { withFileTypes: true });

      for (let idx = 0; idx < items.length; idx++) {
        // ★ 第二阶段同样需要让出主线程
        if (idx > 0 && idx % YIELD_INTERVAL === 0) {
          await delay(YIELD_DELAY);
        }

        const item = items[idx];
        const fullPath = path.join(currentDir, item.name);

        if (item.isDirectory()) {
          if (!skipDirPatterns.some(pattern => pattern.test(fullPath))) {
            queue.push(fullPath);
          }

          if (folderCount >= MAX_FOLDERS) {
            continue;
          }

          const stats = folderStats.get(fullPath) || { totalSize: 0, fileCount: 0, folderCount: 0 };
          const folderInfo: FileInfo = {
            name: item.name,
            path: fullPath,
            size: 0,
            modifiedTime: '',
            isDirectory: true,
            totalSize: stats.totalSize,
            fileCount: stats.fileCount,
            folderCount: stats.folderCount
          };

          folderBuffer.push(folderInfo);
          folderCount++;

          if (folderBuffer.length >= CHUNK_SIZE) {
            flushFolderBuffer();
          }
        }
      }
    } catch {
    }
  }

  flushFolderBuffer();

  if (sendProgress) {
    sendProgress({ path: dirPath, percent: 100 });
  }

  return { files: [], folders: [], errors };
}

ipcMain.handle('select-directory', async (): Promise<IPCResponse<string>> => {
  if (!mainWindow) return { success: false, error: '窗口未初始化' };

  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { success: false, error: '未选择目录' };
  }

  return { success: true, data: result.filePaths[0] };
});

ipcMain.handle('select-target-directory', async (): Promise<IPCResponse<string>> => {
  if (!mainWindow) return { success: false, error: '窗口未初始化' };

  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { success: false, error: '未选择目录' };
  }

  return { success: true, data: result.filePaths[0] };
});

ipcMain.handle('start-scan', async (_, dirPath: string): Promise<IPCResponse<ScanResult>> => {
  try {
    if (!fs.existsSync(dirPath)) {
      return { success: false, error: '目录不存在' };
    }

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('scan-reset');
    }

    const { errors } = await scanDirectory(dirPath, (data) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('scan-progress', data);
      }
    });

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('scan-done', { errors });
    }

    const result: ScanResult = {
      rootPath: dirPath,
      files: [],
      folders: [],
      totalSize: 0,
      totalFiles: 0,
      totalFolders: 0,
      scanTime: new Date().toISOString(),
      errors
    };

    return { success: true, data: result };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
});

ipcMain.handle('calculate-md5', async (_, filePath: string): Promise<IPCResponse<string>> => {
  return new Promise((resolve) => {
    try {
      const hash = crypto.createHash('md5');
      const stream = fs.createReadStream(filePath, { highWaterMark: 64 * 1024 });

      stream.on('data', (data) => hash.update(data));
      stream.on('end', () => resolve({ success: true, data: hash.digest('hex') }));
      stream.on('error', (err) => resolve({ success: false, error: err.message }));
    } catch (err) {
      resolve({ success: false, error: (err as Error).message });
    }
  });
});

ipcMain.handle('trash-items', async (_, paths: string[]): Promise<IPCResponse<{ success: string[], failed: string[] }>> => {
  const success: string[] = [];
  const failed: string[] = [];

  for (const itemPath of paths) {
    try {
      await shell.trashItem(itemPath);
      success.push(itemPath);
    } catch (err) {
      failed.push(itemPath);
    }
  }

  return { success: true, data: { success, failed } };
});

ipcMain.handle('save-json-report', async (_, data: any): Promise<IPCResponse<string>> => {
  if (!mainWindow) return { success: false, error: '窗口未初始化' };

  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: `disk-report-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'JSON Files', extensions: ['json'] }]
  });

  if (result.canceled || !result.filePath) {
    return { success: false, error: '未选择保存路径' };
  }

  try {
    fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2));
    return { success: true, data: result.filePath };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
});

ipcMain.handle('get-disks', async (): Promise<IPCResponse<string[]>> => {
  const disks: string[] = [];

  if (process.platform === 'win32') {
    for (let i = 67; i <= 90; i++) {
      const drive = `${String.fromCharCode(i)}:\\`;
      try {
        fs.accessSync(drive);
        disks.push(drive);
      } catch {
      }
    }
  } else {
    disks.push('/');
  }

  return { success: true, data: disks };
});

ipcMain.handle('copy-file', async (_, src: string, dest: string): Promise<IPCResponse<boolean>> => {
  try {
    const destDir = path.dirname(dest);
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }
    fs.copyFileSync(src, dest);

    const srcStat = fs.statSync(src);
    const destStat = fs.statSync(dest);

    if (srcStat.size !== destStat.size) {
      return { success: false, error: '文件大小不一致' };
    }

    return { success: true, data: true };
  } catch (err) {
    return { success: false, error: (err as Error).message };
  }
});