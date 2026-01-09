// ==================== //
// API Configuration
// ==================== //
const API_URL = 'http://localhost:5000/api/analyze';

// ==================== //
// Screen Management
// ==================== //
const screens = {
    welcome: document.getElementById('welcomeScreen'),
    upload: document.getElementById('uploadScreen'),
    loading: document.getElementById('loadingScreen'),
    results: document.getElementById('resultsScreen')
};

function showScreen(screenName) {
    Object.values(screens).forEach(screen => screen.classList.remove('active'));
    screens[screenName].classList.add('active');
}

// ==================== //
// Welcome Screen
// ==================== //
document.getElementById('startBtn').addEventListener('click', () => {
    showScreen('upload');
});

document.getElementById('backToWelcome').addEventListener('click', () => {
    resetUpload();
    showScreen('welcome');
});

// ==================== //
// Upload Area
// ==================== //
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const fileBtn = document.getElementById('fileBtn');
const previewArea = document.getElementById('previewArea');
const previewImage = document.getElementById('previewImage');
const changePhotoBtn = document.getElementById('changePhotoBtn');
const analyzeBtn = document.getElementById('analyzeBtn');
let selectedFile = null;

// Click handlers
fileBtn.addEventListener('click', () => fileInput.click());

uploadArea.addEventListener('click', (e) => {
    if (e.target === uploadArea || e.target.closest('.upload-icon') || e.target.closest('.upload-text')) {
        fileInput.click();
    }
});

fileInput.addEventListener('change', (e) => handleFile(e.target.files[0]));

// Drag and drop
uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('drag-over');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('drag-over');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');
    handleFile(e.dataTransfer.files[0]);
});

function handleFile(file) {
    if (!file) return;

    const validTypes = ['image/jpeg', 'image/png', 'image/jpg'];
    if (!validTypes.includes(file.type)) {
        alert('Lütfen sadece JPG veya PNG formatında fotoğraf yükleyin.');
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        alert('Dosya boyutu çok büyük. Lütfen 10MB\'dan küçük bir fotoğraf seçin.');
        return;
    }

    selectedFile = file;

    const reader = new FileReader();
    reader.onload = (e) => {
        previewImage.src = e.target.result;
        uploadArea.style.display = 'none';
        previewArea.style.display = 'block';
    };
    reader.readAsDataURL(file);
}

changePhotoBtn.addEventListener('click', () => resetUpload());

function resetUpload() {
    selectedFile = null;
    fileInput.value = '';
    previewImage.src = '';
    uploadArea.style.display = 'block';
    previewArea.style.display = 'none';
}

// ==================== //
// Analysis
// ==================== //
analyzeBtn.addEventListener('click', async () => {
    if (!selectedFile) return;

    showScreen('loading');

    try {
        const results = await analyzeImage(selectedFile);
        displayResults(results);
        showScreen('results');
    } catch (error) {
        console.error('❌ Analiz hatası:', error);
        alert('Analiz sırasında bir hata oluştu. Lütfen web_api.py\'nin çalıştığından emin olun.');
        showScreen('upload');
    }
});

async function analyzeImage(file) {
    try {
        const formData = new FormData();
        formData.append('image', file);

        console.log('📤 Fotoğraf Roboflow Version 5 ile analiz ediliyor...');

        const response = await fetch(API_URL, {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`API hatası (${response.status}): ${errorText}`);
        }

        const result = await response.json();
        console.log('✅ Roboflow Version 5 sonuçları alındı:', result);
        console.log(`   📊 Tespit: ${result.detections?.length || 0} malzeme`);

        return result;

    } catch (error) {
        console.error('❌ API çağrısı başarısız:', error);
        throw error;
    }
}

// ==================== //
// Canvas Annotation
// ==================== //
function drawAnnotatedImage(imageSrc, detections) {
    const canvas = document.getElementById('annotationCanvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    img.onload = function () {
        console.log('🖼️ Canvas çiziliyor:', img.width, 'x', img.height);

        canvas.width = img.width;
        canvas.height = img.height;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);

        detections.forEach(detection => {
            const { bbox, status, name, confidence } = detection;

            const x = bbox[0] * img.width;
            const y = bbox[1] * img.height;
            const width = bbox[2] * img.width;
            const height = bbox[3] * img.height;

            const color = status === 'detected' ? '#5FB3A2' : '#E8A55D';
            const bgColor = status === 'detected'
                ? 'rgba(95, 179, 162, 0.15)'
                : 'rgba(232, 165, 93, 0.15)';

            ctx.fillStyle = bgColor;
            ctx.fillRect(x, y, width, height);

            ctx.strokeStyle = color;
            ctx.lineWidth = 3;
            ctx.strokeRect(x, y, width, height);

            const label = `${name} (${Math.round(confidence * 100)}%)`;
            ctx.font = 'bold 14px Inter, sans-serif';
            const textMetrics = ctx.measureText(label);
            const textWidth = textMetrics.width + 12;
            const textHeight = 24;

            const labelY = y > textHeight + 5 ? y - 5 : y + height + textHeight;

            ctx.fillStyle = color;
            ctx.fillRect(x, labelY - textHeight, textWidth, textHeight);

            ctx.fillStyle = '#FFFFFF';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, x + 6, labelY - textHeight / 2);
        });

        console.log(`✅ ${detections.length} tespit canvas'a çizildi`);
    };

    img.src = imageSrc;
}

// ==================== //
// Results Display
// ==================== //
function displayResults(results) {
    const overallStatus = document.getElementById('overallStatus');
    const presentItems = document.getElementById('presentItems');
    const missingItems = document.getElementById('missingItems');

    // Canvas'ı temizle
    const canvas = document.getElementById('annotationCanvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Canvas çiz
    if (results.detections && results.detections.length > 0 && results.imageData) {
        console.log('🎨 Canvas çiziliyor:', results.detections.length, 'tespit');
        drawAnnotatedImage(results.imageData, results.detections);
    } else if (results.imageData) {
        const img = new Image();
        img.onload = function () {
            canvas.width = img.width;
            canvas.height = img.height;
            ctx.drawImage(img, 0, 0);
        };
        img.src = results.imageData;
    }

    // Status
    overallStatus.className = 'overall-status';
    if (results.overallStatus === 'complete') {
        overallStatus.classList.add('complete');
        overallStatus.innerHTML = '<p class="status-text">🎉 Harika! İlk yardım çantanız tam donanımlı.</p>';
    } else {
        overallStatus.classList.add('incomplete');
        overallStatus.innerHTML = '<p class="status-text">⚠️ Çantanızda bazı önerilen malzemeler henüz bulunmuyor.</p>';
    }

    // Present items
    presentItems.innerHTML = '';
    if (results.presentItems && results.presentItems.length > 0) {
        results.presentItems.forEach(item => {
            presentItems.appendChild(createItemCard(item, 'present'));
        });
    } else {
        presentItems.innerHTML = '<div class="empty-state"><p>Maalesef çantanızda tespit edilen malzeme bulunmamaktadır.</p></div>';
    }

    // Missing items
    missingItems.innerHTML = '';
    if (results.missingItems && results.missingItems.length > 0) {
        results.missingItems.forEach(item => {
            missingItems.appendChild(createItemCard(item, 'missing'));
        });
    } else {
        missingItems.innerHTML = '<div class="empty-state"><p>Tebrikler! Tüm önerilen malzemeler çantanızda mevcut.</p></div>';
    }
}

function createItemCard(item, type) {
    const card = document.createElement('div');
    card.className = `item-card ${type}`;

    const icon = type === 'present'
        ? '<svg class="item-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>'
        : '<svg class="item-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';

    card.innerHTML = `
        <div class="item-header">
            ${icon}
            <h4 class="item-name">${item.name}</h4>
        </div>
        <p class="item-description">${item.description}</p>
    `;

    return card;
}

// Back button
document.getElementById('backToUpload').addEventListener('click', () => {
    resetUpload();
    showScreen('upload');
});

// Initial setup
document.addEventListener('DOMContentLoaded', () => {
    showScreen('welcome');
    document.addEventListener('dragover', (e) => e.preventDefault());
    document.addEventListener('drop', (e) => e.preventDefault());
});
