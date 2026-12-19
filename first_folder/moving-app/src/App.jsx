import { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import './App.css';
import Navbar from './components/Navbar/Navbar';
import Footer from './components/Footer/Footer';
import AboutStats from './components/FirstSection/FirstSection';
import WhyChooseUs from './components/WhyChooseUs/WhyChooseUs';
import ServicesSection from './components/ServicesSection/ServicesSection';
import ChatWidget from './components/ChatApp/ChatWidget';
import CustomerChatWidget from './components/CustomerChatWidget/CustomerChatWidget';
import LiveAvailabilitySection from './components/LiveAvailability/LiveAvailabilitySection';
import EnquiryForm from './components/EnquiryForm/EnquiryForm';
//import AdminLogin from './components/AdminChat/AdminLogin';
//import AdminDashboard from './components/AdminChat/AdminDashboard';


function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(
    !!localStorage.getItem('adminToken')
  );
  const [isChatOpen, setIsChatOpen] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    setIsAuthenticated(false);
  };

  useEffect(() => {
    if (window.location.pathname.startsWith('/admin')) return;

    fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        page: window.location.pathname,
        referrer: document.referrer || 'Direct',
      }),
    }).catch(() => {});
  }, []);

  const floatingCustomerChat = (
    <div className="chat-fab-container">
      {isChatOpen && (
        <div className="chat-drawer">
          <div className="chat-drawer-topbar">
            <span>Moving Support</span>
            <button
              type="button"
              className="chat-close-btn"
              onClick={() => setIsChatOpen(false)}
              aria-label="Close chat"
            >
              ×
            </button>
          </div>
          <CustomerChatWidget />
        </div>
      )}

      <button
        type="button"
        className="chat-fab-button"
        onClick={() => setIsChatOpen((prev) => !prev)}
      >
        {isChatOpen ? 'Hide Chat' : 'Chat With Us'}
      </button>
    </div>
  );

  const MainLandingPage = (
    <>
      <section id="center">
        <Navbar />
        <AboutStats />
        <WhyChooseUs />
        <ServicesSection />
        <ChatWidget />
        <LiveAvailabilitySection />
        <EnquiryForm />
        <Footer />
      </section>
      {floatingCustomerChat}
    </>
  );

  const AdminDashboardElement = (
    <div style={{ padding: '2rem 1rem', minHeight: '100vh', background: '#f4f6f8' }}>
      {isAuthenticated || localStorage.getItem('adminToken') ? (
        <AdminDashboard onLogout={handleLogout} />
      ) : (
        <Navigate to="/admin/login" replace />
      )}
    </div>
  );

  return (
    <Routes>
      {/* Public Website Route */}
      <Route path="/" element={MainLandingPage} />

      {/* Admin Login Route */}
      <Route
        path="/admin/login"
        element={
          <div style={{ padding: '2rem 1rem', minHeight: '100vh', background: '#f4f6f8' }}>
            <AdminLogin onLoginSuccess={() => setIsAuthenticated(true)} />
          </div>
        }
      />

      {/* Admin Dashboard (Protected Routes) */}
      <Route path="/admin" element={AdminDashboardElement} />
      <Route path="/admin/dashboard" element={AdminDashboardElement} />

      {/* Catch-all Wildcard */}
      <Route path="*" element={MainLandingPage} />
    </Routes>
  );
}

export default App;