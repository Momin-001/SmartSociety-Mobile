export interface User {
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  houseNumber: string;
  flatNumber?: string;
  block?: string;
  floor?: string;
  maintenanceInfo?: string;
  cnic: string;
  isActive: boolean;
  isApproved: boolean;
  role: 'resident' | 'admin';
  createdAt: Date;
  updatedAt: Date;
  fcmToken?: string;
}