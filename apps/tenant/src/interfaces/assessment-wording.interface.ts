import type { AssessmentWordingView } from '@growthplug-care/shared-types';

export interface AssessmentWordingPanelProps {
  tool: AssessmentWordingView;
  onClose: () => void;
  onSaved: (tools: AssessmentWordingView[]) => void;
}
