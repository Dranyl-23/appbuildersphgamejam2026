import '../styles/main.css';
import { LaravelApiClient } from '../services/LaravelApiClient';
import { HomePageUI } from '../ui/HomePage';
import type { Game } from './Game';

const canvas = document.getElementById('renderCanvas') as HTMLCanvasElement | null;
const uiRoot = document.getElementById('ui-root') as HTMLElement | null;
const homeRoot = document.getElementById('home-root') as HTMLElement | null;

if (!canvas || !uiRoot || !homeRoot) {
  throw new Error('Missing #renderCanvas, #ui-root, or #home-root mount elements.');
}

const skipHome = new URLSearchParams(window.location.search).get('play') === '1';

let gameModulePromise: Promise<typeof import('./Game')> | null = null;
let gameInstance: Game | null = null;

function preloadGameModule(): Promise<typeof import('./Game')> {
  if (!gameModulePromise) {
    gameModulePromise = import('./Game');
  }
  return gameModulePromise;
}

const leaderboardPreview = new LaravelApiClient();
let homeUI: HomePageUI | null = null;

const showHomePage = (): void => {
  if (gameInstance) {
    gameInstance.setSuspended(true);
  }
  if (!homeUI) {
    homeUI = new HomePageUI(leaderboardPreview, { onEnterGame: enterGame });
    homeUI.markEngineReady();
    homeRoot.appendChild(homeUI.element);
  }
  homeUI.setVisible(true);
};

const enterGame = async (autoMode?: 'endless'): Promise<void> => {
  const { Game: GameClass } = await preloadGameModule();
  if (!gameInstance) {
    gameInstance = new GameClass(canvas, uiRoot, showHomePage);
  }
  gameInstance.setSuspended(false);
  if (autoMode === 'endless') {
    gameInstance.launchEndlessFromHome();
  }
};

if (skipHome) {
  // Direct-to-3D shortcut (`/?play=1`) for instant launch links
  void enterGame();
} else {
  // Instant-paint Hero Home Page (<0.3s) while preloading the 3D WebGL bundle quietly in the background
  homeUI = new HomePageUI(leaderboardPreview, { onEnterGame: enterGame });
  homeRoot.appendChild(homeUI.element);

  window.setTimeout(() => {
    void preloadGameModule().then(() => {
      homeUI?.markEngineReady();
    });
  }, 180);
}
