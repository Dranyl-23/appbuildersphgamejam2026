import '../styles/main.css';
import { Game } from './Game';

const canvas = document.getElementById('renderCanvas') as HTMLCanvasElement | null;
const uiRoot = document.getElementById('ui-root') as HTMLElement | null;

if (!canvas || !uiRoot) {
  throw new Error('Missing #renderCanvas or #ui-root mount elements.');
}

new Game(canvas, uiRoot);
