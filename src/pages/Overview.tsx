import { useMemo } from 'react';
import { Card, Row, Col, Statistic, Empty, Alert, Tree } from 'antd';
import { FolderOutlined, FileTextOutlined, DatabaseOutlined, ClockCircleOutlined, FileOutlined } from '@ant-design/icons';
import { useAppStore } from '../store';
import { formatSize } from '../utils';
import FileTypeChart from '../components/FileTypeChart';
import FolderChart from '../components/FolderChart';

export default function Overview() {
  const { scanResult } = useAppStore();

  const treeData = useMemo(() => {
    if (!scanResult) return [];

    const folderMap = new Map<string, any>();
    
    const rootNode = {
      title: (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
          <span>
            <FolderOutlined style={{ color: '#1890ff', marginRight: '8px' }} />
            {scanResult.rootPath.split(/[\/\\]/).pop() || scanResult.rootPath}
          </span>
          <span style={{ color: '#999', fontSize: '12px' }}>{formatSize(scanResult.totalSize)}</span>
        </div>
      ),
      key: scanResult.rootPath,
      children: [] as any[]
    };

    folderMap.set(scanResult.rootPath, rootNode);

    scanResult.folders.forEach(folder => {
      const node = {
        title: (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <span>
              <FolderOutlined style={{ color: '#1890ff', marginRight: '8px' }} />
              {folder.name}
            </span>
            <span style={{ color: '#999', fontSize: '12px' }}>{formatSize(folder.totalSize || 0)}</span>
          </div>
        ),
        key: folder.path,
        children: [] as any[]
      };
      folderMap.set(folder.path, node);
    });

    scanResult.folders.forEach(folder => {
      const node = folderMap.get(folder.path);
      if (!node) return;

      const parentPath = folder.path.substring(0, folder.path.lastIndexOf(/[\/\\]/.test(folder.path) ? '\\' : '/'));
      const parentNode = folderMap.get(parentPath);

      if (parentNode && parentNode !== node) {
        parentNode.children.push(node);
      } else if (node !== rootNode) {
        rootNode.children.push(node);
      }
    });

    scanResult.files.forEach(file => {
      const dirPath = file.path.substring(0, file.path.lastIndexOf(/[\/\\]/.test(file.path) ? '\\' : '/'));
      const parentNode = folderMap.get(dirPath);
      
      const fileNode = {
        title: (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <span>
              <FileOutlined style={{ color: '#faad14', marginRight: '8px' }} />
              {file.name}
            </span>
            <span style={{ color: '#999', fontSize: '12px' }}>{formatSize(file.size)}</span>
          </div>
        ),
        key: file.path,
        isLeaf: true
      };

      if (parentNode) {
        parentNode.children.push(fileNode);
      } else {
        rootNode.children.push(fileNode);
      }
    });

    const sortChildren = (node: any) => {
      if (!node.children) return;
      const folders = node.children.filter((child: any) => !child.isLeaf);
      const files = node.children.filter((child: any) => child.isLeaf);

      folders.sort((a: any, b: any) => {
        const sizeA = a.title?.props?.children?.[1]?.props?.children || 0;
        const sizeB = b.title?.props?.children?.[1]?.props?.children || 0;
        return (parseFloat(sizeB) || 0) - (parseFloat(sizeA) || 0);
      });

      files.sort((a: any, b: any) => {
        const sizeA = a.title?.props?.children?.[1]?.props?.children || 0;
        const sizeB = b.title?.props?.children?.[1]?.props?.children || 0;
        return (parseFloat(sizeB) || 0) - (parseFloat(sizeA) || 0);
      });

      node.children = [...folders, ...files];
      folders.forEach(sortChildren);
    };

    sortChildren(rootNode);

    return [rootNode];
  }, [scanResult]);

  if (!scanResult) {
    return (
      <div>
        <Alert
          message="欢迎使用 DiskAnalyzer"
          description="请选择一个目录并开始扫描"
          type="info"
          showIcon
        />
      </div>
    );
  }

  return (
    <div>
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card>
            <Statistic
              title="总大小"
              value={scanResult.totalSize}
              formatter={() => formatSize(scanResult.totalSize)}
              prefix={<DatabaseOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="文件总数"
              value={scanResult.totalFiles}
              prefix={<FileTextOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="文件夹总数"
              value={scanResult.totalFolders}
              prefix={<FolderOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="扫描时间"
              value={new Date(scanResult.scanTime).toLocaleString()}
              prefix={<ClockCircleOutlined />}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={24}>
          <Card title="目录结构">
            {treeData.length > 0 ? (
              <Tree
                showLine
                defaultExpandAll
                treeData={treeData}
                style={{ maxHeight: '500px', overflowY: 'auto' }}
              />
            ) : (
              <Empty description="无法生成目录结构" />
            )}
          </Card>
        </Col>
      </Row>

      <Row gutter={16}>
        <Col span={12}>
          <Card title="文件类型分布" style={{ height: 500 }}>
            <FileTypeChart />
          </Card>
        </Col>
        <Col span={12}>
          <Card title="大文件夹 TOP20" style={{ height: 500 }}>
            <FolderChart />
          </Card>
        </Col>
      </Row>

      {scanResult.errors.length > 0 && (
        <Card title="扫描错误" style={{ marginTop: 24 }}>
          <ul style={{ color: '#ff4d4f' }}>
            {scanResult.errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}