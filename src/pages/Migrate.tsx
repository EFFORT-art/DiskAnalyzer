import { useState, useMemo, useEffect } from 'react';
import { Card, Button, Table, Checkbox, Modal, message, Progress, Alert } from 'antd';
import { SwapOutlined, FolderOpenOutlined } from '@ant-design/icons';
import { useAppStore } from '../store';
import { formatSize, truncatePath } from '../utils';
import { FileInfo } from '../../electron/types';

export default function Migrate() {
  const { scanResult } = useAppStore();
  const [targetPath, setTargetPath] = useState<string>('');
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [isMigrating, setIsMigrating] = useState(false);
  const [migrateProgress, setMigrateProgress] = useState(0);
  const [searchText, setSearchText] = useState('');
  const [filterSize, setFilterSize] = useState<'all' | 'large' | 'huge'>('all');

  // 重置选择
  useEffect(() => {
    if (scanResult) {
      setSelectedFiles(new Set());
    }
  }, [scanResult]);

  // 筛选文件（默认只显示大文件）
  const filteredFiles = useMemo(() => {
    if (!scanResult) return [];
    
    return scanResult.files.filter(file => {
      let matchesSearch = true;
      if (searchText) {
        matchesSearch = file.name.toLowerCase().includes(searchText.toLowerCase());
      }

      let matchesSize = true;
      switch (filterSize) {
        case 'large':
          matchesSize = file.size >= 500 * 1024 * 1024; // >= 500MB
          break;
        case 'huge':
          matchesSize = file.size >= 5 * 1024 * 1024 * 1024; // >= 5GB
          break;
      }

      return matchesSearch && matchesSize;
    });
  }, [scanResult, searchText, filterSize]);

  const handleSelectTargetPath = async () => {
    try {
      const result = await window.electronAPI.selectTargetDirectory();
      if (result.success) {
        setTargetPath(result.data);
        message.success(`已选择目标文件夹: ${result.data}`);
      }
    } catch (error) {
      message.error('选择文件夹失败');
    }
  };

  const handleToggleFile = (path: string, checked: boolean) => {
    const newSelected = new Set(selectedFiles);
    if (checked) {
      newSelected.add(path);
    } else {
      newSelected.delete(path);
    }
    setSelectedFiles(newSelected);
  };

  const handleSelectAll = () => {
    if (selectedFiles.size === filteredFiles.length) {
      setSelectedFiles(new Set());
    } else {
      setSelectedFiles(new Set(filteredFiles.map(f => f.path)));
    }
  };

  const handleMigrate = async () => {
    if (selectedFiles.size === 0) {
      message.warning('请先选择要迁移的文件');
      return;
    }

    if (!targetPath) {
      message.warning('请选择目标文件夹');
      return;
    }

    const totalSize = Array.from(selectedFiles)
      .map(path => {
        const file = filteredFiles.find(f => f.path === path);
        return file?.size || 0;
      })
      .reduce((sum, size) => sum + size, 0);

    Modal.confirm({
      title: '确认迁移',
      content: (
        <div>
          <p>即将迁移 {selectedFiles.size} 个文件</p>
          <p>总大小: {formatSize(totalSize)}</p>
          <p>目标位置: {targetPath}</p>
          <p>复制完成后原文件将被移至回收站</p>
        </div>
      ),
      onOk: async () => {
        setIsMigrating(true);
        try {
          const filesToMigrate = Array.from(selectedFiles).map(path => 
            filteredFiles.find(f => f.path === path)
          ).filter((f): f is FileInfo => f !== undefined);

          let successCount = 0;
          let failCount = 0;

          for (let i = 0; i < filesToMigrate.length; i++) {
            const file = filesToMigrate[i];
            const relativePath = file.path.replace(scanResult!.rootPath, '');
            const destPath = targetPath + relativePath;

            try {
              const copyResult = await window.electronAPI.copyFile(file.path, destPath);
              if (copyResult.success) {
                await window.electronAPI.trashItems([file.path]);
                successCount++;
              } else {
                failCount++;
              }
            } catch (error) {
              failCount++;
            }

            setMigrateProgress(Math.round(((i + 1) / filesToMigrate.length) * 100));
          }

          if (successCount > 0) {
            message.success(`成功迁移 ${successCount} 个文件`);
          }
          if (failCount > 0) {
            message.warning(`${failCount} 个文件迁移失败`);
          }

          setSelectedFiles(new Set());
        } catch (error) {
          message.error(`迁移失败: ${(error as Error).message}`);
        } finally {
          setIsMigrating(false);
          setMigrateProgress(0);
        }
      }
    });
  };

  const columns = [
    {
      title: '选择',
      key: 'select',
      width: 60,
      render: (_: unknown, file: FileInfo) => (
        <Checkbox
          checked={selectedFiles.has(file.path)}
          onChange={(e) => handleToggleFile(file.path, e.target.checked)}
        />
      ),
    },
    {
      title: '文件名',
      dataIndex: 'name',
      key: 'name',
      width: 200,
    },
    {
      title: '路径',
      dataIndex: 'path',
      key: 'path',
      render: (path: string) => truncatePath(path),
    },
    {
      title: '大小',
      dataIndex: 'size',
      key: 'size',
      render: (size: number) => formatSize(size),
      sorter: (a: FileInfo, b: FileInfo) => a.size - b.size,
      defaultSortOrder: 'descend' as const,
    },
    {
      title: '修改时间',
      dataIndex: 'modifiedTime',
      key: 'modifiedTime',
      render: (time: string) => new Date(time).toLocaleString(),
    },
  ];

  if (!scanResult) {
    return (
      <Card title="文件迁移">
        <div style={{ textAlign: 'center', padding: '40px', color: '#999' }}>
          请先扫描一个目录
        </div>
      </Card>
    );
  }

  return (
    <Card
      title="文件迁移"
      extra={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Button
            icon={<FolderOpenOutlined />}
            onClick={handleSelectTargetPath}
            disabled={isMigrating}
          >
            选择目标文件夹
          </Button>
          <Button
            type="primary"
            icon={<SwapOutlined />}
            onClick={handleMigrate}
            loading={isMigrating}
            disabled={selectedFiles.size === 0 || !targetPath}
          >
            开始迁移
          </Button>
        </div>
      }
    >
      {isMigrating && (
        <div style={{ marginBottom: '16px' }}>
          <Progress percent={migrateProgress} status="active" />
          <div style={{ textAlign: 'center', marginTop: '8px' }}>正在迁移文件...</div>
        </div>
      )}

      {scanResult.rootPath && (
        <Alert
          message="系统盘空间提示"
          description="如果扫描目录位于系统盘且空间不足，建议将大文件迁移到其他磁盘"
          type="info"
          showIcon
          style={{ marginBottom: '16px' }}
        />
      )}

      {targetPath && (
        <Alert
          message="目标位置"
          description={targetPath}
          type="success"
          showIcon
          style={{ marginBottom: '16px' }}
        />
      )}

      <div style={{ marginBottom: '16px', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: '200px' }}>
          <input
            type="text"
            placeholder="搜索文件名..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ width: '100%', padding: '8px 12px', borderRadius: '4px', border: '1px solid #d9d9d9' }}
          />
        </div>
        <select
          value={filterSize}
          onChange={(e) => setFilterSize(e.target.value as any)}
          style={{ padding: '8px 12px', borderRadius: '4px', border: '1px solid #d9d9d9' }}
        >
          <option value="all">所有文件</option>
          <option value="large">大文件 (&gt;= 500MB)</option>
          <option value="huge">超大文件 (&gt;= 5GB)</option>
        </select>
        <Button onClick={handleSelectAll} disabled={isMigrating}>
          {selectedFiles.size === filteredFiles.length ? '取消全选' : '全选'}
        </Button>
      </div>

      <div style={{ marginBottom: '16px', padding: '12px', background: '#f0f5ff', borderRadius: '4px' }}>
        <p>共 {filteredFiles.length} 个文件，已选择 {selectedFiles.size} 个</p>
        {targetPath && <p>目标文件夹: {targetPath}</p>}
      </div>

      <Table
        columns={columns}
        dataSource={filteredFiles}
        rowKey="path"
        pagination={{ pageSize: 20 }}
        scroll={{ x: 800 }}
      />
    </Card>
  );
}
