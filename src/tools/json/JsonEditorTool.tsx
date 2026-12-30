import { useMemo, useRef, useState } from 'react';
import {
  ArrowsAltOutlined,
  ClearOutlined,
  CodeOutlined,
  CompressOutlined,
  CopyOutlined,
  FileTextOutlined,
  ShrinkOutlined,
  SortAscendingOutlined,
  SortDescendingOutlined,
  UndoOutlined
} from '@ant-design/icons';
import { Alert, Button, Empty, Tag, Tooltip, message } from 'antd';
import { ToolHeader } from '../../components/ToolHeader';
import { JsonTreePreview } from './JsonTreePreview';
import type { JsonPath } from './JsonTreePreview';
import type { JsonValue } from './json';
import { jsonToXml, parseJson, sortJsonKeys, unescapeJson } from './json';
import './JsonEditorTool.css';

const initialValue = {
  name: 'OneTool',
  enabled: true,
  features: ['format', 'edit', 'validate'],
  config: { indent: 2 }
};

const getAtPath = (root: JsonValue, path: JsonPath): JsonValue => {
  let current = root;
  for (const part of path) {
    current = (current as Record<string | number, JsonValue>)[part];
  }
  return current;
};

const replaceAtPath = (root: JsonValue, path: JsonPath, value: JsonValue): JsonValue => {
  if (path.length === 0) return value;
  const copy = structuredClone(root);
  const parent = getAtPath(copy, path.slice(0, -1));
  Object.defineProperty(parent, path[path.length - 1], {
    value,
    enumerable: true,
    writable: true,
    configurable: true
  });
  return copy;
};

interface CodePaneProps {
  value: string;
  language?: 'json' | 'xml';
  onChange?: (value: string) => void;
}

const JsonCodePane = ({ value, language = 'json', onChange }: CodePaneProps) => {
  const gutterRef = useRef<HTMLPreElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);
  const highlighted = useMemo(() => {
    const pattern =
      language === 'xml'
        ? /<!--[\s\S]*?-->|<[^>]*>/g
        : /"(?:\\.|[^"\\])*"\s*:|"(?:\\.|[^"\\])*"|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
    const tokens = [];
    let offset = 0;
    for (const match of value.matchAll(pattern)) {
      tokens.push(value.slice(offset, match.index));
      const token = match[0];
      let type = 'number';
      if (language === 'xml' || token.endsWith(':')) type = 'key';
      else if (token.startsWith('"')) type = 'string';
      else if (token === 'true' || token === 'false' || token === 'null') type = 'literal';
      tokens.push(
        <span key={match.index} className={`json-syntax-${type}`}>
          {token}
        </span>
      );
      offset = match.index + token.length;
    }
    tokens.push(value.slice(offset), '\n');
    return tokens;
  }, [value, language]);

  return (
    <div className="json-code-pane">
      <pre className="json-code-gutter" aria-hidden="true" ref={gutterRef}>
        {Array.from({ length: value.split('\n').length }, (_, index) => index + 1).join('\n')}
      </pre>
      <div className="json-code-surface">
        <pre className="json-code-highlight" aria-hidden="true" ref={highlightRef}>
          {highlighted}
        </pre>
        <textarea
          className="json-code-input"
          aria-label={onChange ? 'JSON 文本编辑' : 'XML 转换结果'}
          value={value}
          readOnly={!onChange}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          wrap="off"
          onChange={(event) => onChange?.(event.target.value)}
          onScroll={(event) => {
            const { scrollTop, scrollLeft } = event.currentTarget;
            if (gutterRef.current) gutterRef.current.scrollTop = scrollTop;
            if (highlightRef.current) {
              highlightRef.current.scrollTop = scrollTop;
              highlightRef.current.scrollLeft = scrollLeft;
            }
          }}
        />
      </div>
    </div>
  );
};

export const JsonEditorTool = () => {
  const [input, setInput] = useState(JSON.stringify(initialValue, null, 2));
  const [previewMode, setPreviewMode] = useState<'tree' | 'xml'>('tree');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [expansion, setExpansion] = useState({ expanded: true, revision: 0 });
  const parsed = useMemo(() => parseJson(input), [input]);
  const xml = useMemo(
    () => (previewMode === 'xml' && parsed.ok ? jsonToXml(parsed.value) : null),
    [parsed, previewMode]
  );

  const writeValue = (value: JsonValue, compact = false): void => {
    setInput(JSON.stringify(value, null, compact ? 0 : 2));
  };

  const changeNode = (path: JsonPath, value: JsonValue): void => {
    if (parsed.ok) writeValue(replaceAtPath(parsed.value, path, value));
  };

  const deleteNode = (path: JsonPath): void => {
    if (!parsed.ok || path.length === 0) return;
    const copy = structuredClone(parsed.value);
    const parent = getAtPath(copy, path.slice(0, -1));
    const key = path[path.length - 1];
    if (Array.isArray(parent)) parent.splice(key as number, 1);
    else delete (parent as Record<string, JsonValue>)[key as string];
    writeValue(copy);
  };

  const renameNode = (path: JsonPath, key: string): boolean => {
    if (!parsed.ok || path.length === 0) return false;
    const oldKey = String(path[path.length - 1]);
    if (key === oldKey) return true;
    const parentPath = path.slice(0, -1);
    const parent = getAtPath(parsed.value, parentPath) as Record<string, JsonValue>;
    if (Object.hasOwn(parent, key)) {
      void message.warning('属性名已存在');
      return false;
    }
    const renamed = Object.fromEntries(
      Object.entries(parent).map(([name, value]) => [name === oldKey ? key : name, value])
    );
    writeValue(replaceAtPath(parsed.value, parentPath, renamed));
    return true;
  };

  const copyText = async (text: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
      void message.success('已复制');
    } catch {
      void message.error('复制失败，请检查剪贴板权限');
    }
  };

  const handleUnescape = (): void => {
    const result = unescapeJson(input);
    if (result.ok) setInput(result.value);
    else void message.error(result.error);
  };

  const handleSort = (): void => {
    if (!parsed.ok) return;
    writeValue(sortJsonKeys(parsed.value, sortDirection));
    void message.success(
      sortDirection === 'asc' ? '键名已升序排序（A–Z）' : '键名已降序排序（Z–A）'
    );
    setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
  };

  return (
    <section className="tool-page json-editor">
      <ToolHeader title="JSON编辑" description="编辑、校验并以树形结构查看 JSON 数据。" />
      <div className="structured-editor-toolbar">
        <Button
          type="primary"
          icon={<CodeOutlined />}
          disabled={!parsed.ok}
          onClick={() => parsed.ok && writeValue(parsed.value)}
        >
          格式化
        </Button>
        <Button
          icon={<CompressOutlined />}
          disabled={!parsed.ok}
          onClick={() => parsed.ok && writeValue(parsed.value, true)}
        >
          压缩
        </Button>
        <Button
          icon={<CodeOutlined />}
          disabled={!input}
          onClick={() => setInput(JSON.stringify(input))}
        >
          转义
        </Button>
        <Button icon={<UndoOutlined />} disabled={!input} onClick={handleUnescape}>
          反转义
        </Button>
        <Button
          icon={<FileTextOutlined />}
          disabled={!parsed.ok}
          type={previewMode === 'xml' ? 'primary' : 'default'}
          onClick={() => setPreviewMode(previewMode === 'xml' ? 'tree' : 'xml')}
        >
          XML
        </Button>
        <Tooltip title={`递归按键名${sortDirection === 'asc' ? '升序（A–Z）' : '降序（Z–A）'}排序`}>
          <Button
            icon={sortDirection === 'asc' ? <SortAscendingOutlined /> : <SortDescendingOutlined />}
            disabled={!parsed.ok}
            onClick={handleSort}
          >
            排序
          </Button>
        </Tooltip>
        <Tag color={parsed.ok ? 'success' : input.trim() ? 'error' : 'default'}>
          {parsed.ok ? 'JSON 有效' : input.trim() ? 'JSON 无效' : '等待输入'}
        </Tag>
      </div>

      <div className="structured-editor-workspace">
        <div className="structured-editor-pane">
          <div className="structured-editor-pane-heading">
            <span className="json-editor-filename">input.json</span>
            <div className="json-editor-pane-actions">
              <span>{input.length.toLocaleString()} 字符</span>
              <Tooltip title="复制文本">
                <Button
                  type="text"
                  size="small"
                  icon={<CopyOutlined />}
                  aria-label="复制文本"
                  disabled={!input}
                  onClick={() => void copyText(input)}
                />
              </Tooltip>
              <Tooltip title="清空">
                <Button
                  type="text"
                  size="small"
                  icon={<ClearOutlined />}
                  aria-label="清空"
                  disabled={!input}
                  onClick={() => setInput('')}
                />
              </Tooltip>
            </div>
          </div>
          <JsonCodePane value={input} onChange={setInput} />
        </div>

        <div className="structured-editor-pane">
          <div className="structured-editor-pane-heading">
            <span className="json-editor-filename">
              {previewMode === 'xml' ? 'output.xml' : 'preview.json'}
            </span>
            <div className="json-editor-pane-actions">
              {previewMode === 'tree' ? (
                <>
                  <Tooltip title="全部展开">
                    <Button
                      type="text"
                      size="small"
                      icon={<ArrowsAltOutlined />}
                      aria-label="全部展开"
                      disabled={!parsed.ok}
                      onClick={() =>
                        setExpansion(({ revision }) => ({ expanded: true, revision: revision + 1 }))
                      }
                    />
                  </Tooltip>
                  <Tooltip title="全部收起">
                    <Button
                      type="text"
                      size="small"
                      icon={<ShrinkOutlined />}
                      aria-label="全部收起"
                      disabled={!parsed.ok}
                      onClick={() =>
                        setExpansion(({ revision }) => ({
                          expanded: false,
                          revision: revision + 1
                        }))
                      }
                    />
                  </Tooltip>
                </>
              ) : (
                <>
                  <Button type="text" size="small" onClick={() => setPreviewMode('tree')}>
                    树形预览
                  </Button>
                  <Tooltip title="复制 XML">
                    <Button
                      type="text"
                      size="small"
                      icon={<CopyOutlined />}
                      aria-label="复制 XML"
                      disabled={!xml?.ok}
                      onClick={() => xml?.ok && void copyText(xml.value)}
                    />
                  </Tooltip>
                </>
              )}
            </div>
          </div>
          {!input.trim() ? (
            <div className="json-editor-feedback">
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="输入 JSON 后显示预览" />
            </div>
          ) : !parsed.ok ? (
            <div className="json-editor-feedback">
              <Alert type="error" showIcon message="JSON 格式无效" description={parsed.error} />
            </div>
          ) : previewMode === 'xml' ? (
            xml?.ok ? (
              <JsonCodePane value={xml.value} language="xml" />
            ) : (
              <div className="json-editor-feedback">
                <Alert
                  type="error"
                  showIcon
                  message="XML 转换失败"
                  description={xml && !xml.ok ? xml.error : undefined}
                />
              </div>
            )
          ) : (
            <JsonTreePreview
              key={expansion.revision}
              value={parsed.value}
              defaultExpanded={expansion.expanded}
              onChange={changeNode}
              onDelete={deleteNode}
              onRename={renameNode}
            />
          )}
        </div>
      </div>
    </section>
  );
};
