require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const authRoutes = require('./src/routes/auth');
const entriesRoutes = require('./src/routes/entries');
const testcasesRoutes = require('./src/routes/testcases');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing');
  process.exit(1);
}

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/entries', entriesRoutes);
app.use('/api/entries/:entryId/testcases', testcasesRoutes);

const PORT = process.env.PORT || 3000;

async function startServer() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/devproof');
  console.log('MongoDB connected');
  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('MongoDB connection error:', err);
  process.exit(1);
});
