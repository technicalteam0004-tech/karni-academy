import { z } from 'zod';

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Neutralizes spreadsheet formula injection by prefixing an apostrophe
 * when text begins with =, +, -, @, tab, or carriage return.
 */
export const sanitizeFormulaValue = (value) => {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (FORMULA_PREFIX_RE.test(str)) {
    return `'${str}`;
  }
  return str;
};

/**
 * Formats a CSV cell safely: formula-neutralized, internal double quotes doubled, wrapped in quotes.
 */
export const csvCell = (value) => {
  const safe = sanitizeFormulaValue(value).replace(/"/g, '""');
  return `"${safe}"`;
};

/**
 * Exports rows as a UTF-8 BOM CSV file using Blob + URL.createObjectURL (no data: URI).
 */
export const downloadCsv = (filename, headers, rows) => {
  const lines = [
    headers.map(csvCell).join(','),
    ...rows.map((row) => row.map(csvCell).join(',')),
  ];
  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/**
 * Sanitizes text cells rendered into PDF export tables.
 */
export const pdfCell = (value) => sanitizeFormulaValue(value);

/**
 * Client-side Zod validation matching backend quiz question rules.
 */
export const importedMcqQuestionSchema = z
  .object({
    questionText: z.string().trim().min(1, 'Question text is required').max(2000),
    type: z.literal('mcq'),
    options: z.array(z.string().trim().min(1).max(500)).length(4),
    correctAnswer: z.string().trim().min(1).max(500),
    marks: z.number().min(0.25).max(100),
    negativeMarks: z.union([z.literal(''), z.number().min(0).max(100)]),
  })
  .strict()
  .superRefine((q, ctx) => {
    if (!q.options.some((opt) => opt.trim() === q.correctAnswer.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Correct answer must match one of Options A-D',
        path: ['correctAnswer'],
      });
    }
    if (typeof q.negativeMarks === 'number' && q.negativeMarks > q.marks) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Negative marks cannot exceed marks',
        path: ['negativeMarks'],
      });
    }
  });
