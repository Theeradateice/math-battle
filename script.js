// ============================================
// PLATFORM SDK INTEGRATION
// ============================================

// Platform detection
let platform = {
    isPoki: false,
    isY8: false,
    isStandalone: true
};

// Initialize Poki SDK if available
if (typeof PokiSDK !== 'undefined') {
    platform.isPoki = true;
    platform.isStandalone = false;
    
    console.log('🎮 Running on Poki.com');
    
    PokiSDK.init().then(() => {
        console.log('✅ Poki SDK initialized successfully');
        // Tell Poki the game is ready to start
        PokiSDK.gameLoadingFinished();
    }).catch(() => {
        console.log('⚠️ Poki SDK initialized, but user might have adblock');
        PokiSDK.gameLoadingFinished();
    });
} else {
    console.log('🎮 Running standalone (not on Poki)');
}

// Check if running on Y8
if (typeof API_KEY !== 'undefined' || window.location.hostname.includes('y8.com')) {
    platform.isY8 = true;
    platform.isStandalone = false;
    console.log('🎮 Running on Y8.com');
}

// Function to show ads (works on both platforms)
function showCommercialBreak(callback) {
    if (platform.isPoki) {
        // Poki commercial break
        console.log('📺 Showing Poki ad...');
        PokiSDK.commercialBreak().then(() => {
            console.log('✅ Poki ad finished');
            if (callback) callback();
        });
    } else if (platform.isY8) {
        // Y8 ad display
        if (typeof y8 !== 'undefined' && y8.advertisement) {
            console.log('📺 Showing Y8 ad...');
            y8.advertisement.show();
            if (callback) callback();
        } else {
            if (callback) callback();
        }
    } else {
        // No ads in standalone
        console.log('ℹ️ No ads (standalone mode)');
        if (callback) callback();
    }
}

// Function to pause game (required by Poki)
function pauseGame() {
    if (gameState.isPlaying && gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
        gameState.isPlaying = false;
        console.log('⏸️ Game paused');
    }
}

// Function to resume game
function resumeGame() {
    if (!gameState.isPlaying && gameState.lives > 0) {
        gameState.isPlaying = true;
        startTimer();
        console.log('▶️ Game resumed');
    }
}

// Register Poki gameplay events
if (platform.isPoki) {
    // Tell Poki when gameplay starts
    PokiSDK.gameplayStart();
}

// Submit score to Y8 leaderboard
function submitScoreToY8(score) {
    if (platform.isY8 && typeof y8 !== 'undefined') {
        console.log('📊 Submitting score to Y8:', score);
        // Y8 score submission (requires Y8 account setup)
        if (y8.leaderboard && y8.leaderboard.save) {
            y8.leaderboard.save('highscore', score);
        }
    }
}

// ============================================
// GAME STATE & VARIABLES
// ============================================

let gameState = {
    score: 0,
    lives: 3,
    timeLeft: 20,
    currentQuestion: null,
    correctAnswers: 0,
    wrongAnswers: 0,
    isPlaying: false,
    timerInterval: null,
    difficulty: 'easy' // easy, medium, hard
};

// AI Bot Players (Initial leaderboard)
let botPlayers = [
    { name: 'MathWizard', score: 250, isBot: true },
    { name: 'NumberNinja', score: 220, isBot: true },
    { name: 'CalcKing', score: 190, isBot: true },
    { name: 'BrainBox', score: 160, isBot: true },
    { name: 'QuickMath', score: 130, isBot: true }
];

// Real players (will be populated when real players join)
let realPlayers = [];

// Current player
let currentPlayer = {
    name: 'You',
    score: 0,
    isPlayer: true
};

// ============================================
// INITIALIZATION
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    initializeGame();
    setupEventListeners();
    updateLeaderboard();
});

function initializeGame() {
    // Initialize leaderboard with bots
    updateLeaderboard();
    
    // Simulate bot activity (scores changing slightly)
    setInterval(updateBotScores, 5000); // Every 5 seconds
}

function setupEventListeners() {
    // Home Screen Buttons
    document.getElementById('play-btn').addEventListener('click', startGame);
    document.getElementById('how-to-play-btn').addEventListener('click', showHowToPlay);
    
    // Modal Buttons
    document.getElementById('close-modal').addEventListener('click', closeModal);
    document.getElementById('got-it-btn').addEventListener('click', closeModal);
    
    // Game Over Buttons
    document.getElementById('play-again-btn').addEventListener('click', startGame);
    document.getElementById('home-btn').addEventListener('click', goHome);
}

// ============================================
// SCREEN TRANSITIONS
// ============================================

function showScreen(screenId) {
    // Hide all screens
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    
    // Show target screen
    document.getElementById(screenId).classList.add('active');
}

function showHowToPlay() {
    document.getElementById('how-to-play-modal').classList.add('active');
}

function closeModal() {
    document.getElementById('how-to-play-modal').classList.remove('active');
}

function goHome() {
    showScreen('home-screen');
    resetGame();
}

// ============================================
// GAME LOGIC
// ============================================

function startGame() {
    // Reset game state
    gameState = {
        score: 0,
        lives: 3,
        timeLeft: 20,
        currentQuestion: null,
        correctAnswers: 0,
        wrongAnswers: 0,
        isPlaying: true,
        timerInterval: null,
        difficulty: 'easy'
    };
    
    currentPlayer.score = 0;
    
    // Notify Poki that gameplay has started
    if (platform.isPoki) {
        PokiSDK.gameplayStart();
        console.log('🎮 Poki: Gameplay started');
    }
    
    // Show game screen
    showScreen('game-screen');
    
    // Update UI
    updateGameUI();
    
    // Start first question
    generateQuestion();
    startTimer();
}

function resetGame() {
    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
    }
    gameState.isPlaying = false;
}

function endGame() {
    gameState.isPlaying = false;
    clearInterval(gameState.timerInterval);
    
    // Notify Poki that gameplay has stopped
    if (platform.isPoki) {
        PokiSDK.gameplayStop();
        console.log('🎮 Poki: Gameplay stopped');
    }
    
    // Update current player score
    currentPlayer.score = gameState.score;
    
    // Submit score to Y8 if on Y8 platform
    if (platform.isY8) {
        submitScoreToY8(gameState.score);
    }
    
    // Calculate accuracy
    const totalAnswers = gameState.correctAnswers + gameState.wrongAnswers;
    const accuracy = totalAnswers > 0 ? Math.round((gameState.correctAnswers / totalAnswers) * 100) : 0;
    
    // Update game over screen
    document.getElementById('final-score').textContent = gameState.score;
    document.getElementById('correct-answers').textContent = gameState.correctAnswers;
    document.getElementById('wrong-answers').textContent = gameState.wrongAnswers;
    document.getElementById('accuracy').textContent = accuracy + '%';
    
    // Generate encouragement message
    const encouragement = getEncouragementMessage(gameState.score);
    document.getElementById('encouragement').textContent = encouragement;
    
    // Update final leaderboard
    updateFinalLeaderboard();
    
    // Show commercial break before showing game over screen
    showCommercialBreak(() => {
        // Show game over screen after ad
        showScreen('game-over-screen');
    });
}

// ============================================
// QUESTION GENERATION
// ============================================

function generateQuestion() {
    if (!gameState.isPlaying) return;
    
    // Determine difficulty based on score
    determineDifficulty();
    
    let num1, num2, operator, answer;
    
    if (gameState.difficulty === 'easy') {
        // Easy: Only addition and subtraction (1-20)
        num1 = Math.floor(Math.random() * 20) + 1;
        num2 = Math.floor(Math.random() * 20) + 1;
        operator = Math.random() < 0.5 ? '+' : '-';
        
        if (operator === '-' && num2 > num1) {
            [num1, num2] = [num2, num1]; // Avoid negative numbers
        }
        
        answer = operator === '+' ? num1 + num2 : num1 - num2;
    }
    else if (gameState.difficulty === 'medium') {
        // Medium: Add multiplication (1-50)
        num1 = Math.floor(Math.random() * 50) + 1;
        num2 = Math.floor(Math.random() * 50) + 1;
        const rand = Math.random();
        
        if (rand < 0.4) {
            operator = '+';
            answer = num1 + num2;
        } else if (rand < 0.7) {
            operator = '-';
            if (num2 > num1) [num1, num2] = [num2, num1];
            answer = num1 - num2;
        } else {
            operator = '×';
            num1 = Math.floor(Math.random() * 12) + 1;
            num2 = Math.floor(Math.random() * 12) + 1;
            answer = num1 * num2;
        }
    }
    else {
        // Hard: All operations (1-100)
        const rand = Math.random();
        
        if (rand < 0.3) {
            // Addition
            num1 = Math.floor(Math.random() * 100) + 1;
            num2 = Math.floor(Math.random() * 100) + 1;
            operator = '+';
            answer = num1 + num2;
        } else if (rand < 0.55) {
            // Subtraction
            num1 = Math.floor(Math.random() * 100) + 1;
            num2 = Math.floor(Math.random() * 100) + 1;
            if (num2 > num1) [num1, num2] = [num2, num1];
            operator = '-';
            answer = num1 - num2;
        } else if (rand < 0.8) {
            // Multiplication
            num1 = Math.floor(Math.random() * 15) + 1;
            num2 = Math.floor(Math.random() * 15) + 1;
            operator = '×';
            answer = num1 * num2;
        } else {
            // Division (ensure whole numbers)
            num2 = Math.floor(Math.random() * 12) + 1;
            answer = Math.floor(Math.random() * 12) + 1;
            num1 = num2 * answer;
            operator = '÷';
        }
    }
    
    gameState.currentQuestion = {
        num1,
        num2,
        operator,
        answer
    };
    
    // Display question
    document.getElementById('question').textContent = `${num1} ${operator} ${num2} = ?`;
    
    // Generate answer options
    generateAnswerOptions(answer);
    
    // Reset timer
    gameState.timeLeft = 20;
    updateTimerUI();
}

function determineDifficulty() {
    // Smoothly increase difficulty based on score
    if (gameState.score < 50) {
        gameState.difficulty = 'easy';
    } else if (gameState.score < 120) {
        gameState.difficulty = 'medium';
    } else {
        gameState.difficulty = 'hard';
    }
}

function generateAnswerOptions(correctAnswer) {
    const answers = [correctAnswer];
    
    // Generate 3 wrong answers
    while (answers.length < 4) {
        const offset = Math.floor(Math.random() * 20) - 10;
        const wrongAnswer = correctAnswer + offset;
        
        if (wrongAnswer > 0 && !answers.includes(wrongAnswer)) {
            answers.push(wrongAnswer);
        }
    }
    
    // Shuffle answers
    answers.sort(() => Math.random() - 0.5);
    
    // Display answers
    const answersGrid = document.getElementById('answers-grid');
    answersGrid.innerHTML = '';
    
    answers.forEach(answer => {
        const button = document.createElement('button');
        button.className = 'answer-btn';
        button.textContent = answer;
        button.addEventListener('click', () => checkAnswer(answer, button));
        answersGrid.appendChild(button);
    });
}

// ============================================
// ANSWER CHECKING
// ============================================

function checkAnswer(selectedAnswer, button) {
    if (!gameState.isPlaying) return;
    
    // Disable all buttons
    const allButtons = document.querySelectorAll('.answer-btn');
    allButtons.forEach(btn => btn.disabled = true);
    
    const correctAnswer = gameState.currentQuestion.answer;
    
    if (selectedAnswer === correctAnswer) {
        // Correct answer
        button.classList.add('correct');
        gameState.score += 10;
        gameState.correctAnswers++;
        
        // Continue to next question after animation
        setTimeout(() => {
            generateQuestion();
        }, 800);
    } else {
        // Wrong answer
        button.classList.add('wrong');
        gameState.wrongAnswers++;
        gameState.lives--;
        
        // Highlight correct answer
        allButtons.forEach(btn => {
            if (parseInt(btn.textContent) === correctAnswer) {
                btn.classList.add('correct');
            }
        });
        
        // Update lives
        updateLives();
        
        // Check if game over
        if (gameState.lives <= 0) {
            setTimeout(() => {
                endGame();
            }, 1500);
        } else {
            // Continue to next question after animation
            setTimeout(() => {
                generateQuestion();
            }, 1500);
        }
    }
    
    // Update UI
    updateGameUI();
}

// ============================================
// TIMER SYSTEM
// ============================================

function startTimer() {
    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
    }
    
    gameState.timerInterval = setInterval(() => {
        if (!gameState.isPlaying) {
            clearInterval(gameState.timerInterval);
            return;
        }
        
        gameState.timeLeft--;
        updateTimerUI();
        
        if (gameState.timeLeft <= 0) {
            // Time's up - treat as wrong answer
            gameState.wrongAnswers++;
            gameState.lives--;
            updateLives();
            
            if (gameState.lives <= 0) {
                endGame();
            } else {
                generateQuestion();
            }
        }
    }, 1000);
}

function updateTimerUI() {
    const timerBar = document.getElementById('timer-bar');
    const timerText = document.getElementById('timer-text');
    
    const percentage = (gameState.timeLeft / 20) * 100;
    timerBar.style.width = percentage + '%';
    timerText.textContent = gameState.timeLeft;
    
    // Change color based on time remaining
    timerBar.classList.remove('warning', 'danger');
    
    if (gameState.timeLeft <= 5) {
        timerBar.classList.add('danger');
    } else if (gameState.timeLeft <= 10) {
        timerBar.classList.add('warning');
    }
}

// ============================================
// UI UPDATES
// ============================================

function updateGameUI() {
    // Update score
    document.getElementById('score').textContent = gameState.score;
    
    // Update mini leaderboard
    updateMiniLeaderboard();
}

function updateLives() {
    const hearts = document.querySelectorAll('.heart');
    hearts.forEach((heart, index) => {
        if (index >= gameState.lives) {
            heart.classList.add('lost');
        } else {
            heart.classList.remove('lost');
        }
    });
}

// ============================================
// LEADERBOARD SYSTEM
// ============================================

function updateLeaderboard() {
    const leaderboardList = document.getElementById('leaderboard-list');
    
    // Combine all players and sort by score
    const allPlayers = [...botPlayers, ...realPlayers];
    
    // Add current player if playing
    if (currentPlayer.score > 0) {
        allPlayers.push(currentPlayer);
    }
    
    // Sort by score
    allPlayers.sort((a, b) => b.score - a.score);
    
    // Display top 5
    leaderboardList.innerHTML = '';
    
    allPlayers.slice(0, 5).forEach((player, index) => {
        const item = document.createElement('div');
        item.className = 'leaderboard-item';
        
        // Add special styling for top 3
        if (index === 0) item.classList.add('rank-1');
        else if (index === 1) item.classList.add('rank-2');
        else if (index === 2) item.classList.add('rank-3');
        
        // Highlight current player
        if (player.isPlayer) {
            item.classList.add('player');
        }
        
        item.innerHTML = `
            <span class="rank-number">#${index + 1}</span>
            <span class="player-name">${player.name}</span>
            <span class="player-score">${player.score}</span>
        `;
        
        // Add animation delay
        item.style.animationDelay = `${index * 0.1}s`;
        
        leaderboardList.appendChild(item);
    });
}

function updateMiniLeaderboard() {
    const miniLeaderboardList = document.getElementById('mini-leaderboard-list');
    
    // Update current player score
    currentPlayer.score = gameState.score;
    
    // Combine all players
    const allPlayers = [...botPlayers, ...realPlayers, currentPlayer];
    
    // Sort by score
    allPlayers.sort((a, b) => b.score - a.score);
    
    // Find player's rank
    const playerRank = allPlayers.findIndex(p => p.isPlayer) + 1;
    
    // Show 3 players around current player
    const startIndex = Math.max(0, playerRank - 2);
    const displayPlayers = allPlayers.slice(startIndex, startIndex + 3);
    
    // Display
    miniLeaderboardList.innerHTML = '';
    
    displayPlayers.forEach((player, index) => {
        const globalRank = startIndex + index + 1;
        const item = document.createElement('div');
        item.className = 'leaderboard-item';
        
        if (player.isPlayer) {
            item.classList.add('player');
        }
        
        item.innerHTML = `
            <span class="rank-number">#${globalRank}</span>
            <span class="player-name">${player.name}</span>
            <span class="player-score">${player.score}</span>
        `;
        
        miniLeaderboardList.appendChild(item);
    });
}

function updateFinalLeaderboard() {
    const finalLeaderboardList = document.getElementById('final-leaderboard-list');
    
    // Update current player score
    currentPlayer.score = gameState.score;
    
    // Combine all players
    const allPlayers = [...botPlayers, ...realPlayers, currentPlayer];
    
    // Sort by score
    allPlayers.sort((a, b) => b.score - a.score);
    
    // Display top 5
    finalLeaderboardList.innerHTML = '';
    
    allPlayers.slice(0, 5).forEach((player, index) => {
        const item = document.createElement('div');
        item.className = 'leaderboard-item';
        
        if (index === 0) item.classList.add('rank-1');
        else if (index === 1) item.classList.add('rank-2');
        else if (index === 2) item.classList.add('rank-3');
        
        if (player.isPlayer) {
            item.classList.add('player');
        }
        
        item.innerHTML = `
            <span class="rank-number">#${index + 1}</span>
            <span class="player-name">${player.name}</span>
            <span class="player-score">${player.score}</span>
        `;
        
        item.style.animationDelay = `${index * 0.1}s`;
        
        finalLeaderboardList.appendChild(item);
    });
}

// ============================================
// BOT SYSTEM
// ============================================

function updateBotScores() {
    // Simulate bots playing (scores change slightly)
    botPlayers.forEach(bot => {
        // Random chance to increase score
        if (Math.random() < 0.3) {
            // Small random increase (0-30 points)
            const increase = Math.floor(Math.random() * 30);
            bot.score += increase;
        }
    });
    
    // If player has high score, reduce bot dominance gradually
    if (currentPlayer.score > 200) {
        // Make some bots less competitive
        botPlayers.forEach(bot => {
            if (Math.random() < 0.2) {
                bot.score = Math.max(50, bot.score - Math.floor(Math.random() * 20));
            }
        });
    }
    
    // Update leaderboard
    updateLeaderboard();
}

// ============================================
// ENCOURAGEMENT MESSAGES
// ============================================

function getEncouragementMessage(score) {
    if (score >= 300) {
        return "🏆 LEGENDARY! You're a Math Master! Absolutely incredible performance!";
    } else if (score >= 200) {
        return "⭐ AMAZING! You're among the elite! Keep crushing it!";
    } else if (score >= 150) {
        return "🎉 EXCELLENT! You're doing fantastic! You're almost at the top!";
    } else if (score >= 100) {
        return "💪 GREAT JOB! You're getting really good at this! Keep it up!";
    } else if (score >= 50) {
        return "👍 GOOD EFFORT! You're improving! Practice makes perfect!";
    } else {
        return "🌟 NICE TRY! Don't give up! Every expert was once a beginner!";
    }
}

// ============================================
// FUTURE: REAL PLAYER SYSTEM
// ============================================

// This is a placeholder for future multiplayer implementation
// When real players join, they would be added to realPlayers array
// Example:
// function addRealPlayer(playerData) {
//     realPlayers.push({
//         name: playerData.name,
//         score: playerData.score,
//         isBot: false
//     });
//     updateLeaderboard();
// }
