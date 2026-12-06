import { parseArithmeticExpression } from '../shared/logicEngine';

export type FormulaOperator = '+' | '-' | '*' | '/';

export type FormulaBlocks = {
  leftFieldId: string;
  op: FormulaOperator;
} & (
  | { rightType: 'constant'; rightConstant: string }
  | { rightType: 'field'; rightFieldId: string }
);

export const formulaSymbols: Record<FormulaOperator, string> = { '+': '+', '-': '−', '*': '×', '/': '÷' };
const fieldId = /^[^{}\s]+$/;
const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
const expression = /^\s*\{([^{}\s]+)\}\s*([+*/-])\s*(?:\{([^{}\s]+)\}|([+-]?(?:\d+(?:\.\d*)?|\.\d+)))\s*$/;

export function parseFormulaBlocks(formula: string | undefined): FormulaBlocks | null {
  const match = formula?.match(expression);
  if (!match) return null;
  const [, leftFieldId, operator, rightFieldId, rightConstant] = match;
  const op = operator as FormulaOperator;
  return rightFieldId
    ? { leftFieldId, op, rightType: 'field', rightFieldId }
    : { leftFieldId, op, rightType: 'constant', rightConstant };
}

export function buildFormulaBlocks(blocks: FormulaBlocks): string | null {
  if (!fieldId.test(blocks.leftFieldId)) return null;
  const right = blocks.rightType === 'field'
    ? fieldId.test(blocks.rightFieldId) && `{${blocks.rightFieldId}}`
    : number.test(blocks.rightConstant.trim()) && blocks.rightConstant.trim();
  return right ? `{${blocks.leftFieldId}} ${blocks.op} ${right}` : null;
}

export function evaluatePreview(blocks: FormulaBlocks, values: Record<string, number> = {}) {
  if (!buildFormulaBlocks(blocks)) return null;
  const left = values[blocks.leftFieldId] ?? 3;
  const right = blocks.rightType === 'field' ? values[blocks.rightFieldId] ?? 2 : Number(blocks.rightConstant);
  const raw = parseArithmeticExpression(`(${left}) ${blocks.op} (${right})`);
  if (raw === null || !Number.isFinite(raw)) return null;
  const result = Number(raw.toPrecision(12));
  return { left, right, result, text: `${left} ${formulaSymbols[blocks.op]} ${right} = ${result}` };
}
