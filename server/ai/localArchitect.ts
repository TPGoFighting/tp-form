import { applyAiPatchOps, type AiPatchOp } from '../../src/shared/aiPatch.ts';
import { detectLogicCycles } from '../../src/shared/logicEngine.ts';
import { THEME_PRESETS } from '../../src/shared/templates.ts';
import type {
  FieldType,
  FormField,
  FormPage,
  FormSchema,
  LogicRule,
  ThemeConfig,
} from '../../src/shared/schema.ts';
import type { GenerateFormInput, GenerateFormResult } from './providers.ts';
import {
  compareAiFields,
  describeSchema,
  enforceE2eeKey,
  fieldIdsOf,
  hasE2eePublicKey,
  isRefineRequest,
  reportE2eeSetup,
  requestsE2ee,
  sanitizeGeneratedSchema,
  uid,
} from './sanitize.ts';

function makeField(
  type: FieldType,
  label: string,
  opts: Partial<Omit<FormField, 'id' | 'type' | 'label'>> = {}
): FormField {
  return {
    id: uid('f'),
    type,
    label,
    required: opts.required ?? false,
    width: opts.width ?? 'full',
    ...(opts.placeholder !== undefined ? { placeholder: opts.placeholder } : {}),
    ...(opts.options !== undefined ? { options: opts.options } : {}),
    ...(opts.validation !== undefined ? { validation: opts.validation } : {}),
    ...(opts.meta !== undefined ? { meta: opts.meta } : {}),
  };
}

function detectThemeFromPrompt(prompt: string, fallback: ThemeConfig): ThemeConfig {
  if (/暗夜|深色|黑夜|夜间|dark/i.test(prompt)) {
    return structuredClone(THEME_PRESETS.find((t) => t.id === 'obsidian-night')?.config ?? fallback);
  }
  if (/暖石|手稿|衬线|warm|editorial|serif/i.test(prompt)) {
    return structuredClone(THEME_PRESETS.find((t) => t.id === 'warm-manuscript')?.config ?? fallback);
  }
  if (/灰阶|建筑|等宽|mono|architect/i.test(prompt)) {
    return structuredClone(THEME_PRESETS.find((t) => t.id === 'architect-gray')?.config ?? fallback);
  }
  if (/线性|轮廓|极简白/i.test(prompt)) {
    return structuredClone(THEME_PRESETS.find((t) => t.id === 'linear-contour')?.config ?? fallback);
  }
  if (/黑白|极简/i.test(prompt)) {
    return structuredClone(THEME_PRESETS[0].config);
  }
  return structuredClone(fallback);
}

function extractInlineOptions(segment: string): string[] | undefined {
  const m = segment.match(/[（(]([^（）()]+)[）)]/);
  if (!m) return undefined;
  const parts = m[1]
    .split(/[、,，|/]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length >= 2 ? parts : undefined;
}

function parsePriceAndCurrency(prompt: string): { price: number; currency: 'CNY' | 'USD' | 'EUR' } {
  const usdMatch = prompt.match(/\$\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:美元|USD)/i);
  if (usdMatch) {
    return { price: Number(usdMatch[1] || usdMatch[2]), currency: 'USD' };
  }
  const eurMatch = prompt.match(/€\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:欧元|EUR)/i);
  if (eurMatch) {
    return { price: Number(eurMatch[1] || eurMatch[2]), currency: 'EUR' };
  }
  const cnyMatch = prompt.match(/(\d+(?:\.\d+)?)\s*(?:元|块|CNY|RMB)/i);
  if (cnyMatch) {
    return { price: Number(cnyMatch[1]), currency: 'CNY' };
  }
  return { price: 199, currency: 'CNY' };
}

function extractTitle(prompt: string): string {
  const cleaned = prompt
    .replace(/^(?:请)?(?:帮我|给我|帮忙)?(?:创建|生成|制作|新建|做|设计)(?:一个|一份|款)?/i, '')
    .split(/[，,。.;；\n]/)[0]
    .replace(/(?:分[两二三23]页|多步骤|卡片模式|单题卡片|加上?|需要收集.*|包含.*|并且.*)$/i, '')
    .trim();

  if (cleaned.length >= 2 && cleaned.length <= 32) {
    return cleaned;
  }
  if (/黑客松|hackathon/i.test(prompt)) return 'AI 黑客松参赛报名表';
  if (/峰会|活动|沙龙|大会|meetup/i.test(prompt)) return '活动参会报名表';
  if (/招聘|求职|简历|面试|岗位/i.test(prompt)) return '人才招聘与职位申请表';
  if (/调研|问卷|满意度|nps|体验|反馈/i.test(prompt)) return '产品体验与满意度调研';
  if (/预购|下单|订单|购买|收款|周边|商品/i.test(prompt)) return '商品预订与在线收款单';
  if (/预约|挂号|咨询|排期/i.test(prompt)) return '在线预约与服务登记';
  if (/课程|培训|训练营|工作坊/i.test(prompt)) return '课程报名登记表';
  if (/医疗|健康|隐私|保密|登记/i.test(prompt)) return '隐私信息加密登记表';
  return '智能定制表单';
}

function buildFieldsFromPrompt(prompt: string, useDefaults = true): {
  fields: FormField[];
  extraRules: LogicRule[];
} {
  const fields: FormField[] = [];
  const extraRules: LogicRule[] = [];
  const usedLabels = new Set<string>();

  const pushUnique = (f: FormField) => {
    if (usedLabels.has(f.label)) return;
    usedLabels.add(f.label);
    fields.push(f);
  };

  if (/段落|paragraph/i.test(prompt)) {
    const prose = prompt.match(/(?:段落|paragraph)\s*[：:「“]\s*([^」”\n]+)/i)?.[1];
    pushUnique(makeField('paragraph', prose?.trim() || '在此输入段落正文'));
  }
  if (/分隔线|divider/i.test(prompt)) pushUnique(makeField('divider', '分隔线'));
  if (/隐藏字段|hidden field/i.test(prompt)) {
    const key = prompt.match(/(?:隐藏字段|hidden field)\s*[:：「“]?\s*([a-z_][a-z0-9_-]*)/i)?.[1];
    pushUnique(makeField('hidden', key || '隐藏字段', key ? { meta: { prefillKey: key } } : {}));
  }

  if (/姓名|名字|称呼|联系人|name/i.test(prompt)) {
    pushUnique(makeField('short_text', '姓名', { placeholder: '请输入姓名', required: true, width: 'half' }));
  }
  if (/邮箱|邮件|email|e-mail/i.test(prompt)) {
    pushUnique(makeField('email', '电子邮箱', { placeholder: 'name@company.com', required: true, width: 'half' }));
  }
  if (/手机|电话|联系方式|phone|mobile|tel/i.test(prompt)) {
    pushUnique(makeField('phone', '联系电话', { placeholder: '请输入手机号', required: true, width: 'half' }));
  }
  if (/微信|wechat/i.test(prompt)) {
    pushUnique(makeField('short_text', '微信号', { placeholder: '用于活动群对接', required: false, width: 'half' }));
  }
  if (/公司|企业|团队|组织|学校|机构|company|team/i.test(prompt)) {
    pushUnique(makeField('short_text', '团队 / 公司', { placeholder: '所属团队或公司名称', required: false, width: 'half' }));
  }
  if (/github|作品集|链接|主页|url|portfolio/i.test(prompt)) {
    pushUnique(makeField('url', 'GitHub / 主页链接', { placeholder: 'https://...', required: false, width: 'full' }));
  }

  const topicMatch = prompt.match(
    /(?:参赛方向|赛道|议题|方向|岗位|职位|部门|类型|票种|套餐|课程|偏好|方式)[：: ]*（[^）]+）|(?:参赛方向|赛道|议题|方向|岗位|职位|部门|类型|票种|套餐|课程|偏好|方式)[：: ]*\([^)]+\)/
  );
  if (topicMatch) {
    const labelRaw = topicMatch[0].split(/[（(：:]/)[0].trim();
    const opts = extractInlineOptions(topicMatch[0]);
    if (opts) {
      pushUnique(makeField('radio', labelRaw || '选择方向', { required: true, width: 'full', options: opts }));
    }
  } else {
    const genericOptMatch = prompt.match(/(单选|多选|下拉|选择)[^，,。.\n]*[（(][^）)]+[）)]/);
    if (genericOptMatch) {
      const opts = extractInlineOptions(genericOptMatch[0]);
      if (opts) {
        const type: FieldType = /多选/.test(genericOptMatch[0])
          ? 'checkbox'
          : /下拉/.test(genericOptMatch[0])
            ? 'select'
            : 'radio';
        pushUnique(makeField(type, '请选择类别', { required: true, width: 'full', options: opts }));
      }
    }
  }

  if (/黑客松|hackathon/i.test(prompt)) {
    pushUnique(makeField('short_text', '姓名', { placeholder: '请输入姓名', required: true, width: 'half' }));
    pushUnique(makeField('email', '电子邮箱', { placeholder: 'hacker@team.dev', required: true, width: 'half' }));
    if (!fields.some((f) => f.type === 'radio' || f.type === 'checkbox')) {
      pushUnique(
        makeField('radio', '参赛方向', {
          required: true,
          width: 'full',
          options: ['Agent 智能体', '多模态应用', '基础设施与开发工具'],
        })
      );
    }
    pushUnique(makeField('short_text', '团队名称', { placeholder: '个人参赛可填 Solo', required: false, width: 'half' }));
  } else if (/招聘|求职|面试|职位/i.test(prompt)) {
    pushUnique(makeField('short_text', '姓名', { placeholder: '请输入真实姓名', required: true, width: 'half' }));
    pushUnique(makeField('email', '电子邮箱', { placeholder: 'candidate@mail.com', required: true, width: 'half' }));
    pushUnique(
      makeField('select', '应聘岗位', {
        required: true,
        width: 'full',
        options: ['前端工程师', '全栈工程师', '产品设计师', 'AI 应用工程师'],
      })
    );
  } else if (/调研|问卷|nps|满意度|评价/i.test(prompt)) {
    pushUnique(makeField('rating', '整体满意度评分', { required: true, width: 'full', meta: { maxRating: 5 } }));
    const painField = makeField('long_text', '低分改进建议', {
      placeholder: '请告诉我们还可以优化哪些体验细节',
      required: false,
      width: 'full',
    });
    pushUnique(painField);
    const ratingField = fields.find((f) => f.type === 'rating');
    if (ratingField) {
      extraRules.push({
        id: uid('rule'),
        name: '低分自动追问建议',
        enabled: true,
        combinator: 'AND',
        conditions: [{ id: uid('c'), fieldId: ratingField.id, operator: 'less_than', value: '4' }],
        actions: [
          { id: uid('a'), type: 'show_field', targetId: painField.id },
          { id: uid('a'), type: 'require_field', targetId: painField.id },
        ],
      });
    }
  } else if (/预购|下单|订单|购买|周边/i.test(prompt)) {
    pushUnique(makeField('short_text', '收件人姓名', { placeholder: '请输入姓名', required: true, width: 'half' }));
    pushUnique(makeField('email', '通知邮箱', { placeholder: 'buyer@example.com', required: true, width: 'half' }));
    const qty = makeField('number', '购买数量', {
      placeholder: '1',
      required: true,
      width: 'half',
      validation: { min: 1, max: 50 },
    });
    const { price, currency } = parsePriceAndCurrency(prompt);
    const total = makeField('number', '应付总额', {
      placeholder: '自动计算',
      required: false,
      width: 'half',
      meta: { calcFormula: `{${qty.id}} * ${price}` },
    });
    pushUnique(qty);
    pushUnique(total);
    pushUnique(makeField('long_text', '收货地址', { placeholder: '省市区街道与门牌号', required: true, width: 'full' }));
    pushUnique(
      makeField('payment', '在线结算', {
        required: true,
        width: 'full',
        meta: { productName: extractTitle(prompt), price, currency },
      })
    );
  } else if (/预约|咨询|排期/i.test(prompt)) {
    pushUnique(makeField('short_text', '您的称呼', { placeholder: '请输入姓名', required: true, width: 'half' }));
    pushUnique(makeField('email', '联系邮箱', { placeholder: 'name@example.com', required: true, width: 'half' }));
    pushUnique(makeField('date', '期望预约日期', { required: true, width: 'half' }));
  }

  if (/住宿|酒店/.test(prompt) || /饮食|餐饮/.test(prompt)) {
    const accomField = makeField('radio', '是否需要安排住宿', {
      required: true,
      width: 'full',
      options: ['需要住宿', '无需住宿'],
    });
    const dietField = makeField('select', '饮食偏好', {
      required: false,
      width: 'full',
      options: ['常规餐食', '素食', '清真', '无麸质'],
    });
    pushUnique(accomField);
    pushUnique(dietField);
    extraRules.push({
      id: uid('rule'),
      name: '需要住宿时展开饮食偏好',
      enabled: true,
      combinator: 'AND',
      conditions: [{ id: uid('c'), fieldId: accomField.id, operator: 'equals', value: '需要住宿' }],
      actions: [{ id: uid('a'), type: 'show_field', targetId: dietField.id }],
    });
  }

  if (/评分|打分|星级|rating/i.test(prompt)) {
    pushUnique(makeField('rating', '体验评分', { required: true, width: 'full', meta: { maxRating: 5 } }));
  }
  if (/日期|deadline|\bdate\b/i.test(prompt)) {
    pushUnique(makeField('date', '期望日期', { required: false, width: 'half' }));
  }
  if (/时间|时刻|\btime\b/i.test(prompt)) {
    pushUnique(makeField('time', '期望时间', { width: 'half' }));
  }
  if (/净推荐值|\bnps\b/i.test(prompt)) {
    pushUnique(makeField('nps', '推荐意愿', { required: true }));
  }
  if (/数量|人数|预算|金额|数字|年龄|number/i.test(prompt)) {
    const label = /预算/.test(prompt) ? '预算金额' : /人数/.test(prompt) ? '参与人数' : '数量';
    pushUnique(makeField('number', label, { placeholder: '0', required: false, width: 'half' }));
  }
  if (/文件|简历|附件|上传|作品|pdf|file/i.test(prompt)) {
    const label = /简历/.test(prompt) ? '上传简历 (PDF)' : '上传附件材料';
    pushUnique(makeField('file', label, { required: /必须|必填/.test(prompt), width: 'full', meta: { maxFileSizeMB: 10 } }));
  }
  if (/签名|签字|手写|signature/i.test(prompt)) {
    pushUnique(makeField('signature', '电子手写签名', { required: true, width: 'full' }));
  }
  if (/支付|收款|付款|付费|stripe|payment/i.test(prompt) && !fields.some((f) => f.type === 'payment')) {
    const { price, currency } = parsePriceAndCurrency(prompt);
    pushUnique(
      makeField('payment', '在线支付结算', {
        required: true,
        width: 'full',
        meta: { productName: extractTitle(prompt), price, currency },
      })
    );
  }
  if (/备注|说明|简介|描述|需求|意见|建议|留言|介绍/i.test(prompt) && !fields.some((f) => f.type === 'long_text')) {
    pushUnique(makeField('long_text', '补充说明', { placeholder: '请填写更多背景或需求细节', required: false, width: 'full' }));
  }
  if (/gdpr|隐私|合规|同意书|授权|条款/i.test(prompt)) {
    pushUnique(
      makeField('consent', '隐私数据处理同意书', {
        required: true,
        width: 'full',
        meta: {
          consentText: '我已阅读并同意依据隐私条款处理本表单提交数据（支持随时申请导出或删除）。',
          policyVersion: 'GDPR-2026.1',
        },
      })
    );
  }

  if (fields.length === 0 && useDefaults) {
    pushUnique(makeField('short_text', '您的姓名', { placeholder: '请输入姓名', required: true, width: 'half' }));
    pushUnique(makeField('email', '电子邮箱', { placeholder: 'name@example.com', required: true, width: 'half' }));
    pushUnique(makeField('long_text', '详细内容', { placeholder: '请填写详细信息', required: true, width: 'full' }));
  }

  const condMatch = prompt.match(
    /(?:当|如果|选择)[「"' ]*([^「」"'，,。\s]+)[」"' ]*(?:时)?(?:显示|展开)[「"' ]*([^「」"'，,。\s]+)[」"' ]*/
  );
  if (condMatch) {
    const matchValue = condMatch[1];
    const targetName = condMatch[2];
    const sourceChoice = fields.find((f) => f.options?.some((o) => o.includes(matchValue)));
    const targetField = fields.find((f) => f.label.includes(targetName) && f.id !== sourceChoice?.id);
    if (sourceChoice && targetField) {
      const exactOption = sourceChoice.options?.find((o) => o.includes(matchValue)) ?? matchValue;
      extraRules.push({
        id: uid('rule'),
        name: `选择 ${exactOption} 时显示 ${targetField.label}`,
        enabled: true,
        combinator: 'AND',
        conditions: [{ id: uid('c'), fieldId: sourceChoice.id, operator: 'equals', value: exactOption }],
        actions: [{ id: uid('a'), type: 'show_field', targetId: targetField.id }],
      });
    }
  }

  const tailTypes = new Set<FieldType>(['consent', 'signature', 'payment']);
  const head = fields.filter((f) => !tailTypes.has(f.type));
  const tail = fields.filter((f) => tailTypes.has(f.type));
  return { fields: [...head, ...tail], extraRules };
}

function splitIntoPages(fields: FormField[], pageCount: number): FormPage[] {
  if (pageCount <= 1 || fields.length <= 2) {
    return [{ id: uid('page'), title: '基础信息', fields }];
  }
  const actualCount = Math.min(pageCount, fields.length);
  const pages: FormPage[] = [];
  const stepTitles = ['基础资料', '核心需求', '确认与授权', '附加信息'];
  const chunkSize = Math.ceil(fields.length / actualCount);

  for (let i = 0; i < actualCount; i++) {
    const slice = fields.slice(i * chunkSize, (i + 1) * chunkSize);
    if (slice.length > 0) {
      pages.push({
        id: uid('page'),
        title: stepTitles[i] ?? `步骤 ${i + 1}`,
        fields: slice,
      });
    }
  }
  return pages;
}

function refineExistingSchema(
  prompt: string,
  base: FormSchema,
  inline: boolean,
  insertAt?: GenerateFormInput['insertAt'],
): { schema: FormSchema; reply: string; changedFieldIds: string[]; patchSummary: string[] } {
  const ops: AiPatchOp[] = [];
  if (!inline) {
    if (/单题卡片|卡片模式|card/i.test(prompt)) ops.push({ op: 'set_meta', displayMode: 'card' });
    else if (/经典分页|分页模式|classic/i.test(prompt)) ops.push({ op: 'set_meta', displayMode: 'classic' });

    const theme = detectThemeFromPrompt(prompt, base.theme);
    if (theme.presetId !== base.theme.presetId) ops.push({ op: 'set_theme', presetId: theme.presetId });

    const target = prompt.match(/(?:删除|去掉|移除)[「"' ]*([^「」"'，,。\n]+)[」"' ]*/)?.[1].trim();
    if (target) {
      for (const field of base.pages.flatMap((page) => page.fields)) {
        if (field.label.includes(target)) ops.push({ op: 'remove_field', fieldId: field.id });
      }
    }
  }

  if (inline || /加|新增|添加|补充|增加|需要|收集|加上/i.test(prompt)) {
    const removedIds = new Set(ops.flatMap((op) => op.op === 'remove_field' ? [op.fieldId] : []));
    const existing = new Map(base.pages.flatMap((page) =>
      page.fields.filter((f) => !removedIds.has(f.id)).map((f) => [f.label, f.id] as const),
    ));
    const { fields: candidates, extraRules } = buildFieldsFromPrompt(prompt, false);
    const fields = candidates.filter((f) => !existing.has(f.label));

    if (candidates.length === 0) {
      const customMatch = prompt.match(
        /(?:插入|加|新增|添加|补充)(?:一个|一项|个)?[「"' ]*([^「」"'，,。\n]{2,14}?)(?:字段|输入|项)?[」"' ]*$/,
      );
      const label = customMatch?.[1].trim();
      if (label && !existing.has(label) && !/卡片|主题|加密|分页/.test(label)) {
        fields.push(makeField('short_text', label, { placeholder: `请输入${label}` }));
      }
    }

    if (fields.length) {
      ops.push({ op: 'add_fields', pageId: insertAt?.pageId ?? base.pages.at(-1)?.id, index: insertAt?.index, fields });
      const ids = new Map(candidates.map((field) => [field.id, existing.get(field.label) ?? field.id]));
      for (const rule of extraRules) {
        ops.push({
          op: 'add_rule',
          rule: {
            ...rule,
            conditions: rule.conditions.map((condition) => ({ ...condition, fieldId: ids.get(condition.fieldId) ?? condition.fieldId })),
            actions: rule.actions.map((action) => ({ ...action, targetId: ids.get(action.targetId) ?? action.targetId })),
          },
        });
      }
    }
  }

  const { schema, summary } = applyAiPatchOps(base, ops);
  enforceE2eeKey(schema);
  if (!inline && requestsE2ee(prompt) && hasE2eePublicKey(schema.security.publicKeyJwk) && !schema.security.e2eeEnabled) {
    schema.security.e2eeEnabled = true;
    summary.push('启用端到端加密');
  }

  if (!inline) {
    const pageCount = /分[三3]页|三步/.test(prompt) ? 3 : /分[两二2]页|两步/.test(prompt) ? 2 : 0;
    if (pageCount > schema.pages.length) {
      const pages = splitIntoPages(schema.pages.flatMap((page) => page.fields), pageCount);
      if (pages.length > schema.pages.length) {
        // Existing steps keep their identifiers so jump rules and analytics remain usable.
        schema.pages = pages.map((page, i) => schema.pages[i] ? { ...schema.pages[i], fields: page.fields } : page);
        schema.logicRules = schema.logicRules.filter((rule) => {
          const withoutRule = schema.logicRules.filter((r) => r.id !== rule.id && !r.actions.some((a) => a.type === 'jump_page'));
          return !detectLogicCycles({ ...schema, logicRules: [...withoutRule, rule] }).hasCycle;
        });
        summary.push(`拆分为 ${pages.length} 个步骤页`);
      }
    }
  }

  return {
    schema,
    changedFieldIds: compareAiFields(base, schema).ids,
    patchSummary: summary,
    reply: summary.length
      ? `已完成对当前表单的优化：\n\n- ${summary.join('\n- ')}`
      : '当前表单结构无需调整。你可以直接描述想要新增的字段、条件分支或切换主题风格。',
  };
}

export function generateLocally(input: GenerateFormInput): GenerateFormResult {
  const prompt = input.prompt.trim();
  if (isRefineRequest(input) && input.currentSchema) {
    const result = refineExistingSchema(prompt, input.currentSchema, input.mode === 'inline', input.mode === 'inline' ? input.insertAt : undefined);
    const highlights = describeSchema(result.schema);
    return {
      ...result,
      reply: reportE2eeSetup(
        result.reply,
        result.schema,
        highlights,
        requestsE2ee(prompt) || input.currentSchema.security.e2eeEnabled,
      ),
      engine: 'architect',
      model: 'tp-architect',
      highlights,
    };
  }

  const title = extractTitle(prompt);
  const { fields, extraRules } = buildFieldsFromPrompt(prompt);
  const desiredPages = /分[三3]页|三步/.test(prompt)
    ? 3
    : /分[两二2]页|两步|多步|分页/.test(prompt) || fields.length >= 6
      ? 2
      : 1;
  const pages = splitIntoPages(fields, desiredPages);

  const baseTheme = detectThemeFromPrompt(prompt, THEME_PRESETS[0].config);
  const displayMode = /单题卡片|卡片模式|card/i.test(prompt) ? 'card' : 'classic';
  const hasPayment = fields.some((f) => f.type === 'payment');
  const now = new Date().toISOString();

  const rawSchema: FormSchema = {
    id: input.currentSchema?.id ?? uid('form'),
    title,
    description: '由 TP AI 表单建筑师构建，可直接在画布微调或继续对话扩展。',
    version: 1,
    status: 'draft',
    displayMode,
    submitLabel: hasPayment ? '确认支付并提交' : '提交表单',
    thankYouTitle: '提交成功',
    thankYouMessage: '我们已收到您的填写信息。',
    pages,
    logicRules: extraRules,
    theme: baseTheme,
    integrations: {
      webhooks: [],
      googleSheets: { enabled: false, spreadsheetId: '', sheetName: 'Submissions', columnMap: {} },
      stripe: { enabled: hasPayment, publishableKey: 'pk_test_formcraft_demo_51N', mode: 'test', currency: 'CNY' },
    },
    security: {
      e2eeEnabled: false,
      retentionDays: 365,
      honeypotEnabled: true,
      gdprConsentRequired: fields.some((f) => f.type === 'consent'),
    },
    createdAt: now,
    updatedAt: now,
  };

  const sanitized = sanitizeGeneratedSchema(rawSchema, input.currentSchema ?? undefined);
  const totalFields = sanitized.schema.pages.reduce((acc, p) => acc + p.fields.length, 0);

  return {
    reply: reportE2eeSetup(`已为你构建 **「${sanitized.schema.title}」**：\n\n- **结构规划**：共 ${sanitized.schema.pages.length} 个步骤页，涵盖 ${totalFields} 个字段\n- **逻辑规则**：${
      sanitized.schema.logicRules.length > 0 ? `已编排 ${sanitized.schema.logicRules.length} 条条件分支并通过跳转无环校验` : '按标准线性流转'
    }\n- **同步状态**：已自动写入画布，可直接试填或继续让我调整。`, sanitized.schema, sanitized.highlights, requestsE2ee(prompt)),
    schema: sanitized.schema,
    engine: 'architect',
    model: 'tp-architect',
    highlights: sanitized.highlights,
    changedFieldIds: fieldIdsOf(sanitized.schema),
  };
}
