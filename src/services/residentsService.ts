import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { User } from '../types/user.types';

type EditableResidentFields = Pick<
  User,
  'fullName' | 'phone' | 'houseNumber' | 'flatNumber' | 'block' | 'floor' | 'maintenanceInfo'
>;

export const residentsService = {
  getAllResidents: async (): Promise<User[]> => {
    const usersRef = collection(db, 'users');
    const q = query(usersRef, where('role', '==', 'resident'), orderBy('fullName', 'asc'));
    const snapshot = await getDocs(q);

    return snapshot.docs.map((docSnap) => {
      const data = docSnap.data() as Partial<User>;
      return {
        uid: data.uid || docSnap.id,
        email: data.email || '',
        fullName: data.fullName || '',
        phone: data.phone || '',
        houseNumber: data.houseNumber || '',
        flatNumber: data.flatNumber || '',
        block: data.block || '',
        floor: data.floor || '',
        maintenanceInfo: data.maintenanceInfo || '',
        cnic: data.cnic || '',
        isActive: data.isActive ?? false,
        isApproved: data.isApproved ?? false,
        role: (data.role as User['role']) || 'resident',
        createdAt: data.createdAt as Date,
        updatedAt: data.updatedAt as Date,
        fcmToken: data.fcmToken,
      };
    });
  },

  getResidentByUid: async (uid: string): Promise<User | null> => {
    const residentDoc = await getDoc(doc(db, 'users', uid));
    if (!residentDoc.exists()) return null;
    const data = residentDoc.data() as User;
    return { ...data, uid: data.uid || uid };
  },

  updateResidentProfile: async (uid: string, payload: Partial<EditableResidentFields>) => {
    await updateDoc(doc(db, 'users', uid), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  },
};
