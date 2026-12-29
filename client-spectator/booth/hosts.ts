/** Dessine Bip, Clac et leurs accessoires articulés dans la cabine. */
import type { ThemeId } from '../../server/protocol/theme.js';
import type { VoiceRole } from '../commentary/commentaryLines.js';
import type { Pose } from './acting.js';
import { oval, panel, poly } from './ink.js';
import { wardrobe } from './wardrobe.js';

type Ctx = CanvasRenderingContext2D;

export function paintHost(ctx: Ctx, role: VoiceRole, theme: ThemeId, pose: Pose): void {
  const bip = role === 'direct';
  const accent = bip ? '#fbb48a' : '#9fe9ed';
  ctx.save();
  ctx.translate(bip ? 298 : 662, 411 - pose.hop);
  ctx.rotate(pose.angle);
  paintUniform(ctx, bip, theme);
  paintHead(ctx, bip, accent);
  paintEyes(ctx, bip, pose);
  paintMouth(ctx, pose);
  paintHeadgear(ctx, bip, theme, accent);
  paintProps(ctx, bip, pose, accent);
  ctx.restore();
}

function paintUniform(ctx: Ctx, bip: boolean, theme: ThemeId): void {
  const look = wardrobe[theme], suit = bip ? look.bip : look.clac;
  panel(ctx, -97, -141, 194, 147, bip ? 51 : 31, suit, '#131b27');
  poly(ctx, [[-63, -118], [-15, -83], [-28, -65], [-75, -97]], look.stripe);
  poly(ctx, [[63, -118], [15, -83], [28, -65], [75, -97]], look.stripe);
  panel(ctx, -3, -96, 6, 90, 2, '#0c141b98');
  panel(ctx, 32, -55, 33, 22, theme === 'retro' ? 1 : 6, '#182332', look.stripe);
  ctx.fillStyle = look.light; ctx.fillRect(40, -48, 16, 3); ctx.fillRect(40, -42, 10, 3);
  if (theme === 'scrap' || theme === 'mayhem') {
    panel(ctx, -68, -49, 39, 27, 4, '#322b32', look.trim);
    for (let x = -62; x < -31; x += 8) panel(ctx, x, -42, 4, 3, 1, look.light);
  } else {
    panel(ctx, -80, -65, 17, 47, 5, look.stripe);
    panel(ctx, 63, -65, 17, 47, 5, look.stripe);
  }
}

function paintHead(ctx: Ctx, bip: boolean, accent: string): void {
  const shell = bip ? '#e5c4a4' : '#9cbbc5', shadow = bip ? '#966e5d' : '#587580';
  const radius = bip ? 61 : 34, width = bip ? 223 : 204;
  panel(ctx, -width / 2 + 5, -285, width, 170, radius, shadow, '#17202b');
  panel(ctx, -width / 2, -298, width, 174, radius, shell, '#16212b');
  panel(ctx, -width / 2 + 14, -274, width - 28, 121, bip ? 41 : 23, '#232d3b', '#111a23');
  oval(ctx, -80, -181, 13, 7, accent + '9c'); oval(ctx, 80, -181, 13, 7, accent + '9c');
  const ear = bip ? -1 : 1;
  panel(ctx, ear * width / 2 - 13, -243, 26, 51, 11, shadow, '#19222e');
  panel(ctx, ear * width / 2 - 7, -233, 14, 30, 6, accent);
}

function paintEyes(ctx: Ctx, bip: boolean, pose: Pose): void {
  const raised = pose.mood === 'wow' ? 9 : pose.mood === 'grin' ? 4 : 0;
  const squint = pose.mood === 'focus' ? .72 : 1;
  for (const x of [-43, 43]) {
    const height = Math.max(2, (bip ? 25 : 21) * pose.blink * squint);
    oval(ctx, x, -225 - raised * .3, bip ? 24 : 22, height, '#f4f6e8');
    if (pose.blink > .25) {
      oval(ctx, x + pose.gaze * 11, -224 - raised * .3, bip ? 10 : 9, Math.min(height - 1, 13), '#152232');
      oval(ctx, x - 3 + pose.gaze * 11, -229 - raised * .3, 3, Math.min(height - 1, 4), '#a2f5ee');
    }
    ctx.save(); ctx.translate(x, -253 - raised);
    ctx.rotate(pose.mood === 'focus' ? Math.sign(x) * -.23 : Math.sign(x) * .1);
    panel(ctx, -20, -4, 40, 8, 4, '#acbabe');
    ctx.restore();
  }
  if (!bip) {
    panel(ctx, -69, -241, 53, 37, 10, '#72bdcf28', '#92b0bc');
    panel(ctx, 16, -241, 53, 37, 10, '#72bdcf28', '#92b0bc');
    panel(ctx, -16, -227, 32, 4, 2, '#92b0bc');
  }
}

function paintMouth(ctx: Ctx, pose: Pose): void {
  const { open, round } = pose.mouth;
  const surprise = pose.mood === 'wow' && open < .12;
  const smile = pose.mood === 'grin' || pose.mood === 'relief';
  const height = Math.max(surprise ? 7 : smile ? 7 : 3, open * 23);
  const width = surprise ? 10 : round ? 15 : smile ? 38 : 28;
  oval(ctx, 0, -180, width + 3, height + 3, '#d78a73');
  oval(ctx, 0, -181, width, height, '#0d131e');
  if (open > .3 || smile) panel(ctx, -width * .67, -181 - height * .8, width * 1.34, Math.max(2, height * .38), 3, '#f9ebd9');
  if (height > 10) oval(ctx, 0, -180 + height * .55, width * .51, height * .25, '#e58d89');
}

function paintHeadgear(ctx: Ctx, bip: boolean, theme: ThemeId, accent: string): void {
  const look = wardrobe[theme];
  const cap = bip ? -9 : 11;
  switch (theme) {
    case 'scrap':
      panel(ctx, -74, -296, 148, 29, 8, '#5c4a45', '#302925');
      for (const x of [-42, 35]) { oval(ctx, x, -285, 23, 18, '#b28159'); oval(ctx, x, -285, 15, 11, '#252f3a'); }
      break;
    case 'toy':
      panel(ctx, -72, -314, 144, 37, 10, bip ? '#df8755' : '#218a9f', '#263748');
      for (const x of [-51, -13, 25]) panel(ctx, x, -325, 25, 16, 5, look.light);
      break;
    case 'mayhem':
      panel(ctx, -99, -297, 198, 31, 12, look.trim, '#382535');
      poly(ctx, [[73, -291], [131, -301], [103, -274], [133, -252], [79, -267]], look.stripe);
      break;
    case 'retro':
      panel(ctx, -90, -306, 179, 32, 2, bip ? '#304ed1' : '#d566bd', '#2a2542');
      panel(ctx, -55, -281, 145, 12, 2, look.stripe);
      break;
    case 'neon':
      panel(ctx, -91, -300, 182, 29, 9, look.deep, look.trim);
      for (let i = 0; i < 7; i++) panel(ctx, -67 + i * 22, -290, 10, 8, 2, i % 2 ? accent : look.stripe);
      break;
    case 'classic':
      panel(ctx, cap - 73, -309, 146, 41, 18, bip ? look.bip : look.clac, '#172831');
      panel(ctx, cap - 8, -278, 112, 13, 5, look.stripe);
      panel(ctx, cap - 22, -302, 43, 14, 4, look.stripe);
  }
}

/** Un micro trop grand pour Bip et la fiche de course que Clac serre en cas de surprise. */
function paintProps(ctx: Ctx, bip: boolean, pose: Pose, accent: string): void {
  if (bip) {
    ctx.save(); ctx.translate(-99, -49 - (pose.mood === 'grin' ? 18 : 0)); ctx.rotate(-.43);
    panel(ctx, -9, -64, 18, 83, 7, '#172331', '#818990');
    panel(ctx, -24, -98, 48, 53, 18, '#243848', accent);
    for (let y = -82; y < -52; y += 9) panel(ctx, -15, y, 30, 3, 1, '#a3aeb6');
    oval(ctx, 1, -8, 22, 16, '#e5c4a4'); ctx.restore();
    return;
  }
  const lifted = pose.mood === 'wow' ? 24 : 0;
  ctx.save(); ctx.translate(50, -42 - lifted); ctx.rotate(.17);
  panel(ctx, -38, -38, 76, 80, 10, '#263744', '#21303b');
  panel(ctx, -30, -30, 60, 59, 5, '#dce4d2');
  panel(ctx, -16, -42, 32, 14, 4, '#8e9ca0');
  for (const [y, w] of [[-12, 35], [0, 27], [12, 39]]) panel(ctx, -19, y, w, 4, 2, '#70828f');
  oval(ctx, 34, 24, 17, 15, '#9cbbc5'); ctx.restore();
}
