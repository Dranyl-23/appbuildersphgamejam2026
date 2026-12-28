import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer';
import '@babylonjs/core/Layers/effectLayerSceneComponent';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';

import { SoundEngine } from '../audio/SoundEngine';
import { EventBus } from '../core/EventBus';
import { GameStateMachine, type QualityLevel } from '../core/GameState';
import { applyDailyChallengeOverride, type MissionId } from '../data/missions';
import { getSleighById } from '../data/sleighs';
import { KrampusAI } from '../enemies/KrampusAI';
import { SnowflakeVillage } from '../environment/SnowflakeVillage';
import { createProceduralTextures, type ProceduralTexturePack } from '../graphics/ProceduralTextures';
import { ModelManager } from '../graphics/ModelManager';
import { CombatSystem } from '../gameplay/CombatSystem';
import { DeliverySystem } from '../gameplay/DeliverySystem';
import { GiftSystem } from '../gameplay/GiftSystem';
import { HazardSystem } from '../gameplay/HazardSystem';
import { RunManager } from '../gameplay/RunManager';
import { SetpieceSystem } from '../gameplay/SetpieceSystem';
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
import { LeaderboardModalUI } from '../ui/LeaderboardModal';
import { MainMenuUI } from '../ui/MainMenu';
import { MobileControlsUI } from '../ui/MobileControls';
import { ResultsScreenUI } from '../ui/ResultsScreen';
import { SettingsModalUI } from '../ui/SettingsModal';
import { UpgradeDraftModalUI } from '../ui/UpgradeDraftModal';
import { WorkshopUI } from '../ui/WorkshopUI';

export class Game {
  private readonly engine: Engine;
  private readonly scene: Scene;
  private readonly textures: ProceduralTexturePack;
  private readonly models: ModelManager;
  private readonly moonDirLight: DirectionalLight;
  private readonly shadowGenerator: ShadowGenerator;
  private readonly glowLayer: GlowLayer;
  private readonly pipeline: DefaultRenderingPipeline;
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
  private readonly combat: CombatSystem;
  private readonly setpieces: SetpieceSystem;
  private readonly runManager: RunManager;

  private readonly mainMenuUI: MainMenuUI;
  private readonly campaignUI: CampaignMapUI;
  private readonly skillTreeUI: ChristmasSkillTreeUI;
  private readonly workshopUI: WorkshopUI;
  private readonly hudUI: GameHUD;
  private readonly mobileUI: MobileControlsUI;
  private readonly resultsUI: ResultsScreenUI;
  private readonly accountModalUI: AccountModalUI;
  private readonly leaderboardModalUI: LeaderboardModalUI;
  private readonly settingsModalUI: SettingsModalUI;
  private readonly draftModalUI: UpgradeDraftModalUI;

  private readonly keysDown = new Set<string>();
  private pointerFireHeld = false;
  private lastTapLeftAt = 0;
  private lastTapRightAt = 0;
  private totalTime = 0;
  private menuOrbitAngle = -Math.PI * 0.5;
  private suspended = false;
  private workshopDragPointerId: number | null = null;
  private workshopLastX = 0;
  private workshopLastY = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly uiRoot: HTMLElement,
    private readonly onReturnHome?: () => void
  ) {
    this.progression = new ProgressionStore(new LocalStorageProgression());
    this.leaderboard = new LaravelApiClient();
    this.cloudAuth = new CloudAuthService();
    this.sound.setMuted(this.progression.profile.muted);
    this.sound.setMusicVolume(this.progression.profile.musicVolume);
    this.sound.setSfxVolume(this.progression.profile.sfxVolume);

    this.engine = new Engine(canvas, true, {
      preserveDrawingBuffer: false,
      stencil: true,
      powerPreference: 'high-performance'
    });
    this.scene = new Scene(this.engine);

    // Balanced Moonlit Night + Soft Warm Filipino Village Bounce Lighting (no harsh contrast or snow whiteout)
    const hemi = new HemisphericLight('hemiLight', new Vector3(0, 1, 0), this.scene);
    hemi.intensity = 0.42;
    hemi.diffuse = new Color3(0.46, 0.62, 0.9);
    hemi.groundColor = new Color3(0.14, 0.15, 0.24);

    this.moonDirLight = new DirectionalLight('moonDirLight', new Vector3(0.42, -0.78, -0.46), this.scene);
    this.moonDirLight.position = new Vector3(-28, 52, 30);
    this.moonDirLight.intensity = 0.88;
    this.moonDirLight.diffuse = new Color3(0.76, 0.84, 0.98);
    this.moonDirLight.specular = new Color3(0.55, 0.65, 0.82);

    // Real-Time Soft Moonlight Shadows on the Snow Valley!
    this.shadowGenerator = new ShadowGenerator(1024, this.moonDirLight);
    this.shadowGenerator.useBlurExponentialShadowMap = true;
    this.shadowGenerator.blurKernel = 16;
    this.shadowGenerator.darkness = 0.42;
    this.shadowGenerator.bias = 0.0015;
    this.shadowGenerator.normalBias = 0.02;

    // Procedural PBR & Sky Texture Pack + 360° Aurora/Moonlight IBL + CC0 GLB Model Manager!
    this.textures = createProceduralTextures(this.scene);
    this.models = new ModelManager(this.scene);
    this.scene.environmentTexture = this.textures.environmentCube;
    this.scene.environmentIntensity = 0.72;

    // Subtle Selective GlowLayer for Capiz Parols, Lanterns, Rudolph's Nose & Star Blaster Bolts
    this.glowLayer = new GlowLayer('magicGlow', this.scene, {
      mainTextureFixedSize: 256,
      blurKernelSize: 24
    });
    this.glowLayer.intensity = 0.28;

    this.village = new SnowflakeVillage(this.scene, this.textures, this.models);
    this.sleighRig = buildSleighRig(
      this.scene,
      getSleighById(this.progression.profile.equippedSleigh),
      this.textures,
      this.models
    );
    this.sleighRig.setInventoryPreview(['red_star', 'green_ribbon', 'blue_snowflake', 'golden_parol']);
    for (const caster of this.sleighRig.shadowCasters) {
      this.shadowGenerator.addShadowCaster(caster, false);
    }

    this.camera = new CameraController(this.scene);
    this.camera.setReducedShake(this.progression.profile.reducedShake);

    // Balanced ACES Filmic Tone Mapping + Selective High-Threshold Bloom (keeps snow & cottages crisp!)
    this.pipeline = new DefaultRenderingPipeline('cinematicPipeline', true, this.scene, [this.camera.camera]);
    this.pipeline.fxaaEnabled = true;
    this.pipeline.bloomEnabled = true;
    this.pipeline.bloomThreshold = 0.96;
    this.pipeline.bloomWeight = 0.16;
    this.pipeline.bloomKernel = 36;
    this.pipeline.imageProcessingEnabled = true;
    this.pipeline.imageProcessing.toneMappingEnabled = true;
    this.pipeline.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    this.pipeline.imageProcessing.contrast = 1.0;
    this.pipeline.imageProcessing.exposure = 0.9;
    this.pipeline.imageProcessing.vignetteEnabled = true;
    this.pipeline.imageProcessing.vignetteWeight = 0.78;
    this.pipeline.imageProcessing.vignetteColor = new Color4(0.02, 0.04, 0.12, 1);

    this.gifts = new GiftSystem(this.scene, this.textures);
    this.delivery = new DeliverySystem(this.scene, this.textures);
    this.delivery.setVisible(false);
    this.hazards = new HazardSystem(this.scene, this.textures);
    this.krampus = new KrampusAI(this.scene, this.textures, this.models);
    this.combat = new CombatSystem(this.scene, this.models);
    this.setpieces = new SetpieceSystem(this.scene, this.models);
    this.draftModalUI = new UpgradeDraftModalUI();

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
      this.krampus,
      this.combat,
      this.setpieces
    );

    this.accountModalUI = new AccountModalUI(this.progression, this.cloudAuth, () => {
      this.sleighRig.setSkin(getSleighById(this.progression.profile.equippedSleigh));
      this.mainMenuUI.render();
      if (this.state.screen === 'CAMPAIGN_MAP') this.campaignUI.render();
    });

    this.leaderboardModalUI = new LeaderboardModalUI(this.leaderboard, (mode) => {
      this.sound.unlock();
      this.sound.playUiClick();
      this.startMission(mode);
    });

    this.settingsModalUI = new SettingsModalUI(this.progression, {
      onMutedChange: (muted) => {
        this.sound.unlock();
        this.sound.setMuted(muted);
        this.mainMenuUI.render();
      },
      onMusicVolumeChange: (vol) => {
        this.sound.unlock();
        this.sound.setMusicVolume(vol);
      },
      onSfxVolumeChange: (vol, preview) => {
        this.sound.unlock();
        this.sound.setSfxVolume(vol);
        if (preview) this.sound.playUiClick();
      },
      onQualityChange: (quality) => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.applyQuality(quality);
      },
      onReducedShakeChange: (reduced) => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.camera.setReducedShake(reduced);
      },
      onShowControlsHintChange: (show) => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.hudUI.setShowControlsHint(show);
      },
      onCallsignSaved: () => {
        this.sound.playUiClick();
        this.mainMenuUI.render();
      },
      onResetLocalProgress: () => {
        this.sound.playUiClick();
        this.sleighRig.setSkin(getSleighById(this.progression.profile.equippedSleigh));
        this.mainMenuUI.render();
        if (this.state.screen === 'CAMPAIGN_MAP') this.campaignUI.render();
      }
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
      onOpenLeaderboard: () => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.leaderboardModalUI.open('endless');
      },
      onOpenAccount: () => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.accountModalUI.open();
      },
      onOpenSettings: () => {
        this.sound.unlock();
        this.sound.playUiClick();
        this.settingsModalUI.open();
      },
      onOpenHome: this.onReturnHome
        ? () => {
            this.sound.playUiClick();
            this.onReturnHome?.();
          }
        : undefined,
      onToggleMute: () => {
        this.sound.unlock();
        const muted = this.sound.toggleMute();
        this.progression.setMuted(muted);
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
      onOpenSettings: () => {
        this.sound.playUiClick();
        this.settingsModalUI.open();
      },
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
      () => this.runManager.triggerShieldPulse(),
      (dir) => this.runManager.triggerBarrelRoll(dir)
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
      this.accountModalUI.element,
      this.leaderboardModalUI.element,
      this.settingsModalUI.element,
      this.draftModalUI.element
    );
    this.hudUI.setShowControlsHint(this.progression.profile.showControlsHint);

    this.events.on('hud:update', (snap) => {
      this.hudUI.update(snap);
      this.mobileUI.updateFromHud(snap);
    });
    this.events.on('feedback:toast', (t) => {
      this.hudUI.showToast(t.text, t.subtext, t.tone);
    });
    this.events.on('draft:offer', (payload) => {
      this.pointerFireHeld = false;
      this.draftModalUI.show(payload.spiritLevel, payload.choices, payload.ranks, (pickedId) => {
        this.runManager.applyRogueliteUpgrade(pickedId);
      });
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
    const scale = quality === 'low' ? 1.45 : quality === 'medium' ? 1.05 : 1.0;
    this.engine.setHardwareScalingLevel(scale);
    this.glowLayer.isEnabled = quality !== 'low';
    this.pipeline.bloomEnabled = quality !== 'low';
    this.pipeline.fxaaEnabled = quality !== 'low';
    this.pipeline.samples = quality === 'high' ? 4 : 1;
    this.shadowGenerator.darkness = quality === 'low' ? 1.0 : 0.35;
    this.village.setQuality(quality);
  }

  launchEndlessFromHome(): void {
    this.sound.unlock();
    this.startMission('endless');
  }

  setSuspended(suspended: boolean): void {
    this.suspended = suspended;
    if (!suspended) {
      this.engine.resize();
    }
  }

  private startMission(id: MissionId): void {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.resultsUI.hide();
    this.accountModalUI.close();
    this.leaderboardModalUI.close();
    this.settingsModalUI.close();
    this.draftModalUI.hide();
    this.state.transition('PLAYING');
    this.runManager.startRun(id);
    this.sleighRig.resetTrail(this.flight.position);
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
      this.canvas.style.cursor = 'grab';
    } else if (screen === 'MENU' || screen === 'CAMPAIGN_MAP' || screen === 'SKILL_TREE' || screen === 'RESULTS') {
      this.camera.setMode('MENU_ORBIT');
      this.village.setWeatherVisuals('clear_aurora', 0, 0);
      this.canvas.style.cursor = 'default';
    } else {
      this.canvas.style.cursor = 'default';
    }
  }

  private bindInputs(): void {
    window.addEventListener('resize', () => this.engine.resize());
    window.addEventListener('blur', () => {
      this.keysDown.clear();
      this.pointerFireHeld = false;
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state.screen === 'PLAYING') {
        this.pointerFireHeld = false;
        this.togglePause();
      }
    });

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (code === 'Escape') {
        if (this.settingsModalUI.isOpen) {
          e.preventDefault();
          this.settingsModalUI.close();
          return;
        }
        if (this.accountModalUI.isOpen) {
          e.preventDefault();
          this.accountModalUI.close();
          return;
        }
        if (this.leaderboardModalUI.isOpen) {
          e.preventDefault();
          this.leaderboardModalUI.close();
          return;
        }
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      this.sound.unlock();

      if (code === 'Escape' && (this.state.screen === 'PLAYING' || this.state.screen === 'PAUSED')) {
        if (!e.repeat) {
          e.preventDefault();
          this.togglePause();
        }
        return;
      }

      this.keysDown.add(code);

      if (this.state.screen !== 'PLAYING' || e.repeat) return;

      // Instant 1/2/3 card pick when Mid-Run Roguelite Draft Modal is open!
      if (this.draftModalUI.isOpen) {
        if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
          e.preventDefault();
          this.draftModalUI.pickByIndex(Number(code.replace('Digit', '')) - 1);
        }
        return;
      }

      // Double-tap A/Left or D/Right -> Instant 360° Barrel Roll Evade & Fireball Parry!
      const nowMs = performance.now();
      if (code === 'KeyA' || code === 'ArrowLeft') {
        if (nowMs - this.lastTapLeftAt < 280) {
          this.runManager.triggerBarrelRoll(-1);
          this.lastTapLeftAt = 0;
        } else {
          this.lastTapLeftAt = nowMs;
        }
      } else if (code === 'KeyD' || code === 'ArrowRight') {
        if (nowMs - this.lastTapRightAt < 280) {
          this.runManager.triggerBarrelRoll(1);
          this.lastTapRightAt = 0;
        } else {
          this.lastTapRightAt = nowMs;
        }
      }

      if (code === 'Space') {
        e.preventDefault();
        this.runManager.triggerDropGift();
      } else if (code === 'KeyE') {
        e.preventDefault();
        this.runManager.triggerShieldPulse();
      } else if (code === 'ControlLeft' || code === 'ControlRight' || code === 'KeyX') {
        e.preventDefault();
        const steerDir =
          (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight') ? 1 : 0) -
          (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft') ? 1 : 0);
        this.runManager.triggerBarrelRoll(steerDir);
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

    // Mouse wheel flips active Gift Slot cleanly during frantic combat!
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.state.screen !== 'PLAYING') return;
        e.preventDefault();
        if (e.deltaY > 0) this.runManager.cycleGiftSlot();
        else if (e.deltaY < 0) this.runManager.cycleGiftSlotPrev();
      },
      { passive: false }
    );

    this.canvas.addEventListener('pointerdown', (e) => {
      this.sound.unlock();
      if (this.state.screen === 'WORKSHOP') {
        this.workshopDragPointerId = e.pointerId;
        this.workshopLastX = e.clientX;
        this.workshopLastY = e.clientY;
        this.canvas.setPointerCapture(e.pointerId);
        this.camera.setWorkshopDragging(true);
        this.canvas.style.cursor = 'grabbing';
        return;
      }
      if (this.state.screen !== 'PLAYING') return;
      if (e.pointerType === 'touch') return;
      if (e.button === 0) {
        // Left-Click fires Peppermint Star Blaster (hold for rapid fire!)
        this.pointerFireHeld = true;
      } else if (e.button === 2) {
        // Right-Click triggers instant 360° Barrel Roll Evade & Fireball Parry!
        const steerDir =
          (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight') ? 1 : 0) -
          (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft') ? 1 : 0);
        this.runManager.triggerBarrelRoll(steerDir);
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (e.button === 0) this.pointerFireHeld = false;
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.state.screen !== 'WORKSHOP' || this.workshopDragPointerId !== e.pointerId) return;
      const dx = e.clientX - this.workshopLastX;
      const dy = e.clientY - this.workshopLastY;
      this.workshopLastX = e.clientX;
      this.workshopLastY = e.clientY;
      this.camera.dragWorkshopOrbit(dx, dy);
    });

    const endWorkshopDrag = (e: PointerEvent) => {
      if (this.workshopDragPointerId !== e.pointerId) return;
      this.workshopDragPointerId = null;
      this.camera.setWorkshopDragging(false);
      this.canvas.style.cursor = this.state.screen === 'WORKSHOP' ? 'grab' : 'default';
    };
    this.canvas.addEventListener('pointerup', endWorkshopDrag);
    this.canvas.addEventListener('pointercancel', endWorkshopDrag);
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

    const sens = this.progression.profile.steerSensitivity;
    const inv = this.progression.profile.invertY ? -1 : 1;

    return {
      steerX: Math.max(-1, Math.min(1, steerX * sens)),
      steerY: Math.max(-1, Math.min(1, steerY * inv * sens)),
      boostHeld: this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight') || this.mobileUI.state.boostHeld,
      brakeHeld: this.keysDown.has('KeyC'),
      fireHeld: this.pointerFireHeld || this.keysDown.has('KeyF') || this.mobileUI.state.fireHeld
    };
  }

  private tick(): void {
    if (this.suspended) return;
    const rawDt = this.engine.getDeltaTime() / 1000;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (this.state.screen !== 'PAUSED') {
      this.totalTime += dt;
    }

    if (this.state.screen === 'PLAYING') {
      if (!this.draftModalUI.isOpen) {
        this.runManager.update(dt, this.totalTime, this.sampleFlightInput());
      }
      this.moonDirLight.position.set(
        this.flight.position.x - 24,
        48,
        this.flight.position.z + 24
      );
    } else if (this.state.screen !== 'PAUSED') {
      // Sweeping 360° scenic flight circling the Illuminated San Fernando Parol Plaza & Simbang Gabi Church!
      const orbitRadius = this.state.screen === 'WORKSHOP' ? 0 : 44;
      this.menuOrbitAngle += dt * (this.state.screen === 'WORKSHOP' ? 0 : 0.24);
      const hoverPos =
        orbitRadius === 0
          ? new Vector3(0, 16.0, -44)
          : new Vector3(
              Math.cos(this.menuOrbitAngle) * orbitRadius,
              17.4 + Math.sin(this.totalTime * 0.7) * 0.7,
              Math.sin(this.menuOrbitAngle) * orbitRadius
            );
      const orbitHeading =
        orbitRadius === 0 ? 0 : Math.atan2(-Math.sin(this.menuOrbitAngle), Math.cos(this.menuOrbitAngle));

      this.moonDirLight.position.set(hoverPos.x - 24, 48, hoverPos.z + 24);
      this.sleighRig.root.position.copyFrom(hoverPos);
      this.sleighRig.updateAnimation(dt, this.totalTime, {
        heading: orbitHeading,
        bankAngle: orbitRadius === 0 ? 0 : 0.16,
        pitchAngle: 0,
        boosting: false,
        shieldActive: false,
        krampusAlert: false,
        invulnFlash: false
      });
      this.village.update(dt, this.totalTime, hoverPos, 1.0);
      this.camera.update(dt, this.totalTime, hoverPos, 0, false, orbitHeading);
    }

    this.scene.render();
  }
}
