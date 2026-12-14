import Phaser from 'phaser';
import sammySpriteSheetUrl from '../assets/sammy-fullbody-spritesheet.png';
import sammySeatedChairUrl from '../assets/sammy-seated-chair-cutout.png';
import adityaAvatarUrl from '../assets/aditya.jpg';
import pindLogoUrl from '../assets/pind-balluchi.png';
import mosquitoSoundUrl from '../assets/Mosquito Sound Effect.mp3';
import birdsSoundUrl from '../assets/birds.mp3';
import finaleSongUrl from '../assets/jab-we-met-cut.mp3';
import taxiSoundUrl from '../assets/taxi-sound-effect.mp3';
import artifactGainSoundUrl from '../assets/artifact-gain-effect.mp3';
import interactionSoundUrl from '../assets/game-sound-effect.mp3';
import outSoundUrl from '../assets/out-sound-effect.mp3';
import { objectives, interactions } from './content';
import { freshProgress, loadProgress, resetProgress, saveProgress, type MissionState, type Step } from './progress';

type Point = { x: number; y: number; id: string; label: string };

const handbagArtifacts = [
  { name: 'The First Spark', gift: 'Memory Thread — nearby story moments leave a brighter trail.' },
  { name: 'The Peacock Feather', gift: 'Listening Wind — follow the sound and motion of the world around Sammy.' },
  { name: 'The Heart of Flavor', gift: 'Comfort Charm — warm moments linger longer in Sammy’s journal.' },
  { name: 'The Lucky Pin', gift: 'Lucky Light — important paths sparkle with a hopeful glow.' },
  { name: 'The Moon Shard', gift: 'Full Recall — every recovered memory shines together.' }
] as const;

export class GameController {
  private state: MissionState = loadProgress() ?? freshProgress();
  private scene!: AdventureScene;
  private paused = false;
  private strictInteractions = import.meta.env.VITE_STRICT_INTERACTIONS === 'true';
  private modal = document.querySelector<HTMLDivElement>('#modal-root')!;
  private objective = document.querySelector<HTMLParagraphElement>('#objective')!;
  private interactButton = document.querySelector<HTMLButtonElement>('#interact-button')!;
  private handbagButton = document.querySelector<HTMLButtonElement>('#handbag-button')!;
  constructor() {
    new Phaser.Game({ type: Phaser.AUTO, parent: 'game', backgroundColor: '#201d3d', scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH, width: 390, height: 700 }, scene: [AdventureScene], render: { pixelArt: true, antialias: false } });
    this.handbagButton.addEventListener('click', () => this.openHandbag());
    document.querySelector('#journal-button')?.addEventListener('click', () => this.openJournal());
    document.querySelector('#pause-button')?.addEventListener('click', () => this.togglePause());
    const soundButton = document.querySelector<HTMLButtonElement>('#sound-button');
    if (soundButton) soundButton.addEventListener('click', () => {
      const enabled = this.scene.toggleBackgroundSound();
      soundButton.textContent = enabled ? '♫' : '×'; soundButton.setAttribute('aria-pressed', String(enabled)); soundButton.setAttribute('aria-label', enabled ? 'Turn background sound off' : 'Turn background sound on');
    });
    document.querySelector('#interact-button')?.addEventListener('click', () => { this.scene.setMove(0); this.scene.interact(); });
    document.querySelector('#jump-button')?.addEventListener('click', () => this.scene.jump());
    for (const button of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-move]'))) {
      const direction = button.dataset.move === 'left' ? -1 : 1;
      button.addEventListener('pointerdown', () => this.scene.setMove(direction));
      button.addEventListener('pointerup', () => this.scene.setMove(0));
      button.addEventListener('pointerleave', () => this.scene.setMove(0));
      button.addEventListener('pointercancel', () => this.scene.setMove(0));
      button.addEventListener('lostpointercapture', () => this.scene.setMove(0));
    }
  }
  attach(scene: AdventureScene) { this.scene = scene; this.refresh(); if (!loadProgress()) this.openTitle(); else this.openTitle(true); }
  getState() { return this.state; }
  isStrictInteractionMode() { return this.strictInteractions; }
  setInteractionAvailable(available: boolean) { if (!this.strictInteractions) { this.interactButton.disabled = false; this.interactButton.classList.remove('unavailable'); return; } this.interactButton.disabled = !available; this.interactButton.classList.toggle('unavailable', !available); }
  advance(step: Step, change: Partial<MissionState> = {}) { this.state = { ...this.state, ...change, step }; saveProgress(this.state); this.refresh(); this.scene.transitionToWorld(); }
  refresh() {
    const bowlingObjective = this.state.step === 'bowling-roll-1'
      ? 'Roll 1 of 2: tap Interact when the moving marker is in the gold center.'
      : this.state.step === 'bowling-roll-2'
        ? `Roll 2 of 2: ${this.state.bowlingPins}/10 pins cleared. Line up the remaining pins.`
        : objectives[this.state.step];
    this.objective.textContent = bowlingObjective;
    const count = this.state.artifacts.length;
    const badge = document.querySelector('#artifact-count');
    if (badge) badge.textContent = `${count}/${handbagArtifacts.length}`;
    this.handbagButton.setAttribute('aria-label', `Open handbag: ${count} of ${handbagArtifacts.length} memories recovered`);
  }
  showMessage(title: string, text: string, next?: () => void) { this.modal.innerHTML = `<div class="modal"><article class="card"><h2>${title}</h2><p>${text}</p><button id="continue">Continue</button></article></div>`; this.modal.querySelector('#continue')?.addEventListener('click', () => { this.modal.innerHTML = ''; next?.(); }); }
  openTitle(resume = false) {
    const label = resume ? 'Resume adventure' : 'Begin adventure';
    this.modal.innerHTML = `<div class="modal"><article class="card"><p>MISSION 1 · THE FIRST SPARK</p><h1>Sammy the Adventurer</h1><p>A small journey through a familiar place—and a memory waiting to return.</p><button id="start">${label}</button>${resume ? '<button class="secondary" id="restart">Start over</button>' : ''}<p>Move with the buttons below. When an object glows, walk close and tap <b>Interact</b>.</p><p class="game-version">v0.2.0</p></article></div>`;
    this.modal.querySelector('#start')?.addEventListener('click', () => { this.modal.innerHTML = ''; this.scene.startBackgroundSound(); this.scene.drawWorld(); });
    this.modal.querySelector('#restart')?.addEventListener('click', () => { resetProgress(); this.state = freshProgress(); saveProgress(this.state); this.refresh(); this.modal.innerHTML = ''; this.scene.startBackgroundSound(); this.scene.drawWorld(); });
  }
  openJournal() { const entries = this.state.journalEntries.length ? this.state.journalEntries.map(e => `<div class="journal-entry"><b>${e.title}</b><br>${e.body}</div>`).join('') : '<p>Your handbag is still empty. The journey has just begun.</p>'; this.modal.innerHTML = `<div class="modal"><article class="card"><h2>Sammy’s Journal</h2>${entries}<button id="close">Close</button></article></div>`; this.modal.querySelector('#close')?.addEventListener('click', () => this.modal.innerHTML = ''); }
  openHandbag() {
    const recovered = new Set(this.state.artifacts);
    const cards = handbagArtifacts.map(({ name, gift }, index) => {
      const unlocked = recovered.has(name);
      return `<div class="artifact-card${unlocked ? '' : ' locked'}"><b>${unlocked ? '✦ ' + name : '◇ Memory slot ' + (index + 1)}</b><span>${unlocked ? gift : 'A future memory will find its way here.'}</span></div>`;
    }).join('');
    const count = this.state.artifacts.length;
    this.modal.innerHTML = `<div class="modal"><article class="card"><h2>Sammy’s Handbag</h2><p class="handbag-summary">${count ? `${count} of ${handbagArtifacts.length} memories are safe inside.` : 'A small white handbag, ready to hold a journey.'}</p><div class="artifact-grid">${cards}</div><button id="close">Close</button></article></div>`;
    this.modal.querySelector('#close')?.addEventListener('click', () => this.modal.innerHTML = '');
  }
  openCabBooking() {
    this.modal.innerHTML = `<div class="modal"><article class="card"><p>PHONE · RIDE TO MASALDANI</p><h2>Choose Sammy’s ride</h2><p>Every road leads to the same meeting—but each journey can feel a little different.</p><button class="ride-choice" data-ride="cozy"><b>☀ Cozy Ride</b><span>Warm light, a gentle pace, and a calm moment to gather her thoughts.</span></button><button class="ride-choice" data-ride="quick"><b>⚡ Quick Ride</b><span>A bright little cab that is ready to get Sammy there without delay.</span></button><button class="ride-choice" data-ride="memory"><b>✦ Memory Ride</b><span>A faint golden glimmer follows the route, as if the city remembers too.</span></button></article></div>`;
    this.modal.querySelectorAll<HTMLButtonElement>('[data-ride]').forEach(button => button.addEventListener('click', () => {
      const cabMood = button.dataset.ride as MissionState['cabMood'];
      this.modal.innerHTML = '';
      this.advance('cab-booked', { cabMood });
    }));
  }
  togglePause() { this.paused = !this.paused; if (this.paused) { this.scene.scene.pause(); this.showMessage('Paused', 'Your progress is saved automatically.', () => { this.paused = false; this.scene.scene.resume(); }); } }
}

class AdventureScene extends Phaser.Scene {
  private readonly interactionRange = 50;
  private controller!: GameController; private player!: Phaser.GameObjects.Container; private target?: Point; private move = 0; private transitioning = false; private finaleAditya?: Phaser.GameObjects.Container; private cursors!: Phaser.Types.Input.Keyboard.CursorKeys; private keys!: { A: Phaser.Input.Keyboard.Key; D: Phaser.Input.Keyboard.Key; E: Phaser.Input.Keyboard.Key; ENTER: Phaser.Input.Keyboard.Key; SPACE: Phaser.Input.Keyboard.Key }; private bowlingPins: Phaser.GameObjects.Container[] = []; private bowlingBall?: Phaser.GameObjects.Arc; private bowlingAimMarker?: Phaser.GameObjects.Rectangle; private bowlingAiming = false; private bowlingAimReadyAt = 0; private rolling = false; private taxiRideSound?: Phaser.Sound.BaseSound; private mosquitoBuzz?: Phaser.Sound.BaseSound; private birdsAmbience?: Phaser.Sound.BaseSound; private finaleSong?: Phaser.Sound.BaseSound; private mainGameSound?: Phaser.Sound.BaseSound; private activeEffect?: Phaser.Sound.BaseSound; private resumeMainAfterEffect = false; private finaleSongStarted = false; private dedicationShown = false; private mosquitoSwarm: Phaser.GameObjects.Text[] = [];
  private platformerActive = false; private seatedAtRestaurant = false; private respawning = false; private backgroundSoundEnabled = true; private collectibleVisual?: Phaser.GameObjects.Text; private verticalVelocity = 0; private platformTops: Array<{ left: number; right: number; top: number }> = []; private platformStars: Phaser.GameObjects.Text[] = []; private collectedPlatformStars = new Set<string>(); private checkpointX = 72; private checkpointY = 470;
  private facing = 1; private walkParts?: { sprite: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Graphics };
  private landingAudioContext?: AudioContext; private landingOscillator?: OscillatorNode; private lastLandingSoundAt = 0;
  constructor() { super('adventure'); }
  preload() { this.load.spritesheet('sammyFullBody', sammySpriteSheetUrl, { frameWidth: 362, frameHeight: 724 }); this.load.image('sammySeatedChair', sammySeatedChairUrl); this.load.image('adityaAvatar', adityaAvatarUrl); this.load.image('pindLogo', pindLogoUrl); this.load.audio('mosquitoBuzz', mosquitoSoundUrl); this.load.audio('birdsAmbience', birdsSoundUrl); this.load.audio('finaleSong', finaleSongUrl); this.load.audio('taxiSound', taxiSoundUrl); this.load.audio('artifactGain', artifactGainSoundUrl); this.load.audio('interactionEffect', interactionSoundUrl); this.load.audio('outEffect', outSoundUrl); }
  create() {
    this.controller = (window as unknown as { controller?: GameController }).controller!;
    if (!this.controller) { const controller = new GameController(); (window as unknown as { controller: GameController }).controller = controller; this.controller = controller; }
    this.cursors = this.input.keyboard!.createCursorKeys(); this.keys = this.input.keyboard!.addKeys('A,D,E,ENTER,SPACE') as typeof this.keys;
    if (!this.anims.exists('sammy-idle')) {
      this.anims.create({ key: 'sammy-idle', frames: [{ key: 'sammyFullBody', frame: 0 }], frameRate: 1, repeat: -1 });
      this.anims.create({ key: 'sammy-idle-left', frames: [{ key: 'sammyFullBody', frame: 5 }], frameRate: 1, repeat: -1 });
      this.anims.create({ key: 'sammy-walk', frames: this.anims.generateFrameNumbers('sammyFullBody', { frames: [1, 2, 3, 2] }), frameRate: 9, repeat: -1 });
      this.anims.create({ key: 'sammy-jump', frames: [{ key: 'sammyFullBody', frame: 4 }], frameRate: 1, repeat: -1 });
    }
    this.game.canvas.addEventListener('contextmenu', event => event.preventDefault()); this.game.canvas.addEventListener('selectstart', event => event.preventDefault());
    this.player = this.add.container(76, 510); this.drawSammy(); this.input.on('pointerdown', () => this.interact()); this.controller.attach(this);
  }
  setMove(direction: number) { this.move = direction; }
  startBackgroundSound() { this.startMainGameSound(); }
  jump() { if (this.platformerActive && !this.respawning && this.verticalVelocity === 0) this.verticalVelocity = -10.2; }
  transitionToWorld() {
    if (this.transitioning) return;
    this.transitioning = true;
    const camera = this.cameras.main;
    camera.fadeOut(180, 27, 22, 42);
    camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.drawWorld();
      camera.setZoom(.985);
      camera.fadeIn(260, 27, 22, 42);
      this.tweens.add({ targets: camera, zoom: 1, duration: 420, ease: 'Sine.easeOut' });
      camera.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => { this.transitioning = false; });
    });
  }
  update(_time: number, delta: number) {
    const keyboardMove = (this.cursors.left.isDown || this.keys.A.isDown) ? -1 : (this.cursors.right.isDown || this.keys.D.isDown) ? 1 : 0;
    const isEnding = this.controller.getState().step === 'adventure-complete'; const direction = isEnding || this.seatedAtRestaurant || this.respawning ? 0 : keyboardMove || this.move;
    if (this.platformerActive && !this.respawning) {
      this.player.x = Phaser.Math.Clamp(this.player.x + direction * 3.25, 34, 920);
      if (Phaser.Input.Keyboard.JustDown(this.cursors.up) || Phaser.Input.Keyboard.JustDown(this.keys.SPACE)) this.jump();
      const previousBottom = this.player.y + 30;
      const airborneBeforeLandingCheck = this.verticalVelocity !== 0;
      this.verticalVelocity = Math.min(this.verticalVelocity + .54, 12);
      this.player.y += this.verticalVelocity;
      const nextBottom = this.player.y + 30;
      if (this.verticalVelocity >= 0) {
        const landing = this.platformTops.find(platform => this.player.x >= platform.left && this.player.x <= platform.right && previousBottom <= platform.top && nextBottom >= platform.top);
        if (landing) { this.player.y = landing.top - 30; this.verticalVelocity = 0; if (airborneBeforeLandingCheck) this.playLandingSound(); }
      }
      if (this.player.x > 548 && this.checkpointX < 548) { this.checkpointX = 560; this.checkpointY = 390; }
      if (this.player.y > 735) {
        this.playExclusiveEffect('outEffect', .48);
        this.respawning = true; this.verticalVelocity = 0; this.move = 0; this.player.setVisible(false);
        // Respawn on the closest actual ledge, never at a remembered point in mid-air.
        // This also covers gaps where the visual checkpoint sits between two platforms.
        const safePlatform = this.platformTops.reduce((best, platform) => {
          const bestDistance = Math.abs((best.left + best.right) / 2 - this.checkpointX);
          const platformDistance = Math.abs((platform.left + platform.right) / 2 - this.checkpointX);
          return platformDistance < bestDistance ? platform : best;
        }, this.platformTops[0]);
        this.time.delayedCall(2200, () => {
          if (safePlatform) {
            const safeX = Phaser.Math.Clamp(this.checkpointX, safePlatform.left + 24, safePlatform.right - 24);
            this.player.setPosition(safeX, safePlatform.top - 30);
          } else this.player.setPosition(72, 470);
          this.verticalVelocity = 0; this.player.setVisible(true).setAlpha(.18); this.respawning = false;
          this.tweens.add({ targets: this.player, alpha: 1, duration: 520, ease: 'Sine.easeOut' });
        });
      }
      for (const star of [...this.platformStars]) if (star.active && Phaser.Math.Distance.Between(this.player.x, this.player.y, star.x, star.y) < 40) {
        this.collectedPlatformStars.add(String(star.getData('platformStarKey'))); this.platformStars = this.platformStars.filter(item => item !== star); this.tweens.add({ targets: star, y: star.y - 25, alpha: 0, scale: 1.8, duration: 260, onComplete: () => star.destroy() });
      }
    } else if (!this.platformerActive) this.player.x = Phaser.Math.Clamp(this.player.x + direction * 2.3, 40, this.scale.width - 40);
    // Sammy is always positioned to Aditya's left in the finale, so lock her
    // pose toward him instead of retaining the direction from the prior scene.
    if (isEnding) this.facing = 1;
    else if (direction) this.facing = direction;
    this.player.setScale(1.04, 1.04);
    this.updateWalkPose(direction !== 0 && (!this.platformerActive || this.verticalVelocity === 0), this.platformerActive && this.verticalVelocity !== 0);
    if (isEnding && this.finaleSongStarted && this.finaleSong && !this.finaleSong.isPlaying) this.showFinalDedication(); this.controller.setInteractionAvailable(this.inInteractionRange()); if (Phaser.Input.Keyboard.JustDown(this.keys.E) || Phaser.Input.Keyboard.JustDown(this.keys.ENTER)) this.interact();
  }
  private drawSammy() {
    if (this.seatedAtRestaurant) {
      this.player.add(this.add.image(0, 0, 'sammySeatedChair').setOrigin(1.1, 1).setDisplaySize(76, 114));
      this.walkParts = undefined;
      return;
    }
    const shadow = this.add.graphics(); shadow.fillStyle(0x211526, .24).fillEllipse(0, 28, 42, 10); this.player.add(shadow);
    const sprite = this.add.sprite(0, 29, 'sammyFullBody', 0).setOrigin(.5, 1).setDisplaySize(57, 114).play('sammy-idle');
    this.player.add(sprite);
    this.walkParts = { sprite, shadow };
    if (!this.platformerActive) this.tweens.add({ targets: this.player, y: this.player.y - 2, duration: 820, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  private updateWalkPose(walking: boolean, jumping: boolean) {
    const parts = this.walkParts; if (!parts) return;
    const animation = jumping ? 'sammy-jump' : walking ? 'sammy-walk' : this.facing < 0 ? 'sammy-idle-left' : 'sammy-idle';
    if (parts.sprite.anims.currentAnim?.key !== animation) parts.sprite.play(animation);
    parts.sprite.setFlipX(this.facing < 0 && animation !== 'sammy-idle-left');
    parts.shadow.setScale(jumping ? .82 : 1, jumping ? .72 : 1);
  }
  private playLandingSound() {
    if (this.time.now - this.lastLandingSoundAt < 150 || !window.AudioContext) return;
    this.lastLandingSoundAt = this.time.now;
    this.stopLandingTone();
    const context = this.landingAudioContext ??= new window.AudioContext();
    if (context.state === 'suspended') void context.resume();
    const oscillator = context.createOscillator(); const gain = context.createGain(); const now = context.currentTime;
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(145 + Math.random() * 18, now);
    oscillator.frequency.exponentialRampToValueAtTime(68, now + .105);
    gain.gain.setValueAtTime(.105, now); gain.gain.exponentialRampToValueAtTime(.001, now + .125);
    this.landingOscillator = oscillator;
    oscillator.onended = () => { if (this.landingOscillator === oscillator) this.landingOscillator = undefined; };
    oscillator.connect(gain).connect(context.destination); oscillator.start(now); oscillator.stop(now + .13);
  }
  private stopLandingTone() { if (this.landingOscillator) { this.landingOscillator.stop(); this.landingOscillator = undefined; } }
  private stopActiveEffect() {
    if (!this.activeEffect) return;
    this.activeEffect.stop(); this.activeEffect.destroy(); this.activeEffect = undefined;
  }
  private stopMainGameSound() {
    this.resumeMainAfterEffect = false;
    if (!this.mainGameSound) return;
    this.mainGameSound.stop(); this.mainGameSound.destroy(); this.mainGameSound = undefined;
  }
  toggleBackgroundSound() { this.backgroundSoundEnabled = !this.backgroundSoundEnabled; if (this.mainGameSound) (this.mainGameSound as Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound).setMute(!this.backgroundSoundEnabled); return this.backgroundSoundEnabled; }
  private startMainGameSound() {
    // A paused main track is waiting for the current artifact/fall cue to end;
    // never recreate it during that pause or it would restart and overlap.
    if (this.mainGameSound) return;
    this.stopActiveEffect();
    const sound = this.sound.add('interactionEffect', { volume: .10, loop: true, mute: !this.backgroundSoundEnabled }); this.mainGameSound = sound;
    sound.play();
  }
  private playExclusiveEffect(key: 'artifactGain' | 'outEffect', volume: number) {
    // Only the three newly added effects share one channel; established scene
    // ambience and music remain independent.
    this.stopActiveEffect();
    this.resumeMainAfterEffect = Boolean(this.mainGameSound?.isPlaying);
    if (this.resumeMainAfterEffect) this.mainGameSound?.pause();
    const effect = this.sound.add(key, { volume }); this.activeEffect = effect;
    effect.once('complete', () => { if (this.activeEffect === effect) this.activeEffect = undefined; effect.destroy(); if (this.resumeMainAfterEffect && this.mainGameSound) this.mainGameSound.resume(); this.resumeMainAfterEffect = false; });
    effect.play();
  }
  private drawPrince(x: number, y: number) {
    const npc = this.add.container(x, y); const g = this.add.graphics();
    g.fillStyle(0x11162b, .28).fillEllipse(0, 28, 40, 10);
    g.fillStyle(0x54372f).fillRect(-11, -31, 22, 21); // hair
    g.fillStyle(0xa96b50).fillRect(-8, -27, 16, 17); // face
    g.fillStyle(0x33231f).fillRect(-8, -30, 16, 6).fillRect(7, -25, 4, 12);
    g.fillStyle(0x3c2935).fillRect(-5, -19, 3, 3).fillRect(3, -19, 3, 3);
    g.fillStyle(0xb96d6b).fillRect(-2, -13, 5, 2);
    g.fillStyle(0x31476f).fillRect(-12, -8, 24, 24); // formal blue coat
    g.fillStyle(0xe5c36d).fillRect(-2, -7, 4, 21); // gold trim
    g.fillStyle(0xf4c98e).fillRect(-15, -5, 4, 17).fillRect(11, -5, 4, 17);
    g.fillStyle(0x20243e).fillRect(-9, 15, 7, 12).fillRect(2, 15, 7, 12);
    npc.add(g); npc.setScale(1.55); this.tweens.add({ targets: npc, y: y - 2, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  private drawAdityaAvatar(x: number, y: number) {
    const avatar = this.add.container(x, y);
    const shadow = this.add.graphics(); shadow.fillStyle(0x11162b, .28).fillEllipse(0, 28, 44, 10); avatar.add(shadow);
    // Keep the full-body source square rather than stretching it wide, then align
    // his shoes to Sammy's baseline with a subtle, natural height difference.
    const portrait = this.add.image(0, 46, 'adityaAvatar').setOrigin(.5, 1).setDisplaySize(108, 108);
    avatar.add(portrait);
    this.tweens.add({ targets: avatar, y: y - 2, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return avatar;
  }
  drawWorld() { const s = this.controller.getState(); const riverPath = s.missionId === 'mission-2' && (s.step === 'sanctuary' || s.step === 'followed-birds'); const parkPath = s.missionId === 'mission-5' && (s.step === 'park-arrival' || s.step === 'mosquitoes-cleared'); this.platformerActive = (s.missionId === 'mission-1' && (s.step === 'bedroom' || s.step === 'bag-picked')) || riverPath || parkPath; this.seatedAtRestaurant = (s.missionId === 'mission-1' && (s.step === 'menu-opened' || s.step === 'soup-ordered')) || (s.missionId === 'mission-3' && (s.step === 'pind-table' || s.step === 'chaas-finished')); const savedPlayerX = Math.min(this.player?.x ?? 76, this.scale.width - 40); const playerX = this.seatedAtRestaurant ? 263 : this.platformerActive ? s.missionId === 'mission-1' ? (s.step === 'bedroom' ? 72 : 640) : s.missionId === 'mission-2' ? (s.step === 'sanctuary' ? 72 : 610) : (s.step === 'park-arrival' ? 72 : 590) : s.step === 'adventure-complete' ? 160 : savedPlayerX; this.stopMosquitoBuzz(); this.stopBirdsong(); if (s.step !== 'restaurant' && s.step !== 'cab-journey') this.stopTaxiRideSound(); if (s.step !== 'adventure-complete') { this.stopFinaleSong(); this.dedicationShown = false; document.querySelector('#final-dedication')?.remove(); } this.mosquitoSwarm = []; this.collectibleVisual = undefined; this.platformTops = []; this.platformStars = []; this.checkpointX = 72; this.checkpointY = 470; this.children.removeAll(); this.cameras.main.stopFollow(); this.cameras.main.setScroll(0, 0); this.cameras.main.setBounds(0, 0, this.scale.width, this.scale.height); this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x2a234d).setOrigin(0); const step = s.step;
    if (s.missionId === 'mission-5') { if (step === 'park-arrival') this.drawPark('mosquitoes'); else if (step === 'mosquitoes-cleared') this.drawPark('moon'); else if (step === 'moon-found') this.drawFinalMemory(); else if (step === 'castle-garden') this.drawCastle(); else if (step === 'adventure-complete') this.drawEnd(); else this.drawPark('mosquitoes'); }
    else if (s.missionId === 'mission-4') { if (step === 'bowling-arrival') this.drawBowling('door'); else if (step === 'bowling-roll-1' || step === 'bowling-roll-2') this.drawBowling('roll'); else if (step === 'pin-collected') this.drawBowling('pin'); else if (step === 'bowling-memory') this.drawBowlingMemory(); else this.drawFinal(); }
    else if (s.missionId === 'mission-3') { if (step === 'pind-arrival') this.drawPind('door'); else if (step === 'pind-table') this.drawPind('chaas'); else if (step === 'chaas-finished') this.drawPind('photo'); else if (step === 'photo-collected') this.drawPindMemory(); else this.drawFinal(); }
    else if (s.missionId === 'mission-2') { if (step === 'sanctuary') this.drawSanctuary('birds'); else if (step === 'followed-birds') this.drawSanctuary('feather'); else if (step === 'feather-collected') this.drawSanctuaryMemory(); else this.drawFinal(); }
    else if (['bedroom', 'bag-picked'].includes(step)) this.drawBedroom(step); else if (step === 'cab-booked') this.drawCabRide(); else if (step === 'cab-journey') this.drawCabJourney(); else if (step === 'restaurant') this.drawRestaurant('door'); else if (step === 'menu-opened') this.drawRestaurant('menu'); else if (step === 'soup-ordered') this.drawRestaurant('soup'); else if (step === 'soup-finished') this.drawRestaurant('spark'); else if (step === 'spark-collected') this.drawMemory(); else this.drawFinal();
    const playerY = this.seatedAtRestaurant ? 455 : this.platformerActive ? (step === 'bag-picked' ? 402 : s.missionId === 'mission-2' && step === 'followed-birds' ? 427 : s.missionId === 'mission-5' && step === 'mosquitoes-cleared' ? 420 : 470) : 510;
    this.player = this.add.container(playerX, playerY); this.respawning = false; this.verticalVelocity = 0; if (step === 'adventure-complete') this.facing = 1; this.drawSammy(); if (step === 'cab-journey') this.player.setVisible(false); if (this.platformerActive) { this.cameras.main.setBounds(0, 0, 960, this.scale.height); this.cameras.main.startFollow(this.player, true, .12, .12, 80, 0); } if (step === 'adventure-complete') { this.startFinaleSong(); this.playFinaleArrival(); } this.controller.setInteractionAvailable(this.inInteractionRange());
  }
  private base(title: string, sky: number) { this.add.rectangle(0, 0, this.scale.width, this.scale.height, sky).setOrigin(0); this.add.text(20, 65, title, { fontFamily: 'Playfair Display', fontSize: '21px', color: '#fff2cc' }); this.add.rectangle(0, 545, this.scale.width, 155, 0x402e48).setOrigin(0); }
  private addPlatformStar(key: string, x: number, y: number, color: string, stroke: string) {
    if (this.collectedPlatformStars.has(key)) return;
    const star = this.add.text(x, y, '✦', { fontSize: '21px', color, stroke, strokeThickness: 2 }).setOrigin(.5).setData('platformStarKey', key);
    this.platformStars.push(star);
  }
  private addDriftingClouds(y: number, color = 0xf8fbf1) {
    for (const [x, width, delay] of [[-44, 82, 0], [155, 58, 850], [315, 94, 1500]] as const) {
      const cloud = this.add.container(x, y + (x % 3) * 11);
      cloud.add(this.add.ellipse(0, 0, width, 18, color, .68)); cloud.add(this.add.ellipse(width * .18, -8, width * .45, 20, color, .68)); cloud.add(this.add.ellipse(-width * .2, -5, width * .4, 16, color, .68));
      this.tweens.add({ targets: cloud, x: x + 54, duration: 6800, delay, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }
  private addWaterRipples(top: number, color = 0xdba27f) {
    for (const [x, y, width, delay] of [[82, top + 24, 40, 0], [250, top + 43, 62, 340], [156, top + 82, 54, 680], [312, top + 104, 35, 950]] as const) {
      const ripple = this.add.ellipse(x, y, width, 3, color, .48);
      this.tweens.add({ targets: ripple, scaleX: 1.7, alpha: .08, duration: 1500, delay, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }
  private addSteam(x: number, y: number) {
    for (const [offset, delay] of [[-8, 0], [0, 380], [9, 760]] as const) {
      const wisp = this.add.text(x + offset, y, '⌁', { fontSize: '18px', color: '#fff2d1' }).setAlpha(.48);
      this.tweens.add({ targets: wisp, y: y - 28, x: x + offset + 6, alpha: .05, duration: 1300, delay, repeat: -1, ease: 'Sine.easeOut' });
    }
  }
  private addFallingLeaves() {
    for (const [x, y, delay] of [[62, 230, 0], [146, 178, 600], [304, 228, 1150], [352, 170, 1700]] as const) {
      const leaf = this.add.text(x, y, '•', { fontSize: '18px', color: '#e7bb74' }).setAlpha(.75);
      this.tweens.add({ targets: leaf, x: x + 18, y: y + 62, angle: 140, alpha: .12, duration: 2600, delay, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }
  private playFinaleArrival() {
    if (!this.finaleAditya) return;
    this.player.x = 142; this.finaleAditya.x = 240;
    this.tweens.add({ targets: this.player, x: 160, duration: 1100, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: this.finaleAditya, x: 222, duration: 1100, ease: 'Sine.easeOut' });
  }
  private glow(x: number, y: number, label: string, id: string) {
    const recovered = this.controller.getState().artifacts.length;
    const glowColor = recovered >= 4 ? 0xd8f7ff : recovered >= 2 ? 0xbde7ce : 0xffdf72;
    const circle = this.add.circle(x, y, 19, glowColor, .18).setDepth(5).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: circle, scale: 1.55 + Math.min(recovered, 4) * .05, alpha: .7, duration: Math.max(430, 700 - recovered * 45), yoyo: true, repeat: -1 });
    // The First Spark turns the handbag into a gentle navigation aid: later memories
    // leave a small trail instead of relying solely on the objective text.
    if (recovered) {
      const startX = Phaser.Math.Clamp(this.player?.x ?? 76, 38, this.scale.width - 38);
      for (let index = 1; index <= Math.min(3, recovered); index++) {
        const progress = index / 4;
        const trail = this.add.text(Phaser.Math.Linear(startX, x, progress), 497 - index * 7, '✦', { fontSize: `${8 + recovered}px`, color: recovered >= 4 ? '#dffaff' : '#ffe5a0' }).setOrigin(.5).setAlpha(.42 + index * .1);
        this.tweens.add({ targets: trail, y: trail.y - 10, alpha: .1, scale: 1.25, duration: 760, delay: index * 130, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    }
    const caption = this.add.text(x, y + 28, `Tap: ${label}`, { fontSize: '10px', color: '#fff7bf' }).setOrigin(.5).setDepth(5).setInteractive({ useHandCursor: true });
    this.target = { x, y, id, label };
    circle.on('pointerdown', () => this.interact(true));
    caption.on('pointerdown', () => this.interact(true));
  }
  private collectMemoryStar(fromX: number, fromY: number, done: () => void) {
    const collectible = this.collectibleVisual; this.collectibleVisual = undefined;
    if (collectible?.active) this.tweens.add({ targets: collectible, scale: 1.6, alpha: 0, duration: 260, ease: 'Sine.easeOut', onComplete: () => collectible.destroy() });
    const destinationX = this.player.x + 21;
    const destinationY = this.player.y + 8;
    const star = this.add.text(fromX, fromY, '✦', { fontSize: '29px', color: '#fff2a6', stroke: '#d58d57', strokeThickness: 2 }).setOrigin(.5).setDepth(20);
    this.tweens.add({ targets: star, x: destinationX, y: destinationY, scale: .34, angle: 360, duration: 720, ease: 'Cubic.easeIn', onComplete: () => {
      this.playExclusiveEffect('artifactGain', .55);
      star.destroy();
      const flash = this.add.circle(destinationX, destinationY, 7, 0xffe98b, .9).setDepth(20);
      const sparkles = [-13, -5, 6, 14].map(offset => this.add.text(destinationX, destinationY, '✦', { fontSize: '12px', color: '#fff6c6' }).setOrigin(.5).setDepth(20));
      this.tweens.add({ targets: flash, scale: 2.3, alpha: 0, duration: 300, ease: 'Sine.easeOut', onComplete: () => flash.destroy() });
      this.tweens.add({ targets: sparkles, x: (_: unknown, index: number) => destinationX + [-13, -5, 6, 14][index], y: (_: unknown, index: number) => destinationY - 19 - (index % 2) * 7, alpha: 0, scale: 1.3, duration: 410, ease: 'Sine.easeOut', onComplete: () => sparkles.forEach(sparkle => sparkle.destroy()) });
      // Let the handbag's new glow land emotionally before the next scene fades in.
      this.time.delayedCall(2000, done);
    } });
  }
  private drawBedroom(step: Step) {
    this.base('Sammy’s Bedroom', 0x5e486e);
    // Mission 1 is now a compact platforming tutorial: Sammy crosses her room,
    // then a moonlit balcony, to collect her handbag and reach her phone.
    this.add.rectangle(390, 105, 570, 440, 0x755874).setOrigin(0);
    this.add.rectangle(390, 120, 570, 5, 0xf1ceaa).setOrigin(0);
    this.add.rectangle(390, 510, 570, 35, 0x805a49).setOrigin(0);
    // Warm wallpaper, picture rail, and timber floor establish a distinct, cozy first scene.
    this.add.rectangle(0, 105, this.scale.width, 440, 0x9a7293).setOrigin(0);
    this.add.rectangle(0, 120, this.scale.width, 5, 0xf1ceaa).setOrigin(0);
    for (let x = 18; x < this.scale.width; x += 46) for (let y = 150; y < 330; y += 45) this.add.circle(x, y, 2, 0xc99caf, .5);
    this.add.rectangle(0, 510, this.scale.width, 35, 0x805a49).setOrigin(0);
    for (let x = 0; x < this.scale.width; x += 55) this.add.rectangle(x, 514, 2, 31, 0x654236).setOrigin(0);
    this.add.ellipse(122, 516, 170, 30, 0xd27683).setAlpha(.65);
    this.add.ellipse(122, 516, 140, 20, 0xf0b39c).setAlpha(.7);

    // A made bed with blanket, pillows and a dark timber headboard.
    this.add.rectangle(26, 300, 175, 155, 0x5b3b4d).setOrigin(0);
    this.add.rectangle(35, 322, 166, 126, 0xe9c6b8).setOrigin(0);
    this.add.rectangle(35, 375, 166, 73, 0xc66d83).setOrigin(0);
    this.add.rectangle(45, 332, 65, 34, 0xfff3d7).setOrigin(0).setStrokeStyle(2, 0xd9a991);
    this.add.rectangle(118, 332, 66, 34, 0xfff3d7).setOrigin(0).setStrokeStyle(2, 0xd9a991);
    this.add.rectangle(35, 405, 166, 6, 0xf1b385).setOrigin(0);
    this.add.rectangle(34, 447, 12, 53, 0x472d39).setOrigin(0); this.add.rectangle(188, 447, 12, 53, 0x472d39).setOrigin(0);
    this.add.text(112, 392, '✦', { fontSize: '16px', color: '#ffe8ac' }).setOrigin(.5);

    // Window and curtains carry evening light into the room.
    this.add.rectangle(260, 160, 96, 140, 0x553d59).setOrigin(0);
    this.add.rectangle(268, 169, 80, 122, 0x8bc3d1).setOrigin(0);
    this.add.rectangle(268, 240, 80, 51, 0xe89c86).setOrigin(0);
    this.add.circle(324, 202, 18, 0xffe5a6).setAlpha(.9);
    this.add.rectangle(306, 169, 4, 122, 0xf6dfbe).setOrigin(0); this.add.rectangle(268, 226, 80, 4, 0xf6dfbe).setOrigin(0);
    this.add.triangle(267, 162, 0, 0, 26, 0, 4, 136, 0x6c476e).setOrigin(0); this.add.triangle(323, 162, 0, 0, 26, 0, 22, 136, 0x6c476e).setOrigin(0);
    this.add.rectangle(255, 300, 108, 8, 0xf0c59f).setOrigin(0);

    // Small details make the room feel hers: a photo, books, plant, and bedside lamp.
    this.add.rectangle(220, 355, 70, 92, 0x704956).setOrigin(0);
    this.add.rectangle(228, 365, 54, 40, 0xf7dfb0).setOrigin(0).setStrokeStyle(3, 0x6e4654);
    this.add.circle(245, 385, 9, 0xd88982); this.add.circle(266, 385, 9, 0x8b6ca0); this.add.text(255, 377, '♥', { fontSize: '11px', color: '#f7e9c4' }).setOrigin(.5);
    this.add.rectangle(232, 413, 42, 5, 0xeeb776).setOrigin(0); this.add.rectangle(232, 421, 31, 5, 0x8eb0c0).setOrigin(0); this.add.rectangle(232, 429, 37, 5, 0xc97888).setOrigin(0);
    this.add.rectangle(304, 394, 32, 60, 0x7c4e49).setOrigin(0); this.add.circle(320, 374, 17, 0xf7dca0).setAlpha(.8); this.add.rectangle(314, 382, 12, 17, 0xf2c986).setOrigin(0);
    this.add.rectangle(65, 268, 40, 25, 0x5b3d52).setOrigin(0); this.add.text(72, 271, '✿', { fontSize: '20px', color: '#e7b5d2' });

    // Raised furniture and balcony ledges become safe, readable platforms.
    const platform = (x: number, top: number, width: number, color = 0x6b4750) => {
      this.add.rectangle(x, top, width, 16, color).setOrigin(0).setStrokeStyle(2, 0xf1c797);
      // Slightly forgiving ledge edges prevent a tap near the visual boundary
      // from turning into an accidental fall on touch devices.
      this.platformTops.push({ left: x - 12, right: x + width + 12, top });
    };
    platform(0, 510, 285, 0x805a49);
    platform(330, 474, 150, 0x76505c);
    platform(520, 432, 150, 0x69495e);
    platform(710, 385, 145, 0x5b4564);
    platform(850, 450, 110, 0x76505c);
    this.add.rectangle(414, 286, 110, 143, 0x4d3d63).setOrigin(0).setStrokeStyle(3, 0xf4d2a2);
    this.add.rectangle(429, 300, 80, 112, 0x9ac7d3).setOrigin(0);
    this.add.circle(478, 331, 20, 0xffe4a0).setAlpha(.9);
    this.add.text(535, 340, 'Balcony path', { fontFamily: 'Playfair Display', fontSize: '19px', color: '#fff0c4' });
    [[252, 462], [405, 425], [594, 383], [748, 336]].forEach(([x, y], index) => this.addPlatformStar(`bedroom-${index}`, x, y, '#ffe99b', '#8d5b62'));
    const checkpoint = this.add.text(542, 391, '⌖', { fontSize: '21px', color: '#aee8dd' }).setOrigin(.5);
    this.add.text(563, 389, 'checkpoint', { fontSize: '10px', color: '#d8fff4' });
    this.tweens.add({ targets: checkpoint, y: checkpoint.y - 7, alpha: .45, duration: 700, yoyo: true, repeat: -1 });
    if (step === 'bedroom') {
      this.add.rectangle(760, 336, 33, 26, 0xfff8eb).setOrigin(0).setStrokeStyle(2, 0xc8b9b2); this.add.arc(776, 337, 9, Math.PI, 0, false, 0xb6a9a5, 2); this.glow(777, 360, 'white handbag', 'handbag');
    } else {
      this.add.rectangle(880, 426, 22, 17, 0x2b2a45).setOrigin(0).setStrokeStyle(2, 0xf0cc9d); this.add.rectangle(884, 429, 14, 2, 0xb7d8dc).setOrigin(0); this.glow(891, 449, 'phone', 'phone');
    }
  }
  private drawCabRide() {
    this.base('Outside Sammy’s Home · 1 PM', 0x8fd0e7); this.add.rectangle(0, 105, this.scale.width, 230, 0xa9dbee).setOrigin(0); this.add.circle(329, 151, 32, 0xffe49a); this.add.circle(329, 151, 44, 0xffe49a, .14); this.addDriftingClouds(164); 
    this.add.rectangle(0, 335, this.scale.width, 120, 0x8f8b87).setOrigin(0); this.add.rectangle(0, 455, this.scale.width, 90, 0x3c4555).setOrigin(0); for (let x = 20; x < this.scale.width; x += 70) this.add.rectangle(x, 493, 42, 5, 0xf6e0a2).setOrigin(0);
    this.add.rectangle(22, 226, 111, 180, 0xd8b18d).setOrigin(0).setStrokeStyle(3, 0x806b69); this.add.rectangle(37, 257, 43, 51, 0x94c7d7).setOrigin(0).setStrokeStyle(3, 0x655b69); this.add.rectangle(88, 258, 29, 148, 0x744d54).setOrigin(0); this.add.triangle(15, 228, 140, 228, 78, 181, 0xb9675a).setOrigin(0);
    const mood = this.controller.getState().cabMood; const cabColor = mood === 'memory' ? 0x9c72b5 : mood === 'quick' ? 0x71bacb : 0xf0bb51; const rideName = mood === 'memory' ? 'Memory Ride' : mood === 'quick' ? 'Quick Ride' : 'Cozy Ride';
    this.add.circle(365, 338, 35, 0x4c8a65); this.add.circle(342, 354, 31, 0x5b9d70); this.add.rectangle(352, 353, 13, 91, 0x5d4a42).setOrigin(0); this.add.text(151, 274, `${rideName} is here!`, { fontFamily: 'Playfair Display', fontSize: '20px', color: '#4d596e' });
    this.add.rectangle(203, 402, 137, 67, cabColor).setOrigin(0).setStrokeStyle(3, 0x8d5a43); this.add.rectangle(222, 411, 51, 27, 0xa8d8e6).setOrigin(0).setStrokeStyle(2, 0x705667); this.add.rectangle(277, 411, 43, 27, 0xa8d8e6).setOrigin(0).setStrokeStyle(2, 0x705667); this.add.rectangle(259, 393, 27, 12, cabColor).setOrigin(0); this.add.text(262, 395, 'CAB', { fontSize: '7px', color: '#493c45' }); this.add.circle(231, 470, 18, 0x282d3c); this.add.circle(314, 470, 18, 0x282d3c); this.add.circle(231, 470, 7, 0xd8d6cc); this.add.circle(314, 470, 7, 0xd8d6cc); this.add.circle(328, 446, 4, 0xfff2a4);
    this.add.line(248, 332, -84, 0, 85, 0, 0xffffff, .55).setLineWidth(2); this.add.circle(164, 332, 5, 0xf8f0d4); this.add.circle(333, 332, 5, 0xf0bd62); const routeCab = this.add.text(164, 320, '▰', { fontSize: '15px', color: mood === 'memory' ? '#fff1a8' : '#ffffff' }).setOrigin(.5); this.tweens.add({ targets: routeCab, x: 333, duration: 2200, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.text(248, 354, '“Take me to\nMasaldani!”', { align: 'center', fontFamily: 'Playfair Display', fontSize: '14px', color: '#4d596e', lineSpacing: 4 }).setOrigin(.5);
    if (mood === 'memory') { for (const [x, y, delay] of [[224, 382, 0], [313, 373, 300], [340, 405, 600]] as const) { const star = this.add.text(x, y, '✦', { fontSize: '13px', color: '#fff0a6' }); this.tweens.add({ targets: star, alpha: .15, scale: 1.5, duration: 700, delay, yoyo: true, repeat: -1 }); } }
    this.glow(274, 500, 'get in cab', 'cab');
  }
  private drawCabJourney() {
    this.target = undefined;
    const mood = this.controller.getState().cabMood;
    const routeColor = mood === 'memory' ? 0xffdc83 : mood === 'quick' ? 0x87d9e8 : 0xffc66f;
    const cabColor = mood === 'memory' ? 0x9c72b5 : mood === 'quick' ? 0x71bacb : 0xf0bb51;
    this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x21344e).setOrigin(0);
    this.add.rectangle(0, 105, this.scale.width, 440, 0x31536a).setOrigin(0);
    this.add.text(this.scale.width / 2, 76, 'City Ride', { fontFamily: 'Playfair Display', fontSize: '25px', color: '#fff0c7' }).setOrigin(.5);
    this.add.text(this.scale.width / 2, 109, 'Sammy’s Home  →  Masaldani', { fontSize: '11px', color: '#d9e6e9' }).setOrigin(.5);
    for (const [x, y, width, height, color] of [[25, 158, 78, 64, 0x42677a], [126, 164, 66, 90, 0x4c7180], [222, 148, 93, 68, 0x496b79], [323, 180, 46, 88, 0x3d6073], [20, 310, 82, 76, 0x456c75], [284, 340, 81, 62, 0x466b76]] as const) {
      this.add.rectangle(x, y, width, height, color).setOrigin(0).setStrokeStyle(2, 0x74919b);
      for (let windowX = x + 12; windowX < x + width - 6; windowX += 19) for (let windowY = y + 14; windowY < y + height - 7; windowY += 20) this.add.rectangle(windowX, windowY, 7, 8, 0xffe39a, .76).setOrigin(0);
    }
    const route = new Phaser.Curves.Path(54, 444); route.lineTo(118, 388).lineTo(184, 398).lineTo(248, 306).lineTo(334, 274);
    const path = this.add.graphics(); path.lineStyle(11, 0x1c2a3c, .86); route.draw(path, 56); path.lineStyle(3, routeColor, .95); route.draw(path, 56);
    const home = this.add.container(54, 444); home.add(this.add.text(0, -28, '⌂', { fontSize: '26px', color: '#fff2c3' }).setOrigin(.5)); home.add(this.add.text(0, 22, 'Home', { fontSize: '10px', color: '#fff9df' }).setOrigin(.5));
    const destination = this.add.container(334, 274); destination.add(this.add.text(0, -29, '✦', { fontSize: '25px', color: '#fff0a6' }).setOrigin(.5)); destination.add(this.add.text(0, 21, 'Masaldani', { fontSize: '10px', color: '#fff9df' }).setOrigin(.5));
    this.tweens.add({ targets: destination, scale: 1.16, alpha: .58, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const cab = this.add.container(54, 444); const car = this.add.graphics(); car.fillStyle(cabColor).fillRoundedRect(-17, -10, 34, 18, 5).lineStyle(2, 0x3f4255).strokeRoundedRect(-17, -10, 34, 18, 5); car.fillStyle(0xbce4e7).fillRect(-7, -15, 15, 8); car.fillStyle(0x20283a).fillCircle(-10, 10, 5).fillCircle(10, 10, 5); cab.add(car);
    this.add.rectangle(this.scale.width / 2, 574, 220, 7, 0x172537, .9).setOrigin(.5);
    const progressFill = this.add.rectangle(this.scale.width / 2 - 110, 574, 0, 7, routeColor).setOrigin(0, .5);
    const travelLabel = this.add.text(this.scale.width / 2, 607, 'On the way to Masaldani…', { fontFamily: 'Playfair Display', fontSize: '17px', color: '#fff5d5' }).setOrigin(.5);
    const rideDuration = this.startTaxiRideSound();
    this.tweens.add({ targets: cab, x: 334, y: 274, duration: rideDuration, ease: 'Sine.easeInOut' });
    this.tweens.addCounter({ from: 0, to: 1, duration: rideDuration, ease: 'Sine.easeInOut', onUpdate: tween => { progressFill.width = 220 * Number(tween.getValue()); } });
    if (mood === 'memory') for (const [x, y, delay] of [[101, 408, 0], [203, 352, 700], [279, 296, 1300]] as const) { const star = this.add.text(x, y, '✦', { fontSize: '14px', color: '#fff3ac' }).setAlpha(.25); this.tweens.add({ targets: star, alpha: .95, scale: 1.5, duration: 680, delay, yoyo: true, repeat: -1 }); }
    this.time.delayedCall(rideDuration, () => { travelLabel.setText('Arriving at Masaldani…'); this.stopTaxiRideSound(); this.controller.advance('restaurant'); });
  }
  private drawRestaurant(id: 'door' | 'menu' | 'soup' | 'spark', interactive = true) {
    if (id === 'door') {
      this.base('Masaldani', 0x8fcde0);
      this.add.circle(332, 143, 31, 0xffe39a); this.add.circle(332, 143, 43, 0xffe39a, .15); this.addDriftingClouds(152);
      this.add.rectangle(0, 190, this.scale.width, 215, 0xbf8060).setOrigin(0); // sunlit façade
      this.add.rectangle(0, 365, this.scale.width, 180, 0xb2a49b).setOrigin(0); // pavement
      for (let x = 0; x < this.scale.width; x += 44) this.add.rectangle(x, 455, 32, 3, 0x91847e).setOrigin(0);
      this.add.rectangle(38, 210, 316, 78, 0x753f35).setOrigin(0).setStrokeStyle(4, 0xf1b867);
      this.add.text(this.scale.width / 2, 226, 'MASALDANI', { fontFamily: 'Playfair Display', fontSize: '34px', color: '#ffe6a3', stroke: '#573043', strokeThickness: 3 }).setOrigin(.5);
      this.add.text(this.scale.width / 2, 261, 'comfort in every spoonful', { fontSize: '10px', color: '#f6c78d' }).setOrigin(.5);
      this.add.rectangle(56, 313, 90, 112, 0x96d1d7).setOrigin(0).setStrokeStyle(5, 0x6c4350); this.add.rectangle(244, 313, 90, 112, 0x96d1d7).setOrigin(0).setStrokeStyle(5, 0x6c4350);
      this.add.rectangle(69, 327, 64, 84, 0xdca477).setOrigin(0); this.add.rectangle(257, 327, 64, 84, 0xdca477).setOrigin(0);
      this.add.polygon(94, 344, [0, 0, 22, 0, 0, 55], 0xfff5c5, .55); this.add.polygon(284, 344, [0, 0, 22, 0, 0, 55], 0xfff5c5, .55);
      this.add.rectangle(164, 299, 66, 105, 0x573549).setOrigin(0).setStrokeStyle(5, 0xe8b76e); this.add.rectangle(183, 326, 28, 78, 0x78545a).setOrigin(0); this.add.circle(205, 370, 3, 0xf0c87e);
      this.add.circle(34, 418, 28, 0x456c5c); this.add.circle(56, 404, 27, 0x517d65); this.add.circle(358, 418, 31, 0x456c5c); this.add.circle(335, 406, 25, 0x517d65);
      this.add.text(52, 168, '☁', { fontSize: '22px', color: '#f8fbf1' }); this.add.text(205, 145, '☁', { fontSize: '15px', color: '#f8fbf1' });
      if (interactive) this.glow(198, 500, 'restaurant door', 'door'); return;
    }

    this.base('Masaldani', 0x804f44);
    this.add.rectangle(0, 105, this.scale.width, 278, 0x9d624d).setOrigin(0);
    this.add.rectangle(0, 121, this.scale.width, 7, 0xf2c37d).setOrigin(0);
    this.add.text(this.scale.width / 2, 148, 'MASALDANI', { fontFamily: 'Playfair Display', fontSize: '27px', color: '#ffe1a1', stroke: '#623640', strokeThickness: 2 }).setOrigin(.5);
    // glowing lanterns, wall niches and a patterned tile band
    for (const x of [58, 195, 332]) { this.add.line(x, 164, x, 190, 0xf0cc91, 2); this.add.circle(x, 196, 10, 0xffd77c); this.add.circle(x, 196, 16, 0xffd77c, .14); }
    for (let x = 0; x < this.scale.width; x += 24) this.add.rectangle(x, 340, 13, 8, x % 48 ? 0xc27b62 : 0xf0bd7c).setOrigin(0);
    this.add.rectangle(17, 235, 74, 84, 0x674351).setOrigin(0).setStrokeStyle(3, 0xf0c97f); this.add.text(54, 250, 'home\nflavour', { align: 'center', fontFamily: 'Playfair Display', fontSize: '16px', color: '#ffe4a6', lineSpacing: 5 }).setOrigin(.5, 0);
    // Table, place settings and chairs form the playable focus.
    this.add.ellipse(260, 394, 125, 28, 0x6c3c2e).setDepth(2); this.add.rectangle(204, 394, 112, 14, 0x7d4730).setOrigin(0).setDepth(2); this.add.rectangle(222, 408, 12, 82, 0x61382e).setOrigin(0).setDepth(2); this.add.rectangle(286, 408, 12, 82, 0x61382e).setOrigin(0).setDepth(2);
    this.addSteam(260, 358);
    this.add.rectangle(207, 422, 34, 52, 0x79465a).setOrigin(0); this.add.rectangle(279, 422, 34, 52, 0x79465a).setOrigin(0); this.add.ellipse(260, 383, 44, 12, 0xffead0).setStrokeStyle(2, 0xd6a76c);
    this.add.rectangle(241, 364, 6, 19, 0xf3d7a0).setOrigin(0); this.add.rectangle(273, 364, 6, 19, 0xf3d7a0).setOrigin(0);
    // The decorative plant is the artifact's eventual hiding place.
    this.add.rectangle(38, 420, 54, 58, 0x714333).setOrigin(0); this.add.circle(64, 397, 31, 0x4f8165); this.add.circle(38, 410, 23, 0x5c936d); this.add.circle(86, 414, 21, 0x3d705a); this.add.circle(70, 370, 22, 0x639e70);
    if (id === 'menu') { this.add.rectangle(250, 338, 27, 45, 0xfff2d3).setOrigin(0).setStrokeStyle(2, 0xca996b); this.add.text(263, 346, 'MENU', { fontSize: '6px', color: '#7a4b43' }).setOrigin(.5); if (interactive) this.glow(263, 360, 'menu', 'menu'); }
    if (id === 'soup') { const bowl = this.add.graphics().setDepth(3); bowl.fillStyle(0xe8cfa9).fillPoints([{ x: 244, y: 383 }, { x: 276, y: 383 }, { x: 272, y: 395 }, { x: 248, y: 395 }], true); bowl.lineStyle(2, 0xc37e4d).strokePoints([{ x: 244, y: 383 }, { x: 276, y: 383 }, { x: 272, y: 395 }, { x: 248, y: 395 }], true); bowl.fillStyle(0xf4e6cc).fillEllipse(260, 383, 34, 13); bowl.lineStyle(2, 0xc37e4d).strokeEllipse(260, 383, 34, 13); bowl.fillStyle(0xf5c95f).fillEllipse(260, 383, 26, 7); bowl.fillStyle(0xffe59b).fillCircle(256, 382, 2).fillCircle(264, 384, 2); bowl.fillStyle(0xc37e4d).fillEllipse(260, 396, 18, 3); this.add.line(275, 376, 286, 361, 0xe6d5b1, 3).setDepth(3); if (interactive) this.glow(260, 383, 'golden soup', 'soup'); }
    if (id === 'spark') { this.add.circle(68, 391, 18, 0xffe67a, .22); const spark = this.add.text(68, 372, '✦', { fontSize: '29px', color: '#fff1a7' }).setOrigin(.5); if (interactive) { this.collectibleVisual = spark; this.glow(68, 435, 'First Spark', 'spark'); } }
  }
  private drawMemory() { this.base('A Memory Returns', 0x78b9d3); this.add.rectangle(0, 105, this.scale.width, 300, 0x8ec9de).setOrigin(0); this.add.circle(292, 159, 38, 0xffdd87); this.add.circle(292, 159, 53, 0xffdd87, .14); this.addDriftingClouds(166, 0xf4fbef); this.add.rectangle(0, 500, this.scale.width, 45, 0x416a75).setOrigin(0); this.add.text(this.scale.width / 2, 275, 'Cool breeze in the air…\nA familiar feeling…\nAnd birds beside a river.', { align: 'center', fontFamily: 'Playfair Display', fontSize: '22px', color: '#f9fbdf', lineSpacing: 9 }).setOrigin(.5); this.target = { x: this.scale.width / 2, y: 510, id: 'memory', label: 'remember' }; this.add.text(this.scale.width / 2, 460, 'Tap Interact to follow the memory', { fontSize: '11px', color: '#f8f6d0' }).setOrigin(.5); }
  private startBirdsong() { if (!this.cache.audio.exists('birdsAmbience') || this.birdsAmbience?.isPlaying) return; this.birdsAmbience = this.sound.add('birdsAmbience', { loop: true, volume: .132 }); this.birdsAmbience.play(); }
  private stopBirdsong() { if (this.birdsAmbience) { this.birdsAmbience.stop(); this.birdsAmbience.destroy(); this.birdsAmbience = undefined; } }
  private drawSanctuary(id: 'birds' | 'feather') {
    if (this.platformerActive) { this.drawLakePlatformer(id); return; }
    this.startBirdsong();
    this.base('Yamuna Bird Sanctuary', 0xd97769);
    // Layered sunset colours make the sanctuary feel open and tranquil.
    this.add.rectangle(0, 105, this.scale.width, 80, 0xe58b75).setOrigin(0); this.add.rectangle(0, 185, this.scale.width, 88, 0xf0ac7d).setOrigin(0); this.add.rectangle(0, 273, this.scale.width, 77, 0xf5c18a).setOrigin(0);
    this.add.circle(303, 177, 47, 0xffe09a); this.add.circle(303, 177, 62, 0xffe09a, .13);
    // Distant banks, river and reflections.
    this.add.rectangle(0, 329, this.scale.width, 54, 0x667a69).setOrigin(0); this.add.rectangle(0, 383, this.scale.width, 137, 0x527e93).setOrigin(0);
    for (let y = 400; y < 505; y += 17) { const start = 135 + (y % 31); this.add.rectangle(start, y, 115, 3, 0xdba27f, .36).setOrigin(0); this.add.rectangle(22, y + 7, 73, 2, 0xaacbd0, .4).setOrigin(0); } this.addWaterRipples(387);
    this.add.rectangle(0, 490, this.scale.width, 55, 0x3d654d).setOrigin(0); this.add.rectangle(0, 514, this.scale.width, 31, 0x315847).setOrigin(0);
    // Reeds along the shore.
    for (const x of [18, 31, 44, 92, 105, 337, 349, 364]) { this.add.line(x, 494, x + (x % 3) * 3, 442, 0x294d43, 3); this.add.ellipse(x + 5, 449, 6, 17, 0x79564a); }
    // Large foreground trees frame the river without blocking its sunset.
    this.add.rectangle(25, 287, 17, 157, 0x4b4741).setOrigin(0); this.add.circle(37, 282, 48, 0x405e50); this.add.circle(7, 305, 38, 0x4c735b); this.add.circle(67, 315, 42, 0x36594d);
    this.add.rectangle(348, 296, 17, 145, 0x4b4741).setOrigin(0); this.add.circle(355, 290, 52, 0x405e50); this.add.circle(330, 317, 43, 0x4c735b); this.add.circle(383, 324, 37, 0x36594d);
    // Bird silhouettes drift together through the warm sky.
    const flock = this.add.container(0, 0); for (let i = 0; i < 5; i++) flock.add(this.add.text(116 + i * 26, 230 + (i % 2) * 9, '⌁', { fontSize: '24px', color: '#47394b' })); this.tweens.add({ targets: flock, x: 28, y: -7, duration: 2800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (id === 'feather') { const aura = this.add.circle(247, 381, 28, 0xd9f4db, .18); this.tweens.add({ targets: aura, scale: 1.65, alpha: .48, duration: 900, yoyo: true, repeat: -1 }); const feather = this.add.container(247, 368); feather.add(this.add.line(0, 9, -2, 35, 2, -28, 0xc99b52, 3)); feather.add(this.add.ellipse(0, -4, 26, 51, 0x3b9b83).setAngle(-13)); feather.add(this.add.ellipse(0, -9, 18, 33, 0x236f82).setAngle(-13)); feather.add(this.add.ellipse(0, -13, 10, 18, 0x164f86).setAngle(-13)); feather.add(this.add.circle(0, -14, 5, 0xe7c55f)); feather.add(this.add.circle(0, -14, 2, 0x1d325c)); this.tweens.add({ targets: feather, y: 357, angle: 4, duration: 1050, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); }
    this.glow(id === 'birds' ? 182 : 250, id === 'birds' ? 500 : 435, id === 'birds' ? 'follow the birds' : 'Peacock Feather', id);
  }
  private drawLakePlatformer(id: 'birds' | 'feather') {
    this.startBirdsong();
    const width = 960;
    this.add.rectangle(0, 0, width, 545, 0xd9786b).setOrigin(0);
    this.add.rectangle(0, 160, width, 130, 0xeea87d).setOrigin(0); this.add.rectangle(0, 290, width, 95, 0xf4c187).setOrigin(0);
    this.add.circle(790, 165, 54, 0xffe2a2); this.add.circle(790, 165, 73, 0xffe2a2, .14);
    this.add.rectangle(0, 382, width, 163, 0x517f94).setOrigin(0); this.addWaterRipples(390);
    this.add.text(22, 65, 'Yamuna Bird Sanctuary', { fontFamily: 'Playfair Display', fontSize: '21px', color: '#fff2cc' });
    for (const x of [46, 126, 310, 492, 680, 900]) { this.add.line(x, 505, x + 4, 444, 0x2c5547, 3); this.add.ellipse(x + 7, 453, 7, 19, 0x765448); }
    const platform = (x: number, top: number, platformWidth: number, color = 0x496b50) => { this.add.rectangle(x, top, platformWidth, 18, color).setOrigin(0).setStrokeStyle(2, 0xb9d38b); this.add.rectangle(x, top + 18, platformWidth, 12, 0x315544).setOrigin(0); this.platformTops.push({ left: x - 12, right: x + platformWidth + 12, top }); };
    platform(0, 510, 175); platform(222, 462, 124); platform(402, 423, 132); platform(600, 457, 124); platform(760, 392, 126); platform(900, 450, 60);
    [[145, 467], [284, 417], [461, 378], [650, 412], [796, 347]].forEach(([x, y], index) => this.addPlatformStar(`lake-${index}`, x, y, '#fff2a2', '#9e5f56'));
    for (const x of [82, 520, 924]) { this.add.rectangle(x, 286, 16, 154, 0x4b4741).setOrigin(0); this.add.circle(x + 8, 276, 47, 0x3d6556); this.add.circle(x - 17, 303, 35, 0x4c735b); }
    const flock = this.add.container(0, 0); for (let i = 0; i < 5; i++) flock.add(this.add.text(680 + i * 25, 246 + (i % 2) * 9, '⌁', { fontSize: '24px', color: '#47394b' })); this.tweens.add({ targets: flock, x: 28, y: -7, duration: 2800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (id === 'feather') { const feather = this.add.text(827, 322, '❧', { fontSize: '44px', color: '#4db58a', stroke: '#f1d36d', strokeThickness: 2 }).setOrigin(.5); this.collectibleVisual = feather; this.tweens.add({ targets: feather, y: 309, angle: 7, duration: 900, yoyo: true, repeat: -1 }); this.glow(827, 362, 'Peacock Feather', 'feather'); }
    else {
      const beacon = this.add.circle(786, 352, 31, 0xffe96e, .3).setStrokeStyle(3, 0xfff5bc, .95);
      const arrow = this.add.text(786, 292, '↓', { fontSize: '30px', color: '#fff5bc', stroke: '#9d584e', strokeThickness: 3 }).setOrigin(.5);
      this.add.text(786, 270, 'FOLLOW THE BIRDS', { fontSize: '12px', color: '#fff5bc', stroke: '#794650', strokeThickness: 3 }).setOrigin(.5);
      this.tweens.add({ targets: beacon, scale: 1.38, alpha: .08, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: arrow, y: 302, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.glow(786, 362, 'follow the birds', 'birds');
    }
  }
  private drawSanctuaryMemory() { this.base('The Peacock Feather', 0xd77768); this.add.rectangle(0, 105, this.scale.width, 115, 0xe98c71).setOrigin(0); this.add.rectangle(0, 220, this.scale.width, 120, 0xf2af7d).setOrigin(0); this.add.rectangle(0, 340, this.scale.width, 180, 0x537f90).setOrigin(0); this.add.circle(286, 251, 42, 0xffcb73); this.add.rectangle(0, 285, this.scale.width, 55, 0x5b776d).setOrigin(0); for (let y = 357; y < 500; y += 17) { const width = 26 + (y - 357) * .7; this.add.rectangle(286 - width / 2, y, width, 4, 0xffc56f, .68).setOrigin(0); } this.addWaterRipples(355, 0xffc56f); this.add.circle(49, 323, 38, 0x3d6657); this.add.circle(351, 329, 46, 0x3d6657); this.add.text(130, 191, '⌁   ⌁   ⌁', { fontSize: '22px', color: '#4b4052' }); this.add.text(this.scale.width / 2, 165, 'Sunset on the river…\nBirdsong…\nAnd someone beside her.', { align: 'center', fontFamily: 'Playfair Display', fontSize: '22px', color: '#fff8d8', stroke: '#8a514b', strokeThickness: 2, lineSpacing: 9 }).setOrigin(.5); this.target = { x: this.scale.width / 2, y: 510, id: 'sanctuary-memory', label: 'remember' }; this.add.text(this.scale.width / 2, 460, 'Tap Interact to follow the memory', { fontSize: '11px', color: '#fff2bd' }).setOrigin(.5); }
  private drawPind(id: 'door' | 'chaas' | 'photo') {
    if (id === 'door') {
      this.base('Pind Baluchi', 0x5a3546);
      this.add.rectangle(0, 105, this.scale.width, 310, 0x944c35).setOrigin(0); this.add.rectangle(0, 415, this.scale.width, 130, 0x4a3841).setOrigin(0);
      for (let x = 12; x < this.scale.width; x += 58) { this.add.rectangle(x, 242, 42, 128, 0x783b31).setOrigin(0); this.add.rectangle(x + 5, 247, 32, 52, 0xf0b66f).setOrigin(0); }
      this.add.rectangle(67, 128, 256, 115, 0xfff6dc).setOrigin(0).setStrokeStyle(4, 0xd09b42); this.add.image(this.scale.width / 2, 180, 'pindLogo').setDisplaySize(225, 110);
      this.add.rectangle(154, 285, 82, 130, 0x51313a).setOrigin(0).setStrokeStyle(5, 0xf0bd6e); this.add.rectangle(178, 307, 34, 108, 0x765155).setOrigin(0); this.add.circle(206, 361, 3, 0xf2d888);
      this.add.circle(37, 400, 31, 0x3f6c52); this.add.circle(357, 400, 35, 0x3f6c52); this.add.text(70, 350, '✦', { fontSize: '17px', color: '#ffd878' }); this.add.text(314, 335, '✦', { fontSize: '14px', color: '#ffd878' });
      this.glow(195, 500, 'enter restaurant', 'pindDoor'); return;
    }

    this.base('Pind Baluchi', 0x8b4939);
    this.add.rectangle(0, 105, this.scale.width, 240, 0xc06b43).setOrigin(0); this.add.rectangle(0, 121, this.scale.width, 7, 0xf1ba65).setOrigin(0);
    this.add.image(195, 178, 'pindLogo').setDisplaySize(175, 85);
    // Folk-art border and warm hanging lanterns.
    for (let x = 5; x < this.scale.width; x += 30) { this.add.circle(x, 295, 7, x % 60 ? 0xf4be6a : 0x3b7c64); this.add.circle(x + 10, 306, 5, 0xf0ddaa); }
    for (const x of [62, 195, 328]) { this.add.line(x, 222, x, 260, 0xf3cc85, 2); this.add.rectangle(x - 8, 260, 16, 22, 0x8b4b39).setStrokeStyle(2, 0xf1c870); this.add.circle(x, 271, 6, 0xffdb78); }
    this.add.rectangle(22, 309, 80, 76, 0x6a3b35).setOrigin(0).setStrokeStyle(3, 0xf0c67b); this.add.text(62, 335, 'welcome', { align: 'center', fontFamily: 'Playfair Display', fontSize: '17px', color: '#ffe5a7' }).setOrigin(.5, 0);
    // Carved wooden table with copper plates and cushions.
    this.add.ellipse(262, 396, 151, 34, 0x673b2d).setDepth(2); this.add.rectangle(190, 396, 145, 17, 0x75422d).setOrigin(0).setDepth(2); this.add.rectangle(212, 411, 14, 88, 0x57342d).setOrigin(0).setDepth(2); this.add.rectangle(300, 411, 14, 88, 0x57342d).setOrigin(0).setDepth(2);
    this.add.rectangle(198, 430, 43, 49, 0xaa5862).setOrigin(0); this.add.rectangle(285, 430, 43, 49, 0x3d7468).setOrigin(0); this.add.ellipse(263, 383, 55, 14, 0xe8b76c).setStrokeStyle(2, 0x966044);
    this.add.rectangle(239, 364, 8, 19, 0xf5d79e).setOrigin(0); this.add.rectangle(279, 364, 8, 19, 0xf5d79e).setOrigin(0);
    this.add.rectangle(111, 391, 42, 82, 0x684037).setOrigin(0); this.add.circle(132, 380, 25, 0x4a7a58); this.add.circle(112, 391, 19, 0x598f64); this.add.circle(151, 400, 18, 0x3f6e51);
    if (id === 'chaas') { this.add.rectangle(251, 341, 27, 42, 0xb7dbd3).setOrigin(0).setStrokeStyle(2, 0xe4f7e7).setDepth(3); this.add.rectangle(255, 346, 19, 30, 0xf4fff1).setOrigin(0).setDepth(3); this.add.line(273, 345, 283, 331, 0xf3d49a, 2).setDepth(3); this.glow(265, 361, 'glass of chaas', 'chaas'); }
    if (id === 'photo') { this.add.rectangle(241, 332, 45, 55, 0xf2d59c).setOrigin(0).setStrokeStyle(4, 0x72433c).setDepth(3); this.add.rectangle(247, 338, 33, 38, 0x8e6c79).setOrigin(0).setDepth(3); this.add.circle(258, 354, 7, 0xf2ae85).setDepth(3); this.add.circle(270, 354, 7, 0xd69570).setDepth(3); this.add.text(264, 362, '♥', { fontSize: '10px', color: '#fff0ca' }).setOrigin(.5).setDepth(3); this.glow(264, 360, 'treasured photograph', 'photo'); }
  }
  private drawPindMemory() { this.base('A Joyful Memory', 0x69415f); this.add.text(this.scale.width / 2, 265, 'Laughter over a meal…\nEye contact...\nA silly photograph…\nA sense of belonging...', { align: 'center', fontFamily: 'Playfair Display', fontSize: '21px', color: '#fff3d2', lineSpacing: 9 }).setOrigin(.5); this.target = { x: this.scale.width / 2, y: 510, id: 'pind-memory', label: 'remember' }; this.add.text(this.scale.width / 2, 460, 'Tap Interact to follow the memory', { fontSize: '11px', color: '#fff2bd' }).setOrigin(.5); }
  private drawBowling(id: 'door' | 'roll' | 'pin') {
    this.bowlingPins = []; this.bowlingBall = undefined; this.bowlingAimMarker = undefined; this.bowlingAiming = false; this.bowlingAimReadyAt = 0; this.rolling = false;
    if (id === 'door') {
      this.base('Lucky Strike Bowling', 0x202b56); this.add.rectangle(0, 105, this.scale.width, 310, 0x303e72).setOrigin(0); this.add.rectangle(0, 415, this.scale.width, 130, 0x252944).setOrigin(0);
      this.add.rectangle(30, 158, 330, 95, 0x15234e).setOrigin(0).setStrokeStyle(4, 0xfece68); this.add.text(195, 176, 'LUCKY STRIKE', { fontFamily: 'Playfair Display', fontSize: '34px', color: '#ffe46e', stroke: '#e6557c', strokeThickness: 3 }).setOrigin(.5); this.add.text(195, 218, 'BOWLING  •  ARCADE  •  FUN', { fontSize: '10px', color: '#80d9e4' }).setOrigin(.5);
      for (const x of [68, 322]) { this.add.rectangle(x - 26, 290, 52, 100, 0x74b6d2).setOrigin(0).setStrokeStyle(4, 0x192747); this.add.circle(x, 337, 16, 0xf3c266); }
      this.add.rectangle(159, 279, 72, 136, 0x171a37).setOrigin(0).setStrokeStyle(4, 0xf4c366); this.add.rectangle(180, 301, 30, 114, 0x324472).setOrigin(0); this.add.circle(204, 355, 3, 0xffe07b); this.add.text(47, 126, '✦', { fontSize: '17px', color: '#aee8f0' }); this.add.text(330, 135, '✦', { fontSize: '14px', color: '#aee8f0' });
      this.glow(195, 500, 'enter bowling', 'bowlingDoor'); return;
    }
    this.base('Lucky Strike Bowling', 0x202c56); this.add.rectangle(0, 105, this.scale.width, 245, 0x303e70).setOrigin(0); this.add.rectangle(0, 126, this.scale.width, 6, 0x71d2df).setOrigin(0);
    this.add.text(195, 150, 'LUCKY STRIKE', { fontFamily: 'Playfair Display', fontSize: '27px', color: '#ffe16e', stroke: '#df5b7b', strokeThickness: 2 }).setOrigin(.5);
    const cleared = this.controller.getState().bowlingPins;
    this.add.rectangle(23, 181, 94, 54, 0x172348).setOrigin(0).setStrokeStyle(2, 0x74dbe1); this.add.text(70, 190, `SAMMY\n${id === 'pin' ? `${cleared}/10` : `PINS ${cleared}/10`}`, { align: 'center', fontSize: '11px', color: '#eaffff', lineSpacing: 5 }).setOrigin(.5, 0);
    // Lane perspective, gutters, ball return and a bright pin deck.
    this.add.triangle(112, 488, 303, 488, 282, 254, 137, 254, 0xb58269).setOrigin(0); this.add.triangle(91, 490, 112, 488, 137, 254, 124, 254, 0x474764).setOrigin(0); this.add.triangle(303, 488, 325, 490, 296, 254, 282, 254, 0x474764).setOrigin(0);
    for (let y = 290; y < 480; y += 34) this.add.rectangle(142 - (y - 290) / 14, y, 140 + (y - 290) / 7, 2, 0xe5be8b, .3).setOrigin(0);
    this.add.rectangle(132, 238, 168, 22, 0x151b39).setOrigin(0).setStrokeStyle(3, 0x75d9e4); this.add.text(216, 241, 'PIN DECK', { fontSize: '9px', color: '#dbfbff' }).setOrigin(.5, 0);
    this.add.ellipse(70, 458, 88, 45, 0x1a2348).setStrokeStyle(3, 0x70cbd9); this.add.circle(50, 452, 11, 0xdc6680); this.add.circle(74, 448, 11, 0x7e81d7); this.add.circle(95, 457, 11, 0xf0c45f);
    if (id === 'roll') {
      const pinLayout = [[216, 275], [207, 284], [225, 284], [198, 294], [216, 294], [234, 294], [189, 305], [207, 305], [225, 305], [243, 305]];
      for (const [x, y] of pinLayout.slice(0, 10 - cleared)) { const pin = this.add.container(x, y); const body = this.add.graphics(); body.fillStyle(0xfff7df).fillCircle(0, 3, 6).fillRect(-4, 2, 8, 13); body.fillStyle(0xdf5367).fillRect(-4, 6, 8, 3); pin.add(body); this.bowlingPins.push(pin); }
      this.bowlingBall = this.add.circle(120, 465, 17, 0x8d4e89).setStrokeStyle(2, 0xf1b7b0);
      this.glow(120, 500, 'line up your roll', 'roll');
    }
    if (id === 'pin') { const lucky = this.add.container(216, 289); const pin = this.add.graphics(); pin.fillStyle(0xfff6dc).fillCircle(0, 0, 12).fillRect(-8, 0, 16, 31); pin.fillStyle(0xf3c85f).fillRect(-8, 9, 16, 5); lucky.add(pin); const aura = this.add.circle(216, 300, 25, 0xffe574, .22); this.tweens.add({ targets: aura, scale: 1.7, alpha: .55, duration: 850, yoyo: true, repeat: -1 }); this.glow(216, 435, 'Lucky Pin', 'luckyPin'); }
  }
  private startBowlingAim() {
    if (this.rolling || this.bowlingAiming || !this.bowlingBall) return;
    this.bowlingAiming = true; this.bowlingAimReadyAt = this.time.now + 150; this.target = undefined;
    this.add.rectangle(216, 426, 30, 7, 0xffd85f, .82).setStrokeStyle(1, 0xfff6bd);
    this.add.text(216, 404, 'TAP INTERACT IN THE GOLD ZONE', { fontSize: '10px', color: '#fff4bd' }).setOrigin(.5);
    this.bowlingAimMarker = this.add.rectangle(145, 426, 5, 22, 0xf2fbff).setStrokeStyle(1, 0x72daea);
    this.tweens.add({ targets: this.bowlingAimMarker, x: 287, duration: 1000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  private releaseBowlingBall() {
    if (!this.bowlingAiming || this.time.now < this.bowlingAimReadyAt || this.rolling || !this.bowlingBall || !this.bowlingAimMarker) return;
    this.rolling = true; this.bowlingAiming = false;
    const offset = Math.abs(this.bowlingAimMarker.x - 216);
    this.tweens.killTweensOf(this.bowlingAimMarker); this.bowlingAimMarker.destroy(); this.bowlingAimMarker = undefined;
    const remaining = this.bowlingPins.length;
    const rawPins = offset <= 10 ? remaining : offset <= 26 ? Math.ceil(remaining * .8) : offset <= 48 ? Math.ceil(remaining * .55) : Math.max(1, Math.ceil(remaining * .3));
    const knocked = Math.min(remaining, rawPins);
    this.tweens.add({ targets: this.bowlingBall, x: 216 + (this.bowlingBall.x - 120) * .08, y: 300, scale: .45, duration: 720, ease: 'Quad.easeIn' });
    this.time.delayedCall(540, () => this.bowlingPins.slice(0, knocked).forEach((pin, index) => this.tweens.add({ targets: pin, angle: index % 2 ? 82 : -82, x: pin.x + (index - knocked / 2) * 8, y: pin.y + 15, duration: 260, delay: (index % 4) * 45, ease: 'Back.easeIn' })));
    this.time.delayedCall(1080, () => {
      const state = this.controller.getState();
      const total = state.bowlingPins + knocked;
      const firstRoll = state.step === 'bowling-roll-1';
      if (firstRoll && total < 10) {
        this.controller.showMessage(`${knocked} pins!`, `Sammy clears ${total} of 10 pins. She has one more roll to finish the frame.`, () => this.controller.advance('bowling-roll-2', { bowlingPins: total }));
      } else {
        const title = firstRoll ? 'STRIKE!' : total === 10 ? 'SPARE!' : 'Nice roll!';
        const message = total === 10 ? 'The lane erupts in a shower of light. One special pin glows with a familiar warmth.' : `${total} pins fall across the two rolls. One special pin still shines at the end of the lane.`;
        this.controller.showMessage(title, message, () => this.controller.advance('pin-collected', { bowlingPins: total }));
      }
    });
  }
  private drawBowlingMemory() { this.base('A Moonlit Memory', 0x27305e); this.add.circle(285, 145, 44, 0xfff0b2); this.add.text(this.scale.width / 2, 275, 'A rolling ball…\nA burst of laughter…\nThen quiet moonlight shared with \nsomeone special.', { align: 'center', fontFamily: 'Playfair Display', fontSize: '21px', color: '#fff7d7', lineSpacing: 9 }).setOrigin(.5); this.target = { x: this.scale.width / 2, y: 510, id: 'bowling-memory', label: 'remember' }; this.add.text(this.scale.width / 2, 460, 'Tap Interact to follow the memory', { fontSize: '11px', color: '#fff2bd' }).setOrigin(.5); }
  private startMosquitoBuzz() { if (!this.cache.audio.exists('mosquitoBuzz') || this.mosquitoBuzz?.isPlaying) return; this.mosquitoBuzz = this.sound.add('mosquitoBuzz', { loop: true, volume: .18 }); this.mosquitoBuzz.play(); }
  private startTaxiRideSound() { this.stopTaxiRideSound(); this.taxiRideSound = this.sound.add('taxiSound', { volume: .45 }); this.taxiRideSound.play(); return Math.max(4200, Math.min(9000, (this.taxiRideSound.totalDuration || 5.6) * 1000)); }
  private stopTaxiRideSound() { if (!this.taxiRideSound) return; this.taxiRideSound.stop(); this.taxiRideSound.destroy(); this.taxiRideSound = undefined; }
  private stopMosquitoBuzz() { if (this.mosquitoBuzz) { this.mosquitoBuzz.stop(); this.mosquitoBuzz.destroy(); this.mosquitoBuzz = undefined; } }
  private shooMosquitoes() {
    if (!this.mosquitoSwarm.length) return; this.target = undefined; this.stopMosquitoBuzz();
    this.mosquitoSwarm.forEach((mosquito, index) => this.tweens.add({ targets: mosquito, x: mosquito.x + 95 + index * 12, y: mosquito.y - 68 - index * 8, alpha: 0, angle: index % 2 ? 35 : -35, duration: 420, delay: index * 45, ease: 'Quad.easeOut' }));
    this.time.delayedCall(700, () => this.controller.showMessage('A peaceful night', 'Sammy waves the mosquitoes away with a laugh. The buzzing fades, leaving only the quiet park and moonlight.', () => this.controller.advance('mosquitoes-cleared')));
  }
  private drawPark(id: 'path' | 'mosquitoes' | 'moon') {
    if (this.platformerActive) { this.drawParkPlatformer(id); return; }
    this.base('Machardutam Park', 0x1b2a4b); this.add.circle(294, 135, 42, 0xfff4c2); this.add.circle(294, 135, 59, 0xfff4c2, .1); this.add.rectangle(0, 460, this.scale.width, 85, 0x294a49).setOrigin(0); this.add.circle(55, 325, 65, 0x24463e); this.add.circle(340, 350, 72, 0x24463e); this.addFallingLeaves(); this.add.text(100, 185, '✦     ·    ✦   ·', { fontSize: '17px', color: '#ffefb2' });
    if (id === 'mosquitoes') { const positions = [[174, 334], [204, 318], [231, 346], [254, 327], [215, 365]]; this.mosquitoSwarm = positions.map(([x, y], index) => { const mosquito = this.add.text(x, y, '⌁', { fontSize: '27px', color: '#d6aa7a' }).setOrigin(.5); this.tweens.add({ targets: mosquito, x: x + (index % 2 ? 10 : -10), y: y + (index % 2 ? -9 : 9), duration: 330 + index * 55, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); return mosquito; }); this.startMosquitoBuzz(); }
    if (id === 'moon') { for (let i = 0; i < 5; i++) { const stone = this.add.ellipse(158 + i * 31, 465 - i * 16, 28 - i * 3, 9 - i, 0x91a8b3, .75); stone.setAngle(-8 + i * 5); } const aura = this.add.circle(285, 258, 42, 0xd8eff5, .13); this.tweens.add({ targets: aura, scale: 1.75, alpha: .45, duration: 900, yoyo: true, repeat: -1 }); const shard = this.add.graphics(); shard.fillStyle(0xd8f7ff).fillPoints([{ x: 285, y: 221 }, { x: 302, y: 253 }, { x: 285, y: 294 }, { x: 268, y: 253 }], true); shard.lineStyle(2, 0xffffff, .85).strokePoints([{ x: 285, y: 221 }, { x: 302, y: 253 }, { x: 285, y: 294 }, { x: 268, y: 253 }], true); this.tweens.add({ targets: shard, y: -9, alpha: .7, duration: 850, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); for (const [x, y] of [[250, 235], [320, 243], [262, 283], [313, 292]]) { const star = this.add.text(x, y, '✦', { fontSize: '14px', color: '#f7f4c2' }); this.tweens.add({ targets: star, alpha: .25, duration: 600, yoyo: true, repeat: -1, delay: x % 120 }); } }
    this.glow(id === 'path' ? 300 : id === 'mosquitoes' ? 100 : 285, 500, id === 'path' ? 'walk into park' : id === 'mosquitoes' ? 'shoo mosquitoes' : 'follow moonlight', id === 'path' ? 'parkPath' : id === 'moon' ? 'moon' : 'mosquitoes');
  }
  private drawParkPlatformer(id: 'path' | 'mosquitoes' | 'moon') {
    const width = 960;
    this.add.rectangle(0, 0, width, 545, 0x1b2a4b).setOrigin(0); this.add.circle(786, 133, 48, 0xfff4c2); this.add.circle(786, 133, 70, 0xfff4c2, .1);
    this.add.text(22, 65, 'Machardutam Park', { fontFamily: 'Playfair Display', fontSize: '21px', color: '#fff2cc' });
    for (const [x, y, size] of [[85, 170, 13], [220, 245, 9], [374, 153, 12], [540, 225, 8], [698, 192, 13], [895, 267, 9]] as const) this.add.text(x, y, '✦', { fontSize: `${size}px`, color: '#ffefb2' });
    this.add.rectangle(0, 462, width, 83, 0x294a49).setOrigin(0); this.add.rectangle(0, 524, width, 21, 0x1f3b40).setOrigin(0);
    const platform = (x: number, top: number, platformWidth: number, color = 0x315c50) => { this.add.rectangle(x, top, platformWidth, 18, color).setOrigin(0).setStrokeStyle(2, 0x75a376); this.add.rectangle(x, top + 18, platformWidth, 13, 0x214840).setOrigin(0); this.platformTops.push({ left: x - 12, right: x + platformWidth + 12, top }); };
    platform(0, 510, 165); platform(210, 454, 128); platform(396, 405, 126); platform(579, 450, 126); platform(756, 379, 142); platform(914, 448, 46);
    [[136, 467], [267, 409], [458, 360], [630, 405], [804, 333]].forEach(([x, y], index) => this.addPlatformStar(`park-${index}`, x, y, '#fff1ad', '#47645b'));
    for (const [x, y, scale] of [[48, 337, 1.2], [155, 367, .9], [355, 342, 1.15], [550, 369, .95], [719, 332, 1.3], [915, 351, 1.05]] as const) { this.add.rectangle(x - 8, y, 16, 125 * scale, 0x28483f).setOrigin(0); this.add.circle(x, y - 10, 47 * scale, 0x24463e); this.add.circle(x - 29 * scale, y + 12, 34 * scale, 0x31584a); this.add.circle(x + 29 * scale, y + 18, 31 * scale, 0x1f3f39); }
    this.addFallingLeaves();
    if (id === 'mosquitoes') { const positions = [[797, 306], [822, 318], [846, 292], [864, 324], [836, 342]]; this.mosquitoSwarm = positions.map(([x, y], index) => { const mosquito = this.add.text(x, y, '⌁', { fontSize: '27px', color: '#d6aa7a' }).setOrigin(.5); this.tweens.add({ targets: mosquito, x: x + (index % 2 ? 10 : -10), y: y + (index % 2 ? -9 : 9), duration: 330 + index * 55, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); return mosquito; }); this.startMosquitoBuzz(); this.glow(828, 350, 'shoo mosquitoes', 'mosquitoes'); }
    else if (id === 'moon') { const aura = this.add.circle(828, 302, 38, 0xd8eff5, .15); this.tweens.add({ targets: aura, scale: 1.7, alpha: .5, duration: 850, yoyo: true, repeat: -1 }); const shard = this.add.text(828, 300, '✦', { fontSize: '36px', color: '#e4fbff' }).setOrigin(.5); this.collectibleVisual = shard; this.glow(828, 350, 'follow moonlight', 'moon'); }
    else this.glow(825, 350, 'walk into park', 'parkPath');
  }
  private drawFinalMemory() { this.base('The Final Memory', 0x26335f); this.add.circle(285, 145, 44, 0xfff0b2); this.add.circle(285, 145, 61, 0xfff0b2, .1); for (const [x, y] of [[54, 185], [102, 228], [338, 211], [350, 286], [71, 334]]) this.add.text(x, y, '✦', { fontSize: '13px', color: '#f6ecc1' }); this.add.triangle(85, 500, 150, 500, 238, 325, 207, 325, 0x76869c, .45).setOrigin(0); this.add.text(this.scale.width / 2, 270, 'Of course.\nI’ve been trying to find you.\n\nThe moon reveals a path to the castle.', { align: 'center', fontFamily: 'Playfair Display', fontSize: '22px', color: '#fff7d7', lineSpacing: 10 }).setOrigin(.5); this.target = { x: this.scale.width / 2, y: 510, id: 'final-memory', label: 'remember' }; this.add.text(this.scale.width / 2, 460, 'Tap Interact to follow the moonlit path', { fontSize: '11px', color: '#fff2bd' }).setOrigin(.5); }
  private drawCastle() {
    this.base('The Castle Garden', 0x202449); this.add.circle(285, 125, 50, 0xfff2ba); this.add.circle(285, 125, 70, 0xfff2ba, .08); this.add.rectangle(0, 408, this.scale.width, 137, 0x294b4b).setOrigin(0); this.addFallingLeaves();
    // Castle silhouette: central keep, two turrets, roof lines and lit windows.
    this.add.rectangle(86, 263, 220, 159, 0x4d486a).setOrigin(0); this.add.rectangle(115, 202, 51, 220, 0x565176).setOrigin(0); this.add.rectangle(225, 202, 51, 220, 0x565176).setOrigin(0); this.add.triangle(108, 202, 173, 202, 141, 164, 0x6f526f).setOrigin(0); this.add.triangle(218, 202, 283, 202, 251, 164, 0x6f526f).setOrigin(0);
    for (const [x, y] of [[132, 250], [240, 250], [180, 306], [214, 306]]) { this.add.rectangle(x, y, 13, 22, 0xffd98a).setOrigin(0); this.add.rectangle(x + 5, y, 2, 22, 0x95647a).setOrigin(0); }
    this.add.rectangle(178, 365, 39, 57, 0x292d52).setOrigin(0).setStrokeStyle(3, 0x9e7b88); this.add.arc(197, 366, 19, Math.PI, 0, false, 0x292d52).setOrigin(0);
    // Garden path and flowers lead the eye to the reunion.
    this.add.triangle(128, 545, 262, 545, 220, 414, 176, 414, 0x8ba5a1).setOrigin(0); for (let y = 435; y < 535; y += 23) this.add.ellipse(196, y, 34 + (y - 435) / 3, 8, 0xc5d9c4, .7);
    for (const x of [32, 55, 79, 311, 336, 360]) { this.add.circle(x, 448 + (x % 2) * 12, 22, 0x376757); this.add.text(x - 7, 429 + (x % 3) * 7, '✿', { fontSize: '18px', color: x % 2 ? '#ec93a9' : '#f2cf78' }); }
    this.drawAdityaAvatar(250, 495); this.add.text(260, 400, 'waiting beneath the moon', { fontSize: '10px', color: '#fff1bf' }).setOrigin(.5); this.glow(240, 500, 'take his hand', 'castle');
  }
  private startFinaleSong() {
    if (!this.cache.audio.exists('finaleSong') || this.finaleSong?.isPlaying) return;
    this.finaleSong = this.sound.add('finaleSong', { volume: .28 });
    const revealDedication = () => this.showFinalDedication();
    window.setTimeout(revealDedication, 60_000);
    this.finaleSong.once('complete', revealDedication);
    this.finaleSong.once('play', () => {
      this.finaleSongStarted = true;
      const duration = this.finaleSong?.duration ?? 0;
      if (duration > 0) this.time.delayedCall((duration + .25) * 1000, revealDedication);
    });
    this.finaleSong.play();
  }
  private stopFinaleSong() { this.finaleSongStarted = false; if (this.finaleSong) { this.finaleSong.stop(); this.finaleSong.destroy(); this.finaleSong = undefined; } }
  private showFinalDedication() {
    if (this.dedicationShown || this.controller.getState().step !== 'adventure-complete') return;
    this.dedicationShown = true;
    const dedication = document.createElement('div');
    dedication.id = 'final-dedication';
    dedication.innerHTML = '<p>Made with love<br>for my Madno!❤️</p>';
    document.querySelector('#app')?.append(dedication);
  }
  private drawEnd() { this.base('Sammy the Adventurer', 0x312650); this.add.circle(285, 130, 44, 0xfff3bd); this.add.circle(285, 130, 64, 0xfff3bd, .08); for (const [x, y, delay] of [[46, 145, 0], [92, 190, 180], [166, 126, 340], [337, 194, 520], [355, 112, 700], [58, 260, 860]] as const) { const star = this.add.text(x, y, '✦', { fontSize: '13px', color: '#fff3b8' }); this.tweens.add({ targets: star, alpha: .22, scale: 1.45, duration: 720, delay, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); } this.add.rectangle(0, 480, this.scale.width, 65, 0x29484c).setOrigin(0); for (const x of [25, 55, 335, 365]) { this.add.circle(x, 467, 20, 0x386759); this.add.text(x - 7, 452, '✿', { fontSize: '17px', color: '#ed9cae' }); } for (const [color, x, y, delay] of [[0xffdf72, 92, 190, 500], [0x62c6c7, 166, 126, 720], [0xe592bd, 337, 194, 940], [0xa48ce4, 355, 112, 1160], [0xb9e287, 58, 260, 1380]] as const) { const memory = this.add.circle(163, 468, 5, color).setAlpha(.92); this.tweens.add({ targets: memory, x, y, scale: .45, alpha: .18, duration: 1500, delay, ease: 'Sine.easeInOut', onComplete: () => { memory.destroy(); const star = this.add.text(x, y, '✦', { fontSize: '12px', color: '#fff3b8' }).setOrigin(.5); this.tweens.add({ targets: star, alpha: .28, scale: 1.45, duration: 720, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); } }); } for (const [x, delay] of [[45, 0], [96, 700], [332, 1200], [365, 1800]] as const) { const petal = this.add.text(x, 424, '✿', { fontSize: '13px', color: '#f0a6bd' }).setAlpha(.76); this.tweens.add({ targets: petal, x: x + 38, y: 476, angle: 110, alpha: .08, duration: 2800, delay, repeat: -1, ease: 'Sine.easeInOut' }); } this.finaleAditya = this.drawAdityaAvatar(222, 495); this.add.text(this.scale.width / 2, 268, 'Some journeys lead to a place.\nThis one led Sammy back to \nAditya.', { align: 'center', fontFamily: 'Playfair Display', fontSize: '23px', color: '#fff7d9', lineSpacing: 11 }).setOrigin(.5); this.add.text(this.scale.width / 2, 375, '♥  Together beneath the moon.  ♥', { align: 'center', fontSize: '12px', color: '#f6c8b0' }).setOrigin(.5); this.target = undefined; }
  private drawFinal() { const id = this.controller.getState().missionId; const m2 = id === 'mission-2'; const m3 = id === 'mission-3'; const m4 = id === 'mission-4';
    if (!m2 && !m3 && !m4) { this.drawRestaurant('spark', false); this.add.rectangle(this.scale.width / 2, 297, 256, 184, 0x31223d, .88).setOrigin(.5).setStrokeStyle(2, 0xf1ca7d); this.add.text(this.scale.width / 2, 237, 'Mission 1 Complete', { fontFamily: 'Playfair Display', fontSize: '24px', color: '#fff0bd' }).setOrigin(.5); this.add.text(this.scale.width / 2, 286, 'The First Spark rests safely\nin Sammy’s handbag.', { align: 'center', fontFamily: 'Playfair Display', fontSize: '18px', color: '#fff8d8', lineSpacing: 7 }).setOrigin(.5); this.add.text(this.scale.width / 2, 342, 'Next: the Bird Sanctuary\nnear the Yamuna bank', { align: 'center', fontSize: '12px', color: '#f9daa0', lineSpacing: 5 }).setOrigin(.5); this.glow(this.scale.width / 2, 500, 'begin Mission 2', 'mission2'); return; }
    this.base(m4 ? 'Mission 4 Complete' : m3 ? 'Mission 3 Complete' : 'Mission 2 Complete', m4 ? 0x24365e : m3 ? 0x5d3558 : 0x70405a); this.add.circle(280, 145, 43, 0xfff2b4); const item = m4 ? 'Lucky Pin' : m3 ? 'photograph' : 'Peacock Feather'; this.add.text(this.scale.width / 2, 255, `The ${item} rests safely\nin Sammy’s handbag.`, { align: 'center', fontFamily: 'Playfair Display', fontSize: '22px', color: '#fff8d8', lineSpacing: 8 }).setOrigin(.5); const next = m4 ? 'Machardutam Park' : m3 ? 'The bowling alley' : 'Pind Baluchi'; this.add.text(this.scale.width / 2, 345, `Next destination:\n${next}`, { align: 'center', fontSize: '13px', color: '#f9daa0', lineSpacing: 7 }).setOrigin(.5); this.glow(this.scale.width / 2, 500, m4 ? 'begin Mission 5' : m3 ? 'begin Mission 4' : 'begin Mission 3', m4 ? 'mission5' : m3 ? 'mission4' : 'mission3'); }
  private inInteractionRange() { return Boolean(this.target && Math.abs(this.player.x - this.target.x) <= this.interactionRange); }
  interact(direct = false) { if (this.bowlingAiming) { this.startMainGameSound(); this.releaseBowlingBall(); return; } const t = this.target; const inRange = this.inInteractionRange(); if (!t || (this.controller.isStrictInteractionMode() ? !inRange : (!direct && !inRange))) return; this.startMainGameSound(); const s = this.controller.getState(); const act = (next: Step, change: Partial<MissionState> = {}, after?: () => void, collectMemory = false) => { const copy = interactions[t.id]; this.controller.showMessage(copy?.label ?? 'A familiar feeling', copy?.text ?? '', () => { const advance = () => { this.controller.advance(next, change); after?.(); }; if (collectMemory) this.collectMemoryStar(t.x, Math.max(130, t.y - 72), advance); else advance(); }); };
    switch (t.id) {
      case 'handbag': act('bag-picked', { hasHandbag: true }); break;
      case 'phone': this.controller.openCabBooking(); break;
      case 'cab': act('cab-journey'); break;
      case 'door': if (this.taxiRideSound) this.tweens.add({ targets: this.taxiRideSound, volume: 0, duration: 350, onComplete: () => this.stopTaxiRideSound() }); act('menu-opened'); break;
      case 'menu': act('soup-ordered', { soupStatus: 'ordered' }); break;
      case 'soup': act('soup-finished', { soupStatus: 'finished' }); break;
      case 'spark': act('spark-collected', { artifacts: ['The First Spark'], journalEntries: [{ title: 'The First Spark', body: 'At Masaldani, a golden spark restored a hazy memory of someone special—and birds by a river.' }] }, () => this.controller.showMessage('The First Spark', 'Sammy opens her white handbag. The golden spark settles inside, glowing softly.'), true); break;
      case 'memory': this.controller.showMessage('A guiding memory', '“A cool breeze… a familiar feeling… and birds beside a river.”\n\nThe next clue points to the Bird Sanctuary near the Yamuna bank.', () => this.controller.advance('memory-complete')); break;
      case 'mission2': this.controller.showMessage('Mission 2 — The Peacock Feather', 'Sammy follows the riverside path as the sunset turns the Yamuna gold.', () => this.controller.advance('sanctuary', { missionId: 'mission-2' })); break;
      case 'birds': act('followed-birds'); break;
      case 'feather': act('feather-collected', { artifacts: [...s.artifacts, 'The Peacock Feather'], journalEntries: [...s.journalEntries, { title: 'The Peacock Feather', body: 'At the Yamuna bird sanctuary, a peacock feather recalled birds, sunset, and a cherished shared moment.' }] }, () => this.controller.showMessage('The Peacock Feather', 'The feather settles beside the First Spark. Sammy’s handbag glows with a new warmth.'), true); break;
      case 'sanctuary-memory': this.controller.showMessage('A clearer memory', '“I wasn’t alone. We watched the sunset together.”\n\nA feeling of laughter and comfort points her toward Pind Baluchi.', () => this.controller.advance('mission-2-complete')); break;
      case 'mission3': this.controller.showMessage('Mission 3 — The Heart of Flavor', 'Sammy follows the warmth of the memory to Pind Baluchi.', () => this.controller.advance('pind-arrival', { missionId: 'mission-3' })); break;
      case 'pindDoor': act('pind-table'); break;
      case 'chaas': act('chaas-finished', { soupStatus: 'finished' }); break;
      case 'photo': act('photo-collected', { artifacts: [...s.artifacts, 'The Heart of Flavor'], journalEntries: [...s.journalEntries, { title: 'The Heart of Flavor', body: 'At Pind Baluchi, a photograph brought back a playful meal and shared laughter.' }] }, () => this.controller.showMessage('A treasured photograph', 'Sammy slips the little photograph into her handbag. It glows next to the other memories.'), true); break;
      case 'pind-memory': this.controller.showMessage('A playful clue', '“I remember laughing so much… and rolling a ball down a shining lane.”\n\nThe next memory is waiting at the bowling alley.', () => this.controller.advance('mission-3-complete')); break;
      case 'mission4': this.controller.showMessage('Mission 4 — The Lucky Pin', 'Sammy follows the sound of laughter and falling pins to a bright bowling alley.', () => this.controller.advance('bowling-arrival', { missionId: 'mission-4', bowlingPins: 0 })); break;
      case 'bowlingDoor': act('bowling-roll-1'); break;
      case 'roll': this.controller.showMessage('Line up the roll', 'A white marker will sweep across the lane. Tap Interact again when it crosses the gold center to send the ball down the middle.', () => this.startBowlingAim()); break;
      case 'luckyPin': act('bowling-memory', { artifacts: [...s.artifacts, 'The Lucky Pin'], journalEntries: [...s.journalEntries, { title: 'The Lucky Pin', body: 'At the bowling alley, one glowing pin brought back laughter and a moonlit memory.' }] }, () => this.controller.showMessage('The Lucky Pin', 'The final pin shines as Sammy places it gently into her handbag.'), true); break;
      case 'bowling-memory': this.controller.showMessage('A moonlit clue', '“I know who I am looking for. I only need to remember where.”\n\nMoonlight guides her toward Machardutam Park.', () => this.controller.advance('mission-4-complete')); break;
      case 'mission5': this.controller.showMessage('Mission 5 — The Moon Shard', 'Sammy follows the moon to Machardutam Park, where the final memory is waiting.', () => this.controller.advance('park-arrival', { missionId: 'mission-5' })); break;
      case 'parkPath': act('mosquitoes-cleared'); break;
      case 'mosquitoes': this.shooMosquitoes(); break;
      case 'moon': act('moon-found', { artifacts: [...s.artifacts, 'The Moon Shard'], journalEntries: [...s.journalEntries, { title: 'The Moon Shard', body: 'Under the moon at Machardutam Park, Sammy remembered exactly whom she had been searching for.' }] }, () => this.controller.showMessage('The Moon Shard', 'Moonlight gathers softly in Sammy’s handbag. Every memory now shines together.'), true); break;
      case 'final-memory': this.controller.showMessage('The final clue', 'The moonlit trail leads onward—toward a quiet castle garden.', () => this.controller.advance('castle-garden')); break;
      case 'castle': this.stopMainGameSound(); this.controller.showMessage('Found you', 'Sammy recognizes him. He reaches out his hand, and she takes it.', () => this.controller.advance('adventure-complete')); break;
    }
  }
}

export const controller = new GameController();
(window as unknown as { controller: GameController }).controller = controller;
