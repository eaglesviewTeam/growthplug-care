import { FileDown, Flag, Lock, Paperclip, PenLine, Star, UsersRound } from 'lucide-react';
import type { LandingIcon as LandingIconName } from '../../interfaces/landing.interface';

const ICONS = { star: Star, paperclip: Paperclip, pen: PenLine, flag: Flag, file: FileDown, users: UsersRound, lock: Lock } as const;

export function LandingIcon({ name }: { name: LandingIconName }) {
  const Icon = ICONS[name];
  return <Icon aria-hidden="true" />;
}
