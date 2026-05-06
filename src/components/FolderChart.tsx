import ReactECharts from 'echarts-for-react';
import { useAppStore } from '../store';
import { formatSize } from '../utils';

export default function FolderChart() {
  const { largeFolders } = useAppStore();

  const chartData = largeFolders.map(folder => ({
    name: folder.name.length > 15 ? folder.name.slice(0, 15) + '...' : folder.name,
    value: folder.totalSize || 0,
    fullName: folder.name
  }));

  const option = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'shadow'
      },
      formatter: (params: any) => {
        const folder = largeFolders.find(f => (f.name.length > 15 ? f.name.slice(0, 15) + '...' : f.name) === params[0].name);
        return `${folder?.name || params[0].name}<br/>总大小: ${formatSize(params[0].value)}`;
      }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true
    },
    xAxis: {
      type: 'value',
      axisLabel: {
        formatter: (value: number) => formatSize(value)
      }
    },
    yAxis: {
      type: 'category',
      data: chartData.map(d => d.name)
    },
    series: [
      {
        name: '大小',
        type: 'bar',
        data: chartData.map(d => d.value),
        itemStyle: {
          color: '#1890ff'
        }
      }
    ]
  };

  return <ReactECharts option={option} style={{ height: '100%', minHeight: 400 }} />;
}
