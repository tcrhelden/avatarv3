# DevBuddy - Interactieve Leer-Avatar Upgrade 🚀

## Nieuwste Features (v2.0)

### 🎤 Spraakherkenning voor Quiz & Oefening
- Zeg je quiz-onderwerp via de microfoon
- Zeg je oefening-onderwerp via de microfoon
- Avatar luistert en genereert automatisch vragen/opgaven

### 🎯 20 Suggesties per Modus
**Quiz:**
- JavaScript Basics, HTML & CSS, React Hooks, Node.js, Python, Database Design, Web Security, Git, Docker, API Design, Machine Learning, AWS, Microservices, TypeScript, GraphQL, Cybersecurity, DevOps, Testing, UI/UX, Agile

**Oefening:**
- For Loop, Array Manipulation, String Processing, OOP, Functional Programming, Async/Await, Error Handling, Regex, Algorithm Optimization, Data Structures, SQL, API Integration, Component Design, State Management, Performance, Refactoring, Documentation, Unit Testing, Debugging, System Design

### 🧑‍🦱 Coole Jongen Avatar
- **Zonnebril** met glas effect
- **Pet** die subtiel draait
- **Rode shirt** met huidskleur
- **Bewegende mond** die natuurlijk praat
- **Animatie** voor extra levendigheid

### 🎙️ Natuurlijke Spraak
- Avatar praat voluit via ElevenLabs (of browser TTS)
- Mond beweegt synchroon met spreken
- Natuurlijke intonatie en tempo

## Hoe Gebruiken

### Start de Server
```bash
npm install  # indien nodig
npm start
```

### Quiz Mode met Stem
1. Selecteer "Quiz" van dropdown
2. Klik "🎤 Zeg onderwerp"
3. Zeg bijv: "JavaScript promises"
4. Avatar genereert automatisch 10 vragen
5. Of kies een suggestie uit de grid

### Oefening Mode met Stem
1. Selecteer "Oefening" van dropdown
2. Klik "🎤 Zeg onderwerp"
3. Zeg bijv: "Array manipulatie"
4. Avatar genereert automatisch een opgave

## API Endpoints

```
GET  /api/suggestions       → 20 quiz + 20 oefening suggesties
POST /api/quiz              → Genereer 10 meerkeuze vragen
POST /api/exercise          → Genereer oefenopgave
POST /api/speak             → Text-to-speech met ElevenLabs
POST /api/chat              → Normale chat interactie
```

## Configuratie

### .env bestand
```
OPENAI_API_KEY=your_key_here
ELEVENLABS_API_KEY=your_key_here
```

### Optioneel
- Zonder ElevenLabs: valt terug op browser TTS
- Zonder OpenAI: geen functionaliteit

## Technologie Stack
- **Frontend:** Three.js (3D Avatar), Web Speech API
- **Backend:** Express.js, OpenAI GPT-4o-mini, ElevenLabs TTS
- **Hosting:** localhost:3000

Veel leerplezier! 🎓
