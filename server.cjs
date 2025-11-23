const express = require('express');
const dotenv = require('dotenv');
const bodyParser = require('body-parser');
// Use built-in fetch (Node 18+) instead of axios/openai SDK to avoid packaging issues
const OpenAI = require('openai'); 
const path = require('path');

dotenv.config();
const app = express();
app.use(bodyParser.json());

// Serve static files correctly when packaged with pkg
const isPkg = typeof process.pkg !== 'undefined';
let baseDir = process.cwd();
if (isPkg) {
  const execDir = path.dirname(process.execPath);
  const candidate1 = execDir; // dist where exe lives
  const candidate2 = path.join(execDir, '..'); // parent, likely project root when exe is in dist/
  if (require('fs').existsSync(path.join(candidate1, 'index.html'))) baseDir = candidate1;
  else if (require('fs').existsSync(path.join(candidate2, 'index.html'))) baseDir = candidate2;
  else baseDir = execDir; // fallback to execDir
} else {
  baseDir = process.cwd();
}
app.use(express.static(baseDir));

// We'll call OpenAI REST API directly using fetch to avoid packaging the SDK
const OPENAI_KEY = process.env.OPENAI_API_KEY;

async function callOpenAI(messages, max_tokens = 700) {
  if (!OPENAI_KEY) throw new Error('OPENAI_API_KEY not set');
  const resp = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + OPENAI_KEY },
    body: JSON.stringify({ model: 'gpt-4o-mini', messages, max_tokens })
  });
  if (!resp.ok) {
    const txt = await resp.text();
    throw new Error('OpenAI error ' + resp.status + ': ' + txt);
  }
  return await resp.json();
}

const elevenLabsKey = process.env.ELEVENLABS_API_KEY;
let elevenLabsWarned = false;

async function generateSpeech(text) {
  if (!elevenLabsKey) {
    if (!elevenLabsWarned) {
      console.log('⚠️  ElevenLabs API key niet ingesteld, fallback naar browser TTS');
      elevenLabsWarned = true;
    }
    return null;
  }
  try {
    const resp = await fetch('https://api.elevenlabs.io/v1/text-to-speech/21m00Tcm4TlvDq8ikWAM', {
      method: 'POST',
      headers: { 'xi-api-key': elevenLabsKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text, model_id: 'eleven_monolingual_v1', voice_settings: { stability: 0.5, similarity_boost: 0.75 } })
    });
    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error('ElevenLabs response ' + resp.status + ': ' + txt);
    }
    const arrayBuffer = await resp.arrayBuffer();
    return Buffer.from(arrayBuffer).toString('base64');
  } catch (e) {
    console.error('ElevenLabs fout:', e && e.message ? e.message : e);
    return null;
  }
}

app.post('/api/chat', async (req, res) => {
  try {
    const msg = req.body.message || '';
    const reply = await callOpenAI([
      { role: 'system', content: 'Geef uitleg plus een voorbeeld. Antwoord in JSON: { "answer":"uitleg", "code":"voorbeeldcode", "mermaid":"optionale diagram" }' },
      { role: 'user', content: msg }
    ], 700);
    let parsed;
    try { parsed = JSON.parse(reply.choices[0].message.content); } catch { parsed = { answer: reply.choices[0].message.content }; }
    res.json(parsed);
  } catch (e) {
    console.error('chat error', e && e.message ? e.message : e);
    res.status(500).json({ error: 'server error' });
  }
});

app.post('/api/speak', async (req, res) => {
  try {
    const text = req.body.text || '';
    const audio = await generateSpeech(text);
    if (audio) res.json({ audio }); else res.json({ audio: null, fallback: true });
  } catch (e) {
    res.status(500).json({ error: 'speech generation error' });
  }
});

app.post('/api/quiz', async (req, res) => {
  try {
    const topic = req.body.topic || '';
    const reply = await callOpenAI([
      { role: 'system', content: `Je bent een leraar. Genereer 10 meerkeuze vragen over het gegeven onderwerp. Antwoord ALLEEN in JSON met geen extra tekst: { "questions": [ { "id": 1, "question": "vraag tekst?", "options": ["A) optie1","B) optie2","C) optie3","D) optie4"], "correct": "A", "explanation": "waarom is dit correct" } ] }` },
      { role: 'user', content: `Maak 10 meerkeuze vragen over: ${topic}` }
    ], 2000);
    let parsed;
    try { parsed = JSON.parse(reply.choices[0].message.content); } catch { parsed = { questions: [] }; }
    res.json(parsed);
  } catch (e) {
    res.status(500).json({ error: 'quiz error' });
  }
});

app.post('/api/quiz/check', async (req, res) => {
  try {
    const question = req.body.question || '';
    const userAnswer = req.body.userAnswer || '';
    const correctAnswer = req.body.correctAnswer || '';
    const explanation = req.body.explanation || '';
    const isCorrect = userAnswer.toUpperCase().trim() === correctAnswer.toUpperCase().trim();
    res.json({ correct: isCorrect, feedback: explanation, score: isCorrect ? 100 : 0 });
  } catch (e) {
    res.status(500).json({ error: 'quiz check error' });
  }
});

app.post('/api/exercise', async (req, res) => {
  try {
    const topic = req.body.topic || '';
    const age = req.body.age || '';
    const ageText = age ? `voor een leerling van ongeveer ${age} jaar` : 'voor een leerling';
    const systemPrompt = `Je bent een didactische assistent. Maak één kant-en-klare oefenopgave, bedoeld voor een leerling (geen instructie voor de docent). De opgave moet passen bij de leeftijd: ${ageText}. Antwoord ALLEEN in JSON, zonder extra tekst, met dit formaat:\n{\n  "task": "tekst van de opdracht zoals je die direct aan een leerling zou geven",\n  "hints": ["kort bruikbare hint 1","hint 2"],\n  "expectedApproach": "korte omschrijving hoe de leerling de opgave kan aanpakken (in leerlingtaal)",\n  "estimatedMinutes": 15\n}`;
    const reply = await callOpenAI([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Maak een oefenopgave over: ${topic} ${age ? `(leeftijd: ${age})` : ''}` }
    ], 600);
    let parsed;
    try { parsed = JSON.parse(reply.choices[0].message.content); } catch { parsed = { task: 'Kon opgave niet genereren', hints: [], expectedApproach: '', estimatedMinutes: 0 }; }
    res.json(parsed);
  } catch (e) {
    console.error('exercise generation error', e);
    res.status(500).json({ error: 'exercise error' });
  }
});

app.get('/api/suggestions', (req, res) => {
  const suggestions = {
    quizzes: [
      'JavaScript Basics','HTML & CSS Fundamentals','React Hooks','Node.js Express','Python Programmeren','Database Design','Web Security','Git & Version Control','Docker & Containerization','API Design REST','Machine Learning Basics','Cloud Computing AWS','Microservices Architecture','TypeScript Advanced','GraphQL Queries','Cybersecurity Essentials','DevOps Practices','Testing & QA','UI/UX Design Principles','Agile Methodologies'
    ],
    exercises: [
      'For Loop Implementation','Array Manipulation','String Processing','Object Oriented Design','Functional Programming','Async/Await Patterns','Error Handling','Regular Expressions','Algorithm Optimization','Data Structure Selection','Database Queries SQL','API Integration','Component Design','State Management','Performance Tuning','Code Refactoring','Documentation Writing','Unit Testing','Debugging Techniques','System Design'
    ]
  };
  res.json(suggestions);
});

app.listen(3000, () => {
  console.log('Server op 3000');
  console.log('Serving static from:', baseDir);
});
