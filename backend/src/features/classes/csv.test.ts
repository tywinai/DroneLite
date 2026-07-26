import { describe, expect, it } from 'vitest';
import { BadRequestError } from '../../types/errors.js';
import { parseStudentCsv } from './csv.js';

describe('parseStudentCsv', () => {
  it('parses the fixed header, BOM, quotes and optional student number', () => {
    const rows = parseStudentCsv(
      '\uFEFFname,email,studentNumber,temporaryPassword\r\n"张,三",student@example.com,,temporary-2026\r\n李四,li@example.com,DL002,"password,2026"'
    );

    expect(rows).toEqual([
      {
        row: 2,
        name: '张,三',
        email: 'student@example.com',
        studentNumber: null,
        temporaryPassword: 'temporary-2026',
      },
      {
        row: 3,
        name: '李四',
        email: 'li@example.com',
        studentNumber: 'DL002',
        temporaryPassword: 'password,2026',
      },
    ]);
  });

  it('rejects reordered or unknown headers', () => {
    expect(() => parseStudentCsv('email,name,studentNumber,temporaryPassword\na@b.com,张三,,password'))
      .toThrowError(BadRequestError);
  });

  it('rejects an unclosed quote and more than 1000 rows', () => {
    expect(() => parseStudentCsv('name,email,studentNumber,temporaryPassword\n"张三,a@b.com,,password'))
      .toThrow('未闭合');

    const rows = Array.from({ length: 1001 }, (_, index) => `学生${index},s${index}@example.com,${index},password-2026`);
    expect(() => parseStudentCsv(`name,email,studentNumber,temporaryPassword\n${rows.join('\n')}`))
      .toThrow('最多导入 1000');
  });
});
