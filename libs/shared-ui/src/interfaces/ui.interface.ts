import type { ProductGuide, ProductGuideBlock, ProductGuideImageView, ProductGuideMedia, ProductGuideSectionTextView } from '@growthplug-care/shared-types';
import type { CSSProperties, ReactNode } from 'react';

export type Tone = 'g' | 'a' | 'r' | 'b' | 'n';

export interface StatusBadgeProps {
  tone: Tone;
  children: ReactNode;
}

export interface KpiCardProps {
  label: string;
  value: ReactNode;
  detail?: string;
  tone?: Exclude<Tone, 'n'>;
  href?: string;
  onClick?: () => void;
}

export interface FieldShellProps {
  label: string;
  hint?: string;
  error?: string;
  htmlFor: string;
  children: ReactNode;
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'email' | 'password' | 'date' | 'datetime-local' | 'number' | 'tel';
  hint?: string;
  error?: string;
  required?: boolean;
  placeholder?: string;
  autoComplete?: string;
  maxLength?: number;
  disabled?: boolean;
  /** Typing suggestions; the person can still enter anything else. */
  suggestions?: string[];
}

export interface SelectFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
}

export interface TextAreaFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  required?: boolean;
  maxLength?: number;
  rows?: number;
  /** Leave out the help the app adds to writing boxes, for boxes where it makes no sense. */
  noAssist?: boolean;
}

export interface CheckboxFieldProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export interface SideSliderProps {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

export interface ModalDialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Buttons along the bottom, usually Cancel and the main action. */
  footer?: ReactNode;
  /** A wide popup for long forms; the default suits a short one. */
  wide?: boolean;
}

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export interface TableColumn<Row> {
  key: string;
  header: string;
  render: (row: Row) => ReactNode;
}

export interface DataTableProps<Row> {
  columns: TableColumn<Row>[];
  rows: Row[];
  loading?: boolean;
  rowKey: (row: Row) => string;
  onRowClick?: (row: Row) => void;
  emptyTitle?: string;
  emptyHint?: string;
  /** Hides the list/card switch for a table that only makes sense as a list. */
  hideViewToggle?: boolean;
}

export interface PaginatorProps {
  page: number;
  totalPages: number;
  totalItems: number;
  limit?: number;
  onPageChange: (page: number) => void;
}

export interface ToolbarFilter {
  key: string;
  label: string;
  options: SelectOption[];
}

export interface ListToolbarProps {
  values: Record<string, string>;
  onChange: (values: Record<string, string>) => void;
  searchPlaceholder?: string;
  filters?: ToolbarFilter[];
  children?: ReactNode;
}

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export interface ScoreRingProps {
  score: number;
  label?: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  kind: 'info' | 'error';
}

export interface BrandLogoProps {
  /** "lockup" is symbol, GrowthPlug Care and tagline; "symbol" is the circuit G alone. */
  variant?: 'lockup' | 'symbol';
  /** "auto" switches to the white version in the dark theme. */
  tone?: 'auto' | 'colour' | 'white';
  width: number;
  className?: string;
}

export interface ChoiceOption {
  value: string;
  label: string;
  /** Small extra detail shown after the label, such as a domain. */
  hint?: string;
}

export interface MultiSelectFieldProps {
  label: string;
  options: ChoiceOption[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
}

export interface RadioGroupFieldProps {
  label: string;
  options: ChoiceOption[];
  value: string;
  onChange: (value: string) => void;
  hint?: string;
}

export interface SelectMenuProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  id?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  /** When set, the list starts with an empty choice that shows this text. */
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** The old `<select>` shape: `<option>` children and an onChange that reads `event.target.value`. */
export interface SelectProps extends Omit<SelectMenuProps, 'options' | 'onChange' | 'placeholder'> {
  onChange?: (event: { target: { value: string } }) => void;
  children?: ReactNode;
}

/** What a platform admin can change in the guide. The app supplies these, so the viewer never talks to the API itself. */
export interface ProductGuideEditorActions {
  addImage: (guideKey: string, sectionId: string, file: File) => Promise<ProductGuideImageView>;
  updateImage: (id: string, change: { caption?: string; sortOrder?: number }) => Promise<ProductGuideImageView>;
  removeImage: (id: string) => Promise<void>;
  saveSection: (guideKey: string, sectionId: string, text: { title: string; summary: string; blocks: ProductGuideBlock[] }) => Promise<ProductGuideSectionTextView>;
  /** Drops the edit so the section shows its built-in wording again. */
  resetSection: (guideKey: string, sectionId: string) => Promise<void>;
}

export interface ProductGuideViewerProps {
  /** The guides this person may open, in the order to list them. One guide hides the guide switcher. */
  guides: ProductGuide[];
  /** Shown above the guide name, for example "GrowthPlug Care". */
  title?: string;
  /** Screenshots and edited wording added on top of the built-in guides. */
  media?: ProductGuideMedia;
  /** Fetches a screenshot. It is a call with the person's token, so an image address alone would not work. */
  loadImage?: (id: string) => Promise<Blob>;
  /** Present only for platform admins; it turns on the Edit button. */
  editor?: ProductGuideEditorActions;
}
