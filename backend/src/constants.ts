export const ROLES = ['DONOR', 'PATIENT', 'HOSPITAL', 'BLOOD_BANK', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const COMPONENTS = ['WHOLE_BLOOD', 'RBC', 'PLASMA', 'PLATELETS'] as const;
export type Component = (typeof COMPONENTS)[number];

export const URGENCIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type Urgency = (typeof URGENCIES)[number];

export const REQUEST_STATUSES = ['OPEN', 'MATCHED', 'FULFILLED', 'CANCELLED', 'EXPIRED'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const RESPONSE_STATUSES = ['PENDING', 'ACCEPTED', 'REJECTED', 'COMPLETED'] as const;
export const APPOINTMENT_STATUSES = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'REJECTED'] as const;
