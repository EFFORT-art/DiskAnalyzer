import { useEffect, useState } from 'react';
import { Table, Card, Button, Checkbox, Modal, message, Progress, Collapse } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import { useAppStore } from '../store';
import { formatSize, truncatePath } from '../utils';
import { FileInfo } from '../../electron/types';

const { Panel } = Collapse;

export default function Duplicates() {
  const { 
    scanResult, 
    duplicateGroups, 
    selectedDuplicates, 
    setDuplicateGroups,
    setSelectedDuplicates 
  } = useAppStore();

  const [isFinding, setIsFinding] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    // 重置状态
    setDuplicateGroups([]);
    setSelectedDuplicates(new Set());
  }, [scanResult, setDuplicateGroups, setSelectedDuplicates]);

  const handleFindDuplicates = async () => {
    if (!scanResult) return;

    setIsFinding(true);
    try {
      // 按文件大小分组
      const sizeGroups: Map<number, FileInfo[]> = new Map();
      
      scanResult.files.forEach(file => {
        if (file.size > 0) {
          const existing = sizeGroups.get(file.size) || [];
          sizeGroups.set(file.size, [...existing, file]);
        }
      });

      // 只保留有多个文件且文件大小 >= 1KB 的分组，避免误判过小文件
      const potentialDuplicates: FileInfo[][] = [];
      for (const [size, files] of sizeGroups) {
        if (files.length > 1 && size >= 1024) {
          potentialDuplicates.push(files);
        }
      }

      // 计算 MD5 来确认重复文件
      const groups: any[] = [];
      
      for (const group of potentialDuplicates) {
        const md5Map: Map<string, FileInfo[]> = new Map();
        
        for (const file of group) {
          const result = await window.electronAPI.calculateMD5(file.path);
          if (result.success) {
            const md5 = result.data;
            const existing = md5Map.get(md5) || [];
            md5Map.set(md5, [...existing, file]);
          }
        }

        // 保存有重复的组
        for (const [md5, files] of md5Map) {
          if (files.length > 1) {
            const totalSize = files.reduce((sum: number, f: FileInfo) => sum + f.size, 0);
            groups.push({
              md5,
              files,
              totalSize,
              reclaimableSize: totalSize - files[0].size
            });
          }
        }
      }

      setDuplicateGroups(groups);
      
      // 默认选择除了第一个文件之外的所有重复文件
      const selected = new Set<string>();
      groups.forEach(group => {
        group.files.slice(1).forEach((file: FileInfo) => {
          selected.add(file.path);
        });
      });
      setSelectedDuplicates(selected);

      message.success(`找到 ${groups.length} 组重复文件`);
    } catch (error) {
      message.error(`查找失败: ${(error as Error).message}`);
    } finally {
      setIsFinding(false);
    }
  };

  const handleToggleFile = (path: string) => {
    const newSelected = new Set(selectedDuplicates);
    if (newSelected.has(path)) {
      newSelected.delete(path);
    } else {
      newSelected.add(path);
    }
    setSelectedDuplicates(newSelected);
  };

  const handleDeleteSelected = async () => {
    if (selectedDuplicates.size === 0) {
      message.warning('请先选择要删除的文件');
      return;
    }

    const totalReclaim = Array.from(selectedDuplicates)
      .map(path => {
        for (const group of duplicateGroups) {
          const file = group.files.find((f: FileInfo) => f.path === path);
          if (file) return file.size;
        }
        return 0;
      })
      .reduce((sum, size) => sum + size, 0);

    Modal.confirm({
      title: '确认删除',
      content: (
        <div>
          <p>即将删除 {selectedDuplicates.size} 个文件</p>
          <p>预计释放 {formatSize(totalReclaim)} 空间</p>
          <p>文件将被移至回收站</p>
        </div>
      ),
      onOk: async () => {
        setIsDeleting(true);
        try {
          const paths = Array.from(selectedDuplicates);
          const result = await window.electronAPI.trashItems(paths);
          
          if (result.success) {
            message.success(`成功删除 ${result.data.success.length} 个文件`);
            if (result.data.failed.length > 0) {
              message.warning(`${result.data.failed.length} 个文件删除失败`);
            }
            
            // 刷新列表
            setDuplicateGroups([]);
            setSelectedDuplicates(new Set());
          }
        } catch (error) {
          message.error(`删除失败: ${(error as Error).message}`);
        } finally {
          setIsDeleting(false);
        }
      }
    });
  };

  const totalReclaimable = duplicateGroups.reduce((sum, group) => sum + group.reclaimableSize, 0);
  const selectedReclaim = Array.from(selectedDuplicates)
    .map(path => {
      for (const group of duplicateGroups) {
        const file = group.files.find((f: FileInfo) => f.path === path);
        if (file) return file.size;
      }
      return 0;
    })
    .reduce((sum, size) => sum + size, 0);

  return (
    <Card 
      title="重复文件"
      extra={
        <div>
          <Button 
            type="primary" 
            onClick={handleFindDuplicates}
            loading={isFinding}
            disabled={!scanResult}
            style={{ marginRight: 8 }}
          >
            查找重复文件
          </Button>
          {duplicateGroups.length > 0 && (
            <Button 
              danger 
              icon={<DeleteOutlined />}
              onClick={handleDeleteSelected}
              loading={isDeleting}
            >
              删除选中 ({selectedDuplicates.size})
            </Button>
          )}
        </div>
      }
    >
      {isFinding && (
        <div style={{ textAlign: 'center', padding: '40px' }}>
          <Progress type="circle" percent={50} status="active" />
          <div style={{ marginTop: 16 }}>正在分析文件...</div>
        </div>
      )}

      {!isFinding && duplicateGroups.length === 0 && (
        <div style={{ textAlign: 'center', padding: '40px', color: '#999' }}>
          点击"查找重复文件"开始分析
        </div>
      )}

      {duplicateGroups.length > 0 && (
        <div>
          <div style={{ marginBottom: 16, padding: 16, background: '#f0f5ff', borderRadius: 8 }}>
            <p>找到 <strong>{duplicateGroups.length}</strong> 组重复文件</p>
            <p>预计可释放 <strong>{formatSize(totalReclaimable)}</strong> 空间</p>
            <p>当前选择预计释放 <strong>{formatSize(selectedReclaim)}</strong></p>
          </div>

          <Collapse defaultActiveKey={duplicateGroups.map((_, i) => String(i))}>
            {duplicateGroups.map((group, index) => (
              <Panel
                header={
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>
                      {group.md5.slice(0, 8)}... - {group.files.length} 个文件
                    </span>
                    <span style={{ color: '#ff4d4f' }}>
                      可释放 {formatSize(group.reclaimableSize)}
                    </span>
                  </div>
                }
                key={String(index)}
              >
                <Table
                  dataSource={group.files}
                  rowKey="path"
                  pagination={false}
                  columns={[
                    {
                      title: '选择',
                      key: 'select',
                      width: 60,
                      render: (_, file: FileInfo) => (
                        <Checkbox
                          checked={selectedDuplicates.has(file.path)}
                          onChange={() => handleToggleFile(file.path)}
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
                  ]}
                />
              </Panel>
            ))}
          </Collapse>
        </div>
      )}
    </Card>
  );
}
