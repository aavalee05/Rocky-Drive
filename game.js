// Настройка canvas
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Установка размеров
canvas.width = 800;
canvas.height = 600;

// Загрузка изображений
const crystalImage = new Image();
crystalImage.src = 'bounce.png';

const driverImage = new Image();
driverImage.src = 'driver.png';

// Игровые переменные
let gameState = 'start'; // start, playing, paused, gameOver
let score = 0;
let speedMultiplier = 1;
let frameCount = 0;

// Leaderboard
const LEADERBOARD_KEY = 'rockyDriveLeaderboard';
const NICKNAME_KEY = 'rockyDriveNickname';
const MAX_LEADERBOARD_ENTRIES = 5;

// Audio Context для звуков
const audioContext = new (window.AudioContext || window.webkitAudioContext)();
let backgroundSound = null;

// Управление
const keys = {
    left: false,
    right: false
};

// Игрок (мотоцикл)
const player = {
    x: canvas.width / 2,
    y: canvas.height - 150,
    width: 60,
    height: 80,
    speed: 8,
    lane: 1, // 0, 1, 2 (три полосы)
    color: '#8a2be2'
};

// Полосы движения
const lanes = [
    canvas.width / 2 - 150,
    canvas.width / 2,
    canvas.width / 2 + 150
];

// Препятствия
let obstacles = [];
const obstacleSpeed = 5;
const obstacleSpawnRate = 90; // кадры между появлениями

// Бонусы
let bonuses = [];
const bonusSpawnRate = 180;

// Частицы для эффектов
let particles = [];

// Фон (линии дороги)
let roadLines = [];

// Звуковые эффекты
function playBackgroundSound() {
    if (backgroundSound) return; // Уже играет
    
    // Футуристический электронный звук двигателя
    const oscillator1 = audioContext.createOscillator();
    const oscillator2 = audioContext.createOscillator();
    const oscillator3 = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();
    const lfoOscillator = audioContext.createOscillator();
    const lfoGain = audioContext.createGain();
    
    // Основной тон - треугольная волна
    oscillator1.type = 'triangle';
    oscillator1.frequency.setValueAtTime(110, audioContext.currentTime);
    
    // Второй тон - квадратная волна для гармоник
    oscillator2.type = 'square';
    oscillator2.frequency.setValueAtTime(220, audioContext.currentTime);
    
    // Третий тон - синусоида для мягкости
    oscillator3.type = 'sine';
    oscillator3.frequency.setValueAtTime(165, audioContext.currentTime);
    
    // LFO для вибрации
    lfoOscillator.type = 'sine';
    lfoOscillator.frequency.setValueAtTime(5, audioContext.currentTime);
    lfoGain.gain.setValueAtTime(3, audioContext.currentTime);
    
    lfoOscillator.connect(lfoGain);
    lfoGain.connect(oscillator1.frequency);
    
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, audioContext.currentTime);
    filter.Q.setValueAtTime(1, audioContext.currentTime);
    
    gainNode.gain.setValueAtTime(0.06, audioContext.currentTime);
    
    // Создаем миксер
    const mixer1 = audioContext.createGain();
    const mixer2 = audioContext.createGain();
    const mixer3 = audioContext.createGain();
    
    mixer1.gain.setValueAtTime(0.5, audioContext.currentTime);
    mixer2.gain.setValueAtTime(0.15, audioContext.currentTime);
    mixer3.gain.setValueAtTime(0.35, audioContext.currentTime);
    
    oscillator1.connect(mixer1);
    oscillator2.connect(mixer2);
    oscillator3.connect(mixer3);
    
    mixer1.connect(filter);
    mixer2.connect(filter);
    mixer3.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator1.start();
    oscillator2.start();
    oscillator3.start();
    lfoOscillator.start();
    
    backgroundSound = { oscillator1, oscillator2, oscillator3, lfoOscillator, gainNode, filter };
}

function stopBackgroundSound() {
    if (!backgroundSound) return;
    
    backgroundSound.gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
    backgroundSound.oscillator1.stop(audioContext.currentTime + 0.5);
    backgroundSound.oscillator2.stop(audioContext.currentTime + 0.5);
    backgroundSound.oscillator3.stop(audioContext.currentTime + 0.5);
    backgroundSound.lfoOscillator.stop(audioContext.currentTime + 0.5);
    backgroundSound = null;
}

function updateBackgroundSound() {
    if (!backgroundSound) return;
    
    // Изменение частоты в зависимости от скорости
    const speedFactor = speedMultiplier;
    backgroundSound.oscillator1.frequency.setValueAtTime(110 + (speedFactor - 1) * 25, audioContext.currentTime);
    backgroundSound.oscillator2.frequency.setValueAtTime(220 + (speedFactor - 1) * 50, audioContext.currentTime);
    backgroundSound.oscillator3.frequency.setValueAtTime(165 + (speedFactor - 1) * 37.5, audioContext.currentTime);
    backgroundSound.filter.frequency.setValueAtTime(600 + (speedFactor - 1) * 100, audioContext.currentTime);
}

function playCrystalSound() {
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(523.25, audioContext.currentTime); // C5
    oscillator.frequency.exponentialRampToValueAtTime(1046.5, audioContext.currentTime + 0.1); // C6
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.2);
}

function playCrashSound() {
    // Звук взрыва/столкновения
    const duration = 0.5;
    
    // Низкий удар
    const oscillator1 = audioContext.createOscillator();
    const gainNode1 = audioContext.createGain();
    
    oscillator1.type = 'sawtooth';
    oscillator1.frequency.setValueAtTime(100, audioContext.currentTime);
    oscillator1.frequency.exponentialRampToValueAtTime(50, audioContext.currentTime + duration);
    
    gainNode1.gain.setValueAtTime(0.5, audioContext.currentTime);
    gainNode1.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
    
    oscillator1.connect(gainNode1);
    gainNode1.connect(audioContext.destination);
    
    // Белый шум для эффекта взрыва
    const bufferSize = audioContext.sampleRate * duration;
    const noiseBuffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
    }
    
    const noiseSource = audioContext.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    
    const noiseGain = audioContext.createGain();
    noiseGain.gain.setValueAtTime(0.3, audioContext.currentTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
    
    const noiseFilter = audioContext.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(1000, audioContext.currentTime);
    
    noiseSource.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(audioContext.destination);
    
    oscillator1.start();
    oscillator1.stop(audioContext.currentTime + duration);
    noiseSource.start();
    noiseSource.stop(audioContext.currentTime + duration);
}

// Инициализация линий дороги
function initRoadLines() {
    // Создаем две линии разделителей между тремя полосами
    for (let i = 0; i < 20; i++) {
        // Левая разделительная линия (между полосой 0 и 1)
        roadLines.push({
            x: (lanes[0] + lanes[1]) / 2,
            y: i * 50,
            height: 25,
            isLeft: true
        });
        // Правая разделительная линия (между полосой 1 и 2)
        roadLines.push({
            x: (lanes[1] + lanes[2]) / 2,
            y: i * 50,
            height: 25,
            isLeft: false
        });
    }
}

// Класс препятствия
class Obstacle {
    constructor(lane) {
        this.x = lanes[lane];
        this.y = -100;
        this.width = 50;
        this.height = 50;
        this.lane = lane;
        this.speed = obstacleSpeed;
    }

    update() {
        this.y += this.speed * speedMultiplier;
    }

    draw() {
        // Рисуем препятствие в неоновом стиле
        ctx.save();
        ctx.translate(this.x, this.y);
        
        // Свечение
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#ff0066';
        
        // Основное тело
        ctx.fillStyle = '#ff0066';
        ctx.fillRect(-this.width/2, -this.height/2, this.width, this.height);
        
        // Внутренняя часть
        ctx.fillStyle = '#330011';
        ctx.fillRect(-this.width/2 + 5, -this.height/2 + 5, this.width - 10, this.height - 10);
        
        // Декоративные линии
        ctx.strokeStyle = '#ff0066';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-this.width/2, 0);
        ctx.lineTo(this.width/2, 0);
        ctx.stroke();
        
        ctx.restore();
    }

    isOffScreen() {
        return this.y > canvas.height + 50;
    }

    collidesWith(obj) {
        return Math.abs(this.x - obj.x) < (this.width + obj.width) / 2 &&
               Math.abs(this.y - obj.y) < (this.height + obj.height) / 2;
    }
}

// Класс бонуса
class Bonus {
    constructor(lane) {
        this.x = lanes[lane];
        this.y = -50;
        this.width = 30;
        this.height = 30;
        this.lane = lane;
        this.speed = obstacleSpeed * 0.8;
        this.rotation = 0;
    }

    update() {
        this.y += this.speed * speedMultiplier;
        this.rotation += 0.1;
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        
        // Свечение
        ctx.shadowBlur = 30;
        ctx.shadowColor = '#d946ef';
        
        // Рисуем изображение кристалла
        const size = 50;
        if (crystalImage.complete) {
            ctx.drawImage(crystalImage, -size / 2, -size / 2, size, size);
        } else {
            // Запасной вариант на случай если изображение еще не загрузилось
            ctx.fillStyle = '#d946ef';
            ctx.beginPath();
            ctx.arc(0, 0, 15, 0, Math.PI * 2);
            ctx.fill();
        }
        
        ctx.restore();
    }

    isOffScreen() {
        return this.y > canvas.height + 50;
    }

    collidesWith(obj) {
        return Math.abs(this.x - obj.x) < (this.width + obj.width) / 2 &&
               Math.abs(this.y - obj.y) < (this.height + obj.height) / 2;
    }
}

// Класс частицы
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 6;
        this.vy = (Math.random() - 0.5) * 6;
        this.life = 1;
        this.decay = 0.02;
        this.size = Math.random() * 5 + 2;
        this.color = color;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life -= this.decay;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.restore();
    }

    isDead() {
        return this.life <= 0;
    }
}

// Создание эффекта частиц
function createParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y, color));
    }
}

// Рисование игрока (робот на мотоцикле)
function drawPlayer() {
    ctx.save();
    ctx.translate(player.x, player.y);
    
    // Свечение вокруг гонщика
    ctx.shadowBlur = 25;
    ctx.shadowColor = '#8a2be2';
    
    // Рисуем изображение гонщика
    const width = 70;
    const height = 90;
    
    if (driverImage.complete) {
        ctx.drawImage(driverImage, -width / 2, -height / 2, width, height);
    } else {
        // Запасной вариант на случай если изображение еще не загрузилось
        ctx.fillStyle = '#8a2be2';
        ctx.fillRect(-30, -40, 60, 80);
    }
    
    // Световой эффект от выхлопа (под мотоциклом)
    if (frameCount % 4 < 2) {
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#ff00ff';
        ctx.fillStyle = '#ff00ff';
        ctx.globalAlpha = 0.5;
        ctx.fillRect(-12, height / 2, 10, 12);
        ctx.fillRect(2, height / 2, 10, 12);
        ctx.globalAlpha = 1;
    }
    
    ctx.restore();
}

// Рисование фона
function drawBackground() {
    // Градиент неба
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, '#0a0015');
    gradient.addColorStop(1, '#1a0030');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Сетка в стиле киберпанк
    ctx.strokeStyle = 'rgba(138, 43, 226, 0.15)';
    ctx.lineWidth = 1;
    
    // Вертикальные линии
    for (let x = 0; x < canvas.width; x += 50) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    
    // Горизонтальные линии (с перспективой)
    for (let y = 0; y < canvas.height; y += 30) {
        ctx.globalAlpha = y / canvas.height;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
    
    // Линии дороги - пунктирные разделители между полосами
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#00ffff';
    
    roadLines.forEach(line => {
        ctx.fillStyle = '#00ffff';
        ctx.fillRect(line.x - 3, line.y, 6, line.height);
    });
    
    // Боковые границы дорог
    ctx.strokeStyle = '#ff00ff';
    ctx.shadowColor = '#ff00ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(lanes[0] - 100, 0);
    ctx.lineTo(lanes[0] - 100, canvas.height);
    ctx.stroke();
    
    ctx.beginPath();
    ctx.moveTo(lanes[2] + 100, 0);
    ctx.lineTo(lanes[2] + 100, canvas.height);
    ctx.stroke();
}

// Обновление линий дороги
function updateRoadLines() {
    roadLines.forEach(line => {
        line.y += obstacleSpeed * speedMultiplier;
        if (line.y > canvas.height) {
            line.y = -25;
        }
    });
}

// Обновление положения игрока
function updatePlayer() {
    // Плавное движение между полосами
    const targetX = lanes[player.lane];
    if (Math.abs(player.x - targetX) > 1) {
        player.x += (targetX - player.x) * 0.2;
    } else {
        player.x = targetX;
    }
    
    // Управление
    if (keys.left && player.lane > 0) {
        player.lane--;
        keys.left = false;
    }
    if (keys.right && player.lane < 2) {
        player.lane++;
        keys.right = false;
    }
}

// Спавн препятствий
function spawnObstacle() {
    if (frameCount % Math.floor(obstacleSpawnRate / speedMultiplier) === 0) {
        const lane = Math.floor(Math.random() * 3);
        obstacles.push(new Obstacle(lane));
    }
}

// Спавн бонусов
function spawnBonus() {
    if (frameCount % Math.floor(bonusSpawnRate / speedMultiplier) === 0) {
        const lane = Math.floor(Math.random() * 3);
        bonuses.push(new Bonus(lane));
    }
}

// Обновление препятствий
function updateObstacles() {
    obstacles = obstacles.filter(obstacle => {
        obstacle.update();
        
        // Проверка столкновения
        if (obstacle.collidesWith(player)) {
            createParticles(player.x, player.y, '#ff0066', 20);
            playCrashSound();
            stopBackgroundSound();
            gameState = 'gameOver';
            showGameOver();
        }
        
        // Добавление очков за прохождение
        if (obstacle.y > player.y && obstacle.y < player.y + 10) {
            score += 10;
            updateUI();
        }
        
        return !obstacle.isOffScreen();
    });
}

// Обновление бонусов
function updateBonuses() {
    bonuses = bonuses.filter(bonus => {
        bonus.update();
        
        // Проверка сбора бонуса
        if (bonus.collidesWith(player)) {
            score += 50;
            playCrystalSound();
            createParticles(bonus.x, bonus.y, '#d946ef', 15);
            updateUI();
            return false;
        }
        
        return !bonus.isOffScreen();
    });
}

// Обновление частиц
function updateParticles() {
    particles = particles.filter(particle => {
        particle.update();
        return !particle.isDead();
    });
}

// Увеличение сложности
function updateDifficulty() {
    if (score > 0 && score % 500 === 0) {
        speedMultiplier += 0.1;
        updateUI();
    }
}

// Обновление UI
function updateUI() {
    document.getElementById('score').textContent = Math.floor(score);
    document.getElementById('speed').textContent = speedMultiplier.toFixed(1);
}

// Nickname функции
function getNickname() {
    return localStorage.getItem(NICKNAME_KEY) || '';
}

function saveNickname(nickname) {
    localStorage.setItem(NICKNAME_KEY, nickname);
}

function updateNicknameDisplay() {
    const nickname = getNickname();
    const nicknameForm = document.getElementById('nicknameForm');
    const currentNickname = document.getElementById('currentNickname');
    
    if (nickname) {
        nicknameForm.style.display = 'none';
        currentNickname.style.display = 'block';
        currentNickname.innerHTML = `Playing as: <strong>${nickname}</strong> <span style="cursor: pointer; color: #ff00ff;" onclick="changeNickname()">[change]</span>`;
    } else {
        nicknameForm.style.display = 'block';
        currentNickname.style.display = 'none';
    }
}

function changeNickname() {
    const nicknameForm = document.getElementById('nicknameForm');
    const currentNickname = document.getElementById('currentNickname');
    const input = document.getElementById('nicknameInput');
    
    nicknameForm.style.display = 'block';
    currentNickname.style.display = 'none';
    input.value = getNickname();
    input.focus();
}

// Leaderboard функции
function getLeaderboard() {
    const data = localStorage.getItem(LEADERBOARD_KEY);
    return data ? JSON.parse(data) : [];
}

function saveLeaderboard(leaderboard) {
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(leaderboard));
}

function addScoreToLeaderboard(newScore) {
    let leaderboard = getLeaderboard();
    const nickname = getNickname() || 'Anonymous';
    
    leaderboard.push({
        nickname: nickname,
        score: Math.floor(newScore),
        speed: speedMultiplier.toFixed(1),
        date: new Date().toLocaleDateString('en-US')
    });
    
    // Сортируем по убыванию счета
    leaderboard.sort((a, b) => b.score - a.score);
    
    // Оставляем только топ-5
    leaderboard = leaderboard.slice(0, MAX_LEADERBOARD_ENTRIES);
    
    saveLeaderboard(leaderboard);
    return leaderboard;
}

function displayLeaderboard(leaderboard) {
    const listElement = document.getElementById('leaderboardList');
    listElement.innerHTML = '';
    
    if (leaderboard.length === 0) {
        listElement.innerHTML = '<p style="color: #888; text-align: center;">No records yet</p>';
        return;
    }
    
    leaderboard.forEach((entry, index) => {
        const entryDiv = document.createElement('div');
        entryDiv.className = 'leaderboard-entry';
        
        const rankSpan = document.createElement('span');
        rankSpan.className = 'rank';
        rankSpan.textContent = `#${index + 1}`;
        
        const nicknameSpan = document.createElement('span');
        nicknameSpan.style.color = '#fff';
        nicknameSpan.textContent = entry.nickname || 'Anonymous';
        
        const scoreSpan = document.createElement('span');
        scoreSpan.className = 'score';
        scoreSpan.textContent = `${entry.score} pts (${entry.speed}x)`;
        
        entryDiv.appendChild(rankSpan);
        entryDiv.appendChild(nicknameSpan);
        entryDiv.appendChild(scoreSpan);
        listElement.appendChild(entryDiv);
    });
}

// Показать Game Over
function showGameOver() {
    // Сохраняем счет в leaderboard
    const leaderboard = addScoreToLeaderboard(score);
    
    document.getElementById('gameOver').style.display = 'block';
    document.getElementById('finalScore').textContent = Math.floor(score);
    document.getElementById('maxSpeed').textContent = speedMultiplier.toFixed(1);
    
    // Отображаем leaderboard
    displayLeaderboard(leaderboard);
}

// Игровой цикл
function gameLoop() {
    if (gameState === 'playing') {
        frameCount++;
        
        // Очистка
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Рисование
        drawBackground();
        updateRoadLines();
        
        // Обновление игровых объектов
        updatePlayer();
        spawnObstacle();
        spawnBonus();
        updateObstacles();
        updateBonuses();
        updateParticles();
        updateDifficulty();
        updateBackgroundSound();
        
        // Рисование всех объектов
        obstacles.forEach(obstacle => obstacle.draw());
        bonuses.forEach(bonus => bonus.draw());
        particles.forEach(particle => particle.draw());
        drawPlayer();
        
        // Увеличение счета за время
        score += 0.1;
        if (frameCount % 10 === 0) {
            updateUI();
        }
    }
    
    requestAnimationFrame(gameLoop);
}

// Управление клавиатурой
document.addEventListener('keydown', (e) => {
    if (gameState === 'playing') {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
            keys.left = true;
        }
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
            keys.right = true;
        }
        if (e.key === 'Escape') {
            gameState = 'paused';
            document.getElementById('pauseOverlay').style.display = 'block';
            if (backgroundSound) {
                backgroundSound.gainNode.gain.setValueAtTime(0.02, audioContext.currentTime);
            }
        }
    } else if (gameState === 'paused') {
        if (e.key === 'Escape') {
            gameState = 'playing';
            document.getElementById('pauseOverlay').style.display = 'none';
            if (backgroundSound) {
                backgroundSound.gainNode.gain.setValueAtTime(0.08, audioContext.currentTime);
            }
        }
    }
});

// Запуск игры
function startGame() {
    // Сохраняем никнейм если был введён
    const nicknameInput = document.getElementById('nicknameInput');
    if (nicknameInput.value.trim()) {
        saveNickname(nicknameInput.value.trim());
    }
    
    // Проверяем что никнейм установлен
    if (!getNickname()) {
        nicknameInput.focus();
        nicknameInput.style.borderColor = '#ff0066';
        setTimeout(() => {
            nicknameInput.style.borderColor = '#00ffff';
        }, 500);
        return;
    }
    
    document.getElementById('startScreen').style.display = 'none';
    document.getElementById('gameOver').style.display = 'none';
    gameState = 'playing';
    score = 0;
    speedMultiplier = 1;
    frameCount = 0;
    obstacles = [];
    bonuses = [];
    particles = [];
    player.lane = 1;
    player.x = lanes[1];
    initRoadLines();
    updateUI();
    
    // Запускаем фоновый звук
    audioContext.resume().then(() => {
        playBackgroundSound();
    });
}

// Перезапуск игры
function restartGame() {
    document.getElementById('gameOver').style.display = 'none';
    document.getElementById('startScreen').style.display = 'block';
    updateNicknameDisplay();
}

// Инициализация
initRoadLines();
updateNicknameDisplay();
gameLoop();

// Обработчик Enter для никнейма
document.getElementById('nicknameInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        startGame();
    }
});

