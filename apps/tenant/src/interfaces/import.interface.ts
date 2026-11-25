import type { ImportBatchDetail } from '@growthplug-care/shared-types';

/** What each step of the import page needs: the batch and a way to hand back the changed batch. */
export interface ImportStepProps {
  batch: ImportBatchDetail;
  onChanged: (batch: ImportBatchDetail) => void;
}
