export type LandingIcon = 'star' | 'paperclip' | 'pen' | 'flag' | 'file' | 'users' | 'lock';

export interface LandingPhoto {
  src: string;
  alt: string;
}

export interface LandingRole {
  photo: LandingPhoto;
  tag: string;
  title: string;
  points: string[];
}

export interface LandingHome {
  name: string;
  score: number;
  tone: 'good' | 'fair' | 'low';
}

export interface LandingStep {
  title: string;
  text: string;
}

export interface LandingFeature {
  icon: LandingIcon;
  title: string;
  text: string;
}

export interface LandingFaq {
  question: string;
  answer: string;
}
