import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminChat from './AdminChat';
import './AdminDashboard.css';

const API_BASE = (
  import.meta.env.VITE_API_URL || 'https://react-with-my-portfoliotwo-1.onrender.com'
).replace(/\/+$/, '');

export default function AdminDashboard() {
  const [leads, setLeads] = useState([]);
  const [visitorData, setVisitorData] = useState({
    totalVisits: 0,
    byRegion: [],
    recentVisitors: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [activeTab, setActiveTab] = useState('leads'); // 'leads' | 'visitors' | 'chat'
  const [unreadBySession, setUnreadBySession] = useState({});
  const [activeChatSessionId, setActiveChatSessionId] = useState(null);
  const navigate = useNavigate();

  // Direct email reply modal state
  const [replyingLead, setReplyingLead] = useState(null);
  const [replySubject, setReplySubject] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [replyStatus, setReplyStatus] = useState('confirmed');
  const [sendingReply, setSendingReply] = useState(false);

  const totalUnreadChat = Object.values(unreadBySession).reduce(
    (sum, count) => sum + count,
    0
  );

  useEffect(() => {
    const fetchDashboardData = async () => {
      const token = localStorage.getItem('adminToken');

      if (!token) {
        navigate('/admin/login');
        return;
      }

      try {
        const headers = { Authorization: `Bearer ${token}` };

        const [leadsRes, visitorsRes] = await Promise.all([
          fetch(`${API_BASE}/api/admin/leads`, { headers }),
          fetch(`${API_BASE}/api/admin/visitors`, { headers }),
        ]);

        if (
          leadsRes.status === 401 ||
          leadsRes.status === 403 ||
          visitorsRes.status === 401 ||
          visitorsRes.status === 403
        ) {
          localStorage.removeItem('adminToken');
          navigate('/admin/login');
          return;
        }

        if (!leadsRes.ok) {
          throw new Error('Failed to load customer leads');
        }

        const leadsJson = await leadsRes.json();
        setLeads(Array.isArray(leadsJson) ? leadsJson : []);

        if (visitorsRes.ok) {
          const visitorsJson = await visitorsRes.json();
          setVisitorData(visitorsJson);
        }
      } catch (err) {
        setError(err.message || 'Failed to load admin portal data');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [navigate]);

  // Called by AdminChat whenever a new customer message arrives
  const handleNewCustomerMessage = useCallback(
    (sessionId) => {
      if (!sessionId) return;
      const isViewingSession =
        activeTab === 'chat' && activeChatSessionId === sessionId;

      if (!isViewingSession) {
        setUnreadBySession((prev) => ({
          ...prev,
          [sessionId]: (prev[sessionId] || 0) + 1,
        }));
      }
    },
    [activeTab, activeChatSessionId]
  );

  // Called by AdminChat when the admin selects/opens a session
  const handleSelectChatSession = useCallback((sessionId) => {
    setActiveChatSessionId(sessionId);
    if (sessionId) {
      setUnreadBySession((prev) => ({
        ...prev,
        [sessionId]: 0,
      }));
    }
  }, []);

  const handleOpenChatTab = () => {
    setActiveTab('chat');
    if (activeChatSessionId) {
      setUnreadBySession((prev) => ({
        ...prev,
        [activeChatSessionId]: 0,
      }));
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    navigate('/admin/login');
  };

  const openReplyBox = (lead) => {
    setReplyingLead(lead);
    setReplySubject('Your Moves2Make Moving Quote & Schedule');
    setReplyBody(
      `Thank you for reaching out to Moves2Make! We have reviewed your moving details${
        lead.moveDate
          ? ` for ${lead.moveDate} (${lead.timeSlot || 'preferred window'})`
          : ''
      } and would love to confirm your booking.`
    );
    setReplyStatus('confirmed');
    setFeedback('');
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyingLead) return;

    const token = localStorage.getItem('adminToken');
    if (!token) {
      navigate('/admin/login');
      return;
    }

    setSendingReply(true);
    setFeedback('');
    setError('');

    try {
      const res = await fetch(
        `${API_BASE}/api/admin/leads/${replyingLead._id}/reply`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            subject: replySubject,
            replyMessage: replyBody,
            status: replyStatus,
          }),
        }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not send reply email');
      }

      setLeads((prev) =>
        prev.map((item) => (item._id === data.lead._id ? data.lead : item))
      );
      setFeedback(`Reply sent to ${replyingLead.email} and status updated!`);
      setReplyingLead(null);
    } catch (err) {
      setError(err.message || 'Failed to send reply');
    } finally {
      setSendingReply(false);
    }
  };

  if (loading) {
    return (
      <div className="admin-dashboard">
        <p className="admin-loading">Loading admin portal...</p>
      </div>
    );
  }

  return (
    <div className="admin-dashboard">
      {/* Top Header */}
      <header className="admin-topbar">
        <div>
          <h1>Admin Management Portal</h1>
          <p>
            Manage customer enquiries, reply by email, track visitor regions, and
            answer live chats.
          </p>
        </div>
        <button onClick={handleLogout} className="admin-logout-btn">
          Logout
        </button>
      </header>

      {/* Summary Metrics */}
      <div className="admin-stats-row">
        <div className="admin-stat-card">
          <span>Saved Leads &amp; Slot Requests</span>
          <strong>{leads.length}</strong>
        </div>
        <div className="admin-stat-card">
          <span>Total Website Visits</span>
          <strong>{visitorData.totalVisits || 0}</strong>
        </div>
        <div className="admin-stat-card">
          <span>Active Visitor Regions</span>
          <strong>{visitorData.byRegion?.length || 0}</strong>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="admin-tabs">
        <button
          type="button"
          className={activeTab === 'leads' ? 'active' : ''}
          onClick={() => setActiveTab('leads')}
        >
          Saved Leads &amp; Replies ({leads.length})
        </button>

        <button
          type="button"
          className={activeTab === 'visitors' ? 'active' : ''}
          onClick={() => setActiveTab('visitors')}
        >
          Visitor Locations &amp; Regions ({visitorData.totalVisits || 0})
        </button>

        <button
          type="button"
          className={activeTab === 'chat' ? 'active' : ''}
          onClick={handleOpenChatTab}
        >
          <span className="admin-tab-label">
            <span>Live Customer Chat</span>
            {totalUnreadChat > 0 && (
              <span
                className="admin-unread-badge"
                aria-label={`${totalUnreadChat} unread messages`}
              >
                {totalUnreadChat > 99 ? '99+' : totalUnreadChat}
              </span>
            )}
          </span>
        </button>
      </div>

      {error && <div className="admin-alert-error">{error}</div>}
      {feedback && <div className="admin-alert-success">{feedback}</div>}

      {/* Tab 1: Saved Leads, Slot Bookings & Direct Email Replies */}
      {activeTab === 'leads' && (
        <div>
          {leads.length === 0 ? (
            <p className="admin-empty-text">No leads found yet.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Date &amp; Slot</th>
                    <th>Name</th>
                    <th>Contact</th>
                    <th>Move Route &amp; Size</th>
                    <th>Message &amp; Reply</th>
                    <th>Status / Action</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((lead) => (
                    <tr key={lead._id}>
                      <td>
                        <div>{new Date(lead.createdAt).toLocaleDateString()}</div>
                        {lead.moveDate && (
                          <div className="admin-subtext">
                            <strong>Move:</strong> {lead.moveDate} (
                            {lead.timeSlot || 'Any'})
                          </div>
                        )}
                      </td>
                      <td>{lead.name || 'N/A'}</td>
                      <td>
                        {lead.email && <div>{lead.email}</div>}
                        {lead.phone && <div>{lead.phone}</div>}
                      </td>
                      <td>
                        <div>
                          {lead.fromZip || 'N/A'} &rarr; {lead.toZip || 'N/A'}
                        </div>
                        <div className="admin-subtext">
                          Size: {lead.moveSize || 'N/A'}
                        </div>
                      </td>
                      <td>
                        <div>{lead.message || 'N/A'}</div>
                        {lead.lastReply && (
                          <div className="lead-previous-reply">
                            <strong>Replied:</strong> {lead.lastReply}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="admin-action-cell">
                          <span
                            className={`lead-status-badge status-${
                              lead.status || 'pending'
                            }`}
                          >
                            {lead.status || 'pending'}
                          </span>
                          {lead.email && (
                            <button
                              type="button"
                              className="admin-primary-btn"
                              onClick={() => openReplyBox(lead)}
                            >
                              Reply
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Visitor Locations, Regions & Page Journey */}
      {activeTab === 'visitors' && (
        <div className="admin-visitors-grid">
          <div className="admin-panel-box">
            <h2>Top Visitor Cities &amp; Regions</h2>
            {!visitorData.byRegion || visitorData.byRegion.length === 0 ? (
              <p className="admin-empty-text">No visitor region data recorded yet.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>City</th>
                      <th>Region / State</th>
                      <th>Country</th>
                      <th>Visits</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visitorData.byRegion.map((row, idx) => (
                      <tr key={idx}>
                        <td>{row._id?.city}</td>
                        <td>{row._id?.region}</td>
                        <td>{row._id?.country}</td>
                        <td>{row.visits}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="admin-panel-box">
            <h2>Recent Visitor Journey &amp; Activity</h2>
            {!visitorData.recentVisitors ||
            visitorData.recentVisitors.length === 0 ? (
              <p className="admin-empty-text">No recent visits logged yet.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Location</th>
                      <th>Page / Action</th>
                      <th>Referrer</th>
                      <th>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visitorData.recentVisitors.slice(0, 30).map((v) => (
                      <tr key={v._id}>
                        <td>
                          {v.city}, {v.region} ({v.country})
                        </td>
                        <td>{v.page}</td>
                        <td>{v.referrer}</td>
                        <td>{new Date(v.visitedAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Live Firebase Chat (kept mounted with display toggle so Firebase listener stays active even on other tabs) */}
      <div
        className="admin-panel-box"
        style={{ display: activeTab === 'chat' ? 'block' : 'none' }}
      >
        <AdminChat
          unreadBySession={unreadBySession}
          onNewCustomerMessage={handleNewCustomerMessage}
          onSelectSession={handleSelectChatSession}
        />
      </div>

      {/* Email Reply Modal */}
      {replyingLead && (
        <div className="admin-modal-backdrop">
          <form className="admin-modal-card" onSubmit={handleSendReply}>
            <h2>Reply to {replyingLead.name || replyingLead.email}</h2>
            <p className="admin-subtext">Sending directly to: {replyingLead.email}</p>

            <label>
              Email Subject
              <input
                type="text"
                value={replySubject}
                onChange={(e) => setReplySubject(e.target.value)}
                required
              />
            </label>

            <label>
              Booking Status After Reply
              <select
                value={replyStatus}
                onChange={(e) => setReplyStatus(e.target.value)}
              >
                <option value="confirmed">Confirmed (Locks Slot)</option>
                <option value="replied">Replied / Quote Sent</option>
                <option value="cancelled">Cancelled (Frees Slot)</option>
              </select>
            </label>

            <label>
              Message to Customer
              <textarea
                rows="5"
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                required
              />
            </label>

            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-cancel-btn"
                onClick={() => setReplyingLead(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="admin-primary-btn"
                disabled={sendingReply}
              >
                {sendingReply ? 'Sending Email...' : 'Send Reply & Save Status'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}