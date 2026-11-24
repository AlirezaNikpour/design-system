export type ComponentLayer = 'ui' | 'blocks' | 'sections';

export type PropControlType = 'text' | 'boolean' | 'select' | 'number' | 'color';

export interface StoryControl {
  name: string;
  label: string;
  type: PropControlType;
  description: string;
  options?: readonly string[];
  min?: number;
  max?: number;
}

export interface StoryVariant {
  id: string;
  label: string;
  description?: string;
  props: Record<string, unknown>;
  slotHtml?: string;
}

export interface ExpectedTabStop {
  selector: string;
  role: string;
  description: string;
}

export interface ManualPropDoc {
  name: string;
  type: string;
  required: boolean;
  defaultValue: string;
  description: string;
}

export interface ComponentStory {
  name: string;
  slug: string;
  layer: ComponentLayer;
  summary: string;
  status: 'stable' | 'beta';
  sourcePath: string;
  defaultProps: Record<string, unknown>;
  defaultSlotHtml?: string;
  controls: readonly StoryControl[];
  variants: readonly StoryVariant[];
  usageExamples: ReadonlyArray<{ title: string; code: string }>;
  expectedTabOrder: readonly ExpectedTabStop[];
  a11yNotes: readonly string[];
  manualPropsDocs?: readonly ManualPropDoc[];
}
