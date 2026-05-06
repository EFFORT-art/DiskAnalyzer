export interface FileInfo {
  name: string;
  path: string;
  size: number;
  modifiedTime: string;
  isDirectory: boolean;
  children?: FileInfo[];
  totalSize?: number;
  fileCount?: number;
  folderCount?: number;
}

export interface ScanResult {
  rootPath: string;
  files: FileInfo[];
  folders: FileInfo[];
  totalSize: number;
  totalFiles: number;
  totalFolders: number;
  scanTime: string;
  errors: string[];
}

export interface DuplicateGroup {
  md5: string;
  files: FileInfo[];
  totalSize: number;
  reclaimableSize: number;
}

export interface CleanSuggestion {
  type: 'temp' | 'unused' | 'empty';
  items: FileInfo[];
}

export interface AISettings {
  apiKey: string;
  apiUrl: string;
  model: string;
}

export interface IPCResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}
