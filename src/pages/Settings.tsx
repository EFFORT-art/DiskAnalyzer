import React from 'react';
import { Form, Input } from 'antd';
import { useAppStore } from '../store';

export default function Settings() {
  const { aiSettings, setAISettings } = useAppStore();
  const [form] = Form.useForm();

  React.useEffect(() => {
    form.setFieldsValue(aiSettings);
  }, [aiSettings, form]);

  const handleValuesChange = (_: any, allValues: any) => {
    setAISettings(allValues);
  };

  return (
    <Form
      form={form}
      layout="vertical"
      onValuesChange={handleValuesChange}
    >
      <Form.Item
        label="API Key"
        name="apiKey"
      >
        <Input.Password placeholder="请输入 API Key" />
      </Form.Item>

      <Form.Item
        label="API 地址"
        name="apiUrl"
      >
        <Input placeholder="请输入 API 地址" />
      </Form.Item>

      <Form.Item
        label="模型名称"
        name="model"
      >
        <Input placeholder="请输入模型名称" />
      </Form.Item>
    </Form>
  );
}
