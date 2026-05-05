import * as THREE from 'three';
import { createScene, createRenderer, createLighting } from './scene.js';
import { FPSCamera } from './camera.js';
import { InputManager } from './input.js';
import { Player } from './player.js';
import { CollisionWorld } from './physics.js';
import { MapLoader } from './map-loader.js';
import { CheckpointManager } from './checkpoint.js';
import { UIManager } from './ui.js';

let scene, renderer, lights;
let fpsCamera, input, player, physics, mapLoader, checkpointMgr, ui;
let prevTime = 0;
let gameState = 'menu'; // menu, playing, clear
let currentSection = '';

async function init() {
    scene = createScene();
    renderer = createRenderer();
    lights = createLighting(scene);

    fpsCamera = new FPSCamera(renderer);
    input = new InputManager();
    physics = new CollisionWorld();
    mapLoader = new MapLoader(scene, physics);
    checkpointMgr = new CheckpointManager(scene);
    ui = new UIManager();

    // 맵 로드
    const mapResult = await mapLoader.load('data/map.json');
    checkpointMgr.register(mapResult.checkpoints);

    // 플레이어 생성
    player = new Player(fpsCamera, input, physics);
    const spawn = mapResult.spawnPosition;
    player.respawn(spawn);

    // 플레이어 이벤트
    player.onDeath = async () => {
        ui.showDeathMessage();
        await ui.fadeToBlack(250);
        const spawnPos = checkpointMgr.getCurrentSpawn();
        player.respawn(spawnPos);
        await ui.fadeFromBlack(250);
    };

    player.onLand = () => {
        // 무너지는 플랫폼 밟았는지 확인
        if (player.standingPlatform && player.standingPlatform.data.type === 'crumbling') {
            mapLoader.triggerCrumble(player.standingPlatform);
        }
    };

    // 카메라 이벤트
    fpsCamera.onLock(() => {
        if (gameState === 'menu') {
            gameState = 'playing';
            ui.hideStartScreen();
            ui.startTimer();
            ui.startTutorial();
        }
    });

    fpsCamera.onUnlock(() => {
        if (gameState === 'playing') {
            ui.showStartScreen();
        }
    });

    // 시작 버튼
    document.getElementById('start-btn').addEventListener('click', () => {
        fpsCamera.lock();
    });

    // 재시작 버튼
    document.getElementById('restart-btn').addEventListener('click', () => {
        restart();
    });

    // 리사이즈
    window.addEventListener('resize', () => {
        fpsCamera.handleResize();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // 초기 UI
    ui.showStartScreen();
    const progress = checkpointMgr.getProgress();
    ui.updateCheckpoint(progress.current, progress.total);

    // 게임 루프 시작
    prevTime = performance.now();
    requestAnimationFrame(gameLoop);
}

function gameLoop(time) {
    requestAnimationFrame(gameLoop);

    const dt = Math.min((time - prevTime) / 1000, 0.1);
    prevTime = time;

    if (gameState !== 'playing' || !fpsCamera.isLocked()) {
        renderer.render(scene, fpsCamera.camera);
        return;
    }

    // 입력 업데이트
    input.update(dt);

    // 플레이어 업데이트
    player.update(dt);

    // 맵 업데이트 (이동 플랫폼, 무너지는 플랫폼)
    mapLoader.update(dt);

    // 체크포인트 확인
    const cpResult = checkpointMgr.check(player.getPosition());
    if (cpResult.activated) {
        const progress = checkpointMgr.getProgress();
        ui.updateCheckpoint(progress.current, progress.total);

        if (cpResult.isFinish) {
            gameState = 'clear';
            fpsCamera.unlock();
            ui.showClearScreen(ui.gameTime);
            return;
        }
    }

    // 튜토리얼 업데이트
    ui.updateTutorial(dt, input, player);

    // 섹션별 메카닉 힌트
    if (player.standingPlatform) {
        const pData = player.standingPlatform.data;
        if (pData.slippery) ui.showMechanicHint('ice');
        if (pData.type === 'crumbling') ui.showMechanicHint('crumble');
    }
    for (const mp of mapLoader.movingPlatforms) {
        const dist = player.getPosition().distanceTo(mp.mesh.position);
        if (dist < 15) ui.showMechanicHint('moving');
    }

    // 섹션 이름 표시
    const section = mapLoader.getSectionForPosition(player.getPosition());
    if (section && section !== currentSection) {
        currentSection = section;
        const sectionNames = {
            tutorial: 'Tutorial',
            stone_path: 'Stone Path',
            ice_bridge: 'Ice Bridge',
            lava_ascent: 'Lava Ascent',
            sky_finale: 'Sky Finale',
        };
        ui.showSectionName(sectionNames[section] || section);
    }

    // 체크포인트 애니메이션
    checkpointMgr.update(dt);

    // 타이머
    ui.updateTimer(dt);

    // 렌더링
    renderer.render(scene, fpsCamera.camera);
}

function restart() {
    gameState = 'menu';
    checkpointMgr.reset();
    player.respawn(mapLoader.mapData.spawn);
    ui.hideClearScreen();
    ui.showStartScreen();
    ui.gameTime = 0;
    ui.timerDisplay.textContent = '00:00.00';
    currentSection = '';
    const progress = checkpointMgr.getProgress();
    ui.updateCheckpoint(progress.current, progress.total);
    ui.resetTutorial();
}

init().catch(console.error);
