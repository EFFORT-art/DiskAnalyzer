import { useEffect, useState } from 'react';
import { Card, Table, Button, Checkbox, Modal, message, Progress } from 'antd';
import { DeleteOutlined, SelectOutlined, ClearOutlined } from '@ant-design/icons';
import { useAppStore } from '../store';
import { formatSize, truncatePath } from '../utils';

export default function DeleteFiles() {
  const { scanResult, selectedFilesToDelete, setSelectedFilesToDelete } = useAppStore();
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteProgress, setDeleteProgress] = useState(0);
  const [searchText, setSearchText] = useState('');
  const [filterSize, setFilterSize] = useState<'all' | 'small' | 'medium' | 'large'>('all');
  const [showFolders, setShowFolders] = useState(true);

  useEffect(() => {
    if (scanResult) {
      setSelectedFilesToDelete(new Set());
    }
  }, [scanResult, setSelectedFilesToDelete]);

  const filteredFiles = scanResult ? scanResult.files.filter(file => {
    let matchesSearch = true;
    if (searchText) {
      matchesSearch = file.name.toLowerCase().includes(searchText.toLowerCase());
    }

    let matchesSize = true;
    switch (filterSize) {
      case 'small':
        matchesSize = file.size < 1024 * 1024;
        break;
      case 'medium':
        matchesSize = file.size >= 1024 * 1024 && file.size < 100 * 1024 * 1024;
        break;
      case 'large':
        matchesSize = file.size >= 100 * 1024 * 1024;
        break;
    }

    return matchesSearch && matchesSize;
  }) : [];

  const filteredFolders = scanResult ? scanResult.folders.filter(folder => {
    let matchesSearch = true;
    if (searchText) {
      matchesSearch = folder.name.toLowerCase().includes(searchText.toLowerCase());
    }
    return matchesSearch;
  }) : [];

  const allItems = [
    ...(showFolders ? filteredFolders.map(f => ({ ...f, itemKey: `folder-${f.path}`, itemType: 'folder' as const })) : []),
    ...filteredFiles.map(f => ({ ...f, itemKey: `file-${f.path}`, itemType: 'file' as const }))
  ];

  const handleToggleItem = (key: string, checked: boolean) => {
    const newSelected = new Set(selectedFilesToDelete);
    if (checked) {
      newSelected.add(key);
    } else {
      newSelected.delete(key);
    }
    setSelectedFilesToDelete(newSelected);
  };

  const handleSelectAll = () => {
    if (selectedFilesToDelete.size === allItems.length) {
      setSelectedFilesToDelete(new Set());
    } else {
      setSelectedFilesToDelete(new Set(allItems.map(item => item.itemKey)));
    }
  };

  const handleClearSelection = () => {
    setSelectedFilesToDelete(new Set());
  };

  const handleDeleteSelected = async () => {
    if (selectedFilesToDelete.size === 0) {
      message.warning('请先选择要删除的文件或文件夹');
      return;
    }

    const totalSize = allItems
      .filter(item => selectedFilesToDelete.has(item.itemKey))
      .reduce((sum, item) => sum + (item.totalSize || item.size || 0), 0);

    const folderCount = allItems.filter(item => selectedFilesToDelete.has(item.itemKey) && item.itemType === 'folder').length;
    const fileCount = allItems.filter(item => selectedFilesToDelete.has(item.itemKey) && item.itemType === 'file').length;

    Modal.confirm({
      title: '确认删除',
      content: (
        <div>
          <p>即将删除 {folderCount} 个文件夹和 {fileCount} 个文件</p>
          <p>预计释放 {formatSize(totalSize)} 空间</p>
          <p>文件/文件夹将被移至回收站</p>
        </div>
      ),
      onOk: async () => {
        setIsDeleting(true);
        try {
          const itemsToDelete = allItems.filter(item => selectedFilesToDelete.has(item.itemKey));
          let successCount = 0;
          let failCount = 0;

          for (let i = 0; i < itemsToDelete.length; i++) {
            const item = itemsToDelete[i];
            const result = await window.electronAPI.trashItems([item.path]);
            if (result.success && result.data.success.length > 0) {
              successCount++;
            } else {
              failCount++;
            }
            setDeleteProgress(Math.round(((i + 1) / itemsToDelete.length) * 100));
          }

          if (successCount > 0) {
            message.success(`成功删除 ${successCount} 个项目`);
          }
          if (failCount > 0) {
            message.warning(`${failCount} 个项目删除失败`);
          }

          setSelectedFilesToDelete(new Set());
        } catch (error) {
          message.error(`删除失败: ${(error as Error).message}`);
        } finally {
          setIsDeleting(false);
          setDeleteProgress(0);
        }
      }
    });
  };

  const columns = [
    {
      title: '选择',
      key: 'select',
      width: 60,
      render: (_: unknown, record: any) => (
        <Checkbox
          checked={selectedFilesToDelete.has(record.itemKey)}
          onChange={(e) => handleToggleItem(record.itemKey, e.target.checked)}
        />
      ),
    },
    {
      title: '类型',
      key: 'type',
      width: 80,
      render: (_: unknown, record: any) => (
        <span>{record.itemType === 'folder' ? '文件夹' : '文件'}</span>
      ),
    },
    {
      title: '名称',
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
      render: (size: number, record: any) => formatSize(record.totalSize || size || 0),
      sorter: (a: any, b: any) => (a.totalSize || a.size || 0) - (b.totalSize || b.size || 0),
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
      <Card title="删除文件">
        <div style={{ textAlign: 'center', padding: '40px', color: '#999' }}>
          请先扫描一个目录
        </div>
      </Card>
    );
  }

  return (
    <Card
      title="删除文件"
      extra={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Button
            icon={<SelectOutlined />}
            onClick={handleSelectAll}
            disabled={isDeleting}
          >
            {selectedFilesToDelete.size === allItems.length ? '取消全选' : '全选'}
          </Button>
          <Button
            icon={<ClearOutlined />}
            onClick={handleClearSelection}
            disabled={isDeleting || selectedFilesToDelete.size === 0}
          >
            清空选择
          </Button>
          <Button
            danger
            icon={<DeleteOutlined />}
            onClick={handleDeleteSelected}
            disabled={isDeleting || selectedFilesToDelete.size === 0}
          >
            删除选中 ({selectedFilesToDelete.size})
          </Button>
        </div>
      }
    >
      {isDeleting && (
        <div style={{ marginBottom: '16px' }}>
          <Progress percent={deleteProgress} status="active" />
          <div style={{ textAlign: 'center', marginTop: '8px' }}>正在删除...</div>
        </div>
      )}

      <div style={{ marginBottom: '16px', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: '200px' }}>
          <input
            type="text"
            placeholder="搜索名称..."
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
          <option value="all">所有大小</option>
          <option value="small">小文件 (&lt; 1MB)</option>
          <option value="medium">中等文件 (1MB - 100MB)</option>
          <option value="large">大文件 (&gt;= 100MB)</option>
        </select>
        <label style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <input
            type="checkbox"
            checked={showFolders}
            onChange={(e) => setShowFolders(e.target.checked)}
          />
          显示文件夹
        </label>
      </div>

      <div style={{ marginBottom: '16px', padding: '12px', background: '#f0f5ff', borderRadius: '4px' }}>
        <p>共 {allItems.length} 个项目，已选择 {selectedFilesToDelete.size} 个</p>
      </div>

      <Table
        columns={columns}
        dataSource={allItems}
        rowKey="itemKey"
        pagination={{ pageSize: 20 }}
        scroll={{ x: 1000 }}
      />
    </Card>
  );
}
