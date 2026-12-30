import { useRef, useState } from 'react';
import { Alert, Button, Card, Input, Tabs } from 'antd';
import { ToolHeader } from '../../components/ToolHeader';
import { decodeBase64, decodeBase64File, encodeBase64, fileToBase64 } from './base64';

const { TextArea } = Input;

type Base64Mode = 'text' | 'file-to-base64' | 'base64-to-file';

const extensionByMimeType: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/zip': '.zip',
  'image/gif': '.gif',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/svg+xml': '.svg',
  'image/webp': '.webp',
  'text/css': '.css',
  'text/csv': '.csv',
  'text/html': '.html',
  'text/plain': '.txt',
  'application/json': '.json',
  'application/javascript': '.js',
};

export const Base64Tool = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Base64Mode>('file-to-base64');
  const [textInput, setTextInput] = useState('hello OneTool');
  const [textOutput, setTextOutput] = useState('');
  const [selectedFileName, setSelectedFileName] = useState('');
  const [selectedFileType, setSelectedFileType] = useState('');
  const [fileOutput, setFileOutput] = useState('');
  const [base64Input, setBase64Input] = useState('');
  const [outputFileName, setOutputFileName] = useState('decoded-file');
  const [outputMimeType, setOutputMimeType] = useState('application/octet-stream');
  const [error, setError] = useState('');

  const clearError = (): void => setError('');

  const handleEncodeText = (): void => {
    setTextOutput(encodeBase64(textInput));
    clearError();
  };

  const handleDecodeText = (): void => {
    const result = decodeBase64(textInput);
    if (result.ok) {
      setTextOutput(result.value);
      clearError();
    } else {
      setTextOutput('');
      setError(result.error);
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      setFileOutput(await fileToBase64(file));
      setSelectedFileName(file.name);
      setSelectedFileType(file.type || 'application/octet-stream');
      clearError();
    } catch (readError) {
      setFileOutput('');
      setError(readError instanceof Error ? readError.message : '无法读取文件');
    }
  };

  const copyFileBase64 = async (): Promise<void> => {
    if (!fileOutput) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fileOutput);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = fileOutput;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
      }
      clearError();
    } catch {
      setError('复制失败，请手动选择并复制 Base64 内容');
    }
  };

  const downloadDecodedFile = (): void => {
    const result = decodeBase64File(base64Input, outputMimeType);
    if (!result.ok) {
      setError(result.error);
      return;
    }

    const safeFileName = outputFileName.trim() || 'decoded-file';
    const fileName = /\.[^./\\]+$/.test(safeFileName)
      ? safeFileName
      : `${safeFileName}${extensionByMimeType[result.value.mimeType] ?? ''}`;
    const url = URL.createObjectURL(result.value.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    clearError();
  };

  return (
    <section className="tool-page base64-tool">
      <ToolHeader title="BASE64" description="文本、文件与 Base64 编码互转。" />
      {error ? <Alert message={error} type="error" showIcon style={{ marginBottom: 16 }} /> : null}
      <Tabs
        activeKey={mode}
        onChange={(key) => setMode(key as Base64Mode)}
        items={[
          {
            key: 'file-to-base64',
            label: '文件转 Base64',
            children: (
              <Card title="选择文件" className="tool-card">
                <input ref={fileInputRef} className="base64-file-input" type="file" onChange={handleFileChange} />
                <Button type="primary" onClick={() => fileInputRef.current?.click()}>
                  选择文件
                </Button>
                {selectedFileName ? <p className="base64-file-name">已选择：{selectedFileName}（{selectedFileType}）</p> : null}
                <p className="tool-help">文件只在当前设备中处理，不会上传到服务器。</p>
                <TextArea
                  className="tool-textarea base64-file-output"
                  value={fileOutput}
                  readOnly
                  placeholder="选择文件后，这里会显示 Base64 内容"
                  spellCheck={false}
                />
                <div className="tool-actions">
                  <Button onClick={copyFileBase64} disabled={!fileOutput}>复制 Base64</Button>
                </div>
              </Card>
            ),
          },
          {
            key: 'base64-to-file',
            label: 'Base64 转文件',
            children: (
              <Card title="输入 Base64" className="tool-card">
                <TextArea
                  className="tool-textarea"
                  value={base64Input}
                  onChange={(event) => setBase64Input(event.target.value)}
                  placeholder="粘贴 Base64 内容，也支持 data:... 格式"
                  spellCheck={false}
                />
                <div className="base64-file-settings">
                  <label>
                    <span>文件名</span>
                    <Input value={outputFileName} onChange={(event) => setOutputFileName(event.target.value)} placeholder="decoded-file" />
                  </label>
                  <label>
                    <span>MIME 类型</span>
                    <Input value={outputMimeType} onChange={(event) => setOutputMimeType(event.target.value)} placeholder="application/octet-stream" />
                  </label>
                </div>
                <div className="tool-actions">
                  <Button type="primary" onClick={downloadDecodedFile}>下载文件</Button>
                </div>
                <p className="tool-help">输入 data: 开头的 Base64 时，会优先使用其中的 MIME 类型。</p>
              </Card>
            ),
          },
          {
            key: 'text',
            label: '文本互转',
            children: (
              <div className="tool-grid">
                <Card title="输入" className="tool-card">
                  <TextArea
                    className="tool-textarea"
                    value={textInput}
                    onChange={(event) => setTextInput(event.target.value)}
                    spellCheck={false}
                  />
                  <div className="tool-actions">
                    <Button type="primary" onClick={handleEncodeText}>编码</Button>
                    <Button onClick={handleDecodeText}>解码</Button>
                  </div>
                </Card>
                <Card title="输出" className="tool-card">
                  <pre className="tool-output">{textOutput}</pre>
                </Card>
              </div>
            ),
          },
        ]}
      />
    </section>
  );
};
