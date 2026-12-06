import type { ComponentType } from 'react';
import type { FieldType, FormField, ThemeConfig } from '../shared/schema.ts';

export interface RendererPluginProps {
  field: FormField;
  value: unknown;
  computedValue?: string | number;
  error?: string;
  required: boolean;
  theme: ThemeConfig;
  showKeyHints?: boolean;
  formId?: string;
  previewMode?: boolean;
  optionCounts?: Record<string, number>;
  allValues?: Record<string, unknown>;
  onChange: (value: unknown) => void;
  onBlur?: () => void;
}

export interface FieldPlugin {
  type: FieldType;
  label: string;
  category: 'basic' | 'choice' | 'advanced' | 'payment';
  iconName: string;
  defaultField: () => Omit<FormField, 'id'>;
  RendererView: ComponentType<RendererPluginProps>;
  validate: (value: unknown, field: FormField, required: boolean) => string | null;
  serializeForExport: (value: unknown) => string;
}

class FieldPluginRegistry {
  private plugins = new Map<FieldType, FieldPlugin>();

  register(plugin: FieldPlugin): void {
    this.plugins.set(plugin.type, plugin);
  }

  get(type: FieldType): FieldPlugin | undefined {
    return this.plugins.get(type);
  }

  getAll(): FieldPlugin[] {
    return Array.from(this.plugins.values());
  }
}

export const fieldRegistry = new FieldPluginRegistry();

export function getRadiusClass(radius: ThemeConfig['borderRadius']): string {
  switch (radius) {
    case 'none':
      return 'rounded-none';
    case 'sm':
      return 'rounded';
    case 'md':
      return 'rounded-lg';
    case 'lg':
      return 'rounded-xl';
    case 'full':
      return 'rounded-2xl';
  }
}
