import { useRef, useState } from 'react';
import {
  CaretDownOutlined,
  CaretRightOutlined,
  DeleteOutlined,
  PlusOutlined
} from '@ant-design/icons';
import { Button, Input, Tooltip } from 'antd';
import type { JsonValue } from './json';
import { parseJson } from './json';

export type JsonPath = Array<string | number>;

interface JsonTreeCallbacks {
  onChange: (path: JsonPath, value: JsonValue) => void;
  onDelete: (path: JsonPath) => void;
  onRename: (path: JsonPath, key: string) => boolean;
}

interface JsonTreeNodeProps extends JsonTreeCallbacks {
  value: JsonValue;
  path: JsonPath;
  depth: number;
  property?: string;
  last: boolean;
  defaultExpanded: boolean;
}

const JsonTreeNode = ({
  value,
  path,
  depth,
  property,
  last,
  defaultExpanded,
  onChange,
  onDelete,
  onRename
}: JsonTreeNodeProps) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [editing, setEditing] = useState<'key' | 'value' | null>(null);
  const [draft, setDraft] = useState('');
  const [editError, setEditError] = useState('');
  const cancelBlurRef = useRef(false);
  const isArray = Array.isArray(value);
  const isContainer = typeof value === 'object' && value !== null;
  const entries: Array<[string | number, JsonValue]> = isArray
    ? value.map((child, index) => [index, child])
    : isContainer
      ? Object.entries(value)
      : [];
  const opening = isArray ? '[' : '{';
  const closing = isArray ? ']' : '}';
  const type = value === null || typeof value === 'boolean' ? 'literal' : typeof value;
  const showChildren = isContainer && expanded && entries.length > 0 && editing !== 'value';

  const startEdit = (target: 'key' | 'value'): void => {
    cancelBlurRef.current = false;
    setDraft(target === 'key' ? (property ?? '') : JSON.stringify(value));
    setEditError('');
    setEditing(target);
  };

  const commitEdit = (): void => {
    if (cancelBlurRef.current) return;
    if (editing === 'key') {
      if (!onRename(path, draft)) {
        setEditError('属性名已存在');
        return;
      }
    } else if (editing === 'value') {
      const parsed = parseJson(draft);
      if (!parsed.ok) {
        setEditError('请输入有效 JSON，例如 "文本"、123、true、null、{} 或 []');
        return;
      }
      onChange(path, parsed.value);
    }
    setEditing(null);
    setEditError('');
  };

  const editor = (
    <Input
      autoFocus
      className="json-preview-edit"
      style={{ width: `${Math.min(64, Math.max(12, draft.length + 3))}ch` }}
      value={draft}
      size="small"
      aria-label={editing === 'key' ? '编辑属性名' : '编辑 JSON 值'}
      status={editError ? 'error' : undefined}
      onFocus={(event) => event.target.select()}
      onChange={(event) => {
        setDraft(event.target.value);
        setEditError('');
      }}
      onBlur={commitEdit}
      onPressEnter={commitEdit}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          cancelBlurRef.current = true;
          setEditing(null);
          setEditError('');
        }
      }}
    />
  );

  const addChild = (): void => {
    if (isArray) onChange(path, [...value, null]);
    else if (isContainer) {
      let key = 'newKey';
      let suffix = 1;
      while (Object.hasOwn(value, key)) {
        key = `newKey${suffix}`;
        suffix += 1;
      }
      onChange(path, { ...value, [key]: null });
    }
    setExpanded(true);
  };

  return (
    <div
      className="json-preview-node"
      role="treeitem"
      aria-level={depth + 1}
      aria-expanded={isContainer ? expanded : undefined}
      aria-label={
        property ?? (path.length ? `第 ${Number(path[path.length - 1]) + 1} 项` : '根节点')
      }
    >
      <div className="json-preview-line">
        <div className="json-preview-content" style={{ paddingLeft: depth * 20 }}>
          {isContainer ? (
            <Button
              type="text"
              size="small"
              className="json-preview-toggle"
              icon={expanded ? <CaretDownOutlined /> : <CaretRightOutlined />}
              aria-label={expanded ? '收起节点' : '展开节点'}
              onClick={() => setExpanded(!expanded)}
            />
          ) : (
            <span className="json-preview-toggle-placeholder" />
          )}

          {property !== undefined ? (
            <>
              {editing === 'key' ? (
                editor
              ) : (
                <button
                  type="button"
                  className="json-preview-token json-syntax-key"
                  title="双击编辑属性名"
                  onDoubleClick={() => startEdit('key')}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === 'F2') startEdit('key');
                  }}
                >
                  {JSON.stringify(property)}
                </button>
              )}
              <span className="json-preview-colon">: </span>
            </>
          ) : null}

          {editing === 'value' ? (
            editor
          ) : (
            <button
              type="button"
              className={`json-preview-token ${isContainer ? 'json-preview-bracket' : `json-syntax-${type}`}`}
              title="双击编辑值，Enter 保存，Esc 取消"
              onDoubleClick={() => startEdit('value')}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === 'F2') startEdit('value');
              }}
            >
              {isContainer ? opening : JSON.stringify(value)}
            </button>
          )}

          {isContainer && editing !== 'value' ? (
            !entries.length ? (
              <span className="json-preview-bracket">{closing}</span>
            ) : !expanded ? (
              <>
                <button
                  type="button"
                  className="json-preview-summary"
                  title="展开节点"
                  onClick={() => setExpanded(true)}
                >
                  … {entries.length} 项
                </button>
                <span className="json-preview-bracket">{closing}</span>
              </>
            ) : null
          ) : null}
          {!showChildren && !last ? <span className="json-preview-comma">,</span> : null}

          <span className="json-preview-actions">
            {isContainer ? (
              <Tooltip title="添加子节点">
                <Button
                  type="text"
                  size="small"
                  className="json-preview-add"
                  icon={<PlusOutlined />}
                  aria-label="添加子节点"
                  onClick={addChild}
                />
              </Tooltip>
            ) : null}
            {path.length ? (
              <Tooltip title="删除节点">
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label="删除节点"
                  onClick={() => onDelete(path)}
                />
              </Tooltip>
            ) : null}
          </span>
          {editError ? (
            <span className="json-preview-error" role="alert">
              {editError}
            </span>
          ) : null}
        </div>
      </div>

      {showChildren ? (
        <>
          <div role="group">
            {entries.map(([key, child], index) => (
              <JsonTreeNode
                key={JSON.stringify(key)}
                value={child}
                property={isArray ? undefined : String(key)}
                path={[...path, key]}
                depth={depth + 1}
                last={index === entries.length - 1}
                defaultExpanded={defaultExpanded}
                onChange={onChange}
                onDelete={onDelete}
                onRename={onRename}
              />
            ))}
          </div>
          <div className="json-preview-line" aria-hidden="true">
            <div className="json-preview-content" style={{ paddingLeft: depth * 20 }}>
              <span className="json-preview-toggle-placeholder" />
              <span className="json-preview-bracket">{closing}</span>
              {!last ? <span className="json-preview-comma">,</span> : null}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};

interface JsonTreePreviewProps extends JsonTreeCallbacks {
  value: JsonValue;
  defaultExpanded: boolean;
}

export const JsonTreePreview = (props: JsonTreePreviewProps) => (
  <div className="json-preview-tree" role="tree" aria-label="JSON 树形预览">
    <JsonTreeNode {...props} path={[]} depth={0} last />
  </div>
);
