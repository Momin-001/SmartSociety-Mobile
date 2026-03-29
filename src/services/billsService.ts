import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDocs,
    orderBy,
    query,
    where,
    Timestamp,
    updateDoc
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { Bill } from '../types/bill.types';

export const billsService = {
    // Get all bills
    getAllBills: async (): Promise<Bill[]> => {
        try {
            const billsRef = collection(db, 'bills');
            const q = query(billsRef, orderBy('createdAt', 'desc'));
            const querySnapshot = await getDocs(q);

            const bills: any[] = [];
            querySnapshot.forEach((document) => {
                bills.push({
                    id: document.id,
                    ...document.data(),
                    createdAt: document.data().createdAt?.toDate(),
                    dueDate: document.data().dueDate?.toDate(),
                    paidAt: document.data().paidAt?.toDate?.(),
                });
            });

            return bills as Bill[];
        } catch (error) {
            console.error('Error fetching bills:', error);
            throw error;
        }
    },

    // Get bills for a specific resident
    getUserBills: async (userId: string): Promise<Bill[]> => {
        try {
            const billsRef = collection(db, 'bills');
            const q = query(billsRef, where('userId', '==', userId), orderBy('createdAt', 'desc'));
            const querySnapshot = await getDocs(q);

            const bills: Bill[] = [];
            querySnapshot.forEach((document) => {
                bills.push({
                    id: document.id,
                    ...(document.data() as Omit<Bill, 'id' | 'createdAt' | 'dueDate' | 'paidAt'>),
                    createdAt: document.data().createdAt?.toDate(),
                    dueDate: document.data().dueDate?.toDate(),
                    paidAt: document.data().paidAt?.toDate?.(),
                });
            });

            return bills;
        } catch (error) {
            console.error('Error fetching resident bills:', error);
            throw error;
        }
    },

    getLatePaymentRisk: (bills: Bill[]): 'high' | 'medium' | 'low' => {
        const completedMonths = bills
            .filter((bill) => bill.status === 'paid' || bill.status === 'overdue')
            .slice(0, 6);

        if (completedMonths.length === 0) return 'low';

        const delayedCount = completedMonths.filter((bill) => bill.status === 'overdue').length;
        const delayedRatio = delayedCount / completedMonths.length;

        if (delayedRatio > 0.5) return 'high';
        if (delayedRatio > 0.25) return 'medium';
        return 'low';
    },

    // Add new bill
    addBill: async (billData: Partial<Bill>) => {
        try {
            const billsRef = collection(db, 'bills');
            const newBill = {
                ...billData,
                createdAt: Timestamp.now(),
                dueDate: billData.dueDate ? Timestamp.fromDate(new Date(billData.dueDate)) : null,
                status: billData.status || 'pending',
            };
            const docRef = await addDoc(billsRef, newBill);
            return { id: docRef.id, ...newBill };
        } catch (error) {
            console.error('Error adding bill:', error);
            throw error;
        }
    },

    // Delete bill
    deleteBill: async (id: string) => {
        try {
            await deleteDoc(doc(db, 'bills', id));
        } catch (error) {
            console.error('Error deleting bill:', error);
            throw error;
        }
    },

    // Update bill status
    updateBillStatus: async (id: string, status: string) => {
        try {
            const billRef = doc(db, 'bills', id);
            await updateDoc(billRef, {
                status: status,
                paidAt: status === 'paid' ? Timestamp.now() : null
            });
        } catch (error) {
            console.error('Error updating bill status:', error);
            throw error;
        }
    }
};
