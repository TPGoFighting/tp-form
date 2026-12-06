import { describe, it, expect } from 'vitest';
import { evaluateLogic, detectLogicCycles, getNextPageIndex } from '../logicEngine.ts';
import { generateE2EEKeyPair, encryptSubmissionPayload, decryptSubmissionPayload } from '../crypto.ts';
import { BUILTIN_TEMPLATES } from '../templates.ts';
import type { FormSchema } from '../schema.ts';

function makeBaseForm(): FormSchema {
  const tpl = BUILTIN_TEMPLATES[0].schema;
  return {
    ...structuredClone(tpl),
    id: 'test-form',
    createdAt: '2026-12-04T00:00:00Z',
    updatedAt: '2026-12-04T00:00:00Z',
  };
}

describe('logicEngine', () => {
  it('hides show_field targets until condition matches and evaluates AND/OR', () => {
    const form = makeBaseForm();

    const res1 = evaluateLogic(form, { f_ticket: '标准票（免费）' });
    expect(res1.hiddenFieldIds.has('f_diet')).toBe(true);

    const res2 = evaluateLogic(form, { f_ticket: 'VIP 工作坊通行证' });
    expect(res2.hiddenFieldIds.has('f_diet')).toBe(false);
  });

  it('evaluates arithmetic calcFormula safely', () => {
    const merch = structuredClone(BUILTIN_TEMPLATES[2].schema);
    const form: FormSchema = {
      ...merch,
      id: 'merch',
      createdAt: '2026-12-04T00:00:00Z',
      updatedAt: '2026-12-04T00:00:00Z',
    };
    const res = evaluateLogic(form, { f_qty: 3 });
    expect(res.computedValues.f_total).toBe(897);
  });

  it('supports conditional page jump and skips hidden pages', () => {
    const form = makeBaseForm();
    form.pages.push({
      id: 'page_3',
      title: '额外补充',
      fields: [{ id: 'f_extra', type: 'short_text', label: '备注', required: false, width: 'full' }],
    });
    form.logicRules.push({
      id: 'r_jump',
      name: '标准票直接跳第3页',
      enabled: true,
      combinator: 'AND',
      conditions: [{ id: 'c1', fieldId: 'f_ticket', operator: 'equals', value: '标准票（免费）' }],
      actions: [{ id: 'a1', type: 'jump_page', targetId: 'page_3' }],
    });

    const evalRes = evaluateLogic(form, { f_ticket: '标准票（免费）' });
    expect(getNextPageIndex(form, 0, evalRes)).toBe(2);
  });

  it('detects cycles in page jump graph', () => {
    const form = makeBaseForm();
    form.logicRules.push({
      id: 'r_cycle',
      name: 'Loop back to page 1',
      enabled: true,
      combinator: 'AND',
      conditions: [{ id: 'c1', fieldId: 'f_topics', operator: 'is_not_empty' }],
      actions: [{ id: 'a1', type: 'jump_page', targetId: 'page_1' }],
    });

    const result = detectLogicCycles(form);
    expect(result.hasCycle).toBe(true);
    expect(result.cycles.length).toBeGreaterThan(0);
  });
});

describe('E2EE WebCrypto hybrid encryption', () => {
  it('generates keypair, encrypts payload, decrypts with private key, and rejects wrong key', async () => {
    const kp1 = await generateE2EEKeyPair();
    const kp2 = await generateE2EEKeyPair();

    const payload = { f_alias: '张同学', f_notes: '青霉素过敏', score: 5 };
    const envelope = await encryptSubmissionPayload(payload, kp1.publicKeyJwk);

    expect(envelope.alg).toBe('RSA-OAEP+AES-256-GCM');
    expect(envelope.ciphertext).not.toContain('青霉素过敏');

    const decrypted = await decryptSubmissionPayload(envelope, kp1.privateKeyJwk);
    expect(decrypted).toEqual(payload);

    await expect(decryptSubmissionPayload(envelope, kp2.privateKeyJwk)).rejects.toThrow();
  });
});
