import { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { useAppStore } from '../store';
import { getFileExtension, getFileTypeCategory } from '../utils';

const CATEGORY_NAMES: Record<string, string> = {
  video: '视频',
  image: '图片',
  document: '文档',
  archive: '压缩包',
  audio: '音频',
  executable: '可执行文件',
  other: '其他'
};

const CATEGORY_COLORS: Record<string, string> = {
  video: '#5470c6',
  image: '#91cc75',
  document: '#fac858',
  archive: '#ee6666',
  audio: '#73c0de',
  executable: '#3ba272',
  other: '#fc8452'
};

export default function FileTypeChart() {
  const { scanResult } = useAppStore();

  const chartData = useMemo(() => {
    if (!scanResult) return [];

    const categorySizes: Record<string, number> = {};
    
    scanResult.files.forEach(file => {
      const ext = getFileExtension(file.name);
      const category = getFileTypeCategory(ext);
      categorySizes[category] = (categorySizes[category] || 0) + file.size;
    });

    return Object.entries(categorySizes).map(([category, size]) => ({
      name: CATEGORY_NAMES[category] || category,
      value: size,
      itemStyle: { color: CATEGORY_COLORS[category] }
    }));
  }, [scanResult]);

  const option = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)'
    },
    legend: {
      orient: 'vertical',
      left: 'left'
    },
    series: [
      {
        name: '文件类型',
        type: 'pie',
        radius: ['40%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 10,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: true,
          formatter: '{b}: {d}%'
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 20,
            fontWeight: 'bold'
          }
        },
        data: chartData
      }
    ]
  };

  return <ReactECharts option={option} style={{ height: '100%', minHeight: 400 }} />;
}
