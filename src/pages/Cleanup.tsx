import { useState, useMemo, useEffect } from 'react';
import { Card, Button, Checkbox, Table, Modal, message, Collapse } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import { useAppStore } from '../store';
import { formatSize, truncatePath, isTempFile, isOlderThanDays } from '../utils';
import { FileInfo } from '../../electron/types';

const { Panel } = Collapse;

export default function Cleanup() {
  const { scanResult } = useAppStore();
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [selectAllTemp, setSelectAllTemp] = useState(true);
  const [selectAllOld, setSelectAllOld] = useState(true);
  const [selectAllEmpty, setSelectAllEmpty] = useState(true);

  useEffect(() => {
    // 重置选择
    setSelectedItems(new Set());
    setSelectAllTemp(true);
    setSelectAllOld(true);
    setSelectAllEmpty(true);
  }, [scanResult]);

  const cleanupData = useMemo(() => {
    if (!scanResult) return { tempFiles: [], oldFiles: [], emptyFolders: [] };

    // 临时文件
    const tempFiles = scanResult.files.filter(file => isTempFile(file.name));
    
    // 超过 6 个月且大于 100MB 的文件
    const oldFiles = scanResult.files.filter(
      file => file.size > 100 * 1024 * 1024 && isOlderThanDays(file.modifiedTime, 180)
    );

    // 空文件夹
    const emptyFolders = scanResult.folders.filter(folder => (folder.totalSize || 0) === 0);

    return { tempFiles, oldFiles, emptyFolders };
  }, [scanResult]);

  // 更新选择状态
  useEffect(() => {
    const newSelected = new Set<string>();
    
    if (selectAllTemp) {
      cleanupData.tempFiles.forEach(f => newSelected.add(f.path));
    }
    if (selectAllOld) {
      cleanupData.oldFiles.forEach(f => newSelected.add(f.path));
    }
    if (selectAllEmpty) {
      cleanupData.emptyFolders.forEach(f => newSelected.add(f.path));
    }
    
    setSelectedItems(newSelected);
  }, [cleanupData, selectAllTemp, selectAllOld, selectAllEmpty]);

  const selectedSize = Array.from(selectedItems)
    .map(path => {
      const file = cleanupData.tempFiles.find(f => f.path === path) ||
                   cleanupData.oldFiles.find(f => f.path === path);
      return file?.size || 0;
    })
    .reduce((sum, size) => sum + size, 0);

  const handleToggleItem = (path: string, checked: boolean) => {
    const newSelected = new Set(selectedItems);
    if (checked) {
      newSelected.add(path);
    } else {
      newSelected.delete(path);
    }
    setSelectedItems(newSelected);
  };

  const handleDeleteSelected = async () => {
    if (selectedItems.size === 0) {
      message.warning('请先选择要删除的项目');
      return;
    }

    Modal.confirm({
      title: '确认删除',
      content: (
        <div>
          <p>即将删除 {selectedItems.size} 个项目</p>
          <p>预计释放 {formatSize(selectedSize)} 空间</p>
          <p>文件将被移至回收站</p>
        </div>
      ),
      onOk: async () => {
        setIsDeleting(true);
        try {
          const paths = Array.from(selectedItems);
          const result = await window.electronAPI.trashItems(paths);
          
          if (result.success) {
            message.success(`成功处理 ${result.data.success.length} 个项目`);
            if (result.data.failed.length > 0) {
              message.warning(`${result.data.failed.length} 个项目处理失败`);
            }
            setSelectedItems(new Set());
          }
        } catch (error) {
          message.error(`删除失败: ${(error as Error).message}`);
        } finally {
          setIsDeleting(false);
        }
      }
    });
  };

  const fileColumns = [
    {
      title: '选择',
      key: 'select',
      width: 60,
      render: (_: any, file: FileInfo) => (
        <Checkbox
          checked={selectedItems.has(file.path)}
          onChange={(e) => handleToggleItem(file.path, e.target.checked)}
        />
      ),
    },
    {
      title: '文件名',
      dataIndex: 'name',
      key: 'name',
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
    },
    {
      title: '修改时间',
      dataIndex: 'modifiedTime',
      key: 'modifiedTime',
      render: (time: string) => new Date(time).toLocaleString(),
    },
  ];

  const folderColumns = [
    {
      title: '选择',
      key: 'select',
      width: 60,
      render: (_: any, folder: FileInfo) => (
        <Checkbox
          checked={selectedItems.has(folder.path)}
          onChange={(e) => handleToggleItem(folder.path, e.target.checked)}
        />
      ),
    },
    {
      title: '文件夹名',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '路径',
      dataIndex: 'path',
      key: 'path',
      render: (path: string) => truncatePath(path),
    },
  ];

  return (
    <Card
      title="智能清理"
      extra={
        <Button
          danger
          icon={<DeleteOutlined />}
          onClick={handleDeleteSelected}
          loading={isDeleting}
          disabled={selectedItems.size === 0}
        >
          删除选中 ({selectedItems.size})
        </Button>
      }
    >
      {!scanResult ? (
        <div style={{ textAlign: 'center', padding: '40px', color: '#999' }}>
          请先扫描目录
        </div>
      ) : (
        <div>
          <div style={{ marginBottom: 16, padding: 16, background: '#f0f5ff', borderRadius: 8 }}>
            <p>临时文件: <strong>{cleanupData.tempFiles.length}</strong> 个</p>
            <p>长期未使用的大文件: <strong>{cleanupData.oldFiles.length}</strong> 个</p>
            <p>空文件夹: <strong>{cleanupData.emptyFolders.length}</strong> 个</p>
            <p style={{ marginTop: 8, color: '#ff4d4f' }}>
              当前选择预计释放: <strong>{formatSize(selectedSize)}</strong>
            </p>
          </div>

          <Collapse defaultActiveKey={['1', '2', '3']}>
            <Panel
              header={
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>📝 临时文件 ({cleanupData.tempFiles.length})</span>
                  <Checkbox
                    checked={selectAllTemp}
                    onChange={(e) => setSelectAllTemp(e.target.checked)}
                    onClick={(e) => e.stopPropagation()}
                  >
                    全选
                  </Checkbox>
                </div>
              }
              key="1"
            >
              <Table
                dataSource={cleanupData.tempFiles}
                columns={fileColumns}
                rowKey="path"
                pagination={{ pageSize: 10 }}
              />
            </Panel>

            <Panel
              header={
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>📦 长期未使用的大文件 (&gt;100MB, &gt;6个月) ({cleanupData.oldFiles.length})</span>
                  <Checkbox
                    checked={selectAllOld}
                    onChange={(e) => setSelectAllOld(e.target.checked)}
                    onClick={(e) => e.stopPropagation()}
                  >
                    全选
                  </Checkbox>
                </div>
              }
              key="2"
            >
              <Table
                dataSource={cleanupData.oldFiles}
                columns={fileColumns}
                rowKey="path"
                pagination={{ pageSize: 10 }}
              />
            </Panel>

            <Panel
              header={
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>📂 空文件夹 ({cleanupData.emptyFolders.length})</span>
                  <Checkbox
                    checked={selectAllEmpty}
                    onChange={(e) => setSelectAllEmpty(e.target.checked)}
                    onClick={(e) => e.stopPropagation()}
                  >
                    全选
                  </Checkbox>
                </div>
              }
              key="3"
            >
              <Table
                dataSource={cleanupData.emptyFolders}
                columns={folderColumns}
                rowKey="path"
                pagination={{ pageSize: 10 }}
              />
            </Panel>
          </Collapse>
        </div>
      )}
    </Card>
  );
}
