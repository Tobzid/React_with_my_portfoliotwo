import React, { useState, useEffect, useRef } from 'react';
import { db } from './firebase';
import { ref, onValue, push, set, update } from 'firebase/database';
import './AdminChat.css';

export default function AdminChat({
  unreadBySession = {},
  onNewCustomerMessage,
  onSelectSession,
}) {
  const [chats, setChats] = useState({});
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [replyText, setReplyText] = useState('');
  const [adminName, setAdminName] = useState('Admin');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');

  const messagesEndRef = useRef(null);
  const initializedRef = useRef(false);
  const seenMessageIdsRef = useRef(new Set());
  const lastSeenTimestampRef = useRef(Date.now());
  const selectedSessionIdRef = useRef(null);
  const onNewCustomerMessageRef = useRef(onNewCustomerMessage);

  useEffect(() => {
    selectedSessionIdRef.current = selectedSessionId;
  }, [selectedSessionId]);

  useEffect(() => {
    onNewCustomerMessageRef.current = onNewCustomerMessage;
  }, [onNewCustomerMessage]);

  // Decode the admin name/username from the JWT token stored on login
  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (token) {
      try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(
          atob(base64)
            .split('')
            .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
            .join('')
        );

        const decoded = JSON.parse(jsonPayload);
        if (decoded && decoded.username) {
          setAdminName(
            decoded.username.charAt(0).toUpperCase() + decoded.username.slice(1)
          );
        }
      } catch (e) {
        console.error('Could not parse admin token', e);
      }
    }
  }, []);

  // Notify parent whenever selectedSessionId changes
  useEffect(() => {
    if (selectedSessionId && onSelectSession) {
      onSelectSession(selectedSessionId);
    }
  }, [selectedSessionId, onSelectSession]);

  // 1. Listen to all customer chats in Firebase and detect new customer messages
  useEffect(() => {
    const chatsRef = ref(db, 'chats');
    const unsubscribe = onValue(
      chatsRef,
      (snapshot) => {
        setChatError('');
        const data = snapshot.val();
        if (!data) {
          setChats({});
          return;
        }

        setChats(data);

        // Record existing messages on first load so history doesn't trigger false badges
        if (!initializedRef.current) {
          Object.entries(data).forEach(([sessionId, sessionObj]) => {
            const sessionMsgs = sessionObj?.messages || {};
            Object.entries(sessionMsgs).forEach(([msgId, msg]) => {
              seenMessageIdsRef.current.add(`${sessionId}:${msgId}`);
              if (msg?.timestamp && msg.timestamp > lastSeenTimestampRef.current) {
                lastSeenTimestampRef.current = msg.timestamp;
              }
            });
          });
          initializedRef.current = true;
        } else {
          // Check for newly added customer messages across all sessions
          Object.entries(data).forEach(([sessionId, sessionObj]) => {
            const sessionMsgs = sessionObj?.messages || {};
            Object.entries(sessionMsgs).forEach(([msgId, msg]) => {
              const compositeKey = `${sessionId}:${msgId}`;
              if (seenMessageIdsRef.current.has(compositeKey)) return;

              seenMessageIdsRef.current.add(compositeKey);
              const msgTime = msg?.timestamp || Date.now();
              const isCustomer = msg?.sender !== 'admin';
              const isCurrentlyOpen = selectedSessionIdRef.current === sessionId;

              if (
                isCustomer &&
                msgTime >= lastSeenTimestampRef.current - 2000 &&
                !isCurrentlyOpen &&
                onNewCustomerMessageRef.current
              ) {
                onNewCustomerMessageRef.current(sessionId);
              }
            });
          });
        }

        setSelectedSessionId((prev) => {
          if (prev && data[prev]) return prev;
          const sortedKeys = Object.keys(data).sort(
            (a, b) => (data[b]?.meta?.updatedAt || 0) - (data[a]?.meta?.updatedAt || 0)
          );
          return sortedKeys[0] || null;
        });
      },
      (err) => {
        console.error('Admin chats listener error:', err);
        setChatError('Failed to load customer chats. Check connection or rules.');
      }
    );

    return () => unsubscribe();
  }, []);

  // 2. Listen to messages for the selected session
  useEffect(() => {
    if (!selectedSessionId) return;

    lastSeenTimestampRef.current = Date.now();

    const messagesRef = ref(db, `chats/${selectedSessionId}/messages`);
    const unsubscribe = onValue(
      messagesRef,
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

          // Mark all messages in the active session as seen
          loadedMessages.forEach((m) => {
            seenMessageIdsRef.current.add(`${selectedSessionId}:${m.id}`);
            if (m.timestamp && m.timestamp > lastSeenTimestampRef.current) {
              lastSeenTimestampRef.current = m.timestamp;
            }
          });
        } else {
          setMessages([]);
        }
      },
      (err) => {
        console.error('Admin messages listener error:', err);
        setChatError('Failed to load messages for this chat.');
      }
    );

    return () => unsubscribe();
  }, [selectedSessionId]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // 3. Send Reply as the Logged-In Admin
  const handleSendReply = async (e) => {
    e.preventDefault();
    const text = replyText.trim();
    if (!text || !selectedSessionId || sending) return;

    const now = Date.now();
    const timeString = new Date(now).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    setSending(true);
    setChatError('');

    try {
      const messagesRef = ref(db, `chats/${selectedSessionId}/messages`);
      const newMsgRef = push(messagesRef);
      await set(newMsgRef, {
        sender: 'admin',
        senderName: adminName,
        text,
        timestamp: now,
        time: timeString,
      });

      const metaRef = ref(db, `chats/${selectedSessionId}/meta`);
      await update(metaRef, {
        lastMessage: `${adminName}: ${text}`,
        updatedAt: now,
      });

      setReplyText('');
    } catch (err) {
      console.error('Failed to send admin reply:', err);
      setChatError('Could not send reply. Check connection or rules.');
    } finally {
      setSending(false);
    }
  };

  const sortedSessionIds = Object.keys(chats).sort(
    (a, b) => (chats[b]?.meta?.updatedAt || 0) - (chats[a]?.meta?.updatedAt || 0)
  );

  return (
    <div
      style={{
        display: 'flex',
        height: '70vh',
        border: '1px solid #ddd',
        borderRadius: '8px',
        overflow: 'hidden',
        background: '#fff',
      }}
    >
      {/* Sidebar List */}
      <div
        style={{
          width: '300px',
          borderRight: '1px solid #ddd',
          background: '#f8f9fa',
          overflowY: 'auto',
        }}
      >
        <h4
          style={{
            padding: '15px',
            borderBottom: '1px solid #ddd',
            margin: 0,
            color: '#333',
          }}
        >
          Customer Inquiries
        </h4>
        {sortedSessionIds.length === 0 ? (
          <p style={{ padding: '15px', color: '#666', fontSize: '14px' }}>
            No chats available.
          </p>
        ) : (
          sortedSessionIds.map((sessionId) => {
            const meta = chats[sessionId]?.meta || {};
            const customerName = meta.customerName || 'Anonymous Visitor';
            const lastMsg = meta.lastMessage || 'Started a conversation';
            const isSelected = sessionId === selectedSessionId;
            const sessionUnread = unreadBySession[sessionId] || 0;

            return (
              <div
                key={sessionId}
                onClick={() => {
                  setSelectedSessionId(sessionId);
                  if (onSelectSession) {
                    onSelectSession(sessionId);
                  }
                }}
                style={{
                  padding: '12px 15px',
                  cursor: 'pointer',
                  background: isSelected ? '#e9ecef' : 'transparent',
                  borderBottom: '1px solid #eee',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontWeight: 'bold',
                      fontSize: '14px',
                      color: '#333',
                    }}
                  >
                    {customerName}
                  </div>
                  <div
                    style={{
                      fontSize: '12px',
                      color: '#666',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {lastMsg}
                  </div>
                </div>

                {sessionUnread > 0 && (
                  <span className="admin-unread-badge">{sessionUnread}</span>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Main Chat Area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {chatError && (
          <div
            style={{
              padding: '8px 15px',
              background: '#fde8e8',
              color: '#9b1c1c',
              fontSize: '12px',
              borderBottom: '1px solid #f8b4b4',
            }}
          >
            {chatError}
          </div>
        )}

        {selectedSessionId && chats[selectedSessionId] ? (
          <>
            <div
              style={{
                padding: '12px 15px',
                borderBottom: '1px solid #ddd',
                background: '#f1f3f5',
              }}
            >
              <span
                style={{ fontSize: '14px', fontWeight: 'bold', color: '#333' }}
              >
                Chatting with:{' '}
                <span style={{ color: '#007bff' }}>
                  {chats[selectedSessionId]?.meta?.customerName || 'Visitor'}
                </span>
              </span>
              <span style={{ float: 'right', fontSize: '12px', color: '#555' }}>
                Logged in as: <strong>{adminName}</strong>
              </span>
            </div>

            <div
              style={{
                flex: 1,
                padding: '20px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                background: '#fdfdfd',
              }}
            >
              {messages.map((msg) => {
                const isAdmin = msg.sender === 'admin';
                return (
                  <div
                    key={msg.id}
                    style={{
                      alignSelf: isAdmin ? 'flex-end' : 'flex-start',
                      maxWidth: '75%',
                      background: isAdmin ? '#007bff' : '#e9ecef',
                      color: isAdmin ? '#fff' : '#333',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      fontSize: '14px',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '10px',
                        opacity: 0.8,
                        marginBottom: '2px',
                        fontWeight: 'bold',
                      }}
                    >
                      {msg.senderName || (isAdmin ? 'Admin' : 'Customer')} •{' '}
                      {msg.time || 'Just now'}
                    </div>
                    <div>{msg.text}</div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSendReply}
              style={{
                padding: '15px',
                borderTop: '1px solid #ddd',
                display: 'flex',
                gap: '10px',
                background: '#f8f9fa',
              }}
            >
              <input
                type="text"
                placeholder={`Reply as ${adminName}...`}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: '4px',
                  border: '1px solid #ccc',
                }}
              />
              <button
                type="submit"
                disabled={!replyText.trim() || sending}
                style={{
                  padding: '10px 20px',
                  background: '#007bff',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                }}
              >
                {sending ? 'Sending...' : 'Send'}
              </button>
            </form>
          </>
        ) : (
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              height: '100%',
              color: '#888',
            }}
          >
            Select a customer chat from the sidebar.
          </div>
        )}
      </div>
    </div>
  );
}