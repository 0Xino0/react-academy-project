import i18n from '../i18n/index.ts';
import type { AxiosInstance } from 'axios';
import { errorMessage } from './errorMessage.ts';
import type { AvailableClass, AvailableClassesResponse, CancellationPolicy, EnrollmentResponse, PolicyResponse } from '../types/Enrollment.ts';
import type { ClassForStudent } from '../types/classes.ts';
import { withCalendarDisplay } from './calendar.ts';

function success(value: unknown): void {
  if (!value || typeof value !== 'object' || !('status' in value) || value.status !== true) throw new Error(i18n.t('enrollment:theEnrollmentRequestWasNotSuccessful'));
}

function path(term: number, classId: number, registrationId?: number): string {
  if (![term, classId, ...(registrationId === undefined ? [] : [registrationId])].every(id => Number.isInteger(id) && id > 0)) {
    throw new Error(i18n.t('enrollment:enrollmentIdentifiersAreMissingReloadTheClassList'));
  }
  return `/terms/${term}/classes/${classId}/registrations${registrationId === undefined ? '' : '/' + registrationId}`;
}

export function enrollmentError(error: unknown, fallback: string): string {
  return errorMessage(error, fallback);
}

function policy(data: PolicyResponse): PolicyResponse {
  success(data);
  if (typeof data.policy?.cancellation_requires_settlement !== 'boolean') throw new Error(i18n.t('enrollment:invalidCancellationPolicy'));
  return data;
}

export function createRegistrationsApi(client: AxiosInstance) {
  return {
    async getAvailableClasses(): Promise<AvailableClassesResponse> {
      const { data } = await client.get<AvailableClassesResponse>('/courses/active');
      success(data);
      if (!Array.isArray(data.data) || !data.data.every(row => Number.isInteger(row.id) && Number.isInteger(row.term_id)
        && typeof row.can_register === 'boolean' && Array.isArray(row.schedules))) throw new Error(i18n.t('enrollment:invalidAvailableClassList'));
      return withCalendarDisplay(data);
    },
    async enrollInClass(row: AvailableClass): Promise<EnrollmentResponse> {
      const { data } = await client.post<EnrollmentResponse>(path(row.term_id, row.id));
      success(data);
      if (!data.registration?.id) throw new Error(i18n.t('enrollment:enrollmentWasNotConfirmed'));
      return withCalendarDisplay(data);
    },
    async cancelRegistration(row: ClassForStudent): Promise<EnrollmentResponse> {
      const enrollment = row.registrations[0];
      if (!enrollment || enrollment.class_id !== row.id) throw new Error(i18n.t('enrollment:enrollmentInformationIsMissing'));
      const { data } = await client.delete<EnrollmentResponse>(path(row.term_id, row.id, enrollment.id));
      success(data);
      if (!data.registration?.cancelled_at) throw new Error(i18n.t('enrollment:cancellationWasNotConfirmed'));
      return withCalendarDisplay(data);
    },
    async getCancellationPolicy(): Promise<PolicyResponse> {
      return policy((await client.get<PolicyResponse>('/registration-policy')).data);
    },
    async updateCancellationPolicy(payload: CancellationPolicy): Promise<PolicyResponse> {
      return policy((await client.put<PolicyResponse>('/registration-policy', payload)).data);
    },
  };
}
