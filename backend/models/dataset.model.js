const mongoose = require('mongoose');

const datasetSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  datasetName: {
    type: String,
    required: true
  },
  filePath: {
    type: String,
    required: true
  },
  fileType: {
    type: String,
    enum: ['csv', 'sqlite'],
    required: true
  },
  schema: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  uploadedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Dataset', datasetSchema);
