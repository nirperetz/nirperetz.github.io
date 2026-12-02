import { GameController } from './controller/GameController.js';
import { loadArtOverrides } from './view/art/Art.js';

// Load any PNG art overrides first (none by default), then boot.
loadArtOverrides('./').then(() => {
  window.game = new GameController(document.getElementById('app'));
});
