# Setup Guide

## Vereisten
- Node.js geïnstalleerd
- OpenAI API key
- ElevenLabs API key (optioneel, anders valt het terug op browser TTS)

## Installatie

1. **Dependencies installeren:**
```bash
npm install
```

2. **.env bestand aanmaken:**
```
OPENAI_API_KEY=your_key_here
ELEVENLABS_API_KEY=your_key_here
```

3. **Server starten:**
```bash
npm start
```

4. **Browser openen:**
```
http://localhost:3000
```

## Verbeteringen

### 1. 🎭 Realistischere Mond
- De mond is nu een ellips-vorm in plaats van een rechthoek
- Natuurlijkere animatie met betere timing

### 2. 🎙️ Professionele Stem (ElevenLabs)
- Integratie met ElevenLabs API voor hoogwaardige Nederlandse stem
- Fallback naar browser TTS als ElevenLabs niet beschikbaar is
- Betere tempo en intonatie

### 3. 📚 Didactische Features

#### Quiz Mode
- Stel een onderwerp en antwoord in
- Avatar controleert je antwoord met AI
- Krijg feedback en een score (0-100)

#### Oefening Generator
- Genereer automatisch oefenopgaven over onderwerpen
- Includes tips en verwachte aanpak
- Avatar spreekt de opgave uit

## API Keys

### OpenAI
1. Ga naar https://platform.openai.com/api-keys
2. Maak een nieuwe key aan
3. Zet in `.env`

### ElevenLabs (optioneel)
1. Ga naar https://elevenlabs.io
2. Registreer en maak account aan
3. Kopieert je API key
4. Zet in `.env`

## Modus Wisselen
Kies in de dropdown:
- **Normale chat**: Stem vragen, krijg antwoord met code/diagram
- **Quiz**: Controleer je kennis
- **Oefening**: Krijg praktische opdrachtingen

Veel leerplezier! 🚀
