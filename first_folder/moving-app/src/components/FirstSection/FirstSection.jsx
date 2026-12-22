import { useState } from 'react';
import { FaPhoneAlt, FaStar, FaCheckCircle, FaArrowRight, FaShieldAlt, FaCalculator, FaTruck } from 'react-icons/fa';
import './FirstSection.css';

const API_BASE = (
  import.meta.env.VITE_API_URL || 'https://react-with-my-portfoliotwo-1.onrender.com'
).replace(/\/+$/, '');

const INITIAL_FORM_DATA = {
  fromZip: '',
  toZip: '',
  moveSize: '1-bedroom',
  phone: '',
  email: '',
};

function FirstSection() {
  const [formData, setFormData] = useState(INITIAL_FORM_DATA);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const response = await fetch(`${API_BASE}/api/enquiry`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to send quote request. Please try again.');
      }

      setSubmitted(true);
      setFormData(INITIAL_FORM_DATA);
    } catch (err) {
      console.error('Error submitting form:', err);
      setError(err.message || 'An error occurred. Please try again later.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="about-stats-section" id="about">
      {/* Background Overlay */}
      <div className="stats-overlay"></div>

      <div className="stats-container">
        {/* LEFT PART: Story, Checklist & CTAs */}
        <div className="stats-left">
          <div className="section-badge">
            <FaShieldAlt /> Trusted Nationwide Movers
          </div>
          <h2 className="stats-title">
            Over <span>7,000+</span> Satisfied Customers Moved Safely
          </h2>
          <p className="stats-description">
            Whether you are moving locally across town or long-distance across the country, our experienced crews make your transition smooth, secure, and completely stress-free.
          </p>

          <ul className="stats-check-list">
            <li><FaCheckCircle className="check-icon" /> Fully licensed, bonded, and DOT-insured</li>
            <li><FaCheckCircle className="check-icon" /> Trained, background-checked professional movers</li>
            <li><FaCheckCircle className="check-icon" /> Transparent pricing with zero hidden fees</li>
          </ul>

          <div className="stats-actions">
            <a href="#quote-calculator" className="btn-primary">
              Get a Free Quote <FaArrowRight />
            </a>
            <a href="tel:15857171210" className="btn-secondary">
              <FaPhoneAlt /> Call: 8587171210
            </a>
          </div>
        </div>

        {/* RIGHT PART: Quick Free Quote Form */}
        <div className="stats-right">
          <div className="quote-rating-card">
            {/* Header Block */}
            <div className="form-card-header">
              <div className="header-title-group">
                <FaCalculator className="quote-header-icon" />
                <h3 className="quote-main-title">Quick Free Quote</h3>
              </div>
              <div className="rating-pill">
                <FaStar className="star-icon" /> 4.9/5 (7,000+ Moves)
              </div>
            </div>

            <hr className="card-divider" />

            {/* Interactive Form */}
            {!submitted ? (
              <form className="quick-quote-form" onSubmit={handleSubmit}>
                {error && <p className="enquiry-error">{error}</p>}

                <div className="form-grid">
                  <div className="input-group">
                    <label htmlFor="fromZip">From (ZIP Code)</label>
                    <input
                      type="text"
                      id="fromZip"
                      name="fromZip"
                      placeholder="e.g. 90210"
                      maxLength="5"
                      pattern="\d{5}"
                      required
                      value={formData.fromZip}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="input-group">
                    <label htmlFor="toZip">To (ZIP Code)</label>
                    <input
                      type="text"
                      id="toZip"
                      name="toZip"
                      placeholder="e.g. 10001"
                      maxLength="5"
                      pattern="\d{5}"
                      required
                      value={formData.toZip}
                      onChange={handleChange}
                    />
                  </div>
                </div>

                <div className="input-group">
                  <label htmlFor="moveSize">Move Type & Size</label>
                  <select
                    id="moveSize"
                    name="moveSize"
                    value={formData.moveSize}
                    onChange={handleChange}
                  >
                    <optgroup label="Local Residential">
                      <option value="studio">Studio Apartment</option>
                      <option value="1-bedroom">1 Bedroom Home</option>
                      <option value="2-bedroom">2 Bedroom Home</option>
                      <option value="3-plus-bedroom">3+ Bedroom House</option>
                    </optgroup>

                    <optgroup label="Specialized Solutions">
                      <option value="longdistance">Long-Distance / Interstate</option>
                      <option value="commercial">Commercial / Office Move</option>
                      <option value="packing">Packing & Crating Service Only</option>
                    </optgroup>
                  </select>
                </div>

                <div className="form-grid">
                  <div className="input-group">
                    <label htmlFor="phone">Phone Number</label>
                    <input
                      type="tel"
                      id="phone"
                      name="phone"
                      placeholder="(555) 000-0000"
                      required
                      value={formData.phone}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="input-group">
                    <label htmlFor="email">Email Address</label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      placeholder="name@example.com"
                      required
                      value={formData.email}
                      onChange={handleChange}
                    />
                  </div>
                </div>

                <button type="submit" disabled={submitting} className="form-submit-btn">
                  <FaTruck /> {submitting ? 'Sending...' : 'Reveal My Free Estimate'}
                </button>

                <p className="quote-micro-copy">
                  🔒 100% Free & Secure. No spam. We'll call to confirm exact details and lock in your rate.
                </p>
              </form>
            ) : (
              <div className="quote-success-box">
                <div className="success-badge">✓</div>
                <h4>Estimate Request Received!</h4>
                <p>Our dispatch coordinator is calculating your route rate and will reach out shortly.</p>
                <button
                  type="button"
                  className="reset-form-btn"
                  onClick={() => setSubmitted(false)}
                >
                  Submit Another Request
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default FirstSection;