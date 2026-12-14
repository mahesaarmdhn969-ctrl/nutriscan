// ==========================================
// DATA PRESET & KONFIGURASI NUTRISCAN
// ==========================================
const DAILY_CALORIE_TARGET = 2000;
let SAMPLE_FOODS = {};

// State Aplikasi
let currentImageBase64 = null;
let currentResult = null;
let selectedSampleData = null;
let cameraStream = null;
let geminiApiKey = localStorage.getItem('nutriscan_api_key') || '';
let dailyJournal = JSON.parse(localStorage.getItem('nutriscan_journal') || '[]');

// ==========================================
// INISIALISASI DOM & MUAT JSON
// ==========================================
document.addEventListener('DOMContentLoaded', async () => {
  await loadSampleFoods();
  initApiPanel();
  initTabs();
  initUpload();
  initCamera();
  initSamples();
  initScannerActions();
  renderJournal();
});

async function loadSampleFoods() {
  try {
    const response = await fetch('foods.json');
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    SAMPLE_FOODS = await response.json();
  } catch (error) {
    console.error('Gagal memuat foods.json:', error);
  }
}

// ==========================================
// PANEL API KEY (OPSIONAL)
// ==========================================
function initApiPanel() {
  const toggleBtn = document.getElementById('toggleApiBtn');
  const apiPanel = document.getElementById('apiPanel');
  const apiInput = document.getElementById('apiKeyInput');
  const saveBtn = document.getElementById('saveApiKeyBtn');
  const statusEl = document.getElementById('apiStatus');

  if (geminiApiKey) {
    apiInput.value = geminiApiKey;
    statusEl.textContent = 'Status: Gemini API Key tersimpan (Analisis Real-Time Aktif)';
  }

  toggleBtn.addEventListener('click', () => {
    apiPanel.classList.toggle('hidden');
  });

  saveBtn.addEventListener('click', () => {
    geminiApiKey = apiInput.value.trim();
    if (geminiApiKey) {
      localStorage.setItem('nutriscan_api_key', geminiApiKey);
      statusEl.textContent = 'Status: Gemini API Key berhasil disimpan!';
    } else {
      localStorage.removeItem('nutriscan_api_key');
      statusEl.textContent = 'Status: Mode Simulasi Aktif (API Key dikosongkan)';
    }
  });
}

// ==========================================
// NAVIGASI TAB
// ==========================================
function initTabs() {
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;

      tabBtns.forEach((b) => b.classList.remove('active'));
      tabContents.forEach((c) => c.classList.remove('active'));

      btn.classList.add('active');
      document.getElementById(`tab-${target}`).classList.add('active');

      if (target === 'camera') {
        startCamera();
      } else {
        stopCamera();
      }
    });
  });
}

// ==========================================
// MODE 1: UNGGAH FOTO
// ==========================================
function initUpload() {
  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');

  dropZone.addEventListener('click', () => fileInput.click());

  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });

  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
  });

  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    if (e.dataTransfer.files.length) {
      handleImageFile(e.dataTransfer.files[0]);
    }
  });

  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length) {
      handleImageFile(e.target.files[0]);
    }
  });
}

function handleImageFile(file) {
  if (!file.type.startsWith('image/')) {
    alert('Harap pilih file gambar (JPG, PNG, atau WEBP).');
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    showPreview(e.target.result, null);
  };
  reader.readAsDataURL(file);
}

// ==========================================
// MODE 2: KAMERA WEBCAM
// ==========================================
function initCamera() {
  const captureBtn = document.getElementById('captureBtn');
  captureBtn.addEventListener('click', () => {
    const video = document.getElementById('webcamVideo');
    if (!video.srcObject) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    stopCamera();
    showPreview(dataUrl, null);
  });
}

async function startCamera() {
  const video = document.getElementById('webcamVideo');
  const errorEl = document.getElementById('cameraError');
  errorEl.classList.add('hidden');

  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' }
    });
    video.srcObject = cameraStream;
  } catch (err) {
    errorEl.classList.remove('hidden');
  }
}

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
  }
}

// ==========================================
// MODE 3: CONTOH CEPAT
// ==========================================
function initSamples() {
  document.querySelectorAll('.sample-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.sample;
      const sample = SAMPLE_FOODS[key];
      if (!sample) {
        alert('Data foods.json belum termuat. Pastikan website dibuka melalui server lokal (Live Server / TrebEdit / Netlify).');
        return;
      }

      const svgIllustration = createSampleSvgDataUrl(sample);
      showPreview(svgIllustration, sample);
    });
  });
}

function createSampleSvgDataUrl(sample) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450">
      <rect width="600" height="450" fill="${sample.bgColor}" />
      <circle cx="300" cy="200" r="110" fill="#ffffff" opacity="0.7" />
      <text x="300" y="225" font-size="110" text-anchor="middle">${sample.emoji}</text>
      <text x="300" y="365" font-family="sans-serif" font-size="24" font-weight="bold" fill="#0f172a" text-anchor="middle">${sample.name}</text>
    </svg>
  `;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

// ==========================================
// PRATINJAU & ANALISIS AI
// ==========================================
function showPreview(imageSrc, sampleData) {
  currentImageBase64 = imageSrc;
  selectedSampleData = sampleData;

  document.getElementById('previewImage').src = imageSrc;
  document.getElementById('previewContainer').classList.remove('hidden');
  document.getElementById('scanOverlay').classList.add('hidden');
}

function initScannerActions() {
  document.getElementById('resetScanBtn').addEventListener('click', () => {
    currentImageBase64 = null;
    selectedSampleData = null;
    document.getElementById('previewContainer').classList.add('hidden');
    document.getElementById('fileInput').value = '';
  });

  document.getElementById('analyzeBtn').addEventListener('click', runNutritionAnalysis);

  document.getElementById('saveJournalBtn').addEventListener('click', () => {
    if (!currentResult) return;
    dailyJournal.unshift({
      id: Date.now(),
      name: currentResult.name,
      calories: currentResult.calories,
      protein: currentResult.protein,
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    });
    saveAndRenderJournal();
  });

  document.getElementById('clearJournalBtn').addEventListener('click', () => {
    if (dailyJournal.length === 0) return;
    dailyJournal = [];
    saveAndRenderJournal();
  });
}

async function runNutritionAnalysis() {
  const scanOverlay = document.getElementById('scanOverlay');
  const analyzeBtn = document.getElementById('analyzeBtn');

  scanOverlay.classList.remove('hidden');
  analyzeBtn.disabled = true;
  analyzeBtn.textContent = 'Menganalisis...';

  try {
    let resultData;

    if (geminiApiKey && !selectedSampleData && currentImageBase64.startsWith('data:image/')) {
      resultData = await analyzeWithGemini(currentImageBase64, geminiApiKey);
    } else {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      resultData = selectedSampleData || SAMPLE_FOODS['nasi-goreng'];
    }

    if (!resultData) {
      throw new Error('Data makanan tidak ditemukan di foods.json.');
    }

    currentResult = resultData;
    renderResult(resultData);
  } catch (error) {
    alert('Gagal menganalisis gambar: ' + error.message);
  } finally {
    scanOverlay.classList.add('hidden');
    analyzeBtn.disabled = false;
    analyzeBtn.textContent = '🔍 Analisis Gizi Sekarang';
  }
}

async function analyzeWithGemini(dataUrl, apiKey) {
  const cleanKey = apiKey.trim();
  const [meta, base64Data] = dataUrl.split(',');
  const mimeType = meta.match(/:(.*?);/)[1];

  const prompt = `Analisis foto makanan ini dan berikan estimasi kandungan gizinya dalam Bahasa Indonesia.
Kembalikan HANYA objek JSON valid dengan struktur persis berikut:
{
  "name": "Nama hidangan",
  "portion": "Estimasi berat/porsi (contoh: 1 Piring ± 300g)",
  "nutriScore": "A atau B atau C atau D atau E",
  "calories": angka_kalori_kkal,
  "protein": angka_gram,
  "carbs": angka_gram,
  "fat": angka_gram,
  "fiber": angka_gram,
  "sugar": angka_gram,
  "sodium": angka_miligram,
  "advice": "Saran kesehatan singkat 1-2 kalimat"
}`;

  const response = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cleanKey
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType, data: base64Data } }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: 'application/json'
        }
      })
    }
  );

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const errMsg = errData?.error?.message || `Error HTTP ${response.status}`;
    throw new Error(`Gagal memanggil Gemini API: ${errMsg}`);
  }

  const data = await response.json();
  const rawText = data.candidates[0].content.parts[0].text
    .replace(/```json|```/g, '')
    .trim();

  return JSON.parse(rawText);
}


// ==========================================
// RENDER HASIL & JURNAL
// ==========================================
function renderResult(data) {
  document.getElementById('emptyResult').classList.add('hidden');
  document.getElementById('resultContent').classList.remove('hidden');

  document.getElementById('foodName').textContent = data.name;
  document.getElementById('foodPortion').textContent = `Estimasi porsi: ${data.portion}`;

  const badge = document.getElementById('nutriScoreBadge');
  const score = (data.nutriScore || 'B').toUpperCase();
  badge.textContent = score;
  badge.className = `nutriscore-badge score-${score.toLowerCase()}`;

  document.getElementById('calValue').textContent = data.calories;
  document.getElementById('proteinVal').textContent = `${data.protein}g`;
  document.getElementById('carbsVal').textContent = `${data.carbs}g`;
  document.getElementById('fatVal').textContent = `${data.fat}g`;

  const totalMacro = data.protein + data.carbs + data.fat || 1;
  document.getElementById('proteinBar').style.width = `${Math.min(100, (data.protein / totalMacro) * 100)}%`;
  document.getElementById('carbsBar').style.width = `${Math.min(100, (data.carbs / totalMacro) * 100)}%`;
  document.getElementById('fatBar').style.width = `${Math.min(100, (data.fat / totalMacro) * 100)}%`;

  const rows = [
    { label: 'Lemak Total', amount: `${data.fat} g`, akg: Math.round((data.fat / 67) * 100) },
    { label: 'Protein', amount: `${data.protein} g`, akg: Math.round((data.protein / 60) * 100) },
    { label: 'Karbohidrat Total', amount: `${data.carbs} g`, akg: Math.round((data.carbs / 325) * 100) },
    { label: 'Serat Pangan', amount: `${data.fiber} g`, akg: Math.round((data.fiber / 30) * 100) },
    { label: 'Gula', amount: `${data.sugar} g`, akg: Math.round((data.sugar / 50) * 100) },
    { label: 'Natrium (Garam)', amount: `${data.sodium} mg`, akg: Math.round((data.sodium / 1500) * 100) }
  ];

  const tbody = document.getElementById('nutritionTableBody');
  tbody.innerHTML = rows
    .map(
      (r) => `
      <tr>
        <td>${r.label}</td>
        <td>${r.amount}</td>
        <td>${r.akg}%</td>
      </tr>
    `
    )
    .join('');

  document.getElementById('healthAdvice').textContent = data.advice;
}

function saveAndRenderJournal() {
  localStorage.setItem('nutriscan_journal', JSON.stringify(dailyJournal));
  renderJournal();
}

function renderJournal() {
  const totalCalories = dailyJournal.reduce((sum, item) => sum + Number(item.calories || 0), 0);
  const pct = Math.min(100, Math.round((totalCalories / DAILY_CALORIE_TARGET) * 100));

  document.getElementById('headerTotalCal').textContent = `${totalCalories} / ${DAILY_CALORIE_TARGET} kkal`;
  document.getElementById('journalTotalText').textContent = `${totalCalories} / ${DAILY_CALORIE_TARGET} kkal (${pct}%)`;
  document.getElementById('journalProgressBar').style.width = `${pct}%`;

  const listEl = document.getElementById('journalList');
  if (dailyJournal.length === 0) {
    listEl.innerHTML = '<li class="journal-empty">Belum ada makanan yang dicatat hari ini.</li>';
    return;
  }

  listEl.innerHTML = dailyJournal
    .map(
      (item) => `
      <li class="journal-item">
        <div>
          <strong>${item.name}</strong>
          <div class="journal-item-meta">Pukul ${item.time} • Protein ${item.protein}g</div>
        </div>
        <div class="journal-item-right">
          <strong>${item.calories} kkal</strong>
          <button class="btn-danger-text" onclick="deleteJournalItem(${item.id})" type="button">Hapus</button>
        </div>
      </li>
    `
    )
    .join('');
}

function deleteJournalItem(id) {
  dailyJournal = dailyJournal.filter((item) => item.id !== id);
  saveAndRenderJournal();
}
