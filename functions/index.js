const admin = require('firebase-admin');
const { onDocumentCreated } = require('firebase-functions/v2/firestore');

admin.initializeApp();
const db = admin.firestore();

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

async function sendExpoPush(messages) {
  if (!messages.length) return;
  const chunkSize = 100;
  for (let i = 0; i < messages.length; i += chunkSize) {
    const chunk = messages.slice(i, i + chunkSize);
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(chunk),
    });
    if (!res.ok) {
      const text = await res.text();
      console.error('Expo push failed:', res.status, text);
    }
  }
}

exports.onBillCreatedPush = onDocumentCreated('bills/{billId}', async (event) => {
  const data = event.data?.data();
  if (!data) return;

  const userId = data.userId;
  if (!userId) return;

  const userDoc = await db.collection('users').doc(userId).get();
  if (!userDoc.exists) return;

  const token = userDoc.get('expoPushToken');
  if (!token || !String(token).startsWith('ExponentPushToken')) return;

  const amount = typeof data.amount === 'number' ? `RM ${data.amount.toFixed(2)}` : 'a new amount';
  await sendExpoPush([
    {
      to: token,
      sound: 'default',
      title: 'New Bill Added',
      body: `A new bill of ${amount} is available.`,
      data: { route: '/(tabs)/bills' },
    },
  ]);
});

exports.onAnnouncementCreatedPush = onDocumentCreated('announcements/{announcementId}', async (event) => {
  const data = event.data?.data();
  if (!data) return;

  const isEvent = data.type === 'event';
  const title = isEvent ? 'New Event Posted' : 'New Announcement';
  const body = data.title || (isEvent ? 'A new event has been posted.' : 'A new announcement has been posted.');

  const usersSnap = await db.collection('users').get();
  const messages = [];

  usersSnap.forEach((doc) => {
    const token = doc.get('expoPushToken');
    if (!token || !String(token).startsWith('ExponentPushToken')) return;
    messages.push({
      to: token,
      sound: 'default',
      title,
      body,
      data: { route: '/(tabs)/announcements' },
    });
  });

  await sendExpoPush(messages);
});
