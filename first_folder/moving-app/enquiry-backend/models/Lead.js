const mongoose = require('mongoose');

const leadSchema = new mongoose.Schema({
  name: { type: String },
  email: { type: String },
  phone: { type: String },
  fromZip: { type: String },
  toZip: { type: String },
  moveSize: { type: String },
  message: { type: String },
  createdAt: { type: Date, default: Date.now },
  moveDate: { type: String },
  timeSlot: { type: String },
  status: { type: String, default: "pending" }
});

module.exports = mongoose.model('Lead', leadSchema);