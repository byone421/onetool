import type { Result } from '../../utils/result';

export interface NumberUpperOptions {
  currencyUnit: '元' | '圆';
  integerSuffix: '正' | '整';
}

const upperDigits = '零壹贰叁肆伍陆柒捌玖';
const integerUnits = ['', '拾', '佰', '仟'];
const groupUnits = ['', '万', '亿'];
const fractionUnits = ['角', '分', '厘', '毫'];

const convertInteger = (integer: string): string => {
  if (integer === '0') return upperDigits[0];

  let output = '';
  const groups: number[] = [];
  for (let remaining = integer; remaining.length > 0; remaining = remaining.slice(0, -4)) {
    groups.unshift(Number(remaining.slice(-4)));
  }

  let skippedGroup = false;

  for (let groupIndex = 0; groupIndex < groups.length; groupIndex += 1) {
    const group = groups[groupIndex];
    const groupPosition = groups.length - groupIndex - 1;

    if (group === 0) {
      if (output) skippedGroup = true;
      continue;
    }

    if (output && (skippedGroup || group < 1000)) output += upperDigits[0];

    const groupDigits = group.toString();
    let pendingZero = false;

    for (let index = 0; index < groupDigits.length; index += 1) {
      const digit = Number(groupDigits[index]);
      const position = groupDigits.length - index - 1;

      if (digit === 0) {
        if (groupDigits.slice(index + 1).split('').some((following) => following !== '0')) {
          pendingZero = true;
        }
      } else {
        if (pendingZero && output) output += upperDigits[0];
        output += upperDigits[digit] + integerUnits[position];
        pendingZero = false;
      }
    }

    output += groupUnits[groupPosition];
    skippedGroup = false;
  }

  return output;
};

export const convertNumberToUpper = (
  input: string,
  { currencyUnit = '元', integerSuffix = '正' }: Partial<NumberUpperOptions> = {}
): Result<string> => {
  const text = input.trim();
  if (!text) return { ok: false, error: '请输入需要转换的数字。' };

  // Commas are accepted only as thousands separators in the integer part.
  if (!/^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)$/.test(text)) {
    return { ok: false, error: '请输入有效数字，例如 22000.36、1,234.56 或 -123.45。' };
  }

  const unsigned = text.replace(/^[+-]/, '').replaceAll(',', '');
  const [integerPart, fractionPart = ''] = unsigned.split('.');
  const integer = integerPart.replace(/^0+/, '') || '0';

  if (integer.length > 12) {
    return { ok: false, error: '整数部分最多支持 12 位。' };
  }
  if (fractionPart.length > 4) {
    return { ok: false, error: '小数部分最多支持 4 位（精确到毫）。' };
  }

  const fraction = fractionPart.replace(/0+$/, '');
  let fractionalOutput = '';
  let pendingZero = false;

  for (let index = 0; index < fraction.length; index += 1) {
    const digit = Number(fraction[index]);
    if (digit === 0) {
      pendingZero = true;
    } else {
      if (pendingZero && (integer !== '0' || fractionalOutput)) {
        fractionalOutput += upperDigits[0];
      }
      fractionalOutput += upperDigits[digit] + fractionUnits[index];
      pendingZero = false;
    }
  }

  const negative = text.startsWith('-') && (integer !== '0' || fraction !== '');
  const prefix = negative ? '负' : '';
  const output = convertInteger(integer) + currencyUnit + (fractionalOutput || integerSuffix);
  return { ok: true, value: prefix + output };
};
