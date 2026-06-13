const axios = require('axios');

// Fallback Model List (Priority Queue)
const MODELS = [
  'deepseek/deepseek-chat-v3-0324:free',
  'qwen/qwen3-235b-a22b:free',
  'meta-llama/llama-3.3-70b-instruct:free',
  'liquid/lfm-2.5-1.2b-instruct:free'
];

const MAX_RETRIES = 2; // 2 retries = 3 attempts total per model
const TIMEOUT_MS = 30000; // 30 seconds

/**
 * Core AI Response Generator with Model Fallback, Timeout, and Retry logic
 * @param {string} prompt - Single combined prompt string for the AI model
 * @returns {Promise<string>} - The string content of the AI response
 */
async function generateAIResponse(prompt) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const baseUrl = process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1';

  if (!apiKey) {
    console.error('CRITICAL ERROR: OPENROUTER_API_KEY is not configured in .env file.');
    throw new Error('OPENROUTER_API_KEY is missing from environment variables.');
  }

  // Iterate over models in order of priority
  for (let modelIdx = 0; modelIdx < MODELS.length; modelIdx++) {
    const currentModel = MODELS[modelIdx];
    
    // Retry loop for the current model
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      if (process.env.NODE_ENV !== 'production') {
        console.log('\n---');
        console.log('\n## AI REQUEST');
        console.log(`\nModel:\n${currentModel}`);
        console.log(`\nPrompt Length:\n${prompt.length}`);
        console.log('\n---');
      }

      const startTime = Date.now();

      try {
        const response = await axios.post(
          `${baseUrl}/chat/completions`,
          {
            model: currentModel,
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.1
          },
          {
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${apiKey}`,
              'HTTP-Referer': 'http://localhost:3000',
              'X-Title': 'Querywallah'
            },
            timeout: TIMEOUT_MS
          }
        );

        const content = response.data?.choices?.[0]?.message?.content;
        
        if (content === undefined || content === null) {
          throw new Error('Empty or invalid response payload from OpenRouter API.');
        }

        const executionTimeSec = ((Date.now() - startTime) / 1000).toFixed(1);

        if (process.env.NODE_ENV !== 'production') {
          console.log('\n---');
          console.log('\n## AI RESPONSE');
          console.log(`\nModel Used:\n${currentModel}`);
          console.log(`\nExecution Time:\n${executionTimeSec}s`);
          console.log('\n---');
        }

        // Return successful content
        return content.trim();

      } catch (error) {
        const isTimeout = error.code === 'ECONNABORTED' || error.message.includes('timeout');
        const status = error.response?.status;
        const statusText = error.response?.statusText;
        const details = error.response?.data?.error?.message || error.message;

        console.error(`Attempt ${attempt + 1} failed for model ${currentModel}. Reason: ${details} ${isTimeout ? '(Timeout)' : ''}`);

        // If we ran out of retries for this model, trigger fallback switch logging
        if (attempt === MAX_RETRIES) {
          if (modelIdx === 0) {
            console.log('\n⚠ Primary model failed');
            console.log(`\nSwitching to:\n${MODELS[1]}\n`);
          } else if (modelIdx === 1) {
            console.log('\n⚠ Secondary model failed');
            console.log(`\nSwitching to:\n${MODELS[2]}\n`);
          } else if (modelIdx === 2) {
            console.log('\n⚠ Tertiary model failed');
            console.log(`\nSwitching to:\n${MODELS[3]}\n`);
          } else {
            console.log('\n⚠ Quaternary model failed\n');
          }
        }
      }
    }
  }

  // If we reach here, all models and retries failed
  throw new Error('AI Layer Failure: All primary and fallback models failed to resolve the request.');
}

/**
 * Clean Markdown Blocks
 */
function cleanJSONString(str) {
  let cleaned = str.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
  }
  return cleaned;
}

/**
 * Agent 1: Intent Agent
 */
async function runIntentAgent(question, schemaString) {
  const prompt = `You are the Intent Agent for Querywallah. Your task is to analyze the user's natural language question (which can be in English, Hindi, or Hinglish) and identify the analytics intent based on the database schema.

Return ONLY a raw JSON object matching the format below. Do not wrap in markdown or triple backticks, and do not provide explanations:
{
  "intent": "Brief description of the query goal",
  "metrics": ["list", "of", "metrics", "to", "measure"],
  "dimensions": ["list", "of", "dimensions", "to", "group", "by"],
  "filters": ["list", "of", "filtering", "conditions"],
  "languages": ["English" | "Hindi" | "Hinglish"]
}

Database Schema Context:
${schemaString}

Analyze this question: "${question}"`;

  const responseText = await generateAIResponse(prompt);
  try {
    return JSON.parse(cleanJSONString(responseText));
  } catch (err) {
    console.error('Failed to parse Intent Agent JSON output:', responseText);
    throw new Error('Intent Agent returned invalid JSON format.');
  }
}

/**
 * Agent 2: SQL Agent (SQL Generation Agent)
 * Rules:
 * - Generate SQLite SQL only.
 * - Never generate markdown.
 * - Never generate explanations.
 * - Return SQL only.
 * - Never hallucinate tables.
 * - Never hallucinate columns.
 */
async function runSQLGenerationAgent(question, intentAnalysis, schemaString) {
  const prompt = `You are the SQL Generation Agent for Querywallah. 
Convert the user's question and the extracted analytical intent into a valid, optimized SQLite SELECT query.

Strict Rules:
1. Generate SQLite SQL only.
2. Never generate markdown. (Do not wrap in \`\`\`sql block, return the query as clean text).
3. Never generate explanations. (Only return the SQL statement itself).
4. Return SQL only.
5. Never hallucinate tables. Only use tables defined in the schema below.
6. Never hallucinate columns. Only use columns defined in the schema below.
7. Wrap table and column names in double quotes to prevent syntax errors (e.g. SELECT "user_name" FROM "users").

Database Schema Context:
${schemaString}

Intent Analysis:
${JSON.stringify(intentAnalysis, null, 2)}

Generate SQL for this question: "${question}"`;

  let sql = await generateAIResponse(prompt);
  
  // Extra safeguard: Strip standard markdown code blocks if the model ignored prompt rules
  if (sql.startsWith('```')) {
    sql = sql.replace(/^```sql\s*/i, '').replace(/```$/, '').trim();
  }
  return sql;
}

/**
 * Agent 5: Visualization Agent
 */
async function runVisualizationAgent(question, sqlQuery, dataSample) {
  const prompt = `You are the Visualization Agent for Querywallah. Based on the query, SQL structure, and the data sample, choose the most appropriate chart type.
Options: "bar" | "line" | "pie" | "area" | "none" (use "none" for single values, text results, or tabular formats that don't visualize well).

Return ONLY a raw JSON object matching the format below. Do not wrap in markdown or triple backticks, and do not provide explanations:
{
  "chartType": "bar" | "line" | "pie" | "area" | "none",
  "xAxisKey": "column_name_for_x_axis",
  "yAxisKeys": ["column_name_for_y_axis"],
  "reason": "Brief business reasoning for selecting this chart type"
}

Ensure the xAxisKey and yAxisKeys exist exactly in the data sample keys. 
For bar/line/area charts: X-axis is usually a dimension (e.g., date, city, category), and Y-axis keys are numeric metrics (e.g., user_count, total_sales).
For pie charts: X-axis represents the label (category), and Y-axis keys contain the values.

SQL Query:
${sqlQuery}

Data Sample (first 5 rows):
${JSON.stringify(dataSample, null, 2)}

User Question: "${question}"`;

  const responseText = await generateAIResponse(prompt);
  try {
    return JSON.parse(cleanJSONString(responseText));
  } catch (err) {
    console.error('Failed to parse Visualization Agent JSON output:', responseText);
    throw new Error('Visualization Agent returned invalid JSON format.');
  }
}

/**
 * Agent 6: Insight Agent (Insight Agent Rules)
 * Rules:
 * - Return business insights, trends, recommendations.
 * - Do not repeat raw database values.
 */
async function runInsightAgent(question, sqlQuery, dataRows) {
  const prompt = `You are the Insight Agent for Querywallah. Review the user's question, the executed SQL, and the resulting dataset.
Generate 2-4 high-value, professional, and business-focused insights summarizing the results.

Strict Rules:
1. Focus on business insights, trends, and actionable business recommendations.
2. Do not repeat raw database values (e.g., instead of repeating "Delhi has 3200 users", explain that "Delhi represents approximately 32% of the user base and remains the fastest-growing market").
3. Use a premium, minimal, and elite tone (Stripe-style).
4. Return clean markdown format.

Question: "${question}"
SQL Query: ${sqlQuery}
Data (first 50 rows):
${JSON.stringify(dataRows.slice(0, 50), null, 2)}`;

  return generateAIResponse(prompt);
}

/**
 * Agent 7: SQL Explanation Agent
 * Rules:
 * - Explain SQL in plain English.
 * - Target Audience: Non-technical users.
 */
async function runSQLExplanationAgent(sqlQuery, schemaString) {
  const prompt = `You are the SQL Explanation Agent for Querywallah. 
Explain this generated SQL query in plain English for a non-technical business user.

Strict Rules:
1. Explain in simple, clean, and intuitive language.
2. Highlight what tables are queried, what conditions are used to filter, and how metrics are grouped or sorted.
3. Target Audience: Non-technical users. Avoid developer jargon where possible.
4. Keep it brief and well-formatted with bullet points.

SQL Query to explain:
${sqlQuery}

Database Schema Context:
${schemaString}`;

  return generateAIResponse(prompt);
}

module.exports = {
  generateAIResponse,
  runIntentAgent,
  runSQLGenerationAgent,
  runVisualizationAgent,
  runInsightAgent,
  runSQLExplanationAgent
};
