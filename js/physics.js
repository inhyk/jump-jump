import * as THREE from 'three';
import { PLAYER_HEIGHT, PLAYER_RADIUS } from './constants.js';

export class CollisionWorld {
    constructor() {
        this.platforms = [];
        this._raycaster = new THREE.Raycaster();
        this._tempBox = new THREE.Box3();
    }

    addPlatform(mesh, data = {}) {
        const box = new THREE.Box3().setFromObject(mesh);
        this.platforms.push({ mesh, box, data });
    }

    removePlatform(mesh) {
        const idx = this.platforms.findIndex(p => p.mesh === mesh);
        if (idx !== -1) this.platforms.splice(idx, 1);
    }

    updatePlatformBox(platform) {
        platform.box.setFromObject(platform.mesh);
    }

    checkGround(position) {
        const origin = new THREE.Vector3(position.x, position.y, position.z);
        const down = new THREE.Vector3(0, -1, 0);
        this._raycaster.set(origin, down);
        this._raycaster.far = PLAYER_HEIGHT + 0.2;

        const meshes = this.platforms.map(p => p.mesh);
        const hits = this._raycaster.intersectObjects(meshes, false);

        if (hits.length > 0) {
            const hit = hits[0];
            if (hit.distance <= PLAYER_HEIGHT + 0.05) {
                const platformEntry = this.platforms.find(p => p.mesh === hit.object);
                return {
                    grounded: true,
                    groundY: hit.point.y,
                    normal: hit.face ? hit.face.normal : new THREE.Vector3(0, 1, 0),
                    platform: platformEntry
                };
            }
        }

        return { grounded: false, groundY: -Infinity, normal: null, platform: null };
    }

    resolveCollisions(oldPos, newPos) {
        const resolved = newPos.clone();
        const playerMin = new THREE.Vector3(
            resolved.x - PLAYER_RADIUS,
            resolved.y - PLAYER_HEIGHT,
            resolved.z - PLAYER_RADIUS
        );
        const playerMax = new THREE.Vector3(
            resolved.x + PLAYER_RADIUS,
            resolved.y + 0.05,
            resolved.z + PLAYER_RADIUS
        );
        this._tempBox.set(playerMin, playerMax);

        let hitCeiling = false;
        let groundY = -Infinity;
        let standingPlatform = null;

        for (const platform of this.platforms) {
            if (!platform.mesh.visible) continue;

            const pBox = platform.box;
            if (!this._tempBox.intersectsBox(pBox)) continue;

            const overlapX = Math.min(playerMax.x - pBox.min.x, pBox.max.x - playerMin.x);
            const overlapY = Math.min(playerMax.y - pBox.min.y, pBox.max.y - playerMin.y);
            const overlapZ = Math.min(playerMax.z - pBox.min.z, pBox.max.z - playerMin.z);

            if (overlapX <= 0 || overlapY <= 0 || overlapZ <= 0) continue;

            if (overlapY <= overlapX && overlapY <= overlapZ) {
                const playerCenterY = (playerMin.y + playerMax.y) / 2;
                const platCenterY = (pBox.min.y + pBox.max.y) / 2;

                if (playerCenterY > platCenterY) {
                    resolved.y = pBox.max.y + PLAYER_HEIGHT;
                    if (pBox.max.y > groundY) {
                        groundY = pBox.max.y;
                        standingPlatform = platform;
                    }
                } else {
                    resolved.y = pBox.min.y - 0.05;
                    hitCeiling = true;
                }
            } else if (overlapX <= overlapZ) {
                const playerCenterX = resolved.x;
                const platCenterX = (pBox.min.x + pBox.max.x) / 2;
                if (playerCenterX > platCenterX) {
                    resolved.x = pBox.max.x + PLAYER_RADIUS;
                } else {
                    resolved.x = pBox.min.x - PLAYER_RADIUS;
                }
            } else {
                const playerCenterZ = resolved.z;
                const platCenterZ = (pBox.min.z + pBox.max.z) / 2;
                if (playerCenterZ > platCenterZ) {
                    resolved.z = pBox.max.z + PLAYER_RADIUS;
                } else {
                    resolved.z = pBox.min.z - PLAYER_RADIUS;
                }
            }

            playerMin.set(
                resolved.x - PLAYER_RADIUS,
                resolved.y - PLAYER_HEIGHT,
                resolved.z - PLAYER_RADIUS
            );
            playerMax.set(
                resolved.x + PLAYER_RADIUS,
                resolved.y + 0.05,
                resolved.z + PLAYER_RADIUS
            );
            this._tempBox.set(playerMin, playerMax);
        }

        return { position: resolved, hitCeiling, groundY, standingPlatform };
    }
}
