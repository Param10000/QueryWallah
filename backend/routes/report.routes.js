const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth.middleware');
const Report = require('../models/report.model');
const Dataset = require('../models/dataset.model');

/**
 * @route   POST /api/reports
 * @desc    Save an analytical report
 * @access  Private
 */
router.post('/', protect, async (req, res) => {
  const { datasetId, title, question, generatedSQL, chartType, insights, explanation } = req.body;

  if (!datasetId || !title) {
    return res.status(400).json({ error: 'datasetId and title are required fields' });
  }

  try {
    // Verify dataset access
    const dataset = await Dataset.findOne({ _id: datasetId, userId: req.user._id });
    if (!dataset) {
      return res.status(404).json({ error: 'Dataset not found or access denied' });
    }

    // Create report
    const report = await Report.create({
      userId: req.user._id,
      datasetId,
      title,
      question,
      generatedSQL,
      chartType,
      insights,
      explanation
    });

    res.status(201).json(report);
  } catch (error) {
    console.error('Save report error:', error.message);
    res.status(500).json({ error: 'Server error saving report' });
  }
});

/**
 * @route   GET /api/reports
 * @desc    Get all saved reports for the authenticated user
 * @access  Private
 */
router.get('/', protect, async (req, res) => {
  try {
    const reports = await Report.find({ userId: req.user._id })
      .populate('datasetId', 'datasetName')
      .sort({ createdAt: -1 });
    res.json(reports);
  } catch (error) {
    console.error('Fetch reports error:', error.message);
    res.status(500).json({ error: 'Server error fetching reports' });
  }
});

/**
 * @route   DELETE /api/reports/:id
 * @desc    Delete a saved report
 * @access  Private
 */
router.delete('/:id', protect, async (req, res) => {
  try {
    const report = await Report.findOne({ _id: req.params.id, userId: req.user._id });
    if (!report) {
      return res.status(404).json({ error: 'Report not found or access denied' });
    }

    await Report.deleteOne({ _id: req.params.id });
    res.json({ message: 'Report deleted successfully' });
  } catch (error) {
    console.error('Delete report error:', error.message);
    res.status(500).json({ error: 'Server error deleting report' });
  }
});

module.exports = router;
