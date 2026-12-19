// backend/models/Visitor.js
const mongoose = require('mongoose');

const visitorSchema = new mongoose.Schema({
  ipHash: { type: String },
  city: { type: String, default: 'Unknown' },
  region: { type: String, default: 'Unknown' },
  country: { type: String, default: 'Unknown' },
  page: { type: String, default: '/' },
  referrer: { type: String, default: 'Direct' },
  userAgent: { type: String },
  visitedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Visitor', visitorSchema);