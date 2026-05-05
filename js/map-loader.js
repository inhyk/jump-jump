import * as THREE from 'three';
import { CRUMBLE_DELAY, CRUMBLE_RESPAWN_TIME } from './constants.js';

const THEME_COLORS = {
    stone: { base: 0x8B7355, emissive: 0x000000 },
    ice: { base: 0xA8D8EA, emissive: 0x1a3a4a },
    lava: { base: 0xFF6B35, emissive: 0x331100 },
    sky: { base: 0xE8E8FF, emissive: 0x222244 },
    gold: { base: 0xFFD700, emissive: 0x332200 },
};

export class MapLoader {
    constructor(scene, collisionWorld) {
        this.scene = scene;
        this.collisionWorld = collisionWorld;
        this.platforms = [];
        this.movingPlatforms = [];
        this.crumblingPlatforms = [];
        this.mapData = null;
    }

    async load(jsonPath) {
        const res = await fetch(jsonPath);
        this.mapData = await res.json();

        const checkpoints = [];
        const { skyColor, fogColor, fogDensity } = this.mapData;

        if (skyColor) this.scene.background = new THREE.Color(skyColor);
        if (fogColor) this.scene.fog = new THREE.FogExp2(new THREE.Color(fogColor), fogDensity || 0.012);

        for (const section of this.mapData.sections) {
            for (const p of section.platforms) {
                const mesh = this._createPlatformMesh(p, section.theme);
                this.scene.add(mesh);

                const platformData = {
                    type: p.type || 'static',
                    slippery: p.slippery || false,
                    section: section.name,
                    id: p.id,
                };

                this.collisionWorld.addPlatform(mesh, platformData);
                this.platforms.push({ mesh, data: p, platformData });

                if (p.type === 'moving' && p.movement) {
                    this.movingPlatforms.push({
                        mesh,
                        origin: new THREE.Vector3(p.position.x, p.position.y, p.position.z),
                        movement: p.movement,
                        platformRef: this.collisionWorld.platforms[this.collisionWorld.platforms.length - 1],
                    });
                }

                if (p.type === 'crumbling') {
                    this.crumblingPlatforms.push({
                        mesh,
                        data: p,
                        state: 'idle', // idle, shaking, crumbled, respawning
                        timer: 0,
                        platformRef: this.collisionWorld.platforms[this.collisionWorld.platforms.length - 1],
                    });
                }

                if (p.checkpoint) {
                    checkpoints.push({
                        x: p.position.x,
                        y: p.position.y + (p.size.h / 2) + 0.1,
                        z: p.position.z,
                    });
                }
            }
        }

        return {
            checkpoints,
            spawnPosition: this.mapData.spawn,
            sections: this.mapData.sections.map(s => s.name),
        };
    }

    _createPlatformMesh(p, theme) {
        const geo = new THREE.BoxGeometry(p.size.w, p.size.h, p.size.d);

        const themeColors = THEME_COLORS[theme] || THEME_COLORS.stone;
        const color = p.color ? new THREE.Color(p.color) : new THREE.Color(themeColors.base);

        const mat = new THREE.MeshStandardMaterial({
            color,
            emissive: new THREE.Color(themeColors.emissive),
            roughness: theme === 'ice' ? 0.1 : 0.7,
            metalness: theme === 'ice' ? 0.3 : 0.1,
            transparent: theme === 'ice',
            opacity: theme === 'ice' ? 0.85 : 1.0,
        });

        if (p.isFinish) {
            mat.color.set(0xFFD700);
            mat.emissive.set(0x443300);
            mat.metalness = 0.6;
            mat.roughness = 0.2;
        }

        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(p.position.x, p.position.y, p.position.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        return mesh;
    }

    update(dt) {
        const time = performance.now() * 0.001;

        // 이동 플랫폼 업데이트
        for (const mp of this.movingPlatforms) {
            const { mesh, origin, movement, platformRef } = mp;
            const offset = Math.sin(time * movement.speed + (movement.phase || 0)) * movement.range;

            switch (movement.axis) {
                case 'x': mesh.position.x = origin.x + offset; break;
                case 'y': mesh.position.y = origin.y + offset; break;
                case 'z': mesh.position.z = origin.z + offset; break;
            }

            this.collisionWorld.updatePlatformBox(platformRef);
        }

        // 무너지는 플랫폼 업데이트
        for (const cp of this.crumblingPlatforms) {
            switch (cp.state) {
                case 'shaking':
                    cp.timer -= dt;
                    // 흔들림 효과
                    cp.mesh.position.x += (Math.random() - 0.5) * 0.05;
                    cp.mesh.position.z += (Math.random() - 0.5) * 0.05;
                    if (cp.timer <= 0) {
                        cp.state = 'crumbled';
                        cp.timer = CRUMBLE_RESPAWN_TIME;
                        cp.mesh.visible = false;
                    }
                    break;
                case 'crumbled':
                    cp.timer -= dt;
                    if (cp.timer <= 0) {
                        cp.state = 'idle';
                        cp.mesh.visible = true;
                        cp.mesh.position.set(
                            cp.data.position.x,
                            cp.data.position.y,
                            cp.data.position.z
                        );
                        this.collisionWorld.updatePlatformBox(cp.platformRef);
                    }
                    break;
            }
        }
    }

    triggerCrumble(platformData) {
        const cp = this.crumblingPlatforms.find(
            c => c.platformRef === platformData
        );
        if (cp && cp.state === 'idle') {
            cp.state = 'shaking';
            cp.timer = cp.data.crumbleDelay || CRUMBLE_DELAY;
        }
    }

    getSectionForPosition(position) {
        for (const section of this.mapData.sections) {
            for (const p of section.platforms) {
                const dx = Math.abs(position.x - p.position.x);
                const dz = Math.abs(position.z - p.position.z);
                if (dx < p.size.w && dz < p.size.d) {
                    return section.name;
                }
            }
        }
        return null;
    }
}
