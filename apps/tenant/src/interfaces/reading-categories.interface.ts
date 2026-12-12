import type { ReadingCategoryView } from '@growthplug-care/shared-types';

export interface ReadingCategoryPanelProps {
  category?: ReadingCategoryView;
  careHomeId: string;
  onClose: () => void;
  onSaved: () => void;
}
