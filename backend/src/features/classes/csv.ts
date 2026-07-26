import { BadRequestError } from '../../types/errors.js';

export interface StudentCsvRow {
  row: number;
  name: string;
  email: string;
  studentNumber: string | null;
  temporaryPassword: string;
}

const expectedHeaders = ['name', 'email', 'studentNumber', 'temporaryPassword'] as const;

function parseRecords(csv: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < csv.length; index += 1) {
    const character = csv[index];
    const next = csv[index + 1];

    if (character === '"') {
      if (quoted && next === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
      continue;
    }

    if (character === ',' && !quoted) {
      record.push(field);
      field = '';
      continue;
    }

    if ((character === '\n' || character === '\r') && !quoted) {
      if (character === '\r' && next === '\n') index += 1;
      record.push(field);
      field = '';
      if (record.some((value) => value.trim())) records.push(record);
      record = [];
      continue;
    }

    field += character;
  }

  if (quoted) throw new BadRequestError('CSV 中存在未闭合的引号。');
  record.push(field);
  if (record.some((value) => value.trim())) records.push(record);
  return records;
}

export function parseStudentCsv(csv: string): StudentCsvRow[] {
  const records = parseRecords(csv.replace(/^\uFEFF/, ''));
  const headers = records[0]?.map((value) => value.trim());
  if (!headers || headers.length !== expectedHeaders.length) {
    throw new BadRequestError(`CSV 表头必须为：${expectedHeaders.join(',')}`);
  }
  if (headers.some((header, index) => header !== expectedHeaders[index])) {
    throw new BadRequestError(`CSV 表头必须为：${expectedHeaders.join(',')}`);
  }
  if (records.length > 1001) {
    throw new BadRequestError('单次最多导入 1000 名学生。');
  }

  return records.slice(1).map((values, index) => {
    if (values.length !== expectedHeaders.length) {
      throw new BadRequestError(`CSV 第 ${index + 2} 行列数不正确。`);
    }
    return {
      row: index + 2,
      name: values[0].trim(),
      email: values[1].trim(),
      studentNumber: values[2].trim() || null,
      temporaryPassword: values[3],
    };
  });
}
