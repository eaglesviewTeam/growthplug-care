import { CARE_RESTRICTED_NOTICE } from '../../constants/care';

/** Said on every page that shows health information, so nobody is surprised that opening it is logged. */
export function CareBanner() {
  return (
    <div className="alert b" role="note">
      <span><strong>{CARE_RESTRICTED_NOTICE}</strong> Only open records you need for the person you are caring for.</span>
    </div>
  );
}
