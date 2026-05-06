import { create } from 'zustand';
import { FileInfo, ScanResult, DuplicateGroup, AISettings } from '../electron/types';

interface AppState {
  scanResult: ScanResult | null;
  isScanning: boolean;
  currentPath: string;
  scanProgress: string;
  allFiles: FileInfo[];
  allFolders: FileInfo[];
  largeFiles: FileInfo[];
  largeFolders: FileInfo[];
  duplicateGroups: DuplicateGroup[];
  selectedDuplicates: Set<string>;
  selectedFilesToDelete: Set<string>;
  aiSettings: AISettings;
  selectedPage: 'overview' | 'large-files' | 'large-folders' | 'duplicates' | 'cleanup' | 'migrate' | 'delete-files';

  setScanResult: (result: ScanResult | null) => void;
  setIsScanning: (scanning: boolean) => void;
  setCurrentPath: (path: string) => void;
  setScanProgress: (progress: string) => void;
  setAllFiles: (files: FileInfo[]) => void;
  setAllFolders: (folders: FileInfo[]) => void;
  setLargeFiles: (files: FileInfo[]) => void;
  setLargeFolders: (folders: FileInfo[]) => void;
  setDuplicateGroups: (groups: DuplicateGroup[]) => void;
  setSelectedDuplicates: (selected: Set<string>) => void;
  setSelectedFilesToDelete: (selected: Set<string>) => void;
  setAISettings: (settings: Partial<AISettings>) => void;
  setSelectedPage: (page: AppState['selectedPage']) => void;
  setCurrentPathRef: (path: string) => void;
  loadSettings: () => void;
  saveSettings: () => void;
}

const defaultAISettings: AISettings = {
  apiKey: '',
  apiUrl: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
  model: 'glm-4-flash'
};

export const useAppStore = create<AppState>((set, get) => ({
  scanResult: null,
  isScanning: false,
  currentPath: '',
  scanProgress: '',
  allFiles: [],
  allFolders: [],
  largeFiles: [],
  largeFolders: [],
  duplicateGroups: [],
  selectedDuplicates: new Set(),
  selectedFilesToDelete: new Set(),
  aiSettings: defaultAISettings,
  selectedPage: 'overview',

  setScanResult: (result) => set({ scanResult: result }),
  setIsScanning: (scanning) => set({ isScanning: scanning }),
  setCurrentPath: (path) => set({ currentPath: path }),
  setScanProgress: (progress) => set({ scanProgress: progress }),
  setAllFiles: (files) => set({ allFiles: files }),
  setAllFolders: (folders) => set({ allFolders: folders }),
  setLargeFiles: (files) => set({ largeFiles: files }),
  setLargeFolders: (folders) => set({ largeFolders: folders }),
  setDuplicateGroups: (groups) => set({ duplicateGroups: groups }),
  setSelectedDuplicates: (selected) => set({ selectedDuplicates: selected }),
  setSelectedFilesToDelete: (selected) => set({ selectedFilesToDelete: selected }),
  setAISettings: (settings) => set((state) => ({ aiSettings: { ...state.aiSettings, ...settings } })),
  setSelectedPage: (page) => set({ selectedPage: page }),
  setCurrentPathRef: (_path: string) => { /* 仅作为引用存储，状态中 currentPath 已存在 */ },

  loadSettings: () => {
    try {
      const saved = localStorage.getItem('aiSettings');
      if (saved) {
        const settings = JSON.parse(saved);
        set({ aiSettings: { ...defaultAISettings, ...settings } });
      }
    } catch {
      // 使用默认设置
    }
  },

  saveSettings: () => {
    const { aiSettings } = get();
    localStorage.setItem('aiSettings', JSON.stringify(aiSettings));
  }
}));