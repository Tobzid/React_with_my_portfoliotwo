/*
If you are locked out and want a quick way to reset or create an admin account while developing, you can add a temporary route in your Node/Express backend that creates a new admin when visited:
*/

// Add this temporarily to your server.js to create a new admin
const bcrypt = require('bcryptjs');
const Admin = require('./models/Admin'); // Adjust to your admin model path

app.get('/api/create-temp-admin', async (req, res) => {
  try {
    const hashedPassword = await bcrypt.hash('yourNewPassword123', 10);
    const newAdmin = new Admin({
      username: 'admin',
      password: hashedPassword
    });
    await newAdmin.save();
    res.send('Temporary admin created! Username: admin, Password: yourNewPassword123');
  } catch (err) {
    res.status(500).send(err.message);
  }
});