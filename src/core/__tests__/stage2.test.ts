import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../api.ts';
import { matchRoute } from '../router.ts';
import { useStudioStore } from '../stores/studioStore.ts';
import { BUILTIN_TEMPLATES } from '../../shared/templates.ts';
import type { FormSchema } from '../../shared/schema.ts';

const makeForm = (id: string): FormSchema => ({
  ...structuredClone(BUILTIN_TEMPLATES[0].schema),
  id,
  createdAt: '',
  updatedAt: '',
});

afterEach(() => {
  useStudioStore.getState().resetForm(null);
  vi.restoreAllMocks();
});

describe('Stage 2 studio entry points', () => {
  it('matches direct studio and public links, with a safe fallback', () => {
    expect(matchRoute('/studio/a%20b/')).toEqual({ view: 'studio', id: 'a b' });
    expect(matchRoute('/f/123')).toEqual({ view: 'public', id: '123' });
    expect(matchRoute('/studio/%FA')).toEqual({ view: 'workspace' });
    expect(matchRoute('/missing')).toEqual({ view: 'workspace' });
  });

  it('keeps the last requested form when an earlier route loads out of order', async () => {
    let finishFirst!: (form: FormSchema) => void;
    const first = new Promise<FormSchema>((resolve) => { finishFirst = resolve; });
    vi.spyOn(api, 'getForm').mockImplementation((id) => id === 'first' ? first : Promise.resolve(makeForm(id)));
    const studio = useStudioStore.getState();
    const loadFirst = studio.loadForm('first');
    await vi.waitFor(() => expect(api.getForm).toHaveBeenCalledWith('first'));
    await studio.loadForm('second');
    finishFirst(makeForm('first'));
    await loadFirst;
    expect(useStudioStore.getState().form?.id).toBe('second');
  });

  it('splits at the insertion point, preserves field IDs and rules, and undoes in one step', () => {
    const studio = useStudioStore.getState();
    const form = makeForm('split');
    const page = form.pages.find((entry) => entry.fields.length > 1)!;
    studio.resetForm(form);
    studio.splitPage(page.id, 1);
    const next = useStudioStore.getState().form!;
    const pageIndex = form.pages.indexOf(page);
    expect(next.pages[pageIndex].fields).toEqual(page.fields.slice(0, 1));
    expect(next.pages[pageIndex + 1].fields).toEqual(page.fields.slice(1));
    expect(next.logicRules).toEqual(form.logicRules);
    studio.undo();
    expect(useStudioStore.getState().form).toEqual(form);
  });
});
