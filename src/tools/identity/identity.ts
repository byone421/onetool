import regionData from './regions.json';

interface RegionNode {
  code: string;
  name: string;
  children?: RegionNode[];
}

// 2023 administrative divisions, bundled for offline use.
// https://github.com/modood/Administrative-divisions-of-China (WTFPL, see regions.LICENSE).
export const provinces: RegionNode[] = regionData.map((province) => ({
  ...province,
  children: province.children.map((city) => ({
    ...city,
    // Cities such as Dongguan have town-level statistical codes. IDs use their six-digit city code.
    children: Array.from(new Map(city.children.map((district) => {
      const code = district.code.slice(0, 6);
      return [code, { code, name: district.code.length === 6 ? district.name : city.name }];
    })).values()),
  })),
}));

const regions = provinces.flatMap((province) =>
  (province.children ?? []).flatMap((city) =>
    (city.children ?? []).map((district) => ({
      code: district.code,
      birthplace: [province.name, city.name, district.name].filter((name, index, names) =>
        index === 0 || name !== names[index - 1]
      ).join(' '),
    }))
  )
);

export type BirthdayMode = 'random' | 'date' | 'age';
export type Gender = 'random' | 'male' | 'female';
export type OutputFormat = 'default' | 'id' | 'json' | 'csv';
export type LineEnding = '\r\n' | '\n';

export interface IdentityOptions {
  regionCode: string;
  birthdayMode: BirthdayMode;
  birthday: string;
  age: number | null;
  gender: Gender;
  includeName: boolean;
  includeMobile: boolean;
  count: number | null;
}

export interface IdentityRecord {
  id: string;
  birthday: string;
  gender: '男' | '女';
  age: number;
  birthplace: string;
  name?: string;
  mobile?: string;
}

const dayMilliseconds = 86_400_000;
const earliestDay = Date.UTC(1900, 0, 1) / dayMilliseconds;
const checksumWeights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
const checksumCharacters = '10X98765432';
const surnames = Array.from('赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦许何吕施张孔曹严华金魏陶姜谢邹喻柏窦章苏潘葛范彭鲁韦马苗方俞任袁柳唐罗薛伍余米姚孟顾尹江钟林徐邱骆高夏蔡田樊胡霍万卢莫房裘缪解应宗丁宣邓洪石崔龚程邢裴陆荣翁曲封储靳段富巫乌焦巴弓牧隗山谷车侯宓蓬全郗班仰秋仲伊宫宁仇栾甘厉戎祖武符刘景詹龙叶司黎白蒲邰从索赖卓屠池乔胥苍双闻莘党翟谭贡劳姬申扶堵冉宰郦雍郤璩桑桂牛寿通燕浦尚农温别庄晏柴瞿阎连茹习艾鱼容向古易慎廖庾终暨居衡步都耿满弘国文寇广禄阙东欧殳沃利蔚越夔隆师巩厍聂晁勾敖融冷訾辛阚那简饶空曾毋沙乜养鞠须丰巢关蒯相查后荆红游竺权逯盖益桓公');
const givenNameCharacters = Array.from('子宇浩泽梓轩涵辰一诺雨欣佳嘉思睿晨诗语沐清安然亦可若宁乐知远景明云舒书言星悦心妍瑾瑜俊逸博文志宏瑞雅静怡婉婷梦雪依琳晓萱天铭诚嘉航熙阳锦源溪桐禾');
const mobilePrefixes = [
  '130', '131', '132', '133', '134', '135', '136', '137', '138', '139',
  '145', '147', '149', '150', '151', '152', '153', '155', '156', '157', '158', '159',
  '166', '170', '171', '172', '173', '175', '176', '177', '178',
  '180', '181', '182', '183', '184', '185', '186', '187', '188', '189',
  '190', '191', '193', '195', '196', '197', '198', '199',
];

export const formatLocalDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const randomInteger = (maximum: number): number => Math.floor(Math.random() * maximum);

// Partial Fisher–Yates sampling keeps a batch unique even when its number space is nearly exhausted.
const sampleIndices = (total: number, count: number): number[] => {
  const swaps = new Map<number, number>();
  return Array.from({ length: count }, (_, index) => {
    const remaining = total - index;
    const selected = randomInteger(remaining);
    const value = swaps.get(selected) ?? selected;
    swaps.set(selected, swaps.get(remaining - 1) ?? remaining - 1);
    swaps.delete(remaining - 1);
    return value;
  });
};

const birthdayRange = (options: IdentityOptions, today: Date): [number, number] => {
  const lastDay = today.getTime() / dayMilliseconds;
  if (options.birthdayMode === 'date') {
    const date = new Date(`${options.birthday}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(options.birthday) || !Number.isFinite(date.getTime()) ||
        date.toISOString().slice(0, 10) !== options.birthday) {
      throw new Error('请选择有效的出生日期。');
    }
    const day = date.getTime() / dayMilliseconds;
    if (day < earliestDay || day > lastDay) {
      throw new Error('出生日期应在 1900 年 1 月 1 日至今天之间。');
    }
    return [day, day];
  }
  if (options.birthdayMode === 'age') {
    const age = options.age;
    if (age === null || !Number.isInteger(age) || age < 0 || age > 120) {
      throw new Error('请输入 0 至 120 之间的整数年龄。');
    }
    const birthdayInYear = (year: number): number => {
      const month = today.getUTCMonth();
      const day = Math.min(today.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
      return Date.UTC(year, month, day) / dayMilliseconds;
    };
    return [Math.max(earliestDay, birthdayInYear(today.getUTCFullYear() - age - 1) + 1),
      birthdayInYear(today.getUTCFullYear() - age)];
  }
  return [earliestDay, lastDay];
};

export const generateIdentities = (options: IdentityOptions, now = new Date()): IdentityRecord[] => {
  const count = options.count;
  if (count === null || !Number.isInteger(count) || count < 1 || count > 10_000) {
    throw new Error('生成数量应为 1 至 10000 之间的整数。');
  }
  const matchingRegions = regions.filter((region) => region.code.startsWith(options.regionCode));
  if (!matchingRegions.length) {
    throw new Error('请选择有效的出生地区。');
  }
  const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const [firstDay, lastDay] = birthdayRange(options, today);
  const dayCount = lastDay - firstDay + 1;
  const sequenceCount = options.gender === 'random' ? 999 : options.gender === 'male' ? 500 : 499;
  const capacity = matchingRegions.length * dayCount * sequenceCount;
  if (count > capacity) {
    throw new Error(`当前地区、出生日期和性别组合最多可生成 ${capacity} 个不重复号码，请调整条件或减少数量。`);
  }
  const mobileIndices = options.includeMobile ? sampleIndices(mobilePrefixes.length * 100_000_000, count) : [];

  return sampleIndices(capacity, count).map((index, recordIndex) => {
    const region = matchingRegions[Math.floor(index / (dayCount * sequenceCount))];
    const date = new Date((firstDay + Math.floor(index / sequenceCount) % dayCount) * dayMilliseconds);
    const sequenceIndex = index % sequenceCount;
    let sequence = sequenceIndex + 1;
    if (options.gender === 'male') sequence = sequenceIndex * 2 + 1;
    if (options.gender === 'female') sequence = sequenceIndex * 2 + 2;
    const birthday = date.toISOString().slice(0, 10);
    const body = `${region.code}${birthday.replaceAll('-', '')}${String(sequence).padStart(3, '0')}`;
    const checksum = checksumCharacters[checksumWeights.reduce((sum, weight, position) =>
      sum + Number(body[position]) * weight, 0) % 11];
    const birthdayPending = today.getUTCMonth() < date.getUTCMonth() ||
      (today.getUTCMonth() === date.getUTCMonth() && today.getUTCDate() < date.getUTCDate());
    const record: IdentityRecord = {
      id: body + checksum,
      birthday,
      gender: sequence % 2 ? '男' : '女',
      age: today.getUTCFullYear() - date.getUTCFullYear() - Number(birthdayPending),
      birthplace: region.birthplace,
    };
    if (options.includeName) {
      record.name = surnames[randomInteger(surnames.length)] +
        Array.from({ length: randomInteger(2) + 1 }, () =>
          givenNameCharacters[randomInteger(givenNameCharacters.length)]).join('');
    }
    if (options.includeMobile) {
      const mobileIndex = mobileIndices[recordIndex];
      record.mobile = mobilePrefixes[Math.floor(mobileIndex / 100_000_000)] +
        String(mobileIndex % 100_000_000).padStart(8, '0');
    }
    return record;
  });
};

export const formatIdentities = (records: IdentityRecord[], format: OutputFormat, lineEnding: LineEnding): string => {
  if (!records.length) return '';
  if (format === 'id') return records.map((record) => record.id).join(lineEnding);
  if (format === 'json') return JSON.stringify(records, null, 2).replaceAll('\n', lineEnding);
  if (format === 'csv') {
    const columns: { key: keyof IdentityRecord; label: string }[] = [
      { key: 'id', label: '身份证号码' }, { key: 'birthday', label: '出生日期' },
      { key: 'gender', label: '性别' }, { key: 'age', label: '年龄' }, { key: 'birthplace', label: '出生地' },
    ];
    if (records.some((record) => record.name)) columns.push({ key: 'name', label: '姓名' });
    if (records.some((record) => record.mobile)) columns.push({ key: 'mobile', label: '手机号码' });
    const rows = records.map((record) => columns.map(({ key }) => {
      const value = String(record[key] ?? '');
      // Excel otherwise rounds 18-digit IDs. These fields contain only generated digits or X.
      return key === 'id' || key === 'mobile' ? `="${value}"` : value;
    }));
    return [columns.map((column) => column.label), ...rows]
      .map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(','))
      .join(lineEnding);
  }
  return records.map((record) => [
    record.name && `姓名:${record.name}`, `身份证号码:${record.id}`, `出生日期:${record.birthday}`,
    `性别:${record.gender}`, `年龄:${record.age}`, `出生地:${record.birthplace}`,
    record.mobile && `手机号码:${record.mobile}`,
  ].filter(Boolean).join('，')).join(lineEnding);
};
