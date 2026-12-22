import { useState, useEffect, useRef } from 'react';
import { FaComments, FaPaperPlane, FaTimes, FaUserTie } from 'react-icons/fa';
import { db } from '../firebase';
import { ref, push, onValue, update } from 'firebase/database';
import './ChatWidget.css';

function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [isNamedSet, setIsNamedSet] = useState(false);
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);

  // 1. Generate or retrieve unique Session ID and Name from localStorage
  useEffect(() => {
    let existingId = localStorage.getItem('coastal_chat_session');
    if (!existingId) {
      existingId = 'session_' + Math.random().toString(36).slice(2, 11);
      localStorage.setItem('coastal_chat_session', existingId);
    }
    setSessionId(existingId);

    const savedName = localStorage.getItem('coastal_customer_name');
    if (savedName && savedName.trim()) {
      setCustomerName(savedName.trim());
      setIsNamedSet(true);
    }
  }, []);

  // 2. Listen to real-time message stream from Firebase for this session
  useEffect(() => {
    if (!sessionId) return;

    const chatRef = ref(db, `chats/${sessionId}/messages`);
    const unsubscribe = onValue(
      chatRef,
      (snapshot) => {
        const data = snapshot.val();
        if (data) {
          const loadedMessages = Object.keys(data)
            .map((key) => ({
              id: key,
              ...data[key],
            }))
            .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
          setMessages(loadedMessages);
        } else {
          setMessages([
            {
              id: 'welcome',
              sender: 'admin',
              text: 'Hello! 👋 Welcome to Coastal Moving Services. How can we help with your upcoming move today?',
              time: 'Just now',
            },
          ]);
        }
      },
      (err) => {
        console.error('Chat listener error:', err);
        setSendError('Could not load chat messages. Check connection or rules.');
      }
    );

    return () => unsubscribe();
  }, [sessionId]);

  // Auto scroll to bottom
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // Handle saving customer name on first prompt
  const handleNameSubmit = async (e) => {
    e.preventDefault();
    const cleanName = customerName.trim();
    if (!cleanName || !sessionId) return;

    setSendError('');
    localStorage.setItem('coastal_customer_name', cleanName);
    setCustomerName(cleanName);
    setIsNamedSet(true);

    try {
      const metaRef = ref(db, `chats/${sessionId}/meta`);
      await update(metaRef, {
        customerName: cleanName,
        updatedAt: Date.now(),
        status: 'active',
      });
    } catch (err) {
      console.error('Failed to save customer name:', err);
      setSendError('Could not connect to chat. Check connection or rules.');
    }
  };

  // 3. Send User Message to Firebase
  const handleSendMessage = async (e) => {
    e.preventDefault();
    const text = inputValue.trim();
    if (!text || !sessionId || sending) return;

    const cleanName = (
      customerName ||
      localStorage.getItem('coastal_customer_name') ||
      'Visitor'
    ).trim();
    const now = Date.now();
    const timeString = new Date(now).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    setSendError('');
    setSending(true);

    try {
      const chatRef = ref(db, `chats/${sessionId}/messages`);
      const newMsgRef = push(chatRef);
      await update(newMsgRef, {
        sender: 'user',
        senderName: cleanName,
        text,
        timestamp: now,
        time: timeString,
      });

      const metaRef = ref(db, `chats/${sessionId}/meta`);
      await update(metaRef, {
        customerName: cleanName,
        lastMessage: text,
        updatedAt: now,
        status: 'active',
      });

      setInputValue('');
    } catch (err) {
      console.error('Firebase write failed:', err?.code, err?.message, err);
      setSendError('Message failed to send. Check connection or rules.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="chat-widget-wrapper">
      <button
        className={`chat-toggle-btn ${isOpen ? 'active' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Toggle Live Chat"
      >
        {isOpen ? <FaTimes /> : <FaComments />}
        {!isOpen && <span className="online-indicator"></span>}
      </button>

      {isOpen && (
        <div className="chat-window">
          <div className="chat-header">
            <div className="chat-admin-info">
              <div className="chat-avatar-box">
                <FaUserTie />
                <span className="avatar-status"></span>
              </div>
              <div>
                <h4 className="chat-admin-name">Move Dispatch Agent</h4>
                <span className="chat-status-text">
                  Online | Typical reply &lt; 2 min
                </span>
              </div>
            </div>
            <button
              className="chat-close-btn"
              onClick={() => setIsOpen(false)}
            >
              <FaTimes />
            </button>
          </div>

          {!isNamedSet ? (
            <div
              className="chat-body name-prompt-body"
              style={{
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                height: '100%',
              }}
            >
              <p
                style={{
                  marginBottom: '10px',
                  fontSize: '14px',
                  color: '#333',
                }}
              >
                Please enter your name so our moving agents know who they are
                chatting with:
              </p>
              {sendError && (
                <p
                  style={{
                    color: '#b00020',
                    fontSize: '12px',
                    marginBottom: '8px',
                  }}
                >
                  {sendError}
                </p>
              )}
              <form
                onSubmit={handleNameSubmit}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <input
                  type="text"
                  placeholder="Your Full Name..."
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  style={{
                    padding: '10px',
                    borderRadius: '4px',
                    border: '1px solid #ccc',
                  }}
                  required
                />
                <button
                  type="submit"
                  style={{
                    padding: '10px',
                    background: '#007bff',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer',
                  }}
                >
                  Start Chat
                </button>
              </form>
            </div>
          ) : (
            <>
              <div className="chat-body">
                {sendError && (
                  <div
                    style={{
                      color: '#b00020',
                      fontSize: '12px',
                      marginBottom: '8px',
                    }}
                  >
                    {sendError}
                  </div>
                )}
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`message-bubble-wrapper ${
                      msg.sender === 'user' || msg.sender === 'customer'
                        ? 'user-msg'
                        : 'admin-msg'
                    }`}
                  >
                    <div className="message-bubble">{msg.text}</div>
                    <span className="message-time">{msg.time}</span>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              <form className="chat-footer" onSubmit={handleSendMessage}>
                <input
                  type="text"
                  placeholder="Ask about rates, dates, or packing..."
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                />
                <button type="submit" disabled={!inputValue.trim() || sending}>
                  <FaPaperPlane />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default ChatWidget;