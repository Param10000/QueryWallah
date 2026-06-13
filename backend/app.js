require('dotenv').config();
const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const logger = require('morgan');
const cors = require('cors');
const mongoose = require('mongoose');

const authRouter = require('./routes/auth.routes');
const datasetRouter = require('./routes/dataset.routes');
const queryRouter = require('./routes/query.routes');
const reportRouter = require('./routes/report.routes');

const app = express();

// Enable CORS
app.use(cors({
  origin: '*', // Allow all origins in dev, customize for production
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(logger('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: false, limit: '10mb' }));
app.use(cookieParser());

// Serve static uploads (isolated by user in folders, protected at route level but folder itself is static if needed - usually we don't serve sqlite/csv publicly, so this is just for assets)
app.use('/static-uploads', express.static(path.join(__dirname, 'uploads')));

// Connect to MongoDB
const mongoURI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/querywallah';
console.log(`Connecting to MongoDB at: ${mongoURI}...`);
mongoose.connect(mongoURI)
.then(() => console.log('Successfully connected to MongoDB.'))
.catch(err => {
  console.error('CRITICAL: MongoDB connection error. Please verify database URL is valid:', err.message);
});

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/datasets', datasetRouter);
app.use('/api/queries', queryRouter);
app.use('/api/reports', reportRouter);

// Fallback health check route
app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});

// Catch 404 and forward to error handler
app.use((req, res, next) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Custom global error handler
app.use((err, req, res, next) => {
  console.error('Express Error Handler:', err.stack);
  
  // Handle Multer errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'File size limit exceeded. Max limit is 50MB.' });
  }

  res.status(err.status || 500).json({ 
    error: err.message || 'Internal Server Error',
    details: req.app.get('env') === 'development' ? err.stack : {}
  });
});

module.exports = app;
 