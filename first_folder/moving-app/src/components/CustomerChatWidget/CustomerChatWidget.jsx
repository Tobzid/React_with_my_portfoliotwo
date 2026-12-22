import React, { useEffect, useRef, useState } from 'react';
import { db } from '../firebase';
import { ref, onValue, push, set, update } from 'firebase/database';
import {
  getSavedActiveChat,
  getChatHistory,
  saveActiveChatSession,
  clearActiveChatSession,
} from '../../utils/chatStorage';
import './CustomerChatWidget.css';

export default function CustomerChatWidget() {
  const initialSaved = getSavedActiveChat();

  const [sessionId, setSessionId] = useState(initialSaved?.sessionId || null);
  const [customerName, setCustomerName] = useState(
    initialSaved?.customerName || ''
  );
  const [nameInput, setNameInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sendError, setSendError] = useState('');
  const [recentChats, setRecentChats] = useState(() => getChatHistory());

  const messagesEndRef = useRef(null);

  // Subscribe to messages for the active session
  useEffect(() => {
    if (!sessionId) {
      setMessages([]);
      return;
    }

    const messagesRef = ref(db, `chats/${sessionId}/messages`);
    const unsubscribe = onValue(
      messagesRef,
      (snapshot) => {
        const data = snapshot.val();
        if (data) {
          const list = Object.entries(data)
            .map(([id, value]) => ({
              id,
              ...value,
            }))
            .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
          setMessages(list);
        } else {
          setMessages([]);
        }
      },
      (err) => {
        console.error('Firebase chat listener error:', err);
        setSendError('Could not load chat messages. Check connection or permissions.');
      }
    );

    return () => unsubscribe();
  }, [sessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sessionId]);

  const handleStartChat = async (e) => {
    e.preventDefault();
    const trimmedName = nameInput.trim();
    if (!trimmedName) return;

    const now = Date.now();
    const newSessionId = `chat_${now}_${Math.random()
      .toString(36)
      .slice(2, 7)}`;

    setSendError('');

    try {
      await set(ref(db, `chats/${newSessionId}/meta`), {
        customerName: trimmedName,
        createdAt: now,
        updatedAt: now,
        lastMessage: 'Started a conversation',
      });

      const updatedHistory = saveActiveChatSession({
        sessionId: newSessionId,
        customerName: trimmedName,
      });

      setSessionId(newSessionId);
      setCustomerName(trimmedName);
      setRecentChats(
        Array.isArray(updatedHistory) ? updatedHistory : getChatHistory()
      );
      setNameInput('');
    } catch (err) {
      console.error('Failed to start chat session:', err);
      setSendError('Could not start chat. Check Firebase connection or rules.');
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const trimmedText = text.trim();
    if (!trimmedText || !sessionId) return;

    const now = Date.now();
    const timeString = new Date(now).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const activeName = customerName || 'Customer';
    const newMsgRef = push(ref(db, `chats/${sessionId}/messages`));

    setSendError('');

    try {
      await set(newMsgRef, {
        sender: 'customer',
        senderName: activeName,
        text: trimmedText,
        timestamp: now,
        time: timeString,
      });

      await update(ref(db, `chats/${sessionId}/meta`), {
        customerName: activeName,
        lastMessage: trimmedText,
        updatedAt: now,
      });

      const updatedHistory = saveActiveChatSession({
        sessionId,
        customerName: activeName,
      });

      setRecentChats(
        Array.isArray(updatedHistory) ? updatedHistory : getChatHistory()
      );
      setText('');
    } catch (err) {
      console.error('Firebase write failed:', err);
      setSendError('Message failed to send. Check connection or permissions.');
    }
  };

  const handleNewPersonChat = () => {
    clearActiveChatSession();
    setSessionId(null);
    setCustomerName('');
    setMessages([]);
    setSendError('');
    setRecentChats(getChatHistory());
  };

  const handleResumeRecent = (item) => {
    if (!item?.sessionId) return;

    const updatedHistory = saveActiveChatSession({
      sessionId: item.sessionId,
      customerName: item.customerName || 'Customer',
    });

    setSessionId(item.sessionId);
    setCustomerName(item.customerName || 'Customer');
    setSendError('');
    setRecentChats(
      Array.isArray(updatedHistory) ? updatedHistory : getChatHistory()
    );
  };

  return (
    <div className="customer-chat-widget">
      {!sessionId ? (
        <div className="chat-start-box">
          <h3>Chat With Our Moving Team</h3>
          {sendError && <p className="chat-error-text">{sendError}</p>}
          <form onSubmit={handleStartChat} className="chat-name-form">
            <label htmlFor="customerNameInput">Your Name</label>
            <input
              id="customerNameInput"
              type="text"
              placeholder="Enter your name"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              required
            />
            <button type="submit">Start Chat</button>
          </form>

          {recentChats.length > 0 && (
            <div className="recent-chats-box">
              <p>Recent chats on this browser:</p>
              <div className="recent-chats-list">
                {recentChats.map((item) => (
                  <button
                    key={item.sessionId}
                    type="button"
                    onClick={() => handleResumeRecent(item)}
                  >
                    Resume as {item.customerName}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="chat-active-box">
          <div className="chat-widget-header">
            <span>Chatting as {customerName}</span>
            <button type="button" onClick={handleNewPersonChat}>
              Start new chat
            </button>
          </div>

          {sendError && <p className="chat-error-text">{sendError}</p>}

          <div className="chat-messages-list">
            {messages.map((msg) => {
              const isCustomer = msg.sender === 'customer';
              return (
                <div
                  key={msg.id}
                  className={isCustomer ? 'msg-customer' : 'msg-admin'}
                >
                  <div className="msg-meta">
                    {msg.senderName || (isCustomer ? customerName : 'Admin')} •{' '}
                    {msg.time || ''}
                  </div>
                  <div className="msg-text">{msg.text}</div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSendMessage} className="chat-input-form">
            <input
              type="text"
              placeholder="Type your message..."
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button type="submit">Send</button>
          </form>
        </div>
      )}
    </div>
  );
}