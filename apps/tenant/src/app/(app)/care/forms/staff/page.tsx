'use client';

import { AssignedForms } from '../../../../../components/care/forms/AssignedForms';
import { MyStaffForms } from '../../../../../components/care/forms/MyStaffForms';

export default function StaffFormsPage() {
  return (
    <>
      <MyStaffForms />
      <AssignedForms audience="STAFF" />
    </>
  );
}
