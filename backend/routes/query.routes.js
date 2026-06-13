const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth.middleware');
const Dataset = require('../models/dataset.model');
const History = require('../models/history.model');
const aiService = require('../services/aiService');
const dbService = require('../services/db.service');
const securityService = require('../services/security.service');

/**
 * Helper to format schema context for LLM prompt
 */
const formatSchemaForPrompt = (schema) => {
  if (!schema || !schema.tables) return 'No schema available';
  
  let formatted = '';
  Object.keys(schema.tables).forEach(tableName => {
    formatted += `Table: "${tableName}"\nColumns:\n`;
    schema.tables[tableName].forEach(col => {
      formatted += `  - "${col.name}" (${col.type})${col.primaryKey ? ' PRIMARY KEY' : ''}\n`;
    });
    formatted += '\n';
  });

  if (schema.relationships && schema.relationships.length > 0) {
    formatted += 'Relationships (Foreign Keys):\n';
    schema.relationships.forEach(rel => {
      formatted += `  - "${rel.fromTable}"."${rel.fromColumn}" -> "${rel.toTable}"."${rel.toColumn}"\n`;
    });
  }
  return formatted;
};

/**
 * @route   POST /api/queries/ask
 * @desc    Submit a natural language question to be translated into SQL, executed, and summarized
 * @access  Private
 */
router.post('/ask', protect, async (req, res) => {
  const { datasetId, question } = req.body;

  if (!datasetId || !question) {
    return res.status(400).json({ error: 'datasetId and question are required fields' });
  }

  // 1. Verify dataset access
  let dataset;
  try {
    dataset = await Dataset.findOne({ _id: datasetId, userId: req.user._id });
    if (!dataset) {
      return res.status(404).json({ error: 'Dataset not found or access denied' });
    }
  } catch (err) {
    return res.status(400).json({ error: 'Invalid dataset ID format' });
  }

  const schemaString = formatSchemaForPrompt(dataset.schema);
  const startTime = Date.now();

  console.log('\n=== [DEVELOPMENT MODE: NEW QUERY PIPELINE] ===');
  console.log(`[USER QUESTION]: "${question}"`);
  console.log(`[USER ID]: ${req.user._id}`);
  console.log(`[DATASET ID]: ${datasetId}`);

  try {
    // Agent 1: Intent Agent
    console.log('[AGENT 1] Launching Intent Agent...');
    const intentResult = await aiService.runIntentAgent(question, schemaString);
    console.log('[AGENT 1 OUTPUT] Intent parsed:', JSON.stringify(intentResult));

    // Agent 2: SQL Generation Agent
    console.log('[AGENT 2] Launching SQL Generation Agent...');
    const sqlQuery = await aiService.runSQLGenerationAgent(question, intentResult, schemaString);
    console.log(`[AGENT 2 OUTPUT] Generated SQL: ${sqlQuery}`);

    if (sqlQuery.startsWith('ERROR')) {
      console.log(`[AGENT 2 FAILED] AI returned error: ${sqlQuery}`);
      return res.status(400).json({ 
        error: 'AI Translation Error', 
        message: 'Could not map your question to the database schema. Try using different column or table keywords.' 
      });
    }

    // Agent 3: Security Agent
    console.log('[AGENT 3] Launching Security Agent...');
    const securityCheck = securityService.validateSQLQuery(sqlQuery);
    console.log(`[AGENT 3 OUTPUT] Safety Check Result: ${securityCheck.isValid ? 'PASSED' : 'BLOCKED'}`);

    if (!securityCheck.isValid) {
      console.warn(`[SECURITY BLOCKED] ${securityCheck.error}. Query: ${sqlQuery}`);
      return res.status(403).json({
        error: 'Security Policy Violation',
        message: securityCheck.error,
        generatedSQL: sqlQuery
      });
    }

    // Agent 4: Execution Agent
    console.log('[AGENT 4] Launching Execution Agent...');
    let dbResult;
    try {
      dbResult = await dbService.executeReadOnlyQuery(dataset.filePath, sqlQuery);
      console.log(`[AGENT 4 OUTPUT] Executed in ${dbResult.duration}ms. Rows returned: ${dbResult.count}`);
    } catch (sqlErr) {
      console.error('[AGENT 4 ERROR] SQLite execution failed:', sqlErr.message);
      return res.status(400).json({
        error: 'Database Execution Error',
        message: `The generated SQL query failed to run on your SQLite database: ${sqlErr.message}`,
        generatedSQL: sqlQuery
      });
    }

    // Handle empty results
    if (dbResult.count === 0) {
      console.log('[PIPELINE END] Query returned no rows. Returning placeholder insights.');
      
      const historyItem = await History.create({
        userId: req.user._id,
        datasetId: dataset._id,
        question,
        generatedSQL: sqlQuery,
        chartType: 'none',
        resultCount: 0
      });

      return res.json({
        question,
        generatedSQL: sqlQuery,
        executionResult: { rows: [], duration: dbResult.duration, count: 0 },
        visualization: { chartType: 'none', xAxisKey: '', yAxisKeys: [], reason: 'No rows returned to visualize' },
        insights: 'No records matching your request were found in the dataset.',
        explanation: 'This query searches for matching rows in your tables, but no matches were found.',
        historyId: historyItem._id
      });
    }

    // Agent 5: Visualization Agent
    console.log('[AGENT 5] Launching Visualization Agent...');
    const dataSample = dbResult.rows.slice(0, 5);
    const vizResult = await aiService.runVisualizationAgent(question, sqlQuery, dataSample);
    console.log('[AGENT 5 OUTPUT] Visualization chosen:', JSON.stringify(vizResult));

    // Agent 6: Insight Agent
    console.log('[AGENT 6] Launching Insight Agent...');
    const insights = await aiService.runInsightAgent(question, sqlQuery, dbResult.rows);
    console.log('[AGENT 6 OUTPUT] Generated Insights (Markdown character count):', insights.length);

    // Agent 7: SQL Explanation Agent
    console.log('[AGENT 7] Launching SQL Explanation Agent...');
    const explanation = await aiService.runSQLExplanationAgent(sqlQuery, schemaString);
    console.log('[AGENT 7 OUTPUT] Generated Explanation (Markdown character count):', explanation.length);

    // Save query to MongoDB history (Multi-Tenant safe)
    const historyItem = await History.create({
      userId: req.user._id,
      datasetId: dataset._id,
      question,
      generatedSQL: sqlQuery,
      chartType: vizResult.chartType || 'none',
      resultCount: dbResult.count
    });

    console.log(`[PIPELINE SUCCESS] Total time: ${Date.now() - startTime}ms\n`);

    res.json({
      question,
      generatedSQL: sqlQuery,
      executionResult: {
        rows: dbResult.rows,
        duration: dbResult.duration,
        count: dbResult.count
      },
      visualization: {
        chartType: vizResult.chartType || 'none',
        xAxisKey: vizResult.xAxisKey || '',
        yAxisKeys: vizResult.yAxisKeys || [],
        reason: vizResult.reason || ''
      },
      insights,
      explanation,
      historyId: historyItem._id
    });

  } catch (error) {
    console.error('[PIPELINE CRITICAL ERROR]:', error.message);
    res.status(500).json({
      error: 'Analytics Pipeline Failed',
      message: error.message
    });
  }
});

/**
 * @route   GET /api/queries/history
 * @desc    Fetch query history for authenticated user
 * @access  Private
 */
router.get('/history', protect, async (req, res) => {
  try {
    const history = await History.find({ userId: req.user._id })
      .populate('datasetId', 'datasetName')
      .sort({ timestamp: -1 });
    res.json(history);
  } catch (error) {
    console.error('Fetch history error:', error.message);
    res.status(500).json({ error: 'Server error fetching history' });
  }
});

/**
 * @route   DELETE /api/queries/history/:id
 * @desc    Delete a query history entry
 * @access  Private
 */
router.delete('/history/:id', protect, async (req, res) => {
  try {
    const history = await History.findOne({ _id: req.params.id, userId: req.user._id });
    if (!history) {
      return res.status(404).json({ error: 'Query history not found or access denied' });
    }
    await History.deleteOne({ _id: req.params.id });
    res.json({ message: 'History entry deleted successfully' });
  } catch (error) {
    console.error('Delete history error:', error.message);
    res.status(500).json({ error: 'Server error deleting history' });
  }
});

/**
 * @route   PUT /api/queries/history/:id/favorite
 * @desc    Toggle favorite flag for history entry
 * @access  Private
 */
router.put('/history/:id/favorite', protect, async (req, res) => {
  try {
    const history = await History.findOne({ _id: req.params.id, userId: req.user._id });
    if (!history) {
      return res.status(404).json({ error: 'Query history not found or access denied' });
    }
    history.isFavorite = !history.isFavorite;
    await history.save();
    res.json(history);
  } catch (error) {
    console.error('Toggle favorite error:', error.message);
    res.status(500).json({ error: 'Server error updating history' });
  }
});

/**
 * @route   POST /api/queries/rerun/:id
 * @desc    Re-run a historical SQL query immediately without LLM invocation
 * @access  Private
 */
router.post('/rerun/:id', protect, async (req, res) => {
  try {
    const history = await History.findOne({ _id: req.params.id, userId: req.user._id });
    if (!history) {
      return res.status(404).json({ error: 'Query history not found or access denied' });
    }

    const dataset = await Dataset.findOne({ _id: history.datasetId, userId: req.user._id });
    if (!dataset) {
      return res.status(404).json({ error: 'Corresponding dataset not found or access denied' });
    }

    // Safety check again (just in case)
    const securityCheck = securityService.validateSQLQuery(history.generatedSQL);
    if (!securityCheck.isValid) {
      return res.status(403).json({ error: 'Security block on re-run: ' + securityCheck.error });
    }

    // Execution
    const dbResult = await dbService.executeReadOnlyQuery(dataset.filePath, history.generatedSQL);

    // Call Visualization Agent on the run result
    const dataSample = dbResult.rows.slice(0, 5);
    const schemaString = formatSchemaForPrompt(dataset.schema);
    
    const [vizResult, insights, explanation] = await Promise.all([
      aiService.runVisualizationAgent(history.question, history.generatedSQL, dataSample),
      aiService.runInsightAgent(history.question, history.generatedSQL, dbResult.rows),
      aiService.runSQLExplanationAgent(history.generatedSQL, schemaString)
    ]);

    // Update result count in history
    history.resultCount = dbResult.count;
    await history.save();

    res.json({
      question: history.question,
      generatedSQL: history.generatedSQL,
      executionResult: {
        rows: dbResult.rows,
        duration: dbResult.duration,
        count: dbResult.count
      },
      visualization: {
        chartType: vizResult.chartType || 'none',
        xAxisKey: vizResult.xAxisKey || '',
        yAxisKeys: vizResult.yAxisKeys || [],
        reason: vizResult.reason || ''
      },
      insights,
      explanation,
      historyId: history._id
    });

  } catch (error) {
    console.error('Re-run query error:', error.message);
    res.status(500).json({ error: 'Server error re-running query: ' + error.message });
  }
});

module.exports = router;
