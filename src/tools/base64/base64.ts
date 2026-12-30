import type { Result } from '../../utils/result';

const toBinary = (text: string): string =>
  String.fromCharCode(...new TextEncoder().encode(text));

const fromBinary = (binary: string): string => {
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};

export const encodeBase64 = (input: string): string => btoa(toBinary(input));

export const decodeBase64 = (input: string): Result<string> => {
  try {
    return {
      ok: true,
      value: fromBinary(atob(input.trim().replace(/\s/g, '')))
    };
  } catch {
    return {
      ok: false,
      error: 'Invalid Base64 input'
    };
  }
};

export interface DecodedBase64File {
  blob: Blob;
  mimeType: string;
}

export const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const separatorIndex = dataUrl.indexOf(',');
      resolve(separatorIndex >= 0 ? dataUrl.slice(separatorIndex + 1) : dataUrl);
    };
    reader.onerror = () => reject(new Error('无法读取文件'));
    reader.readAsDataURL(file);
  });

export const decodeBase64File = (
  input: string,
  fallbackMimeType = 'application/octet-stream',
): Result<DecodedBase64File> => {
  const trimmedInput = input.trim();
  const dataUrlMatch = /^data:([^;,]+)?(?:;[^,]*)?,([\s\S]*)$/i.exec(trimmedInput);
  const mimeType = dataUrlMatch?.[1] || fallbackMimeType || 'application/octet-stream';
  const payload = dataUrlMatch ? dataUrlMatch[2] : trimmedInput;

  if (!payload) {
    return { ok: false, error: '请输入 Base64 内容' };
  }

  try {
    const binary = atob(payload.replace(/\s/g, ''));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return {
      ok: true,
      value: { blob: new Blob([bytes], { type: mimeType }), mimeType }
    };
  } catch {
    return { ok: false, error: 'Invalid Base64 input' };
  }
};
