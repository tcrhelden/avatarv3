let recognition;
let selectedVoice = null;
let speakingUtterance = null;
let currentAudio = null;
let currentMode = 'normal'; // normal, quiz, exercise
let listeningForInput = null; // Wat luisteren we voor

// UI elements
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const stopSpeechBtn = document.getElementById('stopSpeechBtn');
const avatarText = document.getElementById('avatarText');
const codeEl = document.getElementById('code');
const diagramEl = document.getElementById('diagram');
const modeToggle = document.getElementById('modeToggle');
const quizSection = document.getElementById('quizSection');
const exerciseSection = document.getElementById('exerciseSection');

// --- Speech recognition init ---
function initRecognition() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alert("Browser ondersteunt geen SpeechRecognition");

  recognition = new SR();
  recognition.lang = "nl-NL";
  recognition.interimResults = false;

  recognition.onresult = async e => {
    const text = e.results[0][0].transcript;
    
    // Verschillend gedrag per modus
    if (listeningForInput === 'quiz') {
      await handleQuizVoiceInput(text);
    } else if (listeningForInput === 'exercise') {
      await handleExerciseVoiceInput(text);
    } else {
      await sendToServer(text);
    }
  };

  recognition.onend = () => {
    if (startBtn.disabled && !listeningForInput) recognition.start();
  };
}

// --- Speech synthesis (ElevenLabs or fallback) ---
async function speak(text) {
  stopSpeaking();
  startMouth();
  
  try {
    const res = await fetch("/api/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({text})
    });
    const data = await res.json();
    
    if (data.audio) {
      // ElevenLabs audio -> play and attach to WebAudio for lip-sync
      if (currentAudio && currentAudio._analyser) {
        try { currentAudio.pause(); currentAudio.currentTime = 0; } catch(e){}
      }
      const audioSrc = `data:audio/mpeg;base64,${data.audio}`;
      currentAudio = new Audio(audioSrc);
      currentAudio.crossOrigin = 'anonymous';
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const srcNode = ctx.createMediaElementSource(currentAudio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      srcNode.connect(analyser);
      analyser.connect(ctx.destination);
      currentAudio._analyser = analyser;
      currentAudio._audioCtx = ctx;
      currentAudio.onended = () => { stopMouth(); stopSpeechBtn.disabled = true; try{ctx.close()}catch(e){} };
      currentAudio.play().then(()=>{
        stopSpeechBtn.disabled = false;
        // start visualiser loop
        visualizeSpeech(currentAudio);
      }).catch(e=>{
        console.error('Audio play error', e);
      });
    } else if (data.fallback) {
      // Browser TTS fallback
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "nl-NL";
      speakingUtterance = utter;
      utter.onstart = startMouth;
      utter.onend = () => { stopMouth(); stopSpeechBtn.disabled = true; };
      speechSynthesis.speak(utter);
      stopSpeechBtn.disabled = false;
    }
  } catch(e) {
    console.error("Speech error:", e);
    // Fallback to browser TTS
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "nl-NL";
    speakingUtterance = utter;
    utter.onstart = startMouth;
    utter.onend = () => { stopMouth(); stopSpeechBtn.disabled = true; };
    speechSynthesis.speak(utter);
    stopSpeechBtn.disabled = false;
  }
}

function stopSpeaking() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
  }
  if (speechSynthesis.speaking) {
    speechSynthesis.cancel();
  }
  stopMouth();
  stopSpeechBtn.disabled = true;
}

// Visualize speech: set mouth scale according to analyser RMS
function visualizeSpeech(audioEl) {
  const analyser = audioEl._analyser;
  const bufLen = analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufLen);

  function update() {
    if (!audioEl || audioEl.paused) return;
    analyser.getByteFrequencyData(dataArray);
    let sum = 0;
    for (let i=0;i<dataArray.length;i++){ sum += dataArray[i]*dataArray[i]; }
    const rms = Math.sqrt(sum / dataArray.length) / 255; // 0..1
    // map rms to mouth scale
    const scaleY = 0.05 + rms * 1.2;
    if (mouthMesh) mouthMesh.scale.y = Math.max(0.05, scaleY);
    requestAnimationFrame(update);
  }
  update();
}

// --- Avatar 3D (Cool Smiley) ---
let scene, camera, renderer, head, mouthMesh, leftEye, rightEye, smileBody;

function initAvatar() {
  const canvas = document.getElementById("avatarCanvas");
  renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true});
  renderer.setSize(canvas.clientWidth, canvas.clientHeight);
  renderer.shadowMap.enabled = true;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe7f2ff);
  camera = new THREE.PerspectiveCamera(35, canvas.clientWidth/canvas.clientHeight, 0.1, 100);
  camera.position.set(0, 1.6, 3.6);

  const hemi = new THREE.HemisphereLight(0xffffee, 0x444444, 1.0);
  hemi.position.set(0, 20, 0);
  scene.add(hemi);

  const dir = new THREE.DirectionalLight(0xffffff, 0.8);
  dir.position.set(5, 10, 7);
  scene.add(dir);

  const yellowMat = new THREE.MeshStandardMaterial({color: 0xFFD54F, metalness: 0.1, roughness: 0.6});
  const blackMat = new THREE.MeshStandardMaterial({color: 0x111111});
  const mouthMat = new THREE.MeshStandardMaterial({color: 0x4b2e2e});

  // Smiley hoofd
  head = new THREE.Mesh(new THREE.SphereGeometry(1.0, 64, 64), yellowMat);
  head.position.y = 1.6;
  head.castShadow = true;
  scene.add(head);

  // Ogen
  leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), blackMat);
  leftEye.position.set(-0.35, 1.85, 0.92);
  scene.add(leftEye);
  rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), blackMat);
  rightEye.position.set(0.35, 1.85, 0.92);
  scene.add(rightEye);

  // Blink animatie (oogknipperen)
  setInterval(() => {
    // kleine aan/uit knipper
    leftEye.scale.y = 0.12;
    rightEye.scale.y = 0.12;
    setTimeout(() => { leftEye.scale.y = 1; rightEye.scale.y = 1; }, 200);
  }, 4000 + Math.random() * 3000);
  // Wink occasionally
  setInterval(()=>{
    if (Math.random() < 0.25) {
      // wink left
      leftEye.scale.y = 0.12;
      setTimeout(()=>{ leftEye.scale.y = 1; }, 180);
    }
  }, 7000 + Math.random()*5000);

  // Mond: halve torus voor glimlach
  const mouthGeom = new THREE.TorusGeometry(0.45, 0.08, 16, 64, Math.PI);
  mouthMesh = new THREE.Mesh(mouthGeom, mouthMat);
  mouthMesh.position.set(0, 1.35, 0.9);
  mouthMesh.rotation.x = Math.PI / 2;
  scene.add(mouthMesh);

  // Eenvoudig lijf (optioneel)
  smileBody = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 0.6), new THREE.MeshStandardMaterial({color:0x4db6ac}));
  smileBody.position.y = 0.1;
  scene.add(smileBody);

  // Duim-opsteken mesh (start hidden)
  const armMat = new THREE.MeshStandardMaterial({color:0x4db6ac});
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.12), armMat);
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.06), armMat);
  // attach to body side
  hand.position.set(0.7, 0.6, 0.2);
  thumb.position.set(0.86, 0.74, 0.2);
  hand.name = 'thumbHand';
  thumb.name = 'thumbThumb';
  hand.visible = false;
  thumb.visible = false;
  scene.add(hand);
  scene.add(thumb);

  animate();
}

let mouthInterval;
function startMouth() {
  clearInterval(mouthInterval);
  mouthInterval = setInterval(()=>{
    mouthMesh.scale.y = 0.3 + Math.random()*0.9;
  },100);
}
function stopMouth() {
  clearInterval(mouthInterval);
  mouthMesh.scale.y = 0.05;
}

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene,camera);
}

// --- server call ---
async function sendToServer(text) {
  avatarText.textContent = "Even nadenken...";
  const r = await fetch("/api/chat", {
    method:"POST",
    headers:{ "Content-Type":"application/json" },
    body: JSON.stringify({message:text})
  });
  const data = await r.json();

  avatarText.textContent = data.answer || "";
  codeEl.textContent = data.code || "/* geen code ontvangen */";
  Prism.highlightAll();

  if (data.mermaid) {
    mermaid.render("dia"+Date.now(), data.mermaid, svg => {
      diagramEl.innerHTML = svg;
    });
  } else {
    diagramEl.innerHTML = "";
  }

  speak(data.answer);
}

// --- Mode management ---
function setMode(mode) {
  currentMode = mode;
  quizSection.style.display = mode === 'quiz' ? 'block' : 'none';
  exerciseSection.style.display = mode === 'exercise' ? 'block' : 'none';
  document.getElementById('responseBlock').style.display = mode === 'normal' ? 'block' : 'none';
}

// --- event listeners ---
startBtn.onclick = () => {
  initRecognition();
  recognition.start();
  startBtn.disabled = true;
  stopBtn.disabled = false;
};

stopBtn.onclick = () => {
  if (recognition) recognition.stop();
  startBtn.disabled = false;
  stopBtn.disabled = true;
};

stopSpeechBtn.onclick = () => {
  stopSpeaking();
};

if (modeToggle) {
  modeToggle.onchange = (e) => {
    setMode(e.target.value);
  };
}

document.getElementById('generateExerciseBtn')?.addEventListener('click', async () => {
  const topic = document.getElementById('exerciseTopic').value;
  if (!topic) return alert('Vul topic in');
  const age = document.getElementById('exerciseAge')?.value || '';
  
  const res = await fetch('/api/exercise', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({topic, age})
  });
  const data = await res.json();
  
  const taskDiv = document.getElementById('exerciseTask');
  taskDiv.innerHTML = `
    <h4>Opgave:</h4>
    <p>${data.task}</p>
    <h4>Tips:</h4>
    <ul>${data.hints.map(h => `<li>${h}</li>`).join('')}</ul>
    <h4>Aanpak:</h4>
    <p>${data.expectedApproach}</p>
  `;
  speak(data.task);
});

// Voorbeeld-knoppen (zonder microfoon)
document.getElementById('examplesQuizBtn')?.addEventListener('click', () => {
  loadAndShowSuggestions('quiz');
});
document.getElementById('examplesExerciseBtn')?.addEventListener('click', () => {
  loadAndShowSuggestions('exercise');
});

// --- Spraakherkenning voor quiz en oefening ---
async function handleQuizVoiceInput(text) {
  listeningForInput = null;
  document.getElementById('quizTopic').value = text;
  speak(`Quiz onderwerp: ${text}. Genereer ik nu de vragen.`);
  
  // Trigger quiz generation
  const quizBtn = document.getElementById('generateQuizBtn');
  quizBtn?.click();
}

async function handleExerciseVoiceInput(text) {
  listeningForInput = null;
  document.getElementById('exerciseTopic').value = text;
  speak(`Oefening onderwerp: ${text}. Genereer ik nu de opgave.`);
  
  // Trigger exercise generation
  const exerciseBtn = document.getElementById('generateExerciseBtn');
  exerciseBtn?.click();
}

// --- Suggesties laden en tonen ---
async function loadAndShowSuggestions(mode) {
  try {
    const res = await fetch('/api/suggestions');
    const data = await res.json();
    
    const suggestionList = mode === 'quiz' 
      ? data.quizzes 
      : data.exercises;
    
    let html = `<h4>20 Opties (zeg een onderwerp of klik):</h4><div class="suggestions-grid">`;
    suggestionList.forEach(sugg => {
      const action = mode === 'quiz' 
        ? `document.getElementById('quizTopic').value = '${sugg}'; document.getElementById('generateQuizBtn').click();`
        : `document.getElementById('exerciseTopic').value = '${sugg}'; document.getElementById('generateExerciseBtn').click();`;
      
      html += `<button onclick="${action}" class="suggestion-btn">${sugg}</button>`;
    });
    html += `</div>`;
    
    const contentDiv = mode === 'quiz' 
      ? document.getElementById('quizContent') 
      : document.getElementById('exerciseTask');
    
    if (contentDiv) {
      contentDiv.innerHTML = html;
    }
  } catch(e) {
    console.error("Kon suggesties niet laden", e);
  }
}

// --- Event listeners ---
startBtn.onclick = () => {
  initRecognition();
  recognition.start();
  startBtn.disabled = true;
  stopBtn.disabled = false;
};

stopBtn.onclick = () => {
  if (recognition) recognition.stop();
  startBtn.disabled = false;
  stopBtn.disabled = true;
};

stopSpeechBtn.onclick = () => {
  stopSpeaking();
};

if (modeToggle) {
  modeToggle.onchange = (e) => {
    setMode(e.target.value);
  };
}

// Buttons voor spraakherkenning starten
document.getElementById('voiceQuizBtn')?.addEventListener('click', () => {
  initRecognition();
  listeningForInput = 'quiz';
  speak('Zeg een quiz onderwerp');
  recognition.start();
  loadAndShowSuggestions('quiz');
});

document.getElementById('voiceExerciseBtn')?.addEventListener('click', () => {
  initRecognition();
  listeningForInput = 'exercise';
  speak('Zeg een oefening onderwerp');
  recognition.start();
  loadAndShowSuggestions('exercise');
});

document.getElementById('generateQuizBtn')?.addEventListener('click', async () => {
  const topic = document.getElementById('quizTopic').value;
  if (!topic) return alert('Vul onderwerp in');

  document.getElementById('quizContent').innerHTML = '<p>Vragen genereren...</p>';
  const res = await fetch('/api/quiz', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({topic})
  });
  const data = await res.json();

  if (!data.questions || data.questions.length === 0) {
    document.getElementById('quizContent').innerHTML = '<p>Kon vragen niet genereren.</p>';
    return;
  }

  // Helper to parse option text (strip leading 'A) ')
  function optionText(optStr) {
    const idx = optStr.indexOf(')');
    return idx >= 0 ? optStr.slice(idx+2).trim() : optStr;
  }

  // Apply shuffling if requested
  const doShuffle = document.getElementById('shuffleOptions')?.checked;
  let questions = JSON.parse(JSON.stringify(data.questions));

  // Convert options to objects and preserve correct by matching text
  questions = questions.map(q => {
    const opts = q.options.map(o => ({raw: o, text: optionText(o)}));
    let correctText = '';
    if (q.correct) {
      // find option with matching letter
      const letter = q.correct.trim().charAt(0).toUpperCase();
      const found = q.options.find(o => o.trim().charAt(0).toUpperCase() === letter);
      correctText = found ? optionText(found) : '';
    }
    return {question: q.question, options: opts, correctText, explanation: q.explanation};
  });

  if (doShuffle) {
    // shuffle questions
    questions = shuffleArray(questions);
    // shuffle options per question
    questions.forEach(q => { q.options = shuffleArray(q.options); });
  }

  // Build HTML and set new letters A-D
  let quizHTML = '';
  questions.forEach((q, idx) => {
    let optsHtml = '';
    const letters = ['A','B','C','D'];
    q.options.forEach((opt, i) => {
      const letter = letters[i] || String.fromCharCode(65 + i);
      optsHtml += `\n        <label style="display:block; margin:8px 0; padding:8px; border:1px solid #ddd; border-radius:3px; cursor:pointer;">\n          <input type=\"radio\" name=\"q${idx}\" value=\"${letter}\" style=\"margin-right:8px;\">\n          ${letter}) ${escapeHtml(opt.text)}\n        </label>`;
    });

    // find new correct letter by matching text
    let newCorrect = '';
    for (let i=0;i<q.options.length;i++){
      if (q.options[i].text === q.correctText) { newCorrect = letters[i]; break; }
    }

    quizHTML += `\n      <div class=\"quiz-question\" style=\"margin-bottom:20px; padding:15px; background:#f9f9f9; border-radius:5px;\">\n        <h4>Vraag ${idx+1}: ${escapeHtml(q.question)}</h4>\n        <div class=\"options\">${optsHtml}\n        </div>\n        <button class=\"checkAnswerBtn\" data-question-id=\"${idx}\" data-correct=\"${newCorrect}\" data-explanation=\"${escapeHtml(q.explanation || '')}\" style=\"margin-top:10px; padding:8px 15px; background:#0066ff; color:white; border:none; border-radius:3px; cursor:pointer;\">Controleer</button>\n        <div class=\"answer-result-${idx}\" style=\"margin-top:10px;\"></div>\n      </div>`;
  });

  document.getElementById('quizContent').innerHTML = quizHTML;

  // Event listeners voor antwoord checken
  document.querySelectorAll('.checkAnswerBtn').forEach(btn => {
    btn.addEventListener('click', function() {
      const idx = this.dataset.questionId;
      const correctAnswer = this.dataset.correct;
      const explanation = this.dataset.explanation;
      const userAnswer = document.querySelector(`input[name="q${idx}"]:checked`)?.value;

      if (!userAnswer) return alert('Selecteer een antwoord');

      const isCorrect = userAnswer === correctAnswer;
      const resultDiv = document.querySelector(`.answer-result-${idx}`);
      resultDiv.innerHTML = `\n        <div style=\"${isCorrect ? 'color:green; background:#e8f5e9' : 'color:red; background:#ffebee'}; padding:10px; border-radius:3px; border-left:4px solid ${isCorrect ? 'green' : 'red'}\">\n          <strong>${isCorrect ? '✓ Juist!' : '✗ Onjuist'}</strong>\n          <p>${escapeHtml(explanation)}</p>\n        </div>\n      `;

      if (isCorrect) {
        speak(`Juist! ${explanation}`);
        showThumbUp();
      } else {
        speak(`Onjuist. Het juiste antwoord is ${correctAnswer}. ${explanation}`);
      }
    });
  });

  speak(`Quiz over ${topic} geladen. ${questions.length} vragen klaar.`);
});

// Helper functions
function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function escapeHtml(text) {
  if (!text) return '';
  return text.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function showThumbUp() {
  const hand = scene.getObjectByName('thumbHand');
  const thumb = scene.getObjectByName('thumbThumb');
  if (!hand || !thumb) return;
  hand.visible = true; thumb.visible = true;
  // animate rotation and slight translation for thumb-up
  const startPosHandY = hand.position.y;
  const startPosThumbY = thumb.position.y;
  let t = 0;
  const anim = setInterval(()=>{
    t += 0.06;
    hand.rotation.z = Math.sin(t*3) * 0.15;
    thumb.rotation.x = -Math.sin(t*4) * 0.6;
    hand.position.y = startPosHandY + Math.abs(Math.sin(t))*0.18;
    thumb.position.y = startPosThumbY + Math.abs(Math.sin(t))*0.18;
    if (t > 1.8) {
      clearInterval(anim);
      // hold then reset
      setTimeout(()=>{
        hand.rotation.set(0,0,0); thumb.rotation.set(0,0,0);
        hand.position.y = startPosHandY; thumb.position.y = startPosThumbY;
        hand.visible=false; thumb.visible=false;
      },700);
    }
  },16);
}

// Export to PDF (uses html2canvas + jsPDF)
async function exportElementToPDF(element, filename) {
  const el = document.getElementById(element);
  if (!el) return alert('Element niet gevonden');
  try {
    const canvas = await html2canvas(el, {scale:2});
    const imgData = canvas.toDataURL('image/png');
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({orientation: 'portrait'});
    const imgProps = pdf.getImageProperties(imgData);
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
    pdf.save(filename || 'export.pdf');
  } catch(e) { console.error(e); alert('Kon PDF niet genereren'); }
}

document.getElementById('exportQuizBtn')?.addEventListener('click', () => {
  exportQuizToTextPDF('quizContent', 'quiz.pdf');
});
document.getElementById('exportExerciseBtn')?.addEventListener('click', () => {
  exportExerciseToTextPDF('exerciseTask', 'exercise.pdf');
});

// Text-based PDF export using jsPDF text layout
function exportQuizToTextPDF(quizContainerId, filename) {
  const container = document.getElementById(quizContainerId);
  if (!container) return alert('Quiz-inhoud niet gevonden');
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  let y = margin;
  doc.setFontSize(14);
  doc.text('Quiz', pageWidth/2, y, { align: 'center' });
  y += 8;
  doc.setFontSize(11);

  const questions = container.querySelectorAll('.quiz-question');
  if (!questions || questions.length === 0) {
    // fallback: export plain innerText
    const text = container.innerText || 'Geen quiz gevonden';
    const lines = doc.splitTextToSize(text, pageWidth - margin*2);
    doc.text(lines, margin, y);
    doc.save(filename || 'quiz.pdf');
    return;
  }

  questions.forEach((qEl, idx) => {
    const qTitle = qEl.querySelector('h4')?.innerText || `Vraag ${idx+1}`;
    const opts = Array.from(qEl.querySelectorAll('.options label')).map(l => l.innerText.trim());
    const explanation = qEl.querySelector('.checkAnswerBtn')?.dataset.explanation || '';

    // write question
    const qLines = doc.splitTextToSize(`${idx+1}. ${qTitle}`, pageWidth - margin*2);
    if (y + qLines.length*6 > doc.internal.pageSize.getHeight() - margin) {
      doc.addPage(); y = margin;
    }
    doc.text(qLines, margin, y);
    y += qLines.length * 6 + 2;

    // write options
    opts.forEach(opt => {
      const optLines = doc.splitTextToSize(`- ${opt}`, pageWidth - margin*2 - 8);
      if (y + optLines.length*6 > doc.internal.pageSize.getHeight() - margin) { doc.addPage(); y = margin; }
      doc.text(optLines, margin + 6, y);
      y += optLines.length * 6 + 2;
    });

    if (explanation) {
      const exLines = doc.splitTextToSize(`Uitleg: ${explanation}`, pageWidth - margin*2);
      if (y + exLines.length*6 > doc.internal.pageSize.getHeight() - margin) { doc.addPage(); y = margin; }
      doc.setTextColor(80);
      doc.text(exLines, margin, y);
      y += exLines.length * 6 + 6;
      doc.setTextColor(0);
    } else {
      y += 4;
    }
  });

  doc.save(filename || 'quiz.pdf');
}

function exportExerciseToTextPDF(exerciseContainerId, filename) {
  const container = document.getElementById(exerciseContainerId);
  if (!container) return alert('Oefening niet gevonden');
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  let y = margin;
  doc.setFontSize(14);
  doc.text('Oefening', pageWidth/2, y, { align: 'center' });
  y += 8;
  doc.setFontSize(11);

  // title / opgave
  const h4s = container.querySelectorAll('h4');
  h4s.forEach(h => {
    const lines = doc.splitTextToSize(h.innerText, pageWidth - margin*2);
    if (y + lines.length*6 > doc.internal.pageSize.getHeight() - margin) { doc.addPage(); y = margin; }
    doc.text(lines, margin, y);
    y += lines.length * 6 + 4;
  });

  // paragraphs
  const paras = container.querySelectorAll('p');
  paras.forEach(p => {
    const lines = doc.splitTextToSize(p.innerText, pageWidth - margin*2);
    if (y + lines.length*6 > doc.internal.pageSize.getHeight() - margin) { doc.addPage(); y = margin; }
    doc.text(lines, margin, y);
    y += lines.length * 6 + 4;
  });

  // lists (tips)
  const uls = container.querySelectorAll('ul');
  uls.forEach(ul => {
    const items = ul.querySelectorAll('li');
    items.forEach(li => {
      const lines = doc.splitTextToSize(`- ${li.innerText}`, pageWidth - margin*2 - 6);
      if (y + lines.length*6 > doc.internal.pageSize.getHeight() - margin) { doc.addPage(); y = margin; }
      doc.text(lines, margin + 6, y);
      y += lines.length * 6 + 2;
    });
  });

  doc.save(filename || 'exercise.pdf');
}

// Start toets (test) - schakelt in toetsmodus met timer en eindbeoordeling
document.getElementById('startTestBtn')?.addEventListener('click', () => {
  const quizDiv = document.getElementById('quizContent');
  if (!quizDiv || !quizDiv.querySelector('.quiz-question')) return alert('Genereer eerst de vragen.');

  const timeMin = parseFloat(document.getElementById('quizTimeLimit')?.value) || 0;
  const timeSec = Math.max(0, Math.floor(timeMin * 60));

  // Add header with timer and submit
  const header = document.createElement('div');
  header.id = 'testHeader';
  header.style.display = 'flex';
  header.style.alignItems = 'center';
  header.style.justifyContent = 'space-between';
  header.style.marginBottom = '10px';

  const timerEl = document.createElement('div');
  timerEl.id = 'testTimer';
  timerEl.style.fontWeight = 'bold';
  timerEl.textContent = timeSec > 0 ? `Tijd over: ${formatTime(timeSec)}` : 'Geen tijdslimiet';

  const submitBtn = document.createElement('button');
  submitBtn.textContent = 'Beëindig en beoordeel toets';
  submitBtn.style.padding = '8px 12px';
  submitBtn.style.background = '#3f51b5';
  submitBtn.style.color = 'white';
  submitBtn.style.border = 'none';
  submitBtn.style.borderRadius = '4px';
  submitBtn.style.cursor = 'pointer';

  header.appendChild(timerEl);
  header.appendChild(submitBtn);
  quizDiv.prepend(header);

  let remaining = timeSec;
  let timerInterval = null;
  if (timeSec > 0) {
    timerInterval = setInterval(()=>{
      remaining -= 1;
      timerEl.textContent = `Tijd over: ${formatTime(remaining)}`;
      if (remaining <= 0) {
        clearInterval(timerInterval);
        alert('Tijd is om! De toets wordt nu beoordeeld.');
        gradeTest();
      }
    }, 1000);
  }

  submitBtn.addEventListener('click', ()=>{
    if (timerInterval) clearInterval(timerInterval);
    gradeTest();
  });

  function gradeTest(){
    const questions = quizDiv.querySelectorAll('.quiz-question');
    let correct = 0;
    questions.forEach((qEl, idx) => {
      const selected = qEl.querySelector(`input[name="q${idx}"]:checked`)?.value || '';
      const checkBtn = qEl.querySelector('.checkAnswerBtn');
      const correctAnswer = checkBtn?.dataset.correct || '';
      const explanation = checkBtn?.dataset.explanation || '';
      const isCorrect = selected === correctAnswer;
      if (isCorrect) correct += 1;
      const resultDiv = qEl.querySelector(`.answer-result-${idx}`);
      if (resultDiv) {
        resultDiv.innerHTML = `\n          <div style=\"${isCorrect ? 'color:green; background:#e8f5e9' : 'color:red; background:#ffebee'}; padding:10px; border-radius:3px; border-left:4px solid ${isCorrect ? 'green' : 'red'}\">\n            <strong>${isCorrect ? '✓ Juist' : '✗ Onjuist'}</strong>\n            <p>${escapeHtml(explanation)}</p>\n          </div>`;
      }
    });
    const score = Math.round((correct / questions.length) * 100);
    const resultSummary = document.createElement('div');
    resultSummary.style.marginTop = '12px';
    resultSummary.innerHTML = `<h3>Toetsresultaat: ${score}/100 (${correct} van ${questions.length})</h3>`;
    quizDiv.appendChild(resultSummary);
    speak(`Je score is ${score} van de honderd.`);
    // show big thumb if score >= 70
    if (score >= 70) showThumbUp();
  }
});

function formatTime(sec){
  const m = Math.floor(sec/60); const s = sec%60; return `${m}:${s.toString().padStart(2,'0')}`;
}

initAvatar();
