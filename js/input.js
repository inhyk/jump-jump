import { JUMP_BUFFER_TIME } from './constants.js';

export class InputManager {
    constructor() {
        this.keys = {
            forward: false,
            backward: false,
            left: false,
            right: false,
        };
        this.jumpPressed = false;
        this.jumpJustPressed = false;
        this.jumpBufferTimer = 0;

        this._onKeyDown = this._onKeyDown.bind(this);
        this._onKeyUp = this._onKeyUp.bind(this);

        document.addEventListener('keydown', this._onKeyDown);
        document.addEventListener('keyup', this._onKeyUp);
    }

    _onKeyDown(e) {
        switch (e.code) {
            case 'KeyW': case 'ArrowUp':    this.keys.forward = true; break;
            case 'KeyS': case 'ArrowDown':  this.keys.backward = true; break;
            case 'KeyA': case 'ArrowLeft':  this.keys.left = true; break;
            case 'KeyD': case 'ArrowRight': this.keys.right = true; break;
            case 'Space':
                if (!this.jumpPressed) {
                    this.jumpJustPressed = true;
                    this.jumpBufferTimer = JUMP_BUFFER_TIME;
                }
                this.jumpPressed = true;
                e.preventDefault();
                break;
        }
    }

    _onKeyUp(e) {
        switch (e.code) {
            case 'KeyW': case 'ArrowUp':    this.keys.forward = false; break;
            case 'KeyS': case 'ArrowDown':  this.keys.backward = false; break;
            case 'KeyA': case 'ArrowLeft':  this.keys.left = false; break;
            case 'KeyD': case 'ArrowRight': this.keys.right = false; break;
            case 'Space':
                this.jumpPressed = false;
                break;
        }
    }

    update(dt) {
        this.jumpJustPressed = false;
        if (this.jumpBufferTimer > 0) {
            this.jumpBufferTimer -= dt;
        }
    }

    hasJumpBuffer() {
        return this.jumpBufferTimer > 0;
    }

    consumeJump() {
        this.jumpBufferTimer = 0;
        this.jumpJustPressed = false;
    }

    dispose() {
        document.removeEventListener('keydown', this._onKeyDown);
        document.removeEventListener('keyup', this._onKeyUp);
    }
}
