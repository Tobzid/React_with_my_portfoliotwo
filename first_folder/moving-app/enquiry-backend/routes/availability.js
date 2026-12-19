const express = require('express');
const router = express.Router();
const Lead = require('../models/Lead');

const DEFAULT_SLOTS = [
  { id: 'morning', defaultCapacity: 2 },
  { id: 'afternoon', defaultCapacity: 2 },
  { id: 'evening', defaultCapacity: 1 },
];

router.get('/', async (req, res) => {
  try {
    const { date } = req.query;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
      return res.status(400).json({ error: 'Please provide a valid date (YYYY-MM-DD).' });
    }

    const dateStr = String(date);

    // Count non-cancelled leads/bookings that picked this date & timeSlot
    const existingLeads = await Lead.find({
      moveDate: dateStr,
      status: { $ne: 'cancelled' },
    }).lean();

    const slots = DEFAULT_SLOTS.map((slot) => {
      const bookedCount = existingLeads.filter((item) => item.timeSlot === slot.id).length;
      return {
        id: slot.id,
        capacity: slot.defaultCapacity,
        bookedCount,
        blocked: false,
      };
    });

    return res.json({ date: dateStr, slots });
  } catch (err) {
    console.error('Availability route error:', err);
    return res.status(500).json({ error: 'Failed to check availability.' });
  }
});

module.exports = router;