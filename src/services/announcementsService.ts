import {
    addDoc,
    collection,
    deleteDoc,
    doc,
    getDocs,
    orderBy,
    query,
    Timestamp
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { Announcement } from '../types/announcement.types';

export const announcementsService = {
    // Get all announcements (ordered newest first)
    getAllAnnouncements: async (): Promise<Announcement[]> => {
        try {
            const ref = collection(db, 'announcements');
            const q = query(ref, orderBy('createdAt', 'desc'));
            const snapshot = await getDocs(q);

            const announcements: Announcement[] = [];
            snapshot.forEach((docSnap) => {
                const data = docSnap.data();
                announcements.push({
                    id: docSnap.id,
                    title: data.title,
                    description: data.description,
                    type: data.type,
                    date: data.date?.toDate(),
                    time: data.time || null,
                    createdBy: data.createdBy,
                    createdAt: data.createdAt?.toDate(),
                    imageUrl: data.imageUrl || null,
                });
            });

            return announcements;
        } catch (error) {
            console.error('Error fetching announcements:', error);
            throw error;
        }
    },

    // Add a new announcement
    addAnnouncement: async (data: Partial<Announcement>): Promise<Announcement> => {
        try {
            const ref = collection(db, 'announcements');
            const newDoc = {
                title: data.title,
                description: data.description,
                type: data.type || 'announcement',                        // 'announcement' | 'event'
                date: data.date ? Timestamp.fromDate(new Date(data.date)) : Timestamp.now(),
                time: data.time || null,                // optional, for events
                createdBy: data.createdBy,
                createdAt: Timestamp.now(),
                imageUrl: data.imageUrl || null,        // optional
            };
            const docRef = await addDoc(ref, newDoc);
            return {
                id: docRef.id,
                title: newDoc.title as string,
                description: newDoc.description as string,
                type: newDoc.type as 'announcement' | 'event',
                date: newDoc.date.toDate(),
                time: newDoc.time || undefined,
                createdBy: newDoc.createdBy as string,
                createdAt: newDoc.createdAt.toDate(),
                imageUrl: newDoc.imageUrl || undefined,
            };
        } catch (error) {
            console.error('Error adding announcement:', error);
            throw error;
        }
    },

    // Delete an announcement
    deleteAnnouncement: async (id: string): Promise<void> => {
        try {
            await deleteDoc(doc(db, 'announcements', id));
        } catch (error) {
            console.error('Error deleting announcement:', error);
            throw error;
        }
    },
};
