export class UIManager {
    constructor() {
        this.blocker = document.getElementById('blocker');
        this.hud = document.getElementById('hud');
        this.clearScreen = document.getElementById('clear-screen');
        this.fadeOverlay = document.getElementById('fade-overlay');
        this.checkpointDisplay = document.getElementById('checkpoint-display');
        this.timerDisplay = document.getElementById('timer');
        this.deathMessage = document.getElementById('death-message');
        this.sectionName = document.getElementById('section-name');
        this.clearTimeDisplay = document.getElementById('clear-time');

        this.gameTime = 0;
        this.isRunning = false;
        this._sectionTimeout = null;

        // 튜토리얼 상태
        this._tutorialStep = 0;
        this._tutorialTimers = { move: 0, look: 0 };
        this._tutorialDone = false;
        this._shownMechanics = new Set();
        this._activeHint = null;
        this._hintTimeout = null;
    }

    showStartScreen() {
        this.blocker.classList.remove('hidden');
        this.hud.classList.remove('active');
        this.clearScreen.classList.remove('active');
    }

    hideStartScreen() {
        this.blocker.classList.add('hidden');
        this.hud.classList.add('active');
    }

    showClearScreen(time) {
        this.hud.classList.remove('active');
        this.clearScreen.classList.add('active');
        this.clearTimeDisplay.textContent = this.formatTime(time);
        this.isRunning = false;
    }

    hideClearScreen() {
        this.clearScreen.classList.remove('active');
    }

    startTimer() {
        this.gameTime = 0;
        this.isRunning = true;
    }

    updateTimer(dt) {
        if (!this.isRunning) return;
        this.gameTime += dt;
        this.timerDisplay.textContent = this.formatTime(this.gameTime);
    }

    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        const ms = Math.floor((seconds % 1) * 100);
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
    }

    updateCheckpoint(current, total) {
        this.checkpointDisplay.textContent = `CP ${current} / ${total}`;
    }

    showDeathMessage() {
        this.deathMessage.classList.add('show');
        setTimeout(() => {
            this.deathMessage.classList.remove('show');
        }, 800);
    }

    showSectionName(name) {
        if (this._sectionTimeout) clearTimeout(this._sectionTimeout);
        this.sectionName.textContent = name;
        this.sectionName.classList.add('show');
        this._sectionTimeout = setTimeout(() => {
            this.sectionName.classList.remove('show');
        }, 2500);
    }

    async fadeToBlack(duration = 300) {
        this.fadeOverlay.style.transition = `opacity ${duration}ms`;
        this.fadeOverlay.classList.add('active');
        return new Promise(resolve => setTimeout(resolve, duration));
    }

    async fadeFromBlack(duration = 300) {
        this.fadeOverlay.style.transition = `opacity ${duration}ms`;
        this.fadeOverlay.classList.remove('active');
        return new Promise(resolve => setTimeout(resolve, duration));
    }

    // --- 튜토리얼 시스템 ---

    startTutorial() {
        this._tutorialStep = 0;
        this._tutorialDone = false;
        this._tutorialTimers = { move: 0, look: 0 };
        this._shownMechanics.clear();
        this._showHint('hint-move');
    }

    updateTutorial(dt, input, player) {
        if (this._tutorialDone) return;

        switch (this._tutorialStep) {
            case 0: // 이동 대기
                if (input.keys.forward || input.keys.backward || input.keys.left || input.keys.right) {
                    this._tutorialTimers.move += dt;
                    if (this._tutorialTimers.move > 1.5) {
                        this._tutorialStep = 1;
                        this._showHint('hint-look');
                    }
                }
                break;

            case 1: // 마우스 시점 회전 대기 (시간 기반)
                this._tutorialTimers.look += dt;
                if (this._tutorialTimers.look > 3.0) {
                    this._tutorialStep = 2;
                    this._showHint('hint-jump');
                }
                break;

            case 2: // 점프 대기
                if (input.jumpPressed) {
                    this._tutorialStep = 3;
                    this._showHint('hint-platform');
                }
                break;

            case 3: // 다음 플랫폼 이동 대기
                if (player.getPosition().z < -6) {
                    this._tutorialStep = 4;
                    this._showHint('hint-checkpoint');
                    setTimeout(() => {
                        this._hideCurrentHint();
                        this._tutorialStep = 5;
                    }, 5000);
                }
                break;

            case 5: // 기본 튜토리얼 완료
                this._tutorialDone = true;
                break;
        }
    }

    showMechanicHint(type) {
        if (this._shownMechanics.has(type)) return;
        this._shownMechanics.add(type);

        const hintMap = {
            ice: 'hint-ice',
            moving: 'hint-moving',
            crumble: 'hint-crumble',
        };

        const hintId = hintMap[type];
        if (!hintId) return;

        this._showHint(hintId);
        if (this._hintTimeout) clearTimeout(this._hintTimeout);
        this._hintTimeout = setTimeout(() => {
            this._hideCurrentHint();
        }, 4000);
    }

    _showHint(id) {
        // 이전 힌트 숨김
        if (this._activeHint) {
            this._activeHint.classList.remove('active');
            this._activeHint.classList.add('fading');
            const prev = this._activeHint;
            setTimeout(() => {
                prev.classList.remove('fading');
            }, 500);
        }

        const el = document.getElementById(id);
        if (!el) return;

        this._activeHint = el;
        // 약간의 딜레이 후 표시
        setTimeout(() => {
            el.classList.add('active');
        }, this._activeHint ? 300 : 0);
    }

    _hideCurrentHint() {
        if (!this._activeHint) return;
        this._activeHint.classList.remove('active');
        this._activeHint.classList.add('fading');
        const prev = this._activeHint;
        setTimeout(() => {
            prev.classList.remove('fading');
        }, 500);
        this._activeHint = null;
    }

    resetTutorial() {
        this._tutorialStep = 0;
        this._tutorialDone = false;
        this._tutorialTimers = { move: 0, look: 0 };
        this._shownMechanics.clear();
        this._hideCurrentHint();
    }
}
