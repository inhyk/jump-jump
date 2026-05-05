import * as THREE from 'three';
import { CHECKPOINT_RADIUS } from './constants.js';

export class CheckpointManager {
    constructor(scene) {
        this.scene = scene;
        this.checkpoints = [];
        this.currentIndex = 0;
        this.markers = [];
        this._glowMaterial = new THREE.MeshBasicMaterial({
            color: 0x667eea,
            transparent: true,
            opacity: 0.6,
        });
        this._activeMaterial = new THREE.MeshBasicMaterial({
            color: 0x00ff88,
            transparent: true,
            opacity: 0.6,
        });
    }

    register(checkpointPositions) {
        this.checkpoints = checkpointPositions.map((pos, i) => ({
            position: new THREE.Vector3(pos.x, pos.y, pos.z),
            index: i,
            activated: i === 0,
        }));

        // 마커 생성
        this.checkpoints.forEach((cp, i) => {
            const group = new THREE.Group();

            // 빛나는 링
            const ringGeo = new THREE.TorusGeometry(1.2, 0.08, 8, 32);
            const ring = new THREE.Mesh(ringGeo, i === 0 ? this._activeMaterial.clone() : this._glowMaterial.clone());
            ring.rotation.x = Math.PI / 2;
            ring.position.y = 1.5;
            group.add(ring);

            // 내부 빛나는 링
            const innerRingGeo = new THREE.TorusGeometry(0.8, 0.05, 8, 32);
            const innerRing = new THREE.Mesh(innerRingGeo, ring.material);
            innerRing.rotation.x = Math.PI / 2;
            innerRing.position.y = 1.5;
            group.add(innerRing);

            // 수직 기둥 (빛)
            const pillarGeo = new THREE.CylinderGeometry(0.05, 0.05, 3, 8);
            const pillar = new THREE.Mesh(pillarGeo, ring.material);
            pillar.position.y = 1.5;
            group.add(pillar);

            group.position.copy(cp.position);
            this.scene.add(group);
            this.markers.push({ group, ring, innerRing, pillar });
        });
    }

    check(playerPosition) {
        for (let i = this.currentIndex; i < this.checkpoints.length; i++) {
            const cp = this.checkpoints[i];
            if (cp.activated && i === this.currentIndex) continue;

            const dist = playerPosition.distanceTo(
                new THREE.Vector3(cp.position.x, playerPosition.y, cp.position.z)
            );

            if (dist < CHECKPOINT_RADIUS) {
                cp.activated = true;
                this.currentIndex = i;

                // 마커 색상 변경
                const marker = this.markers[i];
                marker.ring.material = this._activeMaterial.clone();
                marker.innerRing.material = marker.ring.material;
                marker.pillar.material = marker.ring.material;

                return { activated: true, index: i, isFinish: i === this.checkpoints.length - 1 };
            }
        }

        return { activated: false, index: this.currentIndex, isFinish: false };
    }

    getCurrentSpawn() {
        if (this.checkpoints.length === 0) return new THREE.Vector3(0, 5, 0);
        return this.checkpoints[this.currentIndex].position.clone();
    }

    getProgress() {
        return { current: this.currentIndex + 1, total: this.checkpoints.length };
    }

    update(dt) {
        const time = performance.now() * 0.001;

        this.markers.forEach((marker, i) => {
            // 링 회전 애니메이션
            marker.ring.rotation.z = time * 0.5;
            marker.innerRing.rotation.z = -time * 0.8;

            // 부유 애니메이션
            marker.group.children.forEach(child => {
                if (child === marker.pillar) return;
                child.position.y = 1.5 + Math.sin(time * 2 + i) * 0.15;
            });

            // 활성화된 체크포인트 펄스
            if (this.checkpoints[i].activated) {
                const pulse = 0.5 + Math.sin(time * 3) * 0.2;
                marker.ring.material.opacity = pulse;
            }
        });
    }

    reset() {
        this.currentIndex = 0;
        this.checkpoints.forEach((cp, i) => {
            cp.activated = i === 0;
            const marker = this.markers[i];
            const mat = i === 0 ? this._activeMaterial.clone() : this._glowMaterial.clone();
            marker.ring.material = mat;
            marker.innerRing.material = mat;
            marker.pillar.material = mat;
        });
    }
}
