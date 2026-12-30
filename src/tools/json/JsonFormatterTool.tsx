import { useRef, useState } from 'react';
import { ClearOutlined, CodeOutlined, CopyOutlined, SwapOutlined } from '@ant-design/icons';
import { Alert, Button, Tag, Tooltip, message } from 'antd';
import { ToolHeader } from '../../components/ToolHeader';
import type { JsonDiffLine } from './json';
import { diffJsonLines, formatJson } from './json';
import './JsonFormatterTool.css';

interface JsonDiffPaneProps {
  name: string;
  value: string;
  side: 'left' | 'right';
  onChange: (value: string) => void;
  onCopy: () => void;
  onClear: () => void;
}

const highlightJsonLine = (value: string, prefix: string) => {
  const pattern =
    /"(?:\\.|[^"\\])*"\s*:|"(?:\\.|[^"\\])*"|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  const output = [];
  let offset = 0;
  for (const match of value.matchAll(pattern)) {
    output.push(value.slice(offset, match.index));
    const token = match[0];
    const type = token.endsWith(':')
      ? 'key'
      : token.startsWith('"')
        ? 'string'
        : /^(true|false|null)$/.test(token)
          ? 'literal'
          : 'number';
    output.push(
      <span key={`${prefix}-${match.index}`} className={`json-compare-token json-compare-${type}`}>
        {token}
      </span>
    );
    offset = match.index + token.length;
  }
  output.push(value.slice(offset));
  return output;
};

const JsonDiffPane = ({ name, value, side, onChange, onCopy, onClear }: JsonDiffPaneProps) => {
  const gutterRef = useRef<HTMLPreElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);
  const lines = value.split('\n');
  const tokenPattern =
    /"(?:\\.|[^"\\])*"\s*:|"(?:\\.|[^"\\])*"|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  const highlights = lines.map((line, lineIndex) => {
    const nodes = [];
    let offset = 0;
    for (const match of line.matchAll(tokenPattern)) {
      nodes.push(line.slice(offset, match.index));
      const token = match[0];
      const type = token.endsWith(':')
        ? 'key'
        : token.startsWith('"')
          ? 'string'
          : /^(true|false|null)$/.test(token)
            ? 'literal'
            : 'number';
      nodes.push(
        <span
          key={`${lineIndex}-${match.index}`}
          className={`json-compare-token json-compare-${type}`}
        >
          {token}
        </span>
      );
      offset = match.index + token.length;
    }
    nodes.push(line.slice(offset), '\n');
    return <span key={lineIndex}>{nodes}</span>;
  });

  return (
    <section className="json-compare-source">
      <header className="json-compare-pane-heading">
        <span className="json-compare-filename">{name}</span>
        <div className="json-compare-pane-actions">
          <span>{lines.length} 行</span>
          <Tooltip title={`复制 ${name}`}>
            <Button
              type="text"
              size="small"
              icon={<CopyOutlined />}
              aria-label={`复制 ${name}`}
              disabled={!value}
              onClick={onCopy}
            />
          </Tooltip>
          <Tooltip title={`清空 ${name}`}>
            <Button
              type="text"
              size="small"
              icon={<ClearOutlined />}
              aria-label={`清空 ${name}`}
              disabled={!value}
              onClick={onClear}
            />
          </Tooltip>
        </div>
      </header>
      <div className="json-compare-code-pane">
        <pre className="json-compare-gutter" aria-hidden="true" ref={gutterRef}>
          {lines.map((_, index) => index + 1).join('\n')}
        </pre>
        <div className="json-compare-code-surface">
          <pre className="json-compare-highlight" aria-hidden="true" ref={highlightRef}>
            {highlights}
          </pre>
          <textarea
            className="json-compare-input"
            aria-label={`${name} JSON 文本`}
            value={value}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            wrap="off"
            onChange={(event) => onChange(event.target.value)}
            onScroll={(event) => {
              const { scrollTop, scrollLeft } = event.currentTarget;
              if (gutterRef.current) gutterRef.current.scrollTop = scrollTop;
              if (highlightRef.current) {
                highlightRef.current.scrollTop = scrollTop;
                highlightRef.current.scrollLeft = scrollLeft;
              }
            }}
            data-side={side}
          />
        </div>
      </div>
    </section>
  );
};

const differenceCounts = (diff: JsonDiffLine[]) => {
  let added = 0;
  let removed = 0;
  let changed = 0;
  for (const line of diff) {
    if (line.type === 'add') added += 1;
    if (line.type === 'remove') removed += 1;
    if (line.type === 'change') changed += 1;
  }
  return { added, removed, changed };
};

export const JsonFormatterTool = () => {
  const [leftInput, setLeftInput] = useState('{\n  "name": "OneTool",\n  "version": 1\n}');
  const [rightInput, setRightInput] = useState('{\n  "name": "OneTool",\n  "version": 2\n}');
  const [errors, setErrors] = useState<string[]>([]);
  const [diff, setDiff] = useState<JsonDiffLine[] | null>(null);

  const handleInputChange = (side: 'left' | 'right', value: string): void => {
    if (side === 'left') setLeftInput(value);
    else setRightInput(value);
    setErrors([]);
    setDiff(null);
  };

  const handleCompare = (): void => {
    const leftResult = formatJson(leftInput);
    const rightResult = formatJson(rightInput);
    const nextErrors: string[] = [];

    if (leftResult.ok) setLeftInput(leftResult.value);
    else nextErrors.push(`JSON A：${leftResult.error}`);
    if (rightResult.ok) setRightInput(rightResult.value);
    else nextErrors.push(`JSON B：${rightResult.error}`);

    setErrors(nextErrors);
    setDiff(
      leftResult.ok && rightResult.ok ? diffJsonLines(leftResult.value, rightResult.value) : null
    );
  };

  const handleSwap = (): void => {
    setLeftInput(rightInput);
    setRightInput(leftInput);
    setErrors([]);
    setDiff(null);
  };

  const copyText = async (value: string, name: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(value);
      void message.success(`已复制 ${name}`);
    } catch {
      void message.error('复制失败，请检查剪贴板权限');
    }
  };

  const counts = differenceCounts(diff ?? []);
  const invalidCount = errors.length;

  return (
    <section className="tool-page json-compare">
      <ToolHeader title="JSON对比" description="并排编辑两个 JSON，格式化后逐行查看差异。" />
      {invalidCount > 0 ? (
        <Alert message={errors.join('；')} type="error" showIcon style={{ marginBottom: 12 }} />
      ) : null}
      <div className="json-compare-toolbar">
        <Button type="primary" icon={<CodeOutlined />} onClick={handleCompare}>
          格式化并对比
        </Button>
        <Button icon={<SwapOutlined />} onClick={handleSwap}>
          交换两侧
        </Button>
        {diff ? (
          <div className="json-compare-summary" aria-live="polite">
            <Tag color={counts.changed ? 'warning' : 'success'}>
              {counts.changed ? `${counts.changed} 处修改` : '无修改'}
            </Tag>
            {counts.added ? <Tag color="success">+{counts.added} 行</Tag> : null}
            {counts.removed ? <Tag color="error">−{counts.removed} 行</Tag> : null}
          </div>
        ) : (
          <span className="json-compare-hint">编辑内容后点击「格式化并对比」</span>
        )}
      </div>

      <div className="json-compare-workspace">
        <JsonDiffPane
          name="input-a.json"
          value={leftInput}
          side="left"
          onChange={(value) => handleInputChange('left', value)}
          onCopy={() => void copyText(leftInput, 'JSON A')}
          onClear={() => handleInputChange('left', '')}
        />
        <JsonDiffPane
          name="input-b.json"
          value={rightInput}
          side="right"
          onChange={(value) => handleInputChange('right', value)}
          onCopy={() => void copyText(rightInput, 'JSON B')}
          onClear={() => handleInputChange('right', '')}
        />
      </div>

      <section className="json-compare-result">
        <header className="json-compare-result-heading">
          <span>对比结果</span>
          <span className="json-compare-result-caption">
            {diff
              ? `A ${leftInput.split('\n').length} 行 · B ${rightInput.split('\n').length} 行`
              : '行号与两侧内容逐行对应'}
          </span>
        </header>
        <div className="json-compare-result-body">
          {diff === null ? (
            <div className="json-compare-empty">点击「格式化并对比」查看行号与差异</div>
          ) : diff.length === 0 ? (
            <div className="json-compare-empty json-compare-identical">两个 JSON 完全一致</div>
          ) : (
            <>
              <div className="json-compare-diff-headings">
                <span>JSON A</span>
                <span>JSON B</span>
              </div>
              {diff.map((line, index) => (
                <div
                  className={`json-compare-diff-row json-compare-row-${line.type}`}
                  key={`${line.type}-${index}`}
                >
                  <pre
                    className={`json-compare-diff-cell json-compare-diff-left json-compare-${line.type}`}
                  >
                    <span className="json-compare-diff-number">{line.leftLineNumber ?? ''}</span>
                    <code>{highlightJsonLine(line.leftValue, `left-${index}`)}</code>
                  </pre>
                  <pre
                    className={`json-compare-diff-cell json-compare-diff-right json-compare-${line.type}`}
                  >
                    <span className="json-compare-diff-number">{line.rightLineNumber ?? ''}</span>
                    <code>{highlightJsonLine(line.rightValue, `right-${index}`)}</code>
                  </pre>
                </div>
              ))}
            </>
          )}
        </div>
      </section>
    </section>
  );
};
