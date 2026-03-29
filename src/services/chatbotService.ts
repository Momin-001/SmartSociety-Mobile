import { Bill } from '../types/bill.types';
import { resolveBackendBaseUrl } from '../config/backend';
import { Complaint } from '../types/complaint.types';
import { billsService } from './billsService';
import { getUserComplaints } from './complaint.service';
import { faqService } from './faqService';

const RAW_BACKEND_BASE_URL = process.env.EXPO_PUBLIC_BACKEND_BASE_URL;

// ─── Keyword Detection ───────────────────────────────

const BILL_KEYWORDS = ['bill', 'bills', 'due', 'payment', 'pay', 'amount', 'fee', 'charge', 'charges', 'pending bill', 'overdue'];
const COMPLAINT_KEYWORDS = ['complaint', 'complaints', 'issue', 'issues', 'problem', 'problems', 'status', 'resolve', 'resolved'];
const PROFILE_KEYWORDS = ['flat', 'house', 'house number', 'flat number', 'my name', 'my email', 'my phone', 'profile', 'my details'];

function containsAny(text: string, keywords: string[]): boolean {
    const lower = text.toLowerCase();
    return keywords.some(kw => lower.includes(kw));
}

// ─── Date helper ─────────────────────────────────────

function formatDate(date: any): string {
    if (!date) return 'N/A';
    let d = date;
    if (typeof date?.toDate === 'function') d = date.toDate();
    else if (typeof date === 'string' || typeof date === 'number') d = new Date(date);
    if (!(d instanceof Date) || isNaN(d.getTime())) return 'N/A';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// ─── Personal Query Handlers ─────────────────────────

async function handleBillQuery(userId: string): Promise<string> {
    try {
        const userBills = await billsService.getUserBills(userId);
        const pending = userBills.filter((b: Bill) => b.status !== 'paid');

        if (pending.length === 0) {
            return '✅ Great news! You have no pending bills. All your bills are paid up!';
        }

        let reply = `📋 You have **${pending.length}** pending bill(s):\n\n`;
        pending.forEach((bill: Bill, i: number) => {
            reply += `${i + 1}. **${bill.type.replace('_', ' ').toUpperCase()}** — $${bill.amount.toFixed(2)}\n`;
            reply += `   Due: ${formatDate(bill.dueDate)} | Status: ${bill.status.toUpperCase()}\n\n`;
        });

        const total = pending.reduce((sum: number, b: Bill) => sum + b.amount, 0);
        reply += `💰 **Total outstanding: $${total.toFixed(2)}**\n\nYou can pay your bills from the Bills tab!`;
        return reply;
    } catch (error) {
        console.error('Error fetching bills for chatbot:', error);
        return "Sorry, I couldn't fetch your bill information right now. Please try again later or check the Bills tab.";
    }
}

async function handleComplaintQuery(userId: string): Promise<string> {
    try {
        const complaints = await getUserComplaints(userId);

        if (complaints.length === 0) {
            return "📭 You haven't filed any complaints. If you have an issue, you can file one from the Complaints tab!";
        }

        const active = complaints.filter((c: Complaint) => c.status === 'pending' || c.status === 'in_progress');
        const resolved = complaints.filter((c: Complaint) => c.status === 'resolved');

        let reply = `📝 Here's a summary of your complaints:\n\n`;
        reply += `• **Active:** ${active.length}\n`;
        reply += `• **Resolved:** ${resolved.length}\n\n`;

        if (active.length > 0) {
            reply += `**Active complaints:**\n`;
            active.forEach((c: Complaint, i: number) => {
                reply += `${i + 1}. "${c.title}" — ${c.status.toUpperCase()} (Filed: ${formatDate(c.createdAt)})\n`;
            });
        }

        return reply;
    } catch (error) {
        console.error('Error fetching complaints for chatbot:', error);
        return "Sorry, I couldn't fetch your complaint information right now. Please check the Complaints tab.";
    }
}

function handleProfileQuery(user: any): string {
    if (!user) return "Sorry, I couldn't find your profile information. Please make sure you're logged in.";

    return `👤 **Your Profile:**\n\n` +
        `• **Name:** ${user.fullName || 'N/A'}\n` +
        `• **House Number:** ${user.houseNumber || 'N/A'}\n` +
        `• **Email:** ${user.email || 'N/A'}\n` +
        `• **Phone:** ${user.phone || 'N/A'}\n`;
}

// ─── AI Fallback (Google Gemini) ─────────────────────

async function askGeminiAI(userMessage: string): Promise<string> {
    try {
        const backendBaseUrl = resolveBackendBaseUrl(RAW_BACKEND_BASE_URL || '');
        if (!backendBaseUrl) {
            return "I can help with bills, complaints, and profile details. AI fallback needs EXPO_PUBLIC_BACKEND_BASE_URL configured.";
        }

        const candidatePaths = ['/chatbot/fallback', '/api/chatbot/fallback'];
        const errors: string[] = [];

        for (const path of candidatePaths) {
            const url = `${backendBaseUrl}${path}`;
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 45000);

            let response: Response;
            try {
                response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ message: userMessage }),
                    signal: controller.signal,
                });
            } catch (fetchErr: any) {
                clearTimeout(timeout);
                if (fetchErr?.name === 'AbortError') {
                    errors.push(`Timeout @ ${path}`);
                    continue;
                }
                throw fetchErr;
            }
            clearTimeout(timeout);

            const rawBody = await response.text();
            let data: any = null;
            try {
                data = rawBody ? JSON.parse(rawBody) : null;
            } catch {
                data = null;
            }

            if (response.ok) {
                // Support multiple backend response formats.
                const reply = data?.reply || data?.message || data?.text;
                if (reply) return reply;
                if (!rawBody.trim().startsWith('<') && rawBody.trim().length > 0) return rawBody;
            }

            const bodyPreview = rawBody.replace(/\s+/g, ' ').trim().slice(0, 120);
            errors.push(`${response.status} ${response.statusText} @ ${path} :: ${bodyPreview}`);
        }

        console.error('Chatbot fallback invalid response(s):', errors);
        return "I couldn't reach the AI fallback endpoint. Please verify your backend route returns JSON at /chatbot/fallback.";
    } catch (error) {
        console.error('Chatbot fallback API error:', error, {
            configuredBaseUrl: RAW_BACKEND_BASE_URL,
            resolvedBaseUrl: resolveBackendBaseUrl(RAW_BACKEND_BASE_URL || ''),
        });
        return "🤖 I'm having trouble connecting to the AI service. Please try again later.";
    }
}

// ─── Main Orchestrator ───────────────────────────────

export const chatbotService = {
    getResponse: async (
        userMessage: string,
        userId: string,
        user: any,
    ): Promise<string> => {
        const trimmed = userMessage.trim();
        if (!trimmed) return "Please type a message!";

        // Tier 1: FAQ match
        const faqMatch = await faqService.findMatchingFAQ(trimmed);
        if (faqMatch) {
            return `📖 ${faqMatch.answer}`;
        }

        // Tier 2: Personal queries
        if (containsAny(trimmed, BILL_KEYWORDS)) {
            return await handleBillQuery(userId);
        }

        if (containsAny(trimmed, COMPLAINT_KEYWORDS)) {
            return await handleComplaintQuery(userId);
        }

        if (containsAny(trimmed, PROFILE_KEYWORDS)) {
            return handleProfileQuery(user);
        }

        // Tier 3: AI Fallback
        return await askGeminiAI(trimmed);
    },

    getSuggestions: (): string[] => [
        "What are my pending bills?",
        "Show my complaints",
        "What are the society rules?",
        "Swimming pool timings?",
        "My profile details",
    ],
};
