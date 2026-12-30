import { useMemo, useState } from 'react';
import { CheckCircleOutlined, CopyOutlined, CreditCardOutlined, DownloadOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Input, InputNumber, Radio, Select, Space, Statistic, Table, Tag, Typography, message } from 'antd';
import { ToolHeader } from '../../components/ToolHeader';
import { bankOptions, csvEscape, formatCardNumber, generateBankCards, maskCardNumber, networkLabels } from './bankcard';
import type { BankCardRecord, CardKind, CardNetwork } from './bankcard';
import './BankCardGeneratorTool.css';

const networkOptions = (Object.entries(networkLabels) as [CardNetwork, string][]).map(([value, label]) => ({ value, label }));

export const BankCardGeneratorTool = () => {
  const [network, setNetwork] = useState<CardNetwork | 'random'>('random');
  const [bank, setBank] = useState('');
  const [kind, setKind] = useState<CardKind>('debit');
  const [holder, setHolder] = useState('TEST USER');
  const [count, setCount] = useState<number | null>(5);
  const [records, setRecords] = useState<BankCardRecord[]>([]);
  const [messageApi, contextHolder] = message.useMessage();

  const current = records[0];
  const validCount = records.filter((record) => record.valid).length;
  const output = useMemo(() => records.map((record) => formatCardNumber(record.number)).join('\n'), [records]);

  const generate = (forceRandom = false) => {
    setRecords(generateBankCards({ network: forceRandom ? 'random' : network, bank, kind, holder, count: count ?? 1 }));
  };

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(output);
      void messageApi.success(`已复制 ${records.length} 个卡号`);
    } catch {
      void messageApi.error('复制失败，请选中表格中的卡号后手动复制');
    }
  };

  const download = () => {
    const header = ['卡号', '卡组织', '发卡行', '卡类型', '持卡人', 'Luhn 校验'];
    const rows = records.map((record) => [record.number, networkLabels[record.network], record.bank, record.kind === 'debit' ? '借记卡' : '信用卡', record.holder, record.valid ? '通过' : '失败']);
    const csv = [header, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `银行卡测试数据-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  return (
    <section className="tool-page bankcard-generator">
      {contextHolder}
      <ToolHeader title="银行卡生成" description="生成符合 Luhn 校验规则的模拟银行卡号，适合接口联调、表单测试和演示数据。" />
      <Alert className="bankcard-notice" type="warning" showIcon message="仅供开发测试使用" description="生成结果为本地随机模拟数据，不对应真实账户，也不能用于支付、开户或身份验证。" />
      <div className="bankcard-workspace">
        <Card className="bankcard-settings" title="生成设置" extra={<Tag color="blue">本地生成</Tag>}>
          <div className="bankcard-form-grid">
            <label><span>卡组织</span><Select value={network} onChange={setNetwork} options={[{ value: 'random', label: '随机卡组织' }, ...networkOptions]} /></label>
            <label><span>发卡行</span><Select value={bank || undefined} onChange={setBank} allowClear placeholder="随机发卡行" options={bankOptions.map((value) => ({ value, label: value }))} /></label>
            <label className="bankcard-form-wide"><span>卡类型</span><Radio.Group value={kind} onChange={(event) => setKind(event.target.value)} options={[{ value: 'debit', label: '借记卡' }, { value: 'credit', label: '信用卡' }]} /></label>
            <label><span>持卡人</span><Input value={holder} maxLength={24} onChange={(event) => setHolder(event.target.value.toUpperCase())} placeholder="TEST USER" /></label>
            <label><span>生成数量</span><InputNumber className="bankcard-count" min={1} max={100} precision={0} value={count} onChange={setCount} addonAfter="张" /></label>
          </div>
          <Space wrap className="bankcard-actions">
            <Button type="primary" icon={<CreditCardOutlined />} onClick={() => generate()}>生成卡号</Button>
            <Button icon={<ReloadOutlined />} onClick={() => generate(true)}>随机一批</Button>
            <Button icon={<CopyOutlined />} disabled={!records.length} onClick={() => void copyAll()}>复制全部</Button>
            <Button icon={<DownloadOutlined />} disabled={!records.length} onClick={download}>下载 CSV</Button>
            <Button disabled={!records.length} onClick={() => setRecords([])}>清空</Button>
          </Space>
          <Typography.Text type="secondary" className="bankcard-help">卡号使用 Luhn 算法生成，批次内不会重复。可在接口校验、支付页面和数据库种子中使用。</Typography.Text>
        </Card>
        <Card className="bankcard-preview-panel" title="卡面预览" extra={current ? <Tag color="green"><CheckCircleOutlined /> 校验通过</Tag> : <Tag>等待生成</Tag>}>
          {current ? <div className={`bankcard-visual bankcard-${current.network}`}>
            <div className="bankcard-visual-top"><span>{networkLabels[current.network]}</span><span className="bankcard-chip" aria-hidden="true" /></div>
            <div className="bankcard-visual-number">{maskCardNumber(current.number)}</div>
            <div className="bankcard-visual-bottom"><span><small>持卡人</small>{current.holder}</span><span><small>发卡行 · 类型</small>{current.bank} · {current.kind === 'debit' ? '借记卡' : '信用卡'}</span></div>
          </div> : <div className="bankcard-preview-empty"><CreditCardOutlined /><strong>生成一张卡看看</strong><span>卡面仅展示脱敏结果</span></div>}
          <div className="bankcard-stats"><Statistic title="已生成" value={records.length} suffix="张" /><Statistic title="Luhn 校验" value={validCount} suffix={records.length ? ` / ${records.length}` : ''} /></div>
        </Card>
      </div>
      <Card className="bankcard-results" title="生成结果" extra={records.length ? `${records.length} 张` : undefined}>
        <Table<BankCardRecord>
          rowKey="id" size="small" pagination={{ pageSize: 10, hideOnSinglePage: true }} dataSource={records}
          locale={{ emptyText: '点击「生成卡号」查看测试数据' }}
          columns={[{ title: '序号', key: 'index', width: 72, align: 'center', render: (_value, record: BankCardRecord) => records.findIndex((item) => item.id === record.id) + 1 }, { title: '银行卡号', dataIndex: 'number', render: (value: string) => <code className="bankcard-number">{formatCardNumber(value)}</code> }, { title: '卡组织', dataIndex: 'network', render: (value: CardNetwork) => <Tag>{networkLabels[value]}</Tag> }, { title: '发卡行', dataIndex: 'bank' }, { title: '类型', dataIndex: 'kind', render: (value: CardKind) => value === 'debit' ? '借记卡' : '信用卡' }, { title: '校验', dataIndex: 'valid', render: (value: boolean) => value ? <Tag color="success">通过</Tag> : <Tag color="error">失败</Tag> }]}
        />
      </Card>
    </section>
  );
};
