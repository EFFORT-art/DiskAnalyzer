# DiskAnalyzer - 磁盘空间分析器

一个基于 Electron + React + TypeScript 的跨平台桌面应用，用于分析和管理磁盘空间。

## 技术栈

- **Electron** - 跨平台桌面应用框架
- **React** - UI 框架
- **TypeScript** - 类型安全的 JavaScript
- **Ant Design** - 企业级 UI 组件库
- **ECharts** - 数据可视化图表库
- **Zustand** - 轻量级状态管理
- **Vite** - 快速的构建工具

## 功能特性

### 1. 目录扫描
- 选择本地目录进行扫描
- 实时显示扫描进度
- 统计文件总数和总大小
- 显示扫描时间

### 2. 大文件分析
- 大文件 TOP50 排行
- 按大小排序
- 显示文件路径、大小、修改时间

### 3. 大文件夹分析
- 大文件夹 TOP20 排行
- 显示文件夹包含文件数

### 4. 文件类型分布
- 饼图可视化文件类型分布
- 支持类型：视频、图片、文档、压缩包、音频、可执行文件等
- 交互展示各类别大小和占比

### 5. 重复文件检测
- 按文件大小分组，计算 MD5 哈希
- 识别完全一致的重复文件
- 支持删除多余副本，释放空间
- 安全删除到回收站

### 6. 智能清理建议
- 临时文件清理
- 长期未使用大文件清理
- 空文件夹清理
- 全选/取消全选功能

### 7. 文件迁移
- 系统盘空间检测
- 大文件迁移到其他磁盘
- 复制完成后原文件移至回收站

### 8. AI 智能分析 (需 API)
- 集成 AI 分析扫描数据
- 提供智能清理建议
- 保护隐私的摘要数据

### 9. 导出报告
- 导出扫描结果为 JSON 格式
- 包含完整分析报告

## 快速开始

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
npm run dev
```

这将同时启动 Vite 开发服务器和 Electron 应用。

### 构建

```bash
npm run build
```

构建 React 应用和 Electron 主进程。

### 运行构建后的应用

```bash
npm start
```

## 项目结构

```
.
├── electron/              # Electron 主进程代码
│   ├── main.ts        # 主进程入口
│   ├── preload.ts    # 预加载脚本
│   └── types.ts      # 类型定义
├── src/                # React 渲染进程代码
│   ├── components/   # 组件
│   │   ├── FileTypeChart.tsx
│   │   └── FolderChart.tsx
│   ├── pages/        # 页面组件
│   │   ├── Overview.tsx
│   │   ├── LargeFiles.tsx
│   │   ├── LargeFolders.tsx
│   │   ├── Duplicates.tsx
│   │   ├── Cleanup.tsx
│   │   ├── Migrate.tsx
│   │   └── Settings.tsx
│   ├── App.tsx       # 主应用组件
│   ├── main.tsx     # 渲染入口
│   ├── store.ts     # 状态管理
│   ├── utils.ts     # 工具函数
│   └── vite-env.d.ts
├── index.html
├── package.json
├── tsconfig.json
├── tsconfig.electron.json
├── tsconfig.node.json
└── vite.config.ts
```

## 开发说明

### 主进程 (Electron)

主进程负责：
- 文件系统操作（扫描、删除、复制）
- MD5 哈希计算
- IPC 通信
- 窗口管理

### 渲染进程 (React)

渲染进程负责：
- UI 界面展示
- 用户交互
- 数据可视化
- 状态管理

## 安全注意事项

1. 所有删除操作都移动到回收站，不会永久删除
2. 大文件复制有校验机制
3. AI 分析发送的是匿名化的摘要数据
4. 权限错误会被跳过并记录

## License

MIT
