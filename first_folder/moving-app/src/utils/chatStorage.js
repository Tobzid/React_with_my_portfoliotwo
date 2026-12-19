const ACTIVE_CHAT_KEY = 'moves2make_active_chat';
const HISTORY_CHAT_KEY = 'moves2make_chat_history';

export function getSavedActiveChat() {
  try {
    const raw = localStorage.getItem(ACTIVE_CHAT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getChatHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_CHAT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveActiveChatSession(session) {
  if (!session?.sessionId) return getChatHistory();

  try {
    const cleanSession = {
      sessionId: session.sessionId,
      customerName: session.customerName || 'Customer',
      updatedAt: Date.now(),
    };
    localStorage.setItem(ACTIVE_CHAT_KEY, JSON.stringify(cleanSession));

    const currentHistory = getChatHistory().filter(
      (item) => item.sessionId !== cleanSession.sessionId
    );
    const nextHistory = [cleanSession, ...currentHistory].slice(0, 3);
    localStorage.setItem(HISTORY_CHAT_KEY, JSON.stringify(nextHistory));
    return nextHistory;
  } catch (err) {
    console.error('Could not save chat session:', err);
    return getChatHistory();
  }
}

export function clearActiveChatSession() {
  try {
    localStorage.removeItem(ACTIVE_CHAT_KEY);
  } catch (err) {
    console.error('Could not clear active chat session:', err);
  }
}