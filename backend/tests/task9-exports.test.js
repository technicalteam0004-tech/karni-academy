import { describe, it, expect } from 'vitest';
import {
  sanitizeFormulaValue,
  csvCell,
  pdfCell,
  importedMcqQuestionSchema,
} from '../../frontend/src/utils/exportSafe.js';

describe('Task 9 — CSV / PDF Formula Neutralization & Excel Import Schema', () => {
  it('neutralizes leading =, +, -, @, tab, and CR characters in CSV and PDF cells', () => {
    expect(sanitizeFormulaValue('=HYPERLINK("http://evil")')).toBe("'=HYPERLINK(\"http://evil\")");
    expect(sanitizeFormulaValue('+CMD()')).toBe("'+CMD()");
    expect(sanitizeFormulaValue('-1+1')).toBe("'-1+1");
    expect(sanitizeFormulaValue('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(sanitizeFormulaValue('\tfoo')).toBe("'\tfoo");
    expect(sanitizeFormulaValue('\rbar')).toBe("'\rbar");
    expect(sanitizeFormulaValue('Normal Name')).toBe('Normal Name');

    expect(csvCell('=1+1"test"')).toBe(`"'=1+1""test"""`);
    expect(pdfCell('=CMD("calc")')).toBe("'=CMD(\"calc\")");
  });

  it('validates imported MCQ questions strictly with Zod', () => {
    const valid = importedMcqQuestionSchema.safeParse({
      questionText: '2 + 2 = ?',
      type: 'mcq',
      options: ['1', '2', '3', '4'],
      correctAnswer: '4',
      marks: 1,
      negativeMarks: 0.25,
    });
    expect(valid.success).toBe(true);

    const badNeg = importedMcqQuestionSchema.safeParse({
      questionText: '2 + 2 = ?',
      type: 'mcq',
      options: ['1', '2', '3', '4'],
      correctAnswer: '4',
      marks: 1,
      negativeMarks: 2,
    });
    expect(badNeg.success).toBe(false);

    const badAns = importedMcqQuestionSchema.safeParse({
      questionText: '2 + 2 = ?',
      type: 'mcq',
      options: ['1', '2', '3', '4'],
      correctAnswer: '999',
      marks: 1,
      negativeMarks: '',
    });
    expect(badAns.success).toBe(false);
  });
});
