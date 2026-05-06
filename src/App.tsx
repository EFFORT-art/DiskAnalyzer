import React, { useEffect } from 'react';
import { Layout, Menu, Button, Input, Progress, Alert, Modal, message } from 'antd';
import {
  FolderOpenOutlined,
  BarChartOutlined,
  FileTextOutlined,
  CopyOutlined,
  DeleteOutlined,
  ExportOutlined,
  SettingOutlined,
  SwapOutlined,
  RobotOutlined,
  DeleteOutlined as DeleteFileOutlined
} from '@ant-design/icons';
import { useAppStore } from './store';
import { formatSize } from './utils';
import Overview from './pages/Overview';
import LargeFiles from './pages/LargeFiles';
import LargeFolders from './pages/LargeFolders';
import Duplicates from './pages/Duplicates';
import Cleanup from './pages/Cleanup';
import Migrate from './pages/Migrate';
import DeleteFiles from './pages/DeleteFiles';
import Settings from './pages/Settings';
import { FileInfo } from '../electron/types';

const { Header, Sider, Content } = Layout;

export default function App() {
  const {
    scanResult,
    isScanning,
    currentPath,
    scanProgress,
    aiSettings,
    selectedPage,
    setScanResult,
    setIsScanning,
    setCurrentPath,
    setScanProgress,
    setSelectedPage,
    loadSettings,
    setLargeFiles,
    setLargeFolders
  } = useAppStore();

  const [showSettings, setShowSettings] = React.useState(false);
  const [showAI, setShowAI] = React.useState(false);
  const [aiResult, setAiResult] = React.useState('');
  const [aiLoading, setAiLoading] = React.useState(false);
  const [scanPercent, setScanPercent] = React.useState(0);
  const [aiPercent, setAiPercent] = React.useState(0);

  // 扫描中分批累积的数据（不放状态，避免渲染洪水）
  const fileBufferRef = React.useRef<FileInfo[]>([]);
  const folderBufferRef = React.useRef<FileInfo[]>([]);
  const totalSizeRef = React.useRef(0);

  useEffect(() => {
    loadSettings();

    const unsub1 = window.electronAPI.onScanProgress((data: any) => {
      if (typeof data === 'string') {
        setScanProgress(data);
      } else if (data && data.path) {
        setScanProgress(data.path);
        if (data.percent !== undefined) {
          const percent = Math.round(data.percent * 10) / 10;
          setScanPercent(percent);
        }
      }
    });

    const unsub2 = window.electronAPI.onScanReset(() => {
      fileBufferRef.current = [];
      folderBufferRef.current = [];
      totalSizeRef.current = 0;
      setLargeFiles([]);
      setLargeFolders([]);
      useAppStore.getState().setDuplicateGroups([]);
      setScanResult(null);
    });

    const unsub3 = window.electronAPI.onScanChunk((chunk: { type: 'files' | 'folders', data: FileInfo[] }) => {
      if (chunk.type === 'files') {
        fileBufferRef.current.push.apply(fileBufferRef.current, chunk.data);
        totalSizeRef.current += chunk.data.reduce((sum, f) => sum + f.size, 0);
      } else if (chunk.type === 'folders') {
        folderBufferRef.current.push.apply(folderBufferRef.current, chunk.data);
      }
    });

    const unsub4 = window.electronAPI.onScanDone((data: { errors: string[] }) => {
      const files = fileBufferRef.current;
      const folders = folderBufferRef.current;
      const totalSize = totalSizeRef.current;

      // 只排序取 TOP，不把全量数据放进状态
      const sortedFiles = [...files].sort((a, b) => b.size - a.size);
      const top50Files = sortedFiles.slice(0, 50);
      const sortedFolders = [...folders].sort((a, b) => (b.totalSize || 0) - (a.totalSize || 0));
      const top20Folders = sortedFolders.slice(0, 20);

      const result = {
        rootPath: currentPath,
        files: top50Files,
        folders: top20Folders,
        totalSize,
        totalFiles: files.length,
        totalFolders: folders.length,
        scanTime: new Date().toISOString(),
        errors: data.errors
      };

      setScanResult(result);
      setLargeFiles(top50Files);
      setLargeFolders(top20Folders);

      setIsScanning(false);
      message.success(`扫描完成！共 ${files.length} 个文件，${folders.length} 个文件夹`);
    });

    return () => {
      unsub1?.();
      unsub2?.();
      unsub3?.();
      unsub4?.();
    };
  }, [loadSettings, setScanProgress, setLargeFiles, setLargeFolders, setScanResult, setIsScanning, currentPath]);

  const handleSelectDirectory = async () => {
    const result = await window.electronAPI.selectDirectory();
    if (result.success) {
      setCurrentPath(result.data);
    }
  };

  const handleStartScan = async () => {
    if (!currentPath) {
      message.warning('请先选择要扫描的目录');
      return;
    }

    setIsScanning(true);
    setScanPercent(0);

    try {
      const result = await window.electronAPI.startScan(currentPath);
      if (!result.success) {
        message.error(`扫描失败: ${result.error}`);
        setIsScanning(false);
      }
    } catch (error) {
      message.error(`扫描出错: ${(error as Error).message}`);
      setIsScanning(false);
    }
  };

  const handleExportReport = async () => {
    if (!scanResult) {
      message.warning('请先扫描一个目录');
      return;
    }

    const report = {
      scanTime: scanResult.scanTime,
      rootPath: scanResult.rootPath,
      totalSize: scanResult.totalSize,
      totalFiles: scanResult.totalFiles,
      totalFolders: scanResult.totalFolders,
      largeFiles: useAppStore.getState().largeFiles,
      largeFolders: useAppStore.getState().largeFolders
    };

    const result = await window.electronAPI.saveJsonReport(report);
    if (result.success) {
      message.success('报告导出成功！');
    } else {
      message.error(`导出失败: ${result.error}`);
    }
  };

  const handleAIQuery = async () => {
    if (!scanResult) {
      message.warning('请先扫描一个目录');
      return;
    }

    setAiLoading(true);
    setShowAI(true);
    setAiPercent(0);

    const progressInterval = setInterval(() => {
      setAiPercent(prev => {
        if (prev >= 95) {
          clearInterval(progressInterval);
          return 95;
        }
        const newValue = prev + Math.random() * 5;
        return Math.round(newValue * 10) / 10;
      });
    }, 300);

    try {
      const largeFilesState = useAppStore.getState().largeFiles;
      const summary = {
        totalSize: scanResult.totalSize,
        totalSizeFormatted: formatSize(scanResult.totalSize),
        totalFiles: scanResult.totalFiles,
        top10LargeFiles: largeFilesState.slice(0, 10).map(f => ({
          size: f.size,
          sizeFormatted: formatSize(f.size),
          type: f.name.split('.').pop()
        })),
        duplicateCount: useAppStore.getState().duplicateGroups.length
      };

      const response = await fetch(aiSettings.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${aiSettings.apiKey}`
        },
        body: JSON.stringify({
          model: aiSettings.model,
          messages: [
            {
              role: 'system',
              content: '你是一个专业的磁盘清理专家。请根据提供的扫描数据给出清理建议。'
            },
            {
              role: 'user',
              content: JSON.stringify(summary)
            }
          ],
          temperature: 0.3,
          max_tokens: 1024
        })
      });

      clearInterval(progressInterval);
      setAiPercent(100);

      if (response.ok) {
        const data = await response.json();
        setAiResult(data.choices?.[0]?.message?.content || '未收到有效响应');
      } else {
        setAiResult(`API 调用失败: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      clearInterval(progressInterval);
      setAiPercent(0);
      setAiResult(`请求出错: ${(error as Error).message}`);
    } finally {
      setAiLoading(false);
    }
  };

  const menuItems = [
    { key: 'overview', icon: <BarChartOutlined />, label: '扫描概览' },
    { key: 'large-files', icon: <FileTextOutlined />, label: '大文件排行' },
    { key: 'large-folders', icon: <FolderOpenOutlined />, label: '大文件夹排行' },
    { key: 'duplicates', icon: <CopyOutlined />, label: '重复文件' },
    { key: 'cleanup', icon: <DeleteOutlined />, label: '智能清理' },
    { key: 'migrate', icon: <SwapOutlined />, label: '文件迁移' },
    { key: 'delete-files', icon: <DeleteFileOutlined />, label: '删除文件' }
  ];

  return (
    <Layout style={{ height: '100vh' }}>
      <Header style={{ display: 'flex', alignItems: 'center', padding: '0 24px', background: '#001529' }}>
        <div style={{ color: '#fff', fontSize: '20px', fontWeight: 'bold', marginRight: '32px' }}>
          📊 DiskAnalyzer
        </div>
        <Input.Search
          style={{ width: 400, marginRight: 16 }}
          placeholder="选择要扫描的目录"
          value={currentPath}
          readOnly
          enterButton={<FolderOpenOutlined />}
          onSearch={handleSelectDirectory}
        />
        <Button
          type="primary"
          onClick={handleStartScan}
          loading={isScanning}
          disabled={!currentPath}
        >
          开始扫描
        </Button>
        <div style={{ flex: 1 }} />
        {aiSettings.apiKey && scanResult && (
          <Button
            icon={<RobotOutlined />}
            style={{ marginRight: 8 }}
            onClick={handleAIQuery}
          >
            AI 分析
          </Button>
        )}
        <Button
          icon={<ExportOutlined />}
          style={{ marginRight: 8 }}
          disabled={!scanResult}
          onClick={handleExportReport}
        >
          导出报告
        </Button>
        <Button
          icon={<SettingOutlined />}
          onClick={() => setShowSettings(true)}
        >
          设置
        </Button>
      </Header>
      <Layout>
        <Sider width={240} style={{ background: '#fff' }}>
          <Menu
            mode="inline"
            selectedKeys={[selectedPage]}
            items={menuItems}
            onSelect={({ key }) => setSelectedPage(key as any)}
            style={{ height: '100%', borderRight: 0 }}
          />
        </Sider>
        <Content style={{ padding: '24px', overflow: 'auto' }}>
          {isScanning && (
            <Alert
              message="正在扫描..."
              description={
                <div>
                  <Progress percent={scanPercent} status="active" />
                  <div style={{ marginTop: 8 }}>{scanProgress}</div>
                </div>
              }
              type="info"
              showIcon
              style={{ marginBottom: 24 }}
            />
          )}

          {!scanResult && !isScanning && (
            <Alert
              message="欢迎使用 DiskAnalyzer"
              description="请选择一个目录并开始扫描"
              type="info"
              showIcon
            />
          )}

          {scanResult && !isScanning && (
            <>
              {selectedPage === 'overview' && <Overview />}
              {selectedPage === 'large-files' && <LargeFiles />}
              {selectedPage === 'large-folders' && <LargeFolders />}
              {selectedPage === 'duplicates' && <Duplicates />}
              {selectedPage === 'cleanup' && <Cleanup />}
              {selectedPage === 'migrate' && <Migrate />}
              {selectedPage === 'delete-files' && <DeleteFiles />}
            </>
          )}
        </Content>
      </Layout>

      <Modal
        title="设置"
        open={showSettings}
        onCancel={() => setShowSettings(false)}
        footer={[
          <Button key="cancel" onClick={() => setShowSettings(false)}>取消</Button>,
          <Button key="save" type="primary" onClick={() => { useAppStore.getState().saveSettings(); setShowSettings(false); }}>保存</Button>
        ]}
      >
        <Settings />
      </Modal>

      <Modal
        title="AI 智能分析"
        open={showAI}
        onCancel={() => setShowAI(false)}
        footer={[
          <Button key="close" onClick={() => setShowAI(false)}>关闭</Button>
        ]}
        width={700}
      >
        {aiLoading ? (
          <div style={{ textAlign: 'center', padding: '40px' }}>
            <Progress type="circle" percent={aiPercent} status="active" />
            <div style={{ marginTop: 16 }}>正在分析...</div>
          </div>
        ) : (
          <div style={{ whiteSpace: 'pre-wrap', lineHeight: '1.8' }}>
            {aiResult}
          </div>
        )}
      </Modal>
    </Layout>
  );
}