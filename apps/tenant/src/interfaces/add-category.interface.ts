export interface AddCategoryDialogProps {
  open: boolean;
  onClose: () => void;
  /** Saves the new name. Throwing keeps the popup open and shows the message. */
  onSave: (name: string) => Promise<void>;
  title?: string;
  fieldLabel?: string;
  placeholder?: string;
  maxLength?: number;
}
