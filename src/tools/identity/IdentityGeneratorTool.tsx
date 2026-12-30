import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CopyOutlined, DownloadOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Form, Input, InputNumber, Radio, Select, Space, Typography, message } from 'antd';
import { ToolHeader } from '../../components/ToolHeader';
import { formatIdentities, formatLocalDate, generateIdentities, provinces } from './identity';
import type { BirthdayMode, Gender, IdentityOptions, IdentityRecord, LineEnding, OutputFormat } from './identity';
import './IdentityGeneratorTool.css';

export const IdentityGeneratorTool = () => {
  const [province, setProvince] = useState<string>();
  const [city, setCity] = useState<string>();
  const [district, setDistrict] = useState<string>();
  const [birthdayMode, setBirthdayMode] = useState<BirthdayMode>('random');
  const [birthday, setBirthday] = useState('');
  const [age, setAge] = useState<number | null>(18);
  const [gender, setGender] = useState<Gender>('random');
  const [includeName, setIncludeName] = useState(false);
  const [includeMobile, setIncludeMobile] = useState(false);
  const [count, setCount] = useState<number | null>(1);
  const [format, setFormat] = useState<OutputFormat>('default');
  const [lineEnding, setLineEnding] = useState<LineEnding>('\r\n');
  const [records, setRecords] = useState<IdentityRecord[]>([]);
  const [error, setError] = useState('');
  const [messageApi, contextHolder] = message.useMessage();
  const gutterRef = useRef<HTMLPreElement>(null);
  const resultRef = useRef<HTMLTextAreaElement>(null);

  const cities = provinces.find((item) => item.code === province)?.children ?? [];
  const districts = cities.find((item) => item.code === city)?.children ?? [];
  const output = useMemo(() => formatIdentities(records, format, lineEnding), [records, format, lineEnding]);
  const lineCount = output.split('\n').length;
  const lineNumbers = useMemo(() => Array.from({ length: lineCount }, (_, index) => index + 1).join('\n'), [lineCount]);

  useLayoutEffect(() => {
    if (gutterRef.current) gutterRef.current.scrollTop = 0;
    if (resultRef.current) {
      resultRef.current.scrollTop = 0;
      resultRef.current.scrollLeft = 0;
    }
  }, [output]);

  const generate = (random = false): void => {
    const options: IdentityOptions = {
      regionCode: random ? '' : district ?? city ?? province ?? '',
      birthdayMode: random ? 'random' : birthdayMode,
      birthday,
      age,
      gender: random ? 'random' : gender,
      includeName,
      includeMobile,
      count,
    };
    try {
      setRecords(generateIdentities(options));
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '生成失败，请检查输入。');
    }
  };

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(output);
      void messageApi.success('已复制生成结果');
    } catch {
      void messageApi.error('复制失败，请选中结果后手动复制');
    }
  };

  const download = (): void => {
    const extension = format === 'json' ? 'json' : format === 'csv' ? 'csv' : 'txt';
    const mimeType = format === 'json' ? 'application/json' : format === 'csv' ? 'text/csv' : 'text/plain';
    const blob = new Blob([format === 'csv' ? '\uFEFF' : '', output], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `身份证生成结果-${formatLocalDate(new Date())}.${extension}`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  return (
    <section className="tool-page identity-generator">
      {contextHolder}
      <ToolHeader title="身份证生成" description="按地区、出生日期和性别批量生成身份证号码，可附带随机姓名和手机号码。" />
      <Card className="identity-settings">
        <Form layout="horizontal" labelCol={{ flex: '96px' }} labelAlign="left" colon={false}>
          <Form.Item label="出生地">
            <div className="identity-region-selects">
              <Select
                aria-label="出生省份" placeholder="随机省份" value={province} allowClear showSearch
                optionFilterProp="label" options={provinces.map((item) => ({ value: item.code, label: item.name }))}
                onChange={(value) => { setProvince(value); setCity(undefined); setDistrict(undefined); }}
              />
              <Select
                aria-label="出生城市" placeholder="随机城市" value={city} allowClear showSearch disabled={!province}
                optionFilterProp="label" options={cities.map((item) => ({ value: item.code, label: item.name }))}
                onChange={(value) => { setCity(value); setDistrict(undefined); }}
              />
              <Select
                aria-label="出生区县" placeholder="随机区 / 县" value={district} allowClear showSearch disabled={!city}
                optionFilterProp="label" options={districts.map((item) => ({ value: item.code, label: item.name }))}
                onChange={setDistrict}
              />
            </div>
          </Form.Item>
          <Form.Item label="出生日期">
            <Space wrap size="middle">
              <Radio.Group value={birthdayMode} onChange={(event) => setBirthdayMode(event.target.value)} options={[
                { label: '指定日期', value: 'date' }, { label: '指定年龄', value: 'age' }, { label: '随机', value: 'random' },
              ]} />
              {birthdayMode === 'date' && <Input
                aria-label="指定出生日期" type="date" value={birthday} min="1900-01-01"
                max={formatLocalDate(new Date())} className="identity-date-input"
                onChange={(event) => setBirthday(event.target.value)}
              />}
              {birthdayMode === 'age' && <Space>
                <InputNumber aria-label="指定年龄" min={0} max={120} precision={0} value={age} onChange={setAge} />
                <span>周岁</span>
              </Space>}
            </Space>
          </Form.Item>
          <Form.Item label="性别">
            <Radio.Group value={gender} onChange={(event) => setGender(event.target.value)} options={[
              { label: '男', value: 'male' }, { label: '女', value: 'female' }, { label: '随机', value: 'random' },
            ]} />
          </Form.Item>
          <Form.Item label="姓名">
            <Radio.Group value={includeName} onChange={(event) => setIncludeName(event.target.value)} options={[
              { label: '无', value: false }, { label: '随机', value: true },
            ]} />
          </Form.Item>
          <Form.Item label="手机号码">
            <Radio.Group value={includeMobile} onChange={(event) => setIncludeMobile(event.target.value)} options={[
              { label: '无', value: false }, { label: '随机', value: true },
            ]} />
          </Form.Item>
          <Form.Item label="生成数量">
            <Space wrap>
              <InputNumber aria-label="生成数量" min={1} max={10_000} precision={0} value={count} onChange={setCount} />
              <Typography.Text type="secondary">每次最多 10000 条，批次内号码不重复</Typography.Text>
            </Space>
          </Form.Item>
          <Form.Item label="输出结果">
            <Select<OutputFormat> aria-label="输出格式" className="identity-format-select" value={format} onChange={setFormat} options={[
              { label: '默认', value: 'default' }, { label: '仅身份证号码', value: 'id' },
              { label: 'JSON', value: 'json' }, { label: 'Excel（CSV）', value: 'csv' },
            ]} />
          </Form.Item>
          <Form.Item label="换行格式">
            <Select<LineEnding> aria-label="换行格式" className="identity-format-select" value={lineEnding} onChange={setLineEnding} options={[
              { label: 'Windows（\\r\\n）', value: '\r\n' }, { label: 'Linux / macOS（\\n）', value: '\n' },
            ]} />
          </Form.Item>
          <Form.Item label=" " className="identity-actions">
            <Space wrap>
              <Button type="primary" onClick={() => generate()}>生成</Button>
              <Button icon={<ReloadOutlined />} onClick={() => generate(true)}>手气不错</Button>
              <Button icon={<CopyOutlined />} disabled={!output} onClick={() => void copy()}>复制</Button>
              <Button icon={<DownloadOutlined />} disabled={!output} onClick={download}>下载</Button>
              <Button disabled={!output && !error} onClick={() => { setRecords([]); setError(''); }}>清空</Button>
            </Space>
          </Form.Item>
        </Form>
        <Typography.Text type="secondary" className="identity-data-note">
          数据在本地随机生成，供开发测试使用。地区采用 2023 年行政区划，姓名和手机号码独立随机生成。
        </Typography.Text>
      </Card>
      {error && <Alert className="identity-error" type="error" showIcon message={error} />}
      <Card className="identity-results" title="生成结果" extra={records.length > 0 && `${records.length} 条`}>
        <div className="identity-result-editor" style={{ height: Math.min(24, Math.max(9, lineCount)) * 24 + 32 }}>
          <pre className="identity-result-gutter" aria-hidden="true" ref={gutterRef}>{lineNumbers}</pre>
          <textarea
            className="identity-result-input" ref={resultRef}
            aria-label="生成结果" value={output} readOnly placeholder="点击「生成」查看结果"
            spellCheck={false} wrap="off"
            onScroll={(event) => {
              if (gutterRef.current) gutterRef.current.scrollTop = event.currentTarget.scrollTop;
            }}
          />
        </div>
      </Card>
    </section>
  );
};
