import type { Metadata } from 'next';
import { CareLandingPage } from '../components/landing/CareLandingPage';

export const metadata: Metadata = {
  title: 'GrowthPlug Care | Confidence in care. Clarity in compliance.',
  description: 'A connected place for care groups to manage standards, reviews, evidence and actions.',
};

export default function Home() {
  return <CareLandingPage />;
}
