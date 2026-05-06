import { Table, Card } from 'antd';
import { useAppStore } from '../store';
import { formatSize, truncatePath } from '../utils';

export default function LargeFiles() {
  const { largeFiles } = useAppStore();

  const columns = [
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
      sorter: (a: any, b: any) => a.size - b.size,
      defaultSortOrder: 'descend' as const,
    },
    {
      title: '修改时间',
      dataIndex: 'modifiedTime',
      key: 'modifiedTime',
      render: (time: string) => new Date(time).toLocaleString(),
    },
  ];

  return (
    <Card title="大文件 TOP50">
      <Table
        columns={columns}
        dataSource={largeFiles}
        rowKey="path"
        pagination={{ pageSize: 20 }}
      />
    </Card>
  );
}
