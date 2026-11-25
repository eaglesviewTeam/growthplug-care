/** What the escalation rule form holds while it is being edited. */
export interface EscalationRuleFormState {
  name: string;
  trigger: string;
  afterDays: string;
  notifyHomeManager: boolean;
  notifyRegionalManager: boolean;
  notifyUserIds: string[];
  isActive: boolean;
}
