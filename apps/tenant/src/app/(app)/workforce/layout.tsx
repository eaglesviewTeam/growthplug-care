import { WorkforceTabs } from '../../../components/workforce/WorkforceTabs';

export default function WorkforceLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <WorkforceTabs />
      {children}
    </>
  );
}
