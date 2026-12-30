export type CardNetwork = 'visa' | 'mastercard' | 'unionpay' | 'jcb' | 'amex';
export type CardKind = 'debit' | 'credit';

export interface BankCardRecord {
  id: string;
  number: string;
  network: CardNetwork;
  bank: string;
  kind: CardKind;
  holder: string;
  valid: boolean;
}

export interface BankCardOptions {
  network: CardNetwork | 'random';
  bank: string;
  kind: CardKind;
  holder: string;
  count: number;
}

export const networkLabels: Record<CardNetwork, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  unionpay: '银联 UnionPay',
  jcb: 'JCB',
  amex: 'American Express',
};

export const bankOptions = ['中国工商银行', '中国建设银行', '中国银行', '招商银行', '交通银行', '浦发银行'];

const networkPrefixes: Record<CardNetwork, string[]> = {
  visa: ['4'],
  mastercard: ['51', '52', '53', '54', '55'],
  unionpay: ['62'],
  jcb: ['35'],
  amex: ['34', '37'],
};

const networkLengths: Record<CardNetwork, number> = {
  visa: 16,
  mastercard: 16,
  unionpay: 19,
  jcb: 16,
  amex: 15,
};

const randomInt = (max: number): number => {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    return values[0] % max;
  }
  return Math.floor(Math.random() * max);
};

const randomDigit = (): string => String(randomInt(10));

export const isLuhnValid = (value: string): boolean => {
  const digits = value.replace(/\D/g, '');
  if (digits.length < 12) return false;
  let sum = 0;
  let doubleDigit = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (doubleDigit) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    doubleDigit = !doubleDigit;
  }
  return sum % 10 === 0;
};

const makeNumber = (network: CardNetwork): string => {
  const length = networkLengths[network];
  const prefix = networkPrefixes[network][randomInt(networkPrefixes[network].length)];
  let number = prefix;
  while (number.length < length - 1) number += randomDigit();

  let sum = 0;
  let doubleDigit = true;
  for (let index = number.length - 1; index >= 0; index -= 1) {
    let digit = Number(number[index]);
    if (doubleDigit) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    doubleDigit = !doubleDigit;
  }
  return `${number}${(10 - (sum % 10)) % 10}`;
};

export const formatCardNumber = (number: string): string => {
  if (number.length === 15) return `${number.slice(0, 4)} ${number.slice(4, 10)} ${number.slice(10)}`;
  return number.replace(/(.{4})/g, '$1 ').trim();
};

export const maskCardNumber = (number: string): string => {
  const digits = number.replace(/\D/g, '');
  if (digits.length === 15) return `${digits.slice(0, 4)} •••••• ${digits.slice(-5)}`;
  return `${digits.slice(0, 4)} •••• •••• ${digits.slice(-4)}`;
};

export const generateBankCards = (options: BankCardOptions): BankCardRecord[] => {
  const count = Math.min(100, Math.max(1, Math.floor(options.count || 1)));
  const records: BankCardRecord[] = [];
  const used = new Set<string>();
  while (records.length < count) {
    const network = options.network === 'random'
      ? (Object.keys(networkLabels) as CardNetwork[])[randomInt(Object.keys(networkLabels).length)]
      : options.network;
    const number = makeNumber(network);
    if (used.has(number)) continue;
    used.add(number);
    records.push({
      id: `${number}-${records.length}`,
      number,
      network,
      bank: options.bank || bankOptions[randomInt(bankOptions.length)],
      kind: options.kind,
      holder: options.holder.trim() || 'TEST USER',
      valid: isLuhnValid(number),
    });
  }
  return records;
};

export const csvEscape = (value: string): string => `"${value.replace(/"/g, '""')}"`;
