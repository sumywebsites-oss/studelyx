import { dateKey } from './academicYear'
import { profileAge } from './profile'

/** Product rule, not age verification or a legal-consent threshold. Leap-day cutoff follows profileAge. */
export function parentalAgePolicy(birthDate?: string | null, now = new Date()) {
  const age = profileAge(birthDate ?? undefined, now)
  if (age === undefined) return { expired: false, expiresOn: undefined, age: undefined }
  const [year, month, day] = birthDate!.split('-').map(Number)
  return { expired: age >= 13, expiresOn: dateKey(new Date(year + 13, month - 1, day)), age }
}
