import type { CreateComplaintDto, UpdateComplaintDto } from '../dto/complaint.dto';

const text = (value: string | undefined) => (value === undefined ? undefined : value.trim() || null);

/** The fields the feedback form adds to a complaint, ready to store. Undefined leaves a field as it was. */
export function feedbackFields(dto: CreateComplaintDto | UpdateComplaintDto) {
  return {
    providerType: dto.providerType,
    channel: dto.channel,
    receivedById: dto.receivedById,
    residentId: dto.residentId,
    severity: dto.severity as never,
    relatedIncidentId: dto.relatedIncidentId,
    investigationRequired: dto.investigationRequired,
    dutyOfCandour: dto.dutyOfCandour,
    notifiable: dto.notifiable,
    actionsAlreadyTaken: text(dto.actionsAlreadyTaken),
    acknowledgementMethod: dto.acknowledgementMethod,
    ...('resolvedState' in dto ? { resolvedState: dto.resolvedState, lessonsLearned: text(dto.lessonsLearned) } : {}),
  };
}
