import { Table, Card } from 'antd';
import { useAppStore } from '../store';
import { formatSize, truncatePath } from '../utils';

export default function LargeFolders() {
  const { largeFolders } = useAppStore();

  const columns = [
    {
      title: '文件夹名',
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
      title: '总大小',
      dataIndex: 'totalSize',
      key: 'totalSize',
      render: (size: number) => formatSize(size),
      sorter: (a: any, b: any) => (a.totalSize || 0) - (b.totalSize || 0),
      defaultSortOrder: 'descend' as const,
    },
    {
      title: '文件数',
      dataIndex: 'fileCount',
      key: 'fileCount',
    },
  ];

  return (
    <Card title="大文件夹 TOP20">
      <Table
        columns={columns}
        dataSource={largeFolders}
        rowKey="path"
        pagination={{ pageSize: 20 }}
      />
    </Card>
  );
}
