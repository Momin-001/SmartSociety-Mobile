import {
    collection,
    getDocs,
    orderBy,
    query,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { FAQ } from '../types/chat.types';

let cachedFAQs: FAQ[] | null = null;

export const faqService = {
    getAllFAQs: async (forceRefresh = false): Promise<FAQ[]> => {
        if (cachedFAQs && !forceRefresh) return cachedFAQs;

        try {
            const ref = collection(db, 'faqs');
            const q = query(ref, orderBy('question', 'asc'));
            const snapshot = await getDocs(q);

            const faqs: FAQ[] = [];
            snapshot.forEach((docSnap) => {
                const data = docSnap.data();
                faqs.push({
                    id: docSnap.id,
                    question: data.question,
                    answer: data.answer,
                    keywords: data.keywords || [],
                    category: data.category || undefined,
                });
            });

            cachedFAQs = faqs;
            return faqs;
        } catch (error) {
            console.error('Error fetching FAQs:', error);
            return [];
        }
    },

    findMatchingFAQ: async (userMessage: string): Promise<FAQ | null> => {
        const faqs = await faqService.getAllFAQs();
        const normalised = userMessage.toLowerCase().trim();

        let bestMatch: FAQ | null = null;
        let bestScore = 0;

        for (const faq of faqs) {
            let score = 0;

            for (const keyword of faq.keywords) {
                if (normalised.includes(keyword.toLowerCase())) {
                    score += 2;
                }
            }

            const questionWords = faq.question.toLowerCase().split(/\s+/);
            for (const word of questionWords) {
                if (word.length > 3 && normalised.includes(word)) {
                    score += 1;
                }
            }

            if (score > bestScore && score >= 2) {
                bestScore = score;
                bestMatch = faq;
            }
        }

        return bestMatch;
    },

    clearCache: () => {
        cachedFAQs = null;
    },
};
