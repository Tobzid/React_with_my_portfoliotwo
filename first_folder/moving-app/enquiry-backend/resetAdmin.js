require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Admin = require('./models/Admin');

async function resetAdminPassword() {
  await mongoose.connect(process.env.MONGO_URI);
  const hashedPassword = await bcrypt.hash('adminpassword123', 10);
  await Admin.updateOne(
    { _id: new mongoose.Types.ObjectId('6aec6d7095e82ce647a5d629') },
    { $set: { username: 'admin', password: hashedPassword } }
  );
  console.log('Admin password updated.');
  await mongoose.disconnect();
}

resetAdminPassword().catch(console.error);