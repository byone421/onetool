import { useState } from 'react';
import { Button, Card, Form, Input, Radio, Space, message } from 'antd';
import { ToolHeader } from '../../components/ToolHeader';
import { convertNumberToUpper } from './number';
import type { NumberUpperOptions } from './number';
import './NumberUpperTool.css';

const initialInput = '22000.36';

export const NumberUpperTool = () => {
  const [input, setInput] = useState(initialInput);
  const [submittedInput, setSubmittedInput] = useState<string | null>(initialInput);
  const [currencyUnit, setCurrencyUnit] = useState<NumberUpperOptions['currencyUnit']>('元');
  const [integerSuffix, setIntegerSuffix] = useState<NumberUpperOptions['integerSuffix']>('正');
  const [messageApi, contextHolder] = message.useMessage();
  const result = submittedInput === null
    ? null
    : convertNumberToUpper(submittedInput, { currencyUnit, integerSuffix });
  const output = result?.ok ? result.value : '';
  const error = result && !result.ok ? result.error : '';

  const handleCopy = async (): Promise<void> => {
    if (!output) return;

    try {
      await navigator.clipboard.writeText(output);
      void messageApi.success('已复制转换结果');
    } catch {
      void messageApi.error('复制失败，请选中结果后手动复制。');
    }
  };

  const handleShare = async (): Promise<void> => {
    if (!output) return;

    const shareText = `${input.trim()} = ${output}`;

    try {
      if (navigator.share) {
        await navigator.share({ title: '数字转大写', text: shareText });
        return;
      }

      await navigator.clipboard.writeText(shareText);
      void messageApi.success('分享内容已复制');
    } catch (caught) {
      if (caught instanceof Error && caught.name === 'AbortError') return;
      void messageApi.error('分享失败，请复制转换结果后手动分享。');
    }
  };

  const handleClear = (): void => {
    setInput('');
    setSubmittedInput(null);
  };

  return (
    <section className="tool-page number-upper-page">
      {contextHolder}
      <ToolHeader
        title="数字转大写"
        description="将数字金额转换为人民币大写，支持元 / 圆和正 / 整。"
      />
      <Card>
        <Form layout="vertical" onFinish={() => setSubmittedInput(input)}>
          <Form.Item
            label="数字"
            htmlFor="number-upper-input"
            validateStatus={error ? 'error' : undefined}
            help={error || undefined}
            extra="支持正负数和千分位，整数最多 12 位，小数最多 4 位（角、分、厘、毫）。"
          >
            <Input
              id="number-upper-input"
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                setSubmittedInput(null);
              }}
              placeholder="例如 22000.36"
              spellCheck={false}
              autoComplete="off"
              aria-invalid={Boolean(error)}
            />
          </Form.Item>
          <div className="number-upper-options">
            <Form.Item label="元 / 圆" htmlFor="number-upper-currency">
              <Radio.Group
                id="number-upper-currency"
                aria-label="元 / 圆"
                value={currencyUnit}
                onChange={(event) => setCurrencyUnit(event.target.value)}
                options={['元', '圆']}
              />
            </Form.Item>
            <Form.Item label="正 / 整" htmlFor="number-upper-suffix">
              <Radio.Group
                id="number-upper-suffix"
                aria-label="正 / 整"
                value={integerSuffix}
                onChange={(event) => setIntegerSuffix(event.target.value)}
                options={['正', '整']}
              />
            </Form.Item>
          </div>
          <Space wrap>
            <Button type="primary" htmlType="submit">转换</Button>
            <Button onClick={handleCopy} disabled={!output}>复制</Button>
            <Button onClick={handleShare} disabled={!output}>分享</Button>
            <Button onClick={handleClear}>清空</Button>
          </Space>
        </Form>
      </Card>
      <Card title="转换结果">
        <div className="number-upper-result" role="status" aria-live="polite">
          {output || <span className="tool-help">输入数字后点击转换</span>}
        </div>
      </Card>
    </section>
  );
};
