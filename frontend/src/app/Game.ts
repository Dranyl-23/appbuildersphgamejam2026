import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer';
import '@babylonjs/core/Layers/effectLayerSceneComponent';

import { SoundEngine } from '../audio/SoundEngine';
import { EventBus } from '../core/EventBus';
import { GameStateMachine, type QualityLevel } from '../core/GameState';
import { applyDailyChallengeOverride, type MissionId } from '../data/missions';
import { getSleighById } from '../data/sleighs';
import { KrampusAI } from '../enemies/KrampusAI';
import { SnowflakeVillage } from '../environment/SnowflakeVillage';
import { DeliverySystem } from '../gameplay/DeliverySystem';
import { GiftSystem } from '../gameplay/GiftSystem';
import { HazardSystem } from '../gameplay/HazardSystem';
import { RunManager } from '../gameplay/RunManager';
import { CameraController } from '../player/CameraController';
import { FlightController, type FlightInputState } from '../player/FlightController';
import { buildSleighRig, type SleighRig } from '../player/SleighBuilder';
import { ProgressionStore } from '../progression/ProgressionStore';
import { CloudAuthService } from '../services/CloudAuthService';
import { LaravelApiClient } from '../services/LaravelApiClient';
import { LocalStorageProgression } from '../services/LocalStorageProgression';
import { AccountModalUI } from '../ui/AccountModal';
import { CampaignMapUI } from '../ui/CampaignMap';
import { ChristmasSkillTreeUI } from '../ui/ChristmasSkillTree';
import { GameHUD } from '../ui/GameHUD';
import { MainMenuUI } from '../ui/MainMenu';
import { MobileControlsUI } from '../ui/MobileControls';
import { ResultsScreenUI } from '../ui/ResultsScreen';
import { WorkshopUI } from '../ui/WorkshopUI';

export class Game {
  private readonly engine: Engine;
  private readonly scene: Scene;
  private readonly glowLayer: GlowLayer;
  private readonly state = new GameStateMachine();
  private readonly events = new EventBus();
  private readonly sound = new SoundEngine();
  private readonly progression: ProgressionStore;
  private readonly leaderboard: LaravelApiClient;
  private readonly cloudAuth: CloudAuthService;

  private readonly village: SnowflakeVillage;
  private readonly sleighRig: SleighRig;
  private readonly flight = new FlightController();
  private readonly camera: CameraController;
  private readonly gifts: GiftSystem;
  private readonly delivery: DeliverySystem;
  private readonly hazards: HazardSystem;
  private readonly krampus: KrampusAI;
  private readonly runManager: RunManager;

  private readonly mainMenuUI: MainMenuUI;
  private readonly campaignUI: CampaignMapUI;
  private readonly skillTreeUI: ChristmasSkillTreeUI;
  private readonly workshopUI: WorkshopUI;
  private readonly hudUI: GameHUD;
  private readonly mobileUI: MobileControlsUI;
  private readonly resultsUI: ResultsScreenUI;
  private readonly accountModalUI: AccountModalUI;

  private readonly keysDown = new Set<string>();
  private totalTime = 0;
  private menuCruiseZ = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly uiRoot: HTMLElement
  ) {
    this.progression = new ProgressionStore(new LocalStorageProgression());
    this.leaderboard = new LaravelApiClient();
    this.cloudAuth = new CloudAuthService();
    this.sound.setMuted(this.progression.profile.muted);

    this.engine = new Engine(canvas, true, {
      preserveDrawingBuffer: false,
      stencil: true,
      powerPreference: 'high-performance'
    });
    this.scene = new Scene(this.engine);

    const hemi = new HemisphericLight('hemiLight', new Vector3(0, 1, 0), this.scene);
    hemi.intensity = 0.72;
    hemi.diffuse = new Color3(0.75, 0.88, 1.0);
    hemi.groundColor = new Color3(0.14, 0.2, 0.36);

    const dir = new DirectionalLight('moonDirLight', new Vector3(0.35, -0.82, 0.45), this.scene);
    dir.intensity = 0.85;
    dir.diffuse = new Color3(0.92, 0.94, 1.0);

    this.glowLayer = new GlowLayer('magicGlow', this.scene, {
      mainTextureFixedSize: 256,
      blurKernelSize: 28
    });
    this.glowLayer.intensity = 0.65;

    this.village = new SnowflakeVillage(this.scene);
    this.sleighRig = buildSleighRig(this.scene, getSleighById(this.progression.profile.equippedSleigh));
    this.sleighRig.setInventoryPreview(['red_star', 'green_ribbon', 'blue_snowflake', 'golden_parol']);
    this.camera = new CameraController(this.scene);
    this.camera.setReducedShake(this.progression.profile.reducedShake);

    this.gifts = new GiftSystem(this.scene);
    this.delivery = new DeliverySystem(this.scene);
    this.delivery.setVisible(false);
    this.hazards = new HazardSystem(this.scene);
    this.krampus = new KrampusAI(this.scene);

    this.runManager = new RunManager(
      this.events,
      this.progression,
      this.sound,
      this.village,
      this.sleighRig,
      this.flight,
      this.camera,
      this.gifts,
      this.delivery,
      this.hazards,
      this.krampus
    );

    this.accountModalUI = new AccountModalUI(this.progression, this.cloudAuth, () => {
      this.sleighRig.setSkin(getSleighById(this.progression.profile.equippedSleigh));
      this.mainMenuUI.render();
      if (this.state.screen === 'CAMPAIGN_MAP') this.campaignUI.render();
    });

    this.mainMenuUI = new MainMenuUI(this.progression, this.leaderboard, this.cloudAuth, {
      onQuickPlay: () => {
        this.sound.unlock();
        this.sound.playUiClick();
        const nextMission: MissionId = this.progression.isMissionUnlocked('ch1_lv3')
          ? 'ch1_lv3'
          : this.progression.isMissionUnlocked('ch1_lv2')
            ? 'ch1_lv2'
            : 'ch1_lv1';
        this.startMission(nextMission);
      },
      onOpenCampaign: () => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.state.transition('CAMPAIGN_MAP');
      },
      onOpenDaily: () => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.startMission('daily');
      },
      onOpenEndless: () => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.startMission('endless');
      },
      onOpenSkillTree: () => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.state.transition('SKILL_TREE');
      },
      onOpenWorkshop: () => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.state.transition('WORKSHOP');
      },
      onOpenAccount: () => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.accountModalUI.open();
      },
      onToggleMute: () => {
        this.sound.unlock();
        const muted = this.sound.toggleMute();
        this.progression.setMuted(muted);
      },
      onCycleQuality: () => {
        this.sound.unlock();
        this.sound.playUiClick();
        const order: QualityLevel[] = ['low', 'medium', 'high'];
        const cur = order.indexOf(this.progression.profile.quality);
        const next = order[(cur + 1) % order.length];
        this.progression.setQuality(next);
        this.applyQuality(next);
      },
      onToggleReducedShake: () => {
        this.sound.unlock();
        this.sound.playUiClick();
        const next = !this.progression.profile.reducedShake;
        this.progression.setReducedShake(next);
        this.camera.setReducedShake(next);
      }
    });

    this.campaignUI = new CampaignMapUI(
      this.progression,
      this.leaderboard,
      (id) => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.startMission(id);
      },
      async (bounty) => {
        if (this.progression.claimBounty(bounty)) {
          this.sound.playGiftPickup(true);
          const cloudProfile = await this.cloudAuth.claimBountyCloud(bounty.id);
          if (cloudProfile) {
            this.progression.applyCloudSnapshot(cloudProfile, [bounty.id]);
          }
          this.mainMenuUI.render();
        }
      },
      () => {
        this.sound.playUiClick();
        this.state.transition('MENU');
      }
    );

    this.skillTreeUI = new ChristmasSkillTreeUI(
      this.progression,
      (skillId) => {
        this.sound.playGiftPickup(true);
        void this.cloudAuth.unlockSkillCloud(skillId).then((cloud) => {
          if (cloud) this.progression.applyCloudSnapshot(cloud);
        });
      },
      () => {
        this.sound.playUiClick();
        this.state.transition('MENU');
      }
    );

    this.workshopUI = new WorkshopUI(
      this.progression,
      (skin) => this.sleighRig.setSkin(skin),
      (sleighId) => {
        this.sound.playGiftPickup(true);
        void this.cloudAuth.sleighActionCloud(sleighId).then((cloud) => {
          if (cloud) this.progression.applyCloudSnapshot(cloud);
        });
      },
      () => {
        this.sound.playUiClick();
        this.state.transition('MENU');
      }
    );

    this.hudUI = new GameHUD({
      onPause: () => this.togglePause(),
      onResume: () => this.togglePause(),
      onRestart: () => {
        this.sound.playUiClick();
        this.startMission(this.runManager.currentMissionId);
      },
      onQuitToMenu: () => {
        this.sound.playUiClick();
        this.runManager.stopRun();
        this.state.transition('MENU');
      },
      onSelectSlot: (idx) => this.runManager.selectGiftSlot(idx),
      onTriggerShield: () => this.runManager.triggerShieldPulse()
    });

    this.mobileUI = new MobileControlsUI(
      () => this.runManager.triggerDropGift(),
      () => this.runManager.triggerShieldPulse()
    );

    this.resultsUI = new ResultsScreenUI(this.progression, this.leaderboard, {
      onRetry: (id) => {
        this.sound.playUiClick();
        this.startMission(id);
      },
      onOpenSkillTree: () => {
        this.sound.playUiClick();
        this.state.transition('SKILL_TREE');
      },
      onOpenWorkshop: () => {
        this.sound.playUiClick();
        this.state.transition('WORKSHOP');
      },
      onMainMenu: () => {
        this.sound.playUiClick();
        this.state.transition('MENU');
      }
    });

    this.uiRoot.append(
      this.mainMenuUI.element,
      this.campaignUI.element,
      this.skillTreeUI.element,
      this.workshopUI.element,
      this.hudUI.element,
      this.mobileUI.element,
      this.resultsUI.element,
      this.accountModalUI.element
    );

    this.events.on('hud:update', (snap) => {
      this.hudUI.update(snap);
      this.mobileUI.updateFromHud(snap);
    });
    this.events.on('feedback:toast', (t) => {
      this.hudUI.showToast(t.text, t.subtext, t.tone);
    });
    this.events.on('run:finished', (summary) => {
      this.state.transition('RESULTS');
      this.resultsUI.show(summary);
      // Sync run authoritatively to Laravel Sanctum cloud account when signed in
      if (this.cloudAuth.isAuthenticated) {
        void this.cloudAuth
          .syncRun({
            missionId: summary.missionId,
            victory: summary.victory,
            score: summary.score,
            durationSec: summary.durationSec,
            deliveries: summary.deliveries,
            perfects: summary.perfects,
            maxCombo: summary.maxCombo,
            krampusBanishes: summary.krampusBanishes
          })
          .then((cloud) => {
            if (cloud) this.progression.applyCloudSnapshot(cloud);
          });
      }
    });

    this.state.onChange((next) => this.syncScreens(next));
    this.applyQuality(this.progression.profile.quality);
    this.syncScreens('MENU');
    this.bindInputs();

    // Hydrate UTC Daily Challenge + optional existing Sanctum cloud session asynchronously
    void this.hydrateLiveServices();

    this.engine.runRenderLoop(() => this.tick());
  }

  private async hydrateLiveServices(): Promise<void> {
    const manifest = await this.cloudAuth.fetchDailyManifest();
    const d = manifest.daily_challenge;
    applyDailyChallengeOverride({
      title: `Daily: ${d.title}`,
      description: d.modifier,
      weather: d.weather,
      baseSpeed: d.base_speed,
      maxWindStrength: d.max_wind,
      skyMineDensity: d.sky_mine_density,
      krampusEnabled: d.krampus_enabled,
      targetDeliveries: d.target_deliveries,
      durationSec: d.duration_sec
    });
    this.mainMenuUI.setDailyManifest(manifest);
    this.campaignUI.setDailyManifest(manifest);

    if (this.cloudAuth.isAuthenticated) {
      const me = await this.cloudAuth.fetchMe();
      if (me.ok && me.profile) {
        this.progression.applyCloudSnapshot(me.profile, me.claimedBounties);
        this.sleighRig.setSkin(getSleighById(this.progression.profile.equippedSleigh));
        this.mainMenuUI.render();
      }
    }
  }

  private applyQuality(quality: QualityLevel): void {
    const scale = quality === 'low' ? 1.5 : quality === 'medium' ? 1.1 : 1.0;
    this.engine.setHardwareScalingLevel(scale);
    this.glowLayer.isEnabled = quality !== 'low';
    this.village.setQuality(quality);
  }

  private startMission(id: MissionId): void {
    this.resultsUI.hide();
    this.accountModalUI.close();
    this.state.transition('PLAYING');
    this.runManager.startRun(id);
  }

  private togglePause(): void {
    if (this.state.screen === 'PLAYING') {
      this.state.transition('PAUSED');
      this.hudUI.setPaused(true);
    } else if (this.state.screen === 'PAUSED') {
      this.state.transition('PLAYING');
      this.hudUI.setPaused(false);
    }
  }

  private syncScreens(screen: ReturnType<GameStateMachine['screen']['toString']>): void {
    this.mainMenuUI.setVisible(screen === 'MENU');
    this.campaignUI.setVisible(screen === 'CAMPAIGN_MAP');
    this.skillTreeUI.setVisible(screen === 'SKILL_TREE');
    this.workshopUI.setVisible(screen === 'WORKSHOP');
    this.hudUI.setVisible(screen === 'PLAYING' || screen === 'PAUSED');
    this.mobileUI.setVisible(screen === 'PLAYING');
    if (screen !== 'RESULTS') this.resultsUI.hide();

    if (screen === 'WORKSHOP') {
      this.camera.setMode('WORKSHOP_SHOWCASE');
      this.village.setWeatherVisuals('clear_aurora', 0, 0);
    } else if (screen === 'MENU' || screen === 'CAMPAIGN_MAP' || screen === 'SKILL_TREE' || screen === 'RESULTS') {
      this.camera.setMode('MENU_ORBIT');
      this.village.setWeatherVisuals('clear_aurora', 0, 0);
    }
  }

  private bindInputs(): void {
    window.addEventListener('resize', () => this.engine.resize());

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state.screen === 'PLAYING') {
        this.togglePause();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      this.sound.unlock();
      const code = e.code;

      if (code === 'Escape' && (this.state.screen === 'PLAYING' || this.state.screen === 'PAUSED')) {
        e.preventDefault();
        this.togglePause();
        return;
      }

      this.keysDown.add(code);

      if (this.state.screen !== 'PLAYING') return;

      if (code === 'Space') {
        e.preventDefault();
        this.runManager.triggerDropGift();
      } else if (code === 'KeyE') {
        e.preventDefault();
        this.runManager.triggerShieldPulse();
      } else if (code === 'KeyQ') {
        this.runManager.cycleGiftSlot();
      } else if (code.startsWith('Digit')) {
        const digit = Number(code.replace('Digit', ''));
        if (digit >= 1 && digit <= 8) {
          this.runManager.selectGiftSlot(digit - 1);
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keysDown.delete(e.code);
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.sound.unlock();
      if (this.state.screen !== 'PLAYING') return;
      if (e.pointerType === 'touch') return;
      if (e.button === 0) {
        this.runManager.triggerDropGift();
      } else if (e.button === 2) {
        this.runManager.triggerShieldPulse();
      }
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private sampleFlightInput(): FlightInputState {
    let steerX = 0;
    let steerY = 0;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) steerX -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) steerX += 1;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) steerY += 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) steerY -= 1;

    if (Math.abs(this.mobileUI.state.steerX) > 0.05) steerX = this.mobileUI.state.steerX;
    if (Math.abs(this.mobileUI.state.steerY) > 0.05) steerY = this.mobileUI.state.steerY;

    return {
      steerX: Math.max(-1, Math.min(1, steerX)),
      steerY: Math.max(-1, Math.min(1, steerY)),
      boostHeld: this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight') || this.mobileUI.state.boostHeld,
      brakeHeld: this.keysDown.has('KeyC') || this.keysDown.has('ControlLeft')
    };
  }

  private tick(): void {
    const rawDt = this.engine.getDeltaTime() / 1000;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (this.state.screen !== 'PAUSED') {
      this.totalTime += dt;
    }

    if (this.state.screen === 'PLAYING') {
      this.runManager.update(dt, this.totalTime, this.sampleFlightInput());
    } else if (this.state.screen !== 'PAUSED') {
      const cruiseSpeed = this.state.screen === 'WORKSHOP' ? 4 : 11;
      this.menuCruiseZ += dt * cruiseSpeed;
      const hoverPos = new Vector3(
        Math.sin(this.totalTime * 0.45) * (this.state.screen === 'WORKSHOP' ? 0 : 3.2),
        17.5,
        this.menuCruiseZ
      );
      this.sleighRig.root.position.copyFrom(hoverPos);
      this.sleighRig.updateAnimation(dt, this.totalTime, {
        bankAngle: this.state.screen === 'WORKSHOP' ? 0 : Math.cos(this.totalTime * 0.45) * 0.12,
        pitchAngle: 0,
        boosting: false,
        shieldActive: false,
        krampusAlert: false,
        invulnFlash: false
      });
      this.village.update(dt, this.totalTime, this.menuCruiseZ, 1.0);
      this.camera.update(dt, this.totalTime, hoverPos, 0, false);
    }

    this.scene.render();
  }
}
