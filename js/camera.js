import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { FOV, NEAR_PLANE, FAR_PLANE } from './constants.js';

export class FPSCamera {
    constructor(renderer) {
        this.camera = new THREE.PerspectiveCamera(
            FOV, window.innerWidth / window.innerHeight, NEAR_PLANE, FAR_PLANE
        );
        this.controls = new PointerLockControls(this.camera, document.body);
        this._lockCallbacks = [];
        this._unlockCallbacks = [];

        this.controls.addEventListener('lock', () => {
            this._lockCallbacks.forEach(cb => cb());
        });
        this.controls.addEventListener('unlock', () => {
            this._unlockCallbacks.forEach(cb => cb());
        });
    }

    lock() {
        this.controls.lock();
    }

    unlock() {
        this.controls.unlock();
    }

    isLocked() {
        return this.controls.isLocked;
    }

    setPosition(x, y, z) {
        this.camera.position.set(x, y, z);
    }

    getPosition() {
        return this.camera.position;
    }

    getDirection() {
        const dir = new THREE.Vector3();
        this.camera.getWorldDirection(dir);
        return dir;
    }

    getForward() {
        const dir = this.getDirection();
        dir.y = 0;
        dir.normalize();
        return dir;
    }

    getRight() {
        const forward = this.getForward();
        const right = new THREE.Vector3();
        right.crossVectors(forward, new THREE.Vector3(0, 1, 0));
        return right;
    }

    onLock(callback) {
        this._lockCallbacks.push(callback);
    }

    onUnlock(callback) {
        this._unlockCallbacks.push(callback);
    }

    handleResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
    }
}
