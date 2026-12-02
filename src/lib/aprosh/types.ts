export type Category = 'text' | 'image' | 'audio' | 'video';
export type MethodStatus = 'stable' | 'experimental' | 'planned';

export interface OptionField {
  key: string;
  label: string;
  type: 'number' | 'select' | 'checkbox';
  min?: number;
  max?: number;
  step?: number;
  options?: { value: string; label: string }[];
  help?: string;
}

export interface MethodMeta {
  id: string;
  methodId: number;
  category: Category;
  status: MethodStatus;
  name: string;
  shortName: string;
  summary: string;
  principle: string;
  inputFormats: string;
  outputFormats: string;
  capacityHint: string;
  limitations: string[];
  options: OptionField[];
  available: boolean;
  visualization: boolean;
}

export interface CapacityInfo {
  bits: number;
  bytes: number;
  units: number;
  unitLabel: string;
  note?: string;
}

export interface ValidationResult {
  ok: boolean;
  message: string;
  warnings: string[];
}

export interface EncodeInput {
  container: string;
  secret: string;
  password?: string;
  options: Record<string, unknown>;
}

export interface EncodeSuccess {
  ok: true;
  methodId: string;
  container: string;
  mime: string;
  fileName: string;
  bitsUsed: number;
  payloadBytes: number;
  encrypted: boolean;
  notes: string[];
}

export interface EncodeFailure {
  ok: false;
  code: string;
  message: string;
}

export type EncodeResult = EncodeSuccess | EncodeFailure;

export interface DecodeSuccess {
  ok: true;
  methodId: string;
  message: string;
  payloadBytes: number;
  encrypted: boolean;
  crc: string;
  headerBits: number;
  notes: string[];
}

export interface DecodeFailure {
  ok: false;
  code: string;
  message: string;
  notes: string[];
}

export type DecodeResult = DecodeSuccess | DecodeFailure;

export interface VizSegment {
  text: string;
  bit?: 0 | 1;
  gap?: number;
  kind?: 'plain' | 'gap' | 'hidden' | 'replaced' | 'indent' | 'space';
  title?: string;
}

export interface Visualization {
  kind: 'text' | 'image' | 'audio';
  segments: VizSegment[];
  a0?: number;
  a1?: number;
  legend: { bit: 0 | 1; label: string }[];
  stats: { label: string; value: string }[];
  notes: string[];
}

export interface TextMethod {
  meta: MethodMeta;
  defaults: Record<string, unknown>;
  estimateCapacity(container: string, options: Record<string, unknown>): CapacityInfo;
  validate(container: string, options: Record<string, unknown>): ValidationResult;
  encode(input: EncodeInput): Promise<EncodeResult>;
  decode(input: {
    container: string;
    password?: string;
    options?: Record<string, unknown>;
  }): Promise<DecodeResult>;
  visualize(container: string, options: Record<string, unknown>): Visualization | null;
  readBits(container: string, options: Record<string, unknown>): number[] | null;
}

export const EMPTY_CAPACITY: CapacityInfo = {
  bits: 0,
  bytes: 0,
  units: 0,
  unitLabel: 'носителей',
};
