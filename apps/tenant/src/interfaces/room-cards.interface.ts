import type { RoomView } from '@growthplug-care/shared-types';

export interface RoomCardsProps {
  rows: RoomView[];
  loading: boolean;
  canManage: boolean;
  onEdit: (room: RoomView) => void;
}
