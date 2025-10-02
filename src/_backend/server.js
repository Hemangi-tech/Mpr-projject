// src/_backend/server.js
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fetch from 'node-fetch';

dotenv.config({ path: path.resolve('./src/_backend/.env') });

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
if (!GEMINI_API_KEY) {
  console.error('❌ Gemini API key is missing in .env');
} else {
  console.log('✅ Gemini API key loaded successfully');
}

/**
 * Helper: extract textual reply from many possible response shapes
 */
function extractReply(geminiData) {
  // Common shapes to try in order (safe checks)
  try {
    // 1) Google generativelanguage: candidates -> content -> parts -> text
    const c1 = geminiData?.candidates?.[0];
    if (c1) {
      // many Google responses put text under different subfields
      if (typeof c1 === 'string') return c1;
      if (c1?.content?.parts?.[0]?.text) return c1.content.parts[0].text;
      if (c1?.content?.text) return c1.content.text;
    }

    // 2) Some older endpoints / other examples
    if (geminiData?.output_text) return geminiData.output_text;
    if (geminiData?.response) {
      if (typeof geminiData.response === 'string') return geminiData.response;
      if (geminiData.response?.text) return geminiData.response.text;
    }

    // 3) If top-level choices array (OpenAI-like)
    if (geminiData?.choices?.[0]?.text) return geminiData.choices[0].text;
    if (geminiData?.choices?.[0]?.message?.content) return geminiData.choices[0].message.content;

    // 4) If generativelanguage returns "candidates" with text directly
    if (Array.isArray(geminiData?.candidates) && geminiData.candidates[0]?.text) return geminiData.candidates[0].text;

    // 5) Try stringify fallback (small)
    if (typeof geminiData === 'string' && geminiData.trim()) return geminiData;

    return null;
  } catch (e) {
    console.error('extractReply error', e);
    return null;
  }
}

app.post('/chat', async (req, res) => {
  const { message } = req.body;
  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Message is required' });
  }

  // Short system instruction to make responses concise and direct (reduces story-like answers)
  const systemPrefix = "You are a helpful assistant. Keep answers concise (1-3 short paragraphs) and directly address the user's question. If user asks for steps, return a numbered list.";

  // Build a safe request body for Google Generative Language generateContent format
  // We will try the generativelanguage endpoint first.
  const payload = {
    // model endpoint path already determines which model is used
    // contents is the simple body shape expected by many generativelanguage endpoints
    contents: [
      {
        // put a concise instruction + user message to guide the model to concise replies
        parts: [
          { text: `${systemPrefix}\n\nUser: ${message}` }
        ]
      }
    ],
    // optional tuning params if accepted
    // Note: field names accepted by the endpoint can vary by version; we still include them to encourage concise outputs.
    temperature: 0.3,
    maxOutputTokens: 400,
  };

  // Try sending to Google Generative Language endpoint using API key as query param (works for many setups).
  // If your account requires Authorization: Bearer <token> instead, the code below shows how to pass it as well.
  const googleUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;

  try {
    const resp = await fetch(googleUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // If your key requires Bearer, uncomment the following line and remove ?key=... from the URL above:
        // 'Authorization': `Bearer ${GEMINI_API_KEY}`,
      },
      body: JSON.stringify(payload),
      // set a reasonable timeout at fetch level is not standardized; rely on network behavior
    });

    // If non-2xx, collect body for logging and return helpful error
    const status = resp.status;
    const geminiData = await resp.json().catch(() => null);

    console.log('Gemini status:', status);
    console.log('Gemini raw response:', JSON.stringify(geminiData, null, 2));

    if (!geminiData) {
      // nothing parseable returned
      return res.json({ reply: "Sorry — couldn't get a response from the AI service." });
    }

    // If API returned an error object
    if (status >= 400) {
      // If Google returns an error message, try to use it for debugging
      const errMsg = geminiData?.error?.message || JSON.stringify(geminiData);
      console.error('Generative API error:', status, errMsg);
      return res.status(502).json({ error: 'Generative API returned an error', details: errMsg });
    }

    // Try extracting reply text with many fallback paths
    const extracted = extractReply(geminiData);

    if (extracted && extracted.trim().length > 0) {
      // Trim and limit size to avoid giant story returns (we still keep it useful)
      const reply = extracted.trim();
      // optional: shorten if extremely long
      const maxReplyChars = 2000;
      return res.json({ reply: reply.length > maxReplyChars ? reply.slice(0, maxReplyChars) + '...' : reply });
    }

    // fallback safe wording if no extractable reply
    console.warn('No extractable reply found in Gemini response.');
    return res.json({ reply: "Sorry, I couldn't generate a clear response. Could you rephrase your question?" });
  } catch (err) {
    console.error('Server error while calling Gemini:', err);
    // return safe fallback, but include guidance to check backend logs
    return res.status(500).json({ reply: "Server error when contacting the AI service. Check server logs." });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`)
  ;
});
