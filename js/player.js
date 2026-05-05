import * as THREE from 'three';
import {
    GRAVITY, JUMP_FORCE, MOVE_SPEED, AIR_CONTROL, FRICTION,
    PLAYER_HEIGHT, COYOTE_TIME, DEATH_Y, ICE_FRICTION
} from './constants.js';

export class Player {
    constructor(fpsCamera, input, collisionWorld) {
        this.camera = fpsCamera;
        this.input = input;
        this.physics = collisionWorld;

        this.position = new THREE.Vector3(0, 5, 0);
        this.velocity = new THREE.Vector3(0, 0, 0);

        this.isGrounded = false;
        this.coyoteTimer = 0;
        this.standingPlatform = null;
        this._prevPlatformPos = new THREE.Vector3();

        this.isDead = false;
        this.onDeath = null;
        this.onLand = null;
    }

    update(dt) {
        if (this.isDead) return;

        // 이동 플랫폼 따라가기
        if (this.standingPlatform && this.standingPlatform.data.type === 'moving') {
            const mesh = this.standingPlatform.mesh;
            const delta = new THREE.Vector3().subVectors(mesh.position, this._prevPlatformPos);
            this.position.add(delta);
        }

        // 이동 의도 계산
        const wishDir = new THREE.Vector3();
        const forward = this.camera.getForward();
        const right = this.camera.getRight();

        if (this.input.keys.forward)  wishDir.add(forward);
        if (this.input.keys.backward) wishDir.sub(forward);
        if (this.input.keys.right)    wishDir.add(right);
        if (this.input.keys.left)     wishDir.sub(right);
        if (wishDir.lengthSq() > 0) wishDir.normalize();

        // 지면/공중 이동
        const isOnIce = this.standingPlatform && this.standingPlatform.data.slippery;
        const currentFriction = isOnIce ? ICE_FRICTION : FRICTION;

        if (this.isGrounded) {
            this.velocity.x += wishDir.x * MOVE_SPEED * dt * currentFriction;
            this.velocity.z += wishDir.z * MOVE_SPEED * dt * currentFriction;
            // 마찰 감쇠
            const damping = Math.exp(-currentFriction * dt);
            this.velocity.x *= damping;
            this.velocity.z *= damping;

            // 비빙 표면이 아닌 경우 빠르게 멈춤
            if (!isOnIce && wishDir.lengthSq() === 0) {
                this.velocity.x *= Math.exp(-FRICTION * 3 * dt);
                this.velocity.z *= Math.exp(-FRICTION * 3 * dt);
            }
        } else {
            this.velocity.x += wishDir.x * MOVE_SPEED * AIR_CONTROL * dt * FRICTION;
            this.velocity.z += wishDir.z * MOVE_SPEED * AIR_CONTROL * dt * FRICTION;
            const airDamping = Math.exp(-2 * dt);
            this.velocity.x *= airDamping;
            this.velocity.z *= airDamping;
        }

        // 속도 제한
        const horizSpeed = Math.sqrt(this.velocity.x ** 2 + this.velocity.z ** 2);
        const maxSpeed = MOVE_SPEED * 1.2;
        if (horizSpeed > maxSpeed) {
            const scale = maxSpeed / horizSpeed;
            this.velocity.x *= scale;
            this.velocity.z *= scale;
        }

        // 중력
        this.velocity.y -= GRAVITY * dt;

        // 점프
        if (this.coyoteTimer > 0) {
            this.coyoteTimer -= dt;
        }

        const canJump = this.coyoteTimer > 0;
        if (canJump && (this.input.jumpJustPressed || this.input.hasJumpBuffer())) {
            this.velocity.y = JUMP_FORCE;
            this.coyoteTimer = 0;
            this.isGrounded = false;
            this.input.consumeJump();
        }

        // 위치 업데이트
        const oldPos = this.position.clone();
        const newPos = this.position.clone();
        newPos.x += this.velocity.x * dt;
        newPos.y += this.velocity.y * dt;
        newPos.z += this.velocity.z * dt;

        // 충돌 해소
        const result = this.physics.resolveCollisions(oldPos, newPos);
        this.position.copy(result.position);

        // 바닥 감지
        const wasGrounded = this.isGrounded;
        const ground = this.physics.checkGround(this.position);

        if (ground.grounded) {
            if (!wasGrounded && this.velocity.y <= 0) {
                if (this.onLand) this.onLand();
            }
            this.isGrounded = true;
            this.coyoteTimer = COYOTE_TIME;
            this.position.y = ground.groundY + PLAYER_HEIGHT;
            if (this.velocity.y < 0) this.velocity.y = 0;
            this.standingPlatform = ground.platform;
            if (this.standingPlatform) {
                this._prevPlatformPos.copy(this.standingPlatform.mesh.position);
            }
        } else {
            this.isGrounded = false;
            if (wasGrounded && this.velocity.y <= 0) {
                this.coyoteTimer = COYOTE_TIME;
            }
            this.standingPlatform = null;
        }

        // 천장 충돌
        if (result.hitCeiling && this.velocity.y > 0) {
            this.velocity.y = 0;
        }

        // 카메라 동기화
        this.camera.setPosition(this.position.x, this.position.y, this.position.z);

        // 낙사 판정
        if (this.position.y < DEATH_Y) {
            this.die();
        }
    }

    die() {
        if (this.isDead) return;
        this.isDead = true;
        this.velocity.set(0, 0, 0);
        if (this.onDeath) this.onDeath();
    }

    respawn(pos) {
        this.position.set(pos.x, pos.y + PLAYER_HEIGHT, pos.z);
        this.velocity.set(0, 0, 0);
        this.isGrounded = false;
        this.coyoteTimer = 0;
        this.isDead = false;
        this.standingPlatform = null;
        this.camera.setPosition(this.position.x, this.position.y, this.position.z);
    }

    getPosition() {
        return this.position;
    }
}
