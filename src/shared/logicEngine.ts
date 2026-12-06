import type { FormField, FormSchema, LogicCondition, LogicRule } from './schema.ts';

export type FieldValues = Record<string, unknown>;

export interface LogicEvaluationResult {
  hiddenFieldIds: Set<string>;
  requiredFieldIds: Set<string>;
  pageJumpOverrides: Map<string, string | '__SUBMIT__'>;
  computedValues: Record<string, string | number>;
}

export interface CycleDetectionResult {
  hasCycle: boolean;
  cycles: string[][];
}

function isEmptyValue(val: unknown): boolean {
  if (val === undefined || val === null) return true;
  if (typeof val === 'string') return val.trim().length === 0;
  if (Array.isArray(val)) return val.length === 0;
  if (typeof val === 'boolean') return !val;
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if ('accepted' in obj) return !obj.accepted;
    if ('paid' in obj) return !obj.paid;
    if ('name' in obj) return !obj.name;
  }
  return false;
}

function toComparableString(val: unknown): string {
  if (val === undefined || val === null) return '';
  if (Array.isArray(val)) return val.join(', ');
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if ('accepted' in obj) return obj.accepted ? 'true' : 'false';
    return JSON.stringify(val);
  }
  return String(val);
}

function evaluateCondition(cond: LogicCondition, values: FieldValues): boolean {
  const raw = values[cond.fieldId];
  const target = cond.value ?? '';

  switch (cond.operator) {
    case 'is_empty':
      return isEmptyValue(raw);
    case 'is_not_empty':
      return !isEmptyValue(raw);
    case 'equals': {
      if (Array.isArray(raw)) return raw.map(String).includes(target);
      return toComparableString(raw).trim() === target.trim();
    }
    case 'not_equals': {
      if (Array.isArray(raw)) return !raw.map(String).includes(target);
      return toComparableString(raw).trim() !== target.trim();
    }
    case 'contains': {
      if (Array.isArray(raw)) return raw.some((item) => String(item).includes(target));
      return toComparableString(raw).toLowerCase().includes(target.toLowerCase());
    }
    case 'greater_than': {
      if (raw === '' || raw === null || raw === undefined) return false;
      const a = Number(raw);
      const b = Number(target);
      return !Number.isNaN(a) && !Number.isNaN(b) && a > b;
    }
    case 'less_than': {
      if (raw === '' || raw === null || raw === undefined) return false;
      const a = Number(raw);
      const b = Number(target);
      return !Number.isNaN(a) && !Number.isNaN(b) && a < b;
    }
    default:
      return false;
  }
}

export function evaluateRuleConditions(rule: LogicRule, values: FieldValues): boolean {
  if (!rule.enabled || rule.conditions.length === 0) return false;
  if (rule.combinator === 'AND') {
    return rule.conditions.every((c) => evaluateCondition(c, values));
  }
  return rule.conditions.some((c) => evaluateCondition(c, values));
}

// --- CSP-safe recursive-descent arithmetic expression parser ---

type Token =
  | { kind: 'num'; value: number }
  | { kind: 'ident'; value: string }
  | { kind: 'op'; value: string }
  | { kind: 'lparen' }
  | { kind: 'rparen' }
  | { kind: 'comma' };

const TWO_CHAR_OPS = new Set(['==', '!=', '>=', '<=']);
const ONE_CHAR_OPS = new Set(['+', '-', '*', '/', '%', '>', '<']);
const MAX_PARSER_DEPTH = 64;
const MAX_CALC_PASSES = 10;

function tokenizeExpression(input: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (ch === '(') {
      tokens.push({ kind: 'lparen' });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ kind: 'rparen' });
      i += 1;
      continue;
    }
    if (ch === ',') {
      tokens.push({ kind: 'comma' });
      i += 1;
      continue;
    }

    const two = input.slice(i, i + 2);
    if (TWO_CHAR_OPS.has(two)) {
      tokens.push({ kind: 'op', value: two });
      i += 2;
      continue;
    }
    if (ONE_CHAR_OPS.has(ch)) {
      tokens.push({ kind: 'op', value: ch });
      i += 1;
      continue;
    }

    if (/\d/.test(ch) || (ch === '.' && /\d/.test(input[i + 1] ?? ''))) {
      const start = i;
      while (i < input.length && /\d/.test(input[i])) i += 1;
      if (input[i] === '.') {
        i += 1;
        while (i < input.length && /\d/.test(input[i])) i += 1;
      }
      if ((input[i] === 'e' || input[i] === 'E') && /[+\-\d]/.test(input[i + 1] ?? '')) {
        i += 1;
        if (input[i] === '+' || input[i] === '-') i += 1;
        const expStart = i;
        while (i < input.length && /\d/.test(input[i])) i += 1;
        if (i === expStart) return null;
      }
      const value = Number(input.slice(start, i));
      if (!Number.isFinite(value)) return null;
      tokens.push({ kind: 'num', value });
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      const start = i;
      while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) i += 1;
      tokens.push({ kind: 'ident', value: input.slice(start, i).toLowerCase() });
      continue;
    }

    return null;
  }

  return tokens;
}

function callBuiltinFunction(name: string, args: number[]): { value: number; roundDigits?: number } {
  switch (name) {
    case 'min':
      if (args.length === 0) throw new Error('min requires arguments');
      return { value: Math.min(...args) };
    case 'max':
      if (args.length === 0) throw new Error('max requires arguments');
      return { value: Math.max(...args) };
    case 'round': {
      if (args.length < 1 || args.length > 2) throw new Error('round expects 1 or 2 arguments');
      const digits = args.length === 2 ? Math.max(-10, Math.min(10, Math.trunc(args[1]))) : 0;
      const factor = 10 ** digits;
      return {
        value: Math.round(args[0] * factor) / factor,
        roundDigits: digits > 0 ? Math.min(digits, 6) : undefined,
      };
    }
    case 'floor':
      if (args.length !== 1) throw new Error('floor expects 1 argument');
      return { value: Math.floor(args[0]) };
    case 'ceil':
      if (args.length !== 1) throw new Error('ceil expects 1 argument');
      return { value: Math.ceil(args[0]) };
    case 'abs':
      if (args.length !== 1) throw new Error('abs expects 1 argument');
      return { value: Math.abs(args[0]) };
    case 'if':
      if (args.length !== 3) throw new Error('if expects 3 arguments');
      return { value: args[0] !== 0 ? args[1] : args[2] };
    default:
      throw new Error(`Unsupported function: ${name}`);
  }
}

export function parseArithmeticExpression(input: string): number | null {
  const tokens = tokenizeExpression(input);
  if (!tokens || tokens.length === 0) return null;

  let pos = 0;
  let depth = 0;
  let maxRoundDigits = 2;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token => tokens[pos++];

  const parseComparison = (): number => {
    let left = parseAdditive();
    while (true) {
      const tok = peek();
      if (tok?.kind !== 'op' || !['==', '!=', '>=', '<=', '>', '<'].includes(tok.value)) break;
      consume();
      const right = parseAdditive();
      switch (tok.value) {
        case '==':
          left = left === right ? 1 : 0;
          break;
        case '!=':
          left = left !== right ? 1 : 0;
          break;
        case '>=':
          left = left >= right ? 1 : 0;
          break;
        case '<=':
          left = left <= right ? 1 : 0;
          break;
        case '>':
          left = left > right ? 1 : 0;
          break;
        case '<':
          left = left < right ? 1 : 0;
          break;
      }
    }
    return left;
  };

  const parseAdditive = (): number => {
    let left = parseMultiplicative();
    while (true) {
      const tok = peek();
      if (tok?.kind !== 'op' || (tok.value !== '+' && tok.value !== '-')) break;
      consume();
      const right = parseMultiplicative();
      left = tok.value === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseMultiplicative = (): number => {
    let left = parseUnary();
    while (true) {
      const tok = peek();
      if (tok?.kind !== 'op' || (tok.value !== '*' && tok.value !== '/' && tok.value !== '%')) break;
      consume();
      const right = parseUnary();
      if (tok.value === '*') left *= right;
      else if (tok.value === '/') left = right === 0 ? Number.NaN : left / right;
      else left = right === 0 ? Number.NaN : left % right;
    }
    return left;
  };

  const parseUnary = (): number => {
    const tok = peek();
    if (tok?.kind === 'op' && (tok.value === '-' || tok.value === '+')) {
      consume();
      depth += 1;
      if (depth > MAX_PARSER_DEPTH) throw new Error('Max expression depth exceeded');
      const val = parseUnary();
      depth -= 1;
      return tok.value === '-' ? -val : val;
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end of expression');

    if (tok.kind === 'num') {
      consume();
      return tok.value;
    }

    if (tok.kind === 'lparen') {
      consume();
      depth += 1;
      if (depth > MAX_PARSER_DEPTH) throw new Error('Max expression depth exceeded');
      const val = parseComparison();
      depth -= 1;
      if (peek()?.kind !== 'rparen') throw new Error('Missing closing parenthesis');
      consume();
      return val;
    }

    if (tok.kind === 'ident') {
      consume();
      if (peek()?.kind !== 'lparen') throw new Error(`Unexpected identifier: ${tok.value}`);
      consume();
      depth += 1;
      if (depth > MAX_PARSER_DEPTH) throw new Error('Max expression depth exceeded');
      const args: number[] = [];
      if (peek()?.kind !== 'rparen') {
        while (true) {
          args.push(parseComparison());
          if (peek()?.kind === 'comma') {
            consume();
            continue;
          }
          break;
        }
      }
      if (peek()?.kind !== 'rparen') throw new Error('Missing closing parenthesis in call');
      consume();
      depth -= 1;
      const called = callBuiltinFunction(tok.value, args);
      if (called.roundDigits !== undefined && called.roundDigits > maxRoundDigits) {
        maxRoundDigits = called.roundDigits;
      }
      return called.value;
    }

    throw new Error('Unexpected token');
  };

  try {
    const result = parseComparison();
    if (pos !== tokens.length || !Number.isFinite(result)) return null;
    const scale = 10 ** maxRoundDigits;
    const rounded = Math.round(result * scale) / scale;
    return rounded === 0 ? 0 : rounded;
  } catch {
    return null;
  }
}

function resolveFieldNumericValue(field: FormField | undefined, raw: unknown): number {
  const scores = field?.meta?.optionScores;
  if (scores && Object.keys(scores).length > 0) {
    if (field?.type === 'checkbox' || Array.isArray(raw)) {
      if (!Array.isArray(raw)) return 0;
      let sum = 0;
      for (const item of raw) {
        const s = scores[String(item)];
        if (typeof s === 'number' && Number.isFinite(s)) sum += s;
      }
      return sum;
    }
    if (raw !== undefined && raw !== null && raw !== '') {
      const s = scores[String(raw)];
      if (typeof s === 'number' && Number.isFinite(s)) return s;
    } else {
      return 0;
    }
  }

  if (raw === undefined || raw === null || raw === '') return 0;
  const num = Number(raw);
  return Number.isFinite(num) ? num : 0;
}

function evaluateArithmeticFormula(
  formula: string,
  fieldById: Map<string, FormField>,
  refToId: Map<string, string>,
  values: FieldValues
): number | null {
  const substituted = formula.replace(/\{([^}]+)\}/g, (_, ref: string) => {
    const trimmed = ref.trim();
    const id = refToId.get(trimmed) ?? trimmed;
    const field = fieldById.get(id);
    const num = resolveFieldNumericValue(field, values[id]);
    return String(num);
  });

  return parseArithmeticExpression(substituted);
}

export function evaluateLogic(schema: FormSchema, values: FieldValues): LogicEvaluationResult {
  const allFields = schema.pages.flatMap((p) => p.fields);
  const fieldToPage = new Map<string, string>();
  const fieldById = new Map<string, FormField>();
  const refToId = new Map<string, string>();

  for (const page of schema.pages) {
    for (const field of page.fields) {
      fieldToPage.set(field.id, page.id);
      fieldById.set(field.id, field);
      refToId.set(field.id, field.id);
    }
  }
  // Map labels after IDs so an ID always wins over a colliding label.
  for (const field of allFields) {
    const label = field.label.trim();
    if (label && !refToId.has(label)) {
      refToId.set(label, field.id);
    }
  }

  const hiddenFieldIds = new Set<string>();
  const requiredFieldIds = new Set<string>();
  const pageJumpOverrides = new Map<string, string | '__SUBMIT__'>();
  const computedValues: Record<string, string | number> = {};

  const calcFields: FormField[] = [];
  for (const field of allFields) {
    if (field.required) requiredFieldIds.add(field.id);
    if (field.meta?.calcFormula) calcFields.push(field);
  }

  // Multi-pass convergence for chained calculations, capped to guard cycles.
  if (calcFields.length > 0) {
    const workingValues: FieldValues = { ...values };
    const maxPasses = Math.min(calcFields.length, MAX_CALC_PASSES);
    for (let pass = 0; pass < maxPasses; pass += 1) {
      let changed = false;
      for (const field of calcFields) {
        const calc = evaluateArithmeticFormula(field.meta!.calcFormula!, fieldById, refToId, workingValues);
        if (calc !== null && computedValues[field.id] !== calc) {
          computedValues[field.id] = calc;
          workingValues[field.id] = calc;
          changed = true;
        }
      }
      if (!changed) break;
    }
  }

  const effectiveValues: FieldValues = { ...values, ...computedValues };

  // Any field targeted by a `show_field` action starts hidden unless a rule reveals it.
  const controlledByShow = new Set<string>();
  for (const rule of schema.logicRules) {
    if (!rule.enabled) continue;
    for (const action of rule.actions) {
      if (action.type === 'show_field') controlledByShow.add(action.targetId);
    }
  }
  for (const fid of controlledByShow) {
    hiddenFieldIds.add(fid);
  }

  for (const rule of schema.logicRules) {
    const matched = evaluateRuleConditions(rule, effectiveValues);
    if (!matched) continue;

    // Determine source page from first condition field for page jumps
    const sourcePageId = rule.conditions[0] ? fieldToPage.get(rule.conditions[0].fieldId) : undefined;

    for (const action of rule.actions) {
      switch (action.type) {
        case 'show_field':
          hiddenFieldIds.delete(action.targetId);
          break;
        case 'hide_field':
          hiddenFieldIds.add(action.targetId);
          break;
        case 'require_field':
          requiredFieldIds.add(action.targetId);
          break;
        case 'set_value':
          if (action.value !== undefined) {
            computedValues[action.targetId] = action.value;
          }
          break;
        case 'jump_page':
          if (sourcePageId && action.targetId) {
            pageJumpOverrides.set(sourcePageId, action.targetId);
          }
          break;
        case 'jump_submit':
          if (sourcePageId) {
            pageJumpOverrides.set(sourcePageId, '__SUBMIT__');
          }
          break;
      }
    }
  }

  return {
    hiddenFieldIds,
    requiredFieldIds,
    pageJumpOverrides,
    computedValues,
  };
}

export function getNextPageIndex(
  schema: FormSchema,
  currentPageIndex: number,
  evalResult: LogicEvaluationResult
): number | '__SUBMIT__' {
  const currentPage = schema.pages[currentPageIndex];
  if (!currentPage) return '__SUBMIT__';

  const override = evalResult.pageJumpOverrides.get(currentPage.id);
  if (override === '__SUBMIT__') return '__SUBMIT__';

  let nextIndex =
    override !== undefined
      ? schema.pages.findIndex((p) => p.id === override)
      : currentPageIndex + 1;

  if (nextIndex < 0) nextIndex = currentPageIndex + 1;

  // Skip pages where all non-heading fields are hidden
  while (nextIndex < schema.pages.length) {
    const page = schema.pages[nextIndex];
    const interactiveFields = page.fields.filter((f) => f.type !== 'heading');
    if (interactiveFields.length === 0 || interactiveFields.some((f) => !evalResult.hiddenFieldIds.has(f.id))) {
      return nextIndex;
    }
    nextIndex += 1;
  }

  return '__SUBMIT__';
}

export function detectLogicCycles(schema: FormSchema): CycleDetectionResult {
  const pageIds = schema.pages.map((p) => p.id);
  const pageIndexMap = new Map(pageIds.map((id, idx) => [id, idx]));
  const fieldToPage = new Map<string, string>();
  for (const p of schema.pages) {
    for (const f of p.fields) fieldToPage.set(f.id, p.id);
  }

  const adj = new Map<string, Set<string>>();
  for (const id of pageIds) adj.set(id, new Set());

  // Keep sequential edges + jump edges
  for (let i = 0; i < pageIds.length - 1; i++) {
    adj.get(pageIds[i])?.add(pageIds[i + 1]);
  }

  for (const rule of schema.logicRules) {
    if (!rule.enabled) continue;
    const sourcePageId = rule.conditions[0] ? fieldToPage.get(rule.conditions[0].fieldId) : undefined;
    if (!sourcePageId) continue;

    for (const action of rule.actions) {
      if (action.type === 'jump_page' && pageIndexMap.has(action.targetId)) {
        adj.get(sourcePageId)?.add(action.targetId);
      }
    }
  }

  const state = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=visiting, 2=visited
  const stack: string[] = [];
  const cycles: string[][] = [];

  function dfs(node: string) {
    state.set(node, 1);
    stack.push(node);

    for (const next of adj.get(node) ?? []) {
      const nextState = state.get(next) ?? 0;
      if (nextState === 1) {
        const idx = stack.indexOf(next);
        if (idx !== -1) {
          cycles.push([...stack.slice(idx), next]);
        }
      } else if (nextState === 0) {
        dfs(next);
      }
    }

    stack.pop();
    state.set(node, 2);
  }

  for (const id of pageIds) {
    if ((state.get(id) ?? 0) === 0) dfs(id);
  }

  return {
    hasCycle: cycles.length > 0,
    cycles,
  };
}
