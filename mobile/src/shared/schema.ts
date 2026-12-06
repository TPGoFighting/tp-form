export type FieldType =
  | 'short_text'
  | 'long_text'
  | 'email'
  | 'phone'
  | 'url'
  | 'number'
  | 'radio'
  | 'checkbox'
  | 'select'
  | 'rating'
  | 'nps'
  | 'date'
  | 'time'
  | 'file'
  | 'signature'
  | 'consent'
  | 'payment'
  | 'heading'
  | 'paragraph'
  | 'divider'
  | 'hidden';

export interface FieldValidation {
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  minSelected?: number;
  maxSelected?: number;
  pattern?: string;
  message?: string;
}

export interface FieldMeta {
  description?: string;
  prefillKey?: string;
  consentText?: string;
  policyVersion?: string;
  price?: number;
  currency?: 'CNY' | 'USD' | 'EUR';
  productName?: string;
  amountFieldId?: string;
  demoMode?: boolean;
  maxRating?: number;
  maxFileSizeMB?: number;
  acceptedTypes?: string;
  multiple?: boolean;
  allowOther?: boolean;
  optionQuotas?: Record<string, number>;
  optionScores?: Record<string, number>;
  calcFormula?: string; // e.g. "{qty} * 199"
  headingLevel?: 'h2' | 'h3';
  subtitle?: string;
}

export interface FormField {
  id: string;
  type: FieldType;
  label: string;
  placeholder?: string;
  required: boolean;
  width: 'full' | 'half';
  options?: string[];
  validation?: FieldValidation;
  meta?: FieldMeta;
}

export interface ArchivedFieldRef {
  id: string;
  label: string;
  type: FieldType;
}

export interface FormPage {
  id: string;
  title: string;
  description?: string;
  fields: FormField[];
}

export type LogicOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'greater_than'
  | 'less_than'
  | 'is_empty'
  | 'is_not_empty';

export interface LogicCondition {
  id: string;
  fieldId: string;
  operator: LogicOperator;
  value?: string;
}

export type LogicActionType =
  | 'show_field'
  | 'hide_field'
  | 'require_field'
  | 'jump_page'
  | 'jump_submit'
  | 'set_value';

export interface LogicAction {
  id: string;
  type: LogicActionType;
  targetId: string; // fieldId or pageId (unused for jump_submit)
  value?: string;
}

export interface LogicRule {
  id: string;
  name: string;
  enabled: boolean;
  combinator: 'AND' | 'OR';
  conditions: LogicCondition[];
  actions: LogicAction[];
}

export interface ThemeConfig {
  presetId: string;
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  borderRadius: 'none' | 'sm' | 'md' | 'lg' | 'full';
  fontFamily: 'sans' | 'serif' | 'mono';
  fontScale?: 'normal' | 'comfortable' | 'compact';
  buttonStyle: 'solid' | 'outline';
}

export interface WebhookConfig {
  id: string;
  name: string;
  url: string;
  secret: string;
  enabled: boolean;
  headers: Record<string, string>;
}

export interface BotWebhookConfig {
  id: string;
  provider: 'wecom' | 'feishu' | 'dingtalk';
  name: string;
  url: string;
  enabled: boolean;
}

export interface NotificationsConfig {
  adminEmails?: string[];
  autoReplyEmail?: boolean;
  autoReplySubject?: string;
  autoReplyBody?: string;
  botWebhooks?: BotWebhookConfig[];
}

export interface GoogleSheetsConfig {
  enabled: boolean;
  spreadsheetId: string;
  sheetName: string;
  columnMap: Record<string, string>; // fieldId -> Column Letter e.g. "A"
}

export interface StripeConfig {
  enabled: boolean;
  publishableKey: string;
  mode: 'test' | 'live';
  currency: 'CNY' | 'USD' | 'EUR';
}

export interface IntegrationsConfig {
  webhooks: WebhookConfig[];
  googleSheets: GoogleSheetsConfig;
  stripe: StripeConfig;
  notifications?: NotificationsConfig;
}

export interface SecurityConfig {
  e2eeEnabled: boolean;
  publicKeyJwk?: JsonWebKey;
  keyFingerprint?: string;
  retentionDays: 30 | 90 | 180 | 365 | 0; // 0 = forever
  honeypotEnabled: boolean;
  gdprConsentRequired: boolean;
  privacyPolicyVersion?: string;
}

export type FormCoverStyle =
  | 'none'
  | 'solid'
  | 'gradient'
  | 'custom'
  | 'tp-hero'
  | 'frosted-arcade'
  | 'frosted-dawn'
  | 'frosted-desk'
  | 'frosted-atrium'
  | 'frosted-gallery'
  | 'frosted-mist'
  | 'frosted-moon'
  | 'frosted-library';

export interface FormCover {
  style: FormCoverStyle;
  value?: string;
  logoVisible?: boolean;
  logoUrl?: string;
}

export type ShareCoverPreset =
  | 'auto'
  | 'cube'
  | 'arcade'
  | 'gallery'
  | 'checklist'
  | 'dawn'
  | 'desk'
  | 'atrium'
  | 'mist'
  | 'moon'
  | 'library'
  | 'orb';

export interface FormShareConfig {
  title?: string;
  description?: string;
  badge?: string;
  coverPreset?: ShareCoverPreset;
}

export type DedupePolicy = 'none' | 'device' | 'email' | 'ip';

export interface FormSettings {
  acceptingResponses: boolean;
  closedMessage?: string;
  openAt?: string;
  closeAt?: string;
  maxSubmissions?: number;
  limitOnePerUser?: DedupePolicy;
  allowResubmit?: boolean;
  accessPassword?: string;
  slug?: string;
  folder?: string;
  redirectUrl?: string;
  showProgressBar?: boolean;
}

export interface FormSchema {
  id: string;
  title: string;
  description: string;
  version: number;
  status: 'draft' | 'published';
  displayMode: 'classic' | 'card';
  submitLabel: string;
  thankYouTitle: string;
  thankYouMessage: string;
  pages: FormPage[];
  archivedFields?: ArchivedFieldRef[];
  logicRules: LogicRule[];
  theme: ThemeConfig;
  cover?: FormCover;
  share?: FormShareConfig;
  settings?: FormSettings;
  integrations: IntegrationsConfig;
  security: SecurityConfig;
  publishedVersion?: number;
  publishedAt?: string | null;
  hasUnpublishedChanges?: boolean;
  slug?: string | null;
  workspaceId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FormSummary {
  id: string;
  title: string;
  status: 'draft' | 'published';
  version: number;
  publishedVersion?: number;
  hasUnpublishedChanges?: boolean;
  submissionCount: number;
  acceptingResponses?: boolean;
  completionRate?: number;
  folder?: string;
  slug?: string | null;
  deletedAt?: string | null;
  updatedAt: string;
}

export interface PublicFormPayload {
  schema: FormSchema;
  isFull: boolean;
  remainingSlots: number | null;
  notYetOpen: boolean;
  requiresPassword: boolean;
  optionCounts: Record<string, Record<string, number>>;
}

export interface FormVersionSnapshot {
  id: string;
  formId: string;
  version: number;
  title: string;
  createdBy?: string | null;
  createdAt: string;
}

export interface UploadedFileRef {
  id?: string;
  name: string;
  size: number;
  type: string;
  url?: string;
  dataUrl?: string;
}

export interface EncryptedEnvelope {
  alg: 'RSA-OAEP+AES-256-GCM';
  encryptedKey: string;
  iv: string;
  ciphertext: string;
}

export type SubmissionStatus = 'new' | 'pending' | 'approved' | 'rejected';

export interface SubmissionRecord {
  id: string;
  formId: string;
  formVersion: number;
  isEncrypted: boolean;
  data: Record<string, unknown> | EncryptedEnvelope;
  meta: {
    consentTimestamp?: string;
    policyVersion?: string;
    ipHash?: string;
    userAgent?: string;
    durationMs?: number;
    retentionUntil?: string | null;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    referrer?: string;
    deviceType?: 'mobile' | 'tablet' | 'desktop';
  };
  paymentStatus: 'none' | 'paid' | 'pending' | 'failed' | 'demo';
  respondentEmail?: string | null;
  status?: SubmissionStatus;
  notes?: string;
  receiptCode?: string;
  editToken?: string;
  createdAt: string;
}

export interface PaginatedSubmissionsResponse {
  items: SubmissionRecord[];
  total: number;
  page: number;
  pageSize: number;
  archivedFields: ArchivedFieldRef[];
}

export interface DeliveryLog {
  id: string;
  formId: string;
  submissionId: string;
  connector: 'webhook' | 'google_sheets' | 'stripe' | 'email' | 'bot';
  target: string;
  statusCode: number;
  success: boolean;
  responseBody: string;
  signature?: string | null;
  createdAt: string;
}

export interface OutboxEventRecord {
  id: string;
  formId: string;
  submissionId: string;
  connector: string;
  target: string;
  status: 'pending' | 'processing' | 'done' | 'dlq';
  attempts: number;
  lastError?: string | null;
  nextRetryAt: number;
  createdAt: string;
}

export interface AnalyticsSummary {
  views: number;
  starts: number;
  completions: number;
  completionRate: number;
  avgDurationMs: number;
  stepFunnel: Array<{
    pageId: string;
    pageTitle: string;
    views: number;
    dropOffRate: number;
    skippedByLogic?: boolean;
  }>;
  cardFunnel?: Array<{
    fieldId: string;
    label: string;
    views: number;
    dropOffRate: number;
  }>;
  fieldStats: Array<{
    fieldId: string;
    label: string;
    avgDurationMs: number;
    errorCount: number;
  }>;
  dailyTrend?: Array<{
    date: string;
    views: number;
    completions: number;
  }>;
  sources?: Array<{
    source: string;
    views: number;
    completions: number;
  }>;
  devices?: Array<{
    device: 'mobile' | 'tablet' | 'desktop';
    count: number;
  }>;
  numericStats?: Array<{
    fieldId: string;
    label: string;
    count: number;
    sum: number;
    avg: number;
    min: number;
    max: number;
  }>;
  revenueTotal?: number;
  insights: Array<{
    severity: 'info' | 'warn';
    message: string;
  }>;
}

export interface FormTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  isCustom?: boolean;
  schema: Omit<FormSchema, 'id' | 'createdAt' | 'updatedAt'>;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'owner' | 'editor' | 'viewer';
  workspaceId: string;
  workspaceName: string;
  createdAt: string;
}

export interface FeedbackRecord {
  id: number;
  formId: string | null;
  rating: number;
  comment: string;
  context: Record<string, unknown>;
  createdAt: string;
}

export interface AiSubmissionInsights {
  summary: string;
  highlights: string[];
  themes: Array<{ topic: string; count: number; sentiment: 'positive' | 'neutral' | 'negative' }>;
  anomalies: string[];
  analyzedCount: number;
  generatedAt: string;
  engine: string;
  model?: string;
}
