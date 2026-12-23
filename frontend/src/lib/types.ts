export type Role = 'DONOR' | 'PATIENT' | 'HOSPITAL' | 'BLOOD_BANK' | 'ADMIN';
export const ROLES: Role[] = ['DONOR', 'PATIENT', 'HOSPITAL', 'BLOOD_BANK', 'ADMIN'];
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];
export const COMPONENTS = ['WHOLE_BLOOD', 'RBC', 'PLASMA', 'PLATELETS'] as const;
export const URGENCIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export const REQUEST_STATUSES = ['OPEN', 'MATCHED', 'FULFILLED', 'CANCELLED', 'EXPIRED'] as const;

export interface User {
  id: string; name: string; email: string; phone?: string; role: Role;
  bloodGroup?: string; city?: string; organizationName?: string;
  available?: boolean; weightKg?: number; lastDonationDate?: string;
  verified?: boolean; isActive?: boolean; createdAt?: string;
  [k: string]: any;
}
export interface BloodRequest {
  id: string; patientName: string; bloodGroup: string; component: string;
  unitsNeeded: number; urgency: string; status: string; hospitalName?: string;
  city?: string; lat?: number; lng?: number; neededBy?: string; notes?: string;
  createdAt?: string; requesterId?: string; userId?: string; ownerId?: string;
  requester?: any; matches?: any[]; responses?: any[];
  [k: string]: any;
}
export interface Organization { id: string; name: string; type: string; city?: string; address?: string; lat?: number; lng?: number; verified?: boolean; [k: string]: any; }
export interface NotificationItem { id: string; title?: string; message?: string; type?: string; read?: boolean; isRead?: boolean; createdAt?: string; [k: string]: any; }
