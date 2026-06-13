const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { protect } = require('../middleware/auth.middleware');
const Dataset = require('../models/dataset.model');
const dbService = require('../services/db.service');

// Ensure temporary uploads directory exists
const tempUploadDir = path.join(__dirname, '..', 'uploads', 'temp');
if (!fs.existsSync(tempUploadDir)) {
  fs.mkdirSync(tempUploadDir, { recursive: true });
}

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, tempUploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}_${file.originalname}`);
  }
});

// File filter (accept CSV and SQLite)
const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ext === '.csv' || ext === '.sqlite' || ext === '.db') {
    cb(null, true);
  } else {
    cb(new Error('Only CSV, SQLite (.sqlite, .db) files are allowed'), false);
  }
};

const upload = multer({ 
  storage, 
  fileFilter,
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB limit
});

/**
 * @route   POST /api/datasets/upload
 * @desc    Upload a dataset (CSV or SQLite)
 * @access  Private
 */
router.post('/upload', protect, upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please upload a CSV or SQLite file' });
  }

  const tempFilePath = req.file.path;
  const originalName = req.file.originalname;
  const ext = path.extname(originalName).toLowerCase();
  const fileType = (ext === '.csv') ? 'csv' : 'sqlite';
  const datasetName = req.body.datasetName || originalName.substring(0, originalName.length - ext.length);

  try {
    let finalDbPath = '';
    let schemaMetadata = {};
    let relationshipData = [];

    const userDir = dbService.getOrCreateUserDir(req.user._id);

    if (fileType === 'csv') {
      // Import CSV data to a newly created SQLite database
      const importResult = await dbService.importCSVToSQLite(req.user._id, datasetName, tempFilePath);
      finalDbPath = importResult.dbPath;
      schemaMetadata = importResult.schema;

      // Clean up the temporary uploaded CSV file
      if (fs.existsSync(tempFilePath)) {
        fs.unlinkSync(tempFilePath);
      }
    } else {
      // It is a SQLite file. Move it to the user's isolated folder
      const dbFileName = `${Date.now()}_${originalName}`;
      finalDbPath = path.join(userDir, dbFileName);
      fs.renameSync(tempFilePath, finalDbPath);

      // Extract schemas and relationships
      const inspectResult = await dbService.getSQLiteSchema(finalDbPath);
      schemaMetadata = inspectResult.schema;
      relationshipData = inspectResult.relationships;
    }

    // Save to MongoDB
    const dataset = await Dataset.create({
      userId: req.user._id,
      datasetName,
      filePath: finalDbPath,
      fileType,
      schema: {
        tables: schemaMetadata,
        relationships: relationshipData
      }
    });

    res.status(201).json(dataset);
  } catch (error) {
    console.error('Upload error:', error.message);
    
    // Clean up temp file on error
    if (fs.existsSync(tempFilePath)) {
      try { fs.unlinkSync(tempFilePath); } catch (e) {}
    }
    
    res.status(500).json({ error: `Dataset processing failed: ${error.message}` });
  }
});

/**
 * @route   GET /api/datasets
 * @desc    Get all datasets for authenticated user (isolated)
 * @access  Private
 */
router.get('/', protect, async (req, res) => {
  try {
    const datasets = await Dataset.find({ userId: req.user._id }).sort({ uploadedAt: -1 });
    res.json(datasets);
  } catch (error) {
    console.error('Fetch datasets error:', error.message);
    res.status(500).json({ error: 'Server error fetching datasets' });
  }
});

/**
 * @route   GET /api/datasets/:id
 * @desc    Get a specific dataset (isolated)
 * @access  Private
 */
router.get('/:id', protect, async (req, res) => {
  try {
    const dataset = await Dataset.findOne({ _id: req.params.id, userId: req.user._id });
    if (!dataset) {
      return res.status(404).json({ error: 'Dataset not found or access denied' });
    }
    res.json(dataset);
  } catch (error) {
    console.error('Fetch dataset details error:', error.message);
    res.status(500).json({ error: 'Server error fetching dataset details' });
  }
});

/**
 * @route   DELETE /api/datasets/:id
 * @desc    Delete a dataset and its SQLite database file (isolated)
 * @access  Private
 */
router.delete('/:id', protect, async (req, res) => {
  try {
    const dataset = await Dataset.findOne({ _id: req.params.id, userId: req.user._id });
    if (!dataset) {
      return res.status(404).json({ error: 'Dataset not found or access denied' });
    }

    // Delete file from filesystem
    if (fs.existsSync(dataset.filePath)) {
      fs.unlinkSync(dataset.filePath);
    }

    await Dataset.deleteOne({ _id: req.params.id });

    res.json({ message: 'Dataset and file deleted successfully' });
  } catch (error) {
    console.error('Delete dataset error:', error.message);
    res.status(500).json({ error: 'Server error deleting dataset' });
  }
});

module.exports = router;
