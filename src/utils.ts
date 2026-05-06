export function formatSize(size: number): string {
  if (size < 1024) return `${size.toFixed(2)} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`;
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(2)} MB`;
  if (size < 1024 * 1024 * 1024 * 1024) return `${(size / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  return `${(size / (1024 * 1024 * 1024 * 1024)).toFixed(2)} TB`;
}

export function truncatePath(path: string, maxLength: number = 50): string {
  if (path.length <= maxLength) return path;
  const half = Math.floor(maxLength / 2);
  return path.slice(0, half) + '...' + path.slice(-half);
}

export function getFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  return lastDot === -1 ? '' : filename.slice(lastDot + 1).toLowerCase();
}

const FILE_TYPE_CATEGORIES: Record<string, string[]> = {
  video: ['mp4', 'mkv', 'avi', 'mov', 'wmv', 'flv', 'webm'],
  image: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp', 'tiff'],
  document: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv', 'md', 'rtf', 'odt'],
  archive: ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso'],
  audio: ['mp3', 'wav', 'flac', 'aac', 'ogg', 'wma', 'm4a'],
  executable: ['exe', 'msi', 'app', 'dmg', 'sh', 'bat', 'cmd', 'apk', 'elf']
};

export function getFileTypeCategory(extension: string): string {
  for (const [category, extensions] of Object.entries(FILE_TYPE_CATEGORIES)) {
    if (extensions.includes(extension)) {
      return category;
    }
  }
  return 'other';
}

export function isOlderThanDays(dateStr: string, days: number): boolean {
  const date = new Date(dateStr);
  const now = new Date();
  const diffDays = (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24);
  return diffDays > days;
}

export function isTempFile(filename: string): boolean {
  const tempExtensions = ['tmp', 'log', 'cache', 'bak', 'swp'];
  const ext = getFileExtension(filename);
  return tempExtensions.includes(ext) || filename.endsWith('~');
}
