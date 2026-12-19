require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const crypto = require('crypto');
const { Resend } = require('resend');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const Admin = require('./models/Admin');
const Lead = require('./models/Lead');
const Visitor = require('./models/Visitor');
const availabilityRoutes = require('./routes/availability');

const app = express();

app.use(cors());
app.use(express.json());

const resend = new Resend(process.env.RESEND_API_KEY);

// Establish MongoDB Connection
mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('Connected to MongoDB successfully!');
    seedAdmin();
  })
  .catch((err) => console.error('MongoDB connection error:', err));

// Automatically seed a default admin account on startup if none exists
async function seedAdmin() {
  try {
    const existingAdmin = await Admin.findOne({ username: 'admin' });
    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash('adminpassword123', 10);
      await Admin.create({ username: 'admin', password: hashedPassword });
      console.log('Default admin account created: username: admin / password: adminpassword123');
    }
  } catch (err) {
    console.error('Error seeding admin:', err);
  }
}

// Live Date & Time-Slot Availability Route
app.use('/api/availability', availabilityRoutes);

// Track website visitors and their region/location
app.post('/api/track', async (req, res) => {
  try {
    const { page = '/', referrer = 'Direct' } = req.body || {};
    const rawIp =
      (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.socket.remoteAddress ||
      '';

    const ipHash = crypto.createHash('sha256').update(rawIp).digest('hex').slice(0, 16);

    let city = req.headers['cf-ipcity'] || req.headers['x-vercel-ip-city'] || '';
    let region = req.headers['cf-region'] || req.headers['x-vercel-ip-country-region'] || '';
    let country = req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country'] || '';

    if (!city && rawIp && !rawIp.includes('127.0.0.1') && !rawIp.includes('::1')) {
      try {
        const geoRes = await fetch(`https://ipapi.co/${encodeURIComponent(rawIp)}/json/`);
        if (geoRes.ok) {
          const geo = await geoRes.json();
          city = geo.city || 'Unknown';
          region = geo.region || 'Unknown';
          country = geo.country_name || geo.country || 'Unknown';
        }
      } catch (_) {
        // Ignore lookup timeout so page load is never affected
      }
    }

    await Visitor.create({
      ipHash,
      city: city || 'Local / Unknown',
      region: region || 'Local / Unknown',
      country: country || 'Local / Unknown',
      page,
      referrer: referrer || 'Direct',
      userAgent: req.headers['user-agent'] || ''
    });

    res.status(200).json({ tracked: true });
  } catch (err) {
    console.error('Visitor tracking error:', err);
    res.status(200).json({ tracked: false });
  }
});

// Admin Login Route
app.post('/api/admin/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const admin = await Admin.findOne({ username });
    if (!admin) return res.status(400).json({ error: 'Invalid credentials' });

    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) return res.status(400).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ id: admin._id, username: admin.username }, process.env.JWT_SECRET, { expiresIn: '1d' });
    res.json({ token, message: 'Logged in successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Server error during login' });
  }
});

// Auth Middleware to protect admin routes
function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Access denied. No token provided.' });

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token.' });
    req.user = user;
    next();
  });
}

// Protected Route: Fetch all saved leads for the admin dashboard
app.get('/api/admin/leads', verifyToken, async (req, res) => {
  try {
    const leads = await Lead.find().sort({ createdAt: -1 });
    res.json(leads);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch leads' });
  }
});

// Protected Route: Visitor analytics & location breakdown
app.get('/api/admin/visitors', verifyToken, async (req, res) => {
  try {
    const recentVisitors = await Visitor.find().sort({ visitedAt: -1 }).limit(100).lean();
    const byRegion = await Visitor.aggregate([
      {
        $group: {
          _id: { city: '$city', region: '$region', country: '$country' },
          visits: { $sum: 1 },
          lastVisit: { $max: '$visitedAt' }
        }
      },
      { $sort: { visits: -1 } },
      { $limit: 20 }
    ]);

    const totalVisits = await Visitor.countDocuments();
    res.json({ totalVisits, byRegion, recentVisitors });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load visitor analytics' });
  }
});

// Protected Route: Reply to a customer lead via email & update status
app.post('/api/admin/leads/:id/reply', verifyToken, async (req, res) => {
  try {
    const { subject, replyMessage, status } = req.body;
    const lead = await Lead.findById(req.params.id);
    if (!lead) return res.status(404).json({ error: 'Lead not found' });
    if (!lead.email) return res.status(400).json({ error: 'Customer has no email address' });

    await resend.emails.send({
      from: 'Moves2Make Dispatch <onboarding@resend.dev>',
      to: lead.email,
      subject: subject || 'Re: Your Moving Enquiry with Moves2Make',
      html: `
        <div style="font-family: sans-serif; line-height: 1.6; color: #0f172a;">
          <p>Hi ${lead.name || 'there'},</p>
          <p>${String(replyMessage || '').replace(/\n/g, '<br/>')}</p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 13px; color: #64748b;">
            Moves2Make Moving &amp; Logistics<br/>
            ${lead.moveDate ? `Requested Date: ${lead.moveDate} (${lead.timeSlot || 'Flexible'})` : ''}
          </p>
        </div>
      `
    });

    lead.status = status || 'replied';
    lead.lastReply = replyMessage;
    lead.repliedAt = new Date();
    await lead.save();

    res.json({ success: true, lead });
  } catch (err) {
    console.error('Admin reply error:', err);
    res.status(500).json({ error: 'Failed to send reply email' });
  }
});

// Unified route for handling enquiries, saving to database, and sending email via Resend
app.post('/api/enquiry', async (req, res) => {
  const { name, email, phone, message, fromZip, toZip, moveSize, moveDate, timeSlot } = req.body;

  if (!email && !phone) {
    return res.status(400).json({ success: false, message: 'Missing contact information' });
  }

  try {
    const isQuote = fromZip || toZip || moveSize;

    // 1. Save to MongoDB Database
    const newLead = new Lead({
      name,
      email,
      phone,
      fromZip,
      toZip,
      moveSize,
      moveDate,
      timeSlot,
      message
    });
    await newLead.save();

    // 2. Send Email via Resend
    await resend.emails.send({
      from: 'Quotes <onboarding@resend.dev>',
      to: 'tobzid2013@gmail.com',
      reply_to: email,
      subject: isQuote
        ? `New Quote Request: ${fromZip || 'N/A'} to ${toZip || 'N/A'}`
        : `New Moving Enquiry from ${name || 'Customer'}`,
      html: `
        <h2>${isQuote ? 'New Quote Calculator Submission' : 'New Customer Enquiry'}</h2>
        ${name ? `<p><strong>Name:</strong> ${name}</p>` : ''}
        <p><strong>Email:</strong> ${email || 'N/A'}</p>
        <p><strong>Phone:</strong> ${phone || 'N/A'}</p>
        ${fromZip ? `<p><strong>From ZIP:</strong> ${fromZip}</p>` : ''}
        ${toZip ? `<p><strong>To ZIP:</strong> ${toZip}</p>` : ''}
        ${moveSize ? `<p><strong>Move Size:</strong> ${moveSize}</p>` : ''}
        ${moveDate ? `<p><strong>Preferred Move Date:</strong> ${moveDate}</p>` : ''}
        ${timeSlot ? `<p><strong>Arrival Window:</strong> ${timeSlot}</p>` : ''}
        ${message ? `<p><strong>Message:</strong> ${message}</p>` : ''}
      `
    });

    res.status(200).json({
      success: true,
      message: 'Lead saved and email sent successfully!',
      leadId: newLead._id
    });
  } catch (error) {
    console.error('Error processing enquiry:', error);
    res.status(500).json({ success: false, message: 'Failed to process enquiry.' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));