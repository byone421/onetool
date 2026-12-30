import type { Result } from '../../utils/result';

export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export const parseJson = (input: string): Result<JsonValue> => {
  if (!input.trim()) return { ok: false, error: '请输入 JSON' };
  try {
    return { ok: true, value: JSON.parse(input) as JsonValue };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'JSON 格式无效' };
  }
};

export const sortJsonKeys = (value: JsonValue, direction: 'asc' | 'desc'): JsonValue => {
  if (Array.isArray(value)) return value.map((item) => sortJsonKeys(item, direction));
  if (value === null || typeof value !== 'object') return value;

  const keys = Object.keys(value).sort();
  if (direction === 'desc') keys.reverse();
  return Object.fromEntries(keys.map((key) => [key, sortJsonKeys(value[key], direction)]));
};

export const unescapeJson = (input: string): Result<string> => {
  const parsed = parseJson(input);
  if (!parsed.ok) return parsed;
  if (typeof parsed.value !== 'string') {
    return { ok: false, error: '请先输入带双引号的 JSON 转义字符串，或使用“转义”生成' };
  }
  return { ok: true, value: parsed.value };
};

export const jsonToXml = (value: JsonValue): Result<string> => {
  try {
    const document = window.document.implementation.createDocument(null, 'root');
    const assertXmlText = (text: string): void => {
      if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/u.test(text)) {
        throw new Error('JSON 中含有 XML 不支持的字符');
      }
    };
    const appendValue = (element: Element, current: JsonValue): void => {
      if (current === null) return;
      if (typeof current !== 'object') {
        const text = String(current);
        assertXmlText(text);
        element.appendChild(document.createTextNode(text));
        return;
      }

      const entries: Array<[string, JsonValue]> = Array.isArray(current)
        ? current.map((item) => ['item', item])
        : Object.entries(current);

      for (const [key, child] of entries) {
        assertXmlText(key);
        let childElement: Element;
        try {
          childElement = document.createElementNS(null, key);
        } catch {
          childElement = document.createElement('item');
          childElement.setAttribute('key', key);
        }
        appendValue(childElement, child);
        element.appendChild(childElement);
      }
    };

    const serializer = new XMLSerializer();
    const formatElement = (element: Element, depth: number): string => {
      const indent = '  '.repeat(depth);
      // Leaf text can contain significant whitespace from a JSON string.
      if (!element.children.length) return indent + serializer.serializeToString(element);
      const opening = serializer.serializeToString(element.cloneNode(false)).replace(/\/>$/, '>');
      const children = Array.from(element.children).map((child) => formatElement(child, depth + 1));
      return `${indent}${opening}\n${children.join('\n')}\n${indent}</${element.nodeName}>`;
    };

    appendValue(document.documentElement, value);
    const output = `<?xml version="1.0" encoding="UTF-8"?>\n${formatElement(document.documentElement, 0)}`;
    return { ok: true, value: output };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'XML 转换失败' };
  }
};

export type JsonDiffLine = {
  type: 'same' | 'change' | 'add' | 'remove';
  leftLineNumber?: number;
  rightLineNumber?: number;
  leftValue: string;
  rightValue: string;
};

export const formatJson = (input: string): Result<string> => {
  try {
    return {
      ok: true,
      value: JSON.stringify(JSON.parse(input), null, 2)
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Invalid JSON'
    };
  }
};

type DiffStep =
  | { type: 'same'; leftLineNumber: number; rightLineNumber: number; value: string }
  | { type: 'remove'; leftLineNumber: number; value: string }
  | { type: 'add'; rightLineNumber: number; value: string };

export const diffJsonLines = (left: string, right: string): JsonDiffLine[] => {
  const leftLines = left.split(/\r?\n/);
  const rightLines = right.split(/\r?\n/);
  const table = Array.from({ length: leftLines.length + 1 }, () =>
    Array<number>(rightLines.length + 1).fill(0)
  );

  for (let leftIndex = leftLines.length - 1; leftIndex >= 0; leftIndex -= 1) {
    for (let rightIndex = rightLines.length - 1; rightIndex >= 0; rightIndex -= 1) {
      table[leftIndex][rightIndex] =
        leftLines[leftIndex] === rightLines[rightIndex]
          ? table[leftIndex + 1][rightIndex + 1] + 1
          : Math.max(table[leftIndex + 1][rightIndex], table[leftIndex][rightIndex + 1]);
    }
  }

  const steps: DiffStep[] = [];
  let leftIndex = 0;
  let rightIndex = 0;

  while (leftIndex < leftLines.length || rightIndex < rightLines.length) {
    if (leftLines[leftIndex] === rightLines[rightIndex]) {
      steps.push({
        type: 'same',
        leftLineNumber: leftIndex + 1,
        rightLineNumber: rightIndex + 1,
        value: leftLines[leftIndex]
      });
      leftIndex += 1;
      rightIndex += 1;
    } else if (
      rightIndex < rightLines.length &&
      (leftIndex === leftLines.length ||
        table[leftIndex][rightIndex + 1] >= table[leftIndex + 1][rightIndex])
    ) {
      steps.push({ type: 'add', rightLineNumber: rightIndex + 1, value: rightLines[rightIndex] });
      rightIndex += 1;
    } else {
      steps.push({ type: 'remove', leftLineNumber: leftIndex + 1, value: leftLines[leftIndex] });
      leftIndex += 1;
    }
  }

  const rows: JsonDiffLine[] = [];
  for (let index = 0; index < steps.length; index += 1) {
    const step = steps[index];

    if (step.type === 'same') {
      rows.push({
        type: 'same',
        leftLineNumber: step.leftLineNumber,
        rightLineNumber: step.rightLineNumber,
        leftValue: step.value,
        rightValue: step.value
      });
      continue;
    }

    const removes: Extract<DiffStep, { type: 'remove' }>[] = [];
    const adds: Extract<DiffStep, { type: 'add' }>[] = [];

    while (index < steps.length && steps[index].type !== 'same') {
      const diffStep = steps[index];
      if (diffStep.type === 'remove') {
        removes.push(diffStep);
      } else if (diffStep.type === 'add') {
        adds.push(diffStep);
      }
      index += 1;
    }

    index -= 1;

    const rowCount = Math.max(removes.length, adds.length);
    for (let rowIndex = 0; rowIndex < rowCount; rowIndex += 1) {
      const remove = removes[rowIndex];
      const add = adds[rowIndex];
      rows.push({
        type: remove && add ? 'change' : remove ? 'remove' : 'add',
        leftLineNumber: remove?.leftLineNumber,
        rightLineNumber: add?.rightLineNumber,
        leftValue: remove?.value ?? '',
        rightValue: add?.value ?? ''
      });
    }
  }

  return rows;
};
