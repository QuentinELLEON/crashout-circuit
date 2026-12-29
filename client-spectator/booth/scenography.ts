/** Décor de cabine mis en cache et table de présentation au premier plan. */
import type { ThemeId } from '../../server/protocol/theme.js';
import { oval, panel, poly } from './ink.js';
import { wardrobe } from './wardrobe.js';

type Ctx = CanvasRenderingContext2D;
export const STUDIO_W = 960, STUDIO_H = 540;

export function paintRoom(ctx: Ctx, theme: ThemeId): void {
  const look = wardrobe[theme];
  const background = ctx.createLinearGradient(0, 0, 0, STUDIO_H);
  background.addColorStop(0, look.deep); background.addColorStop(.64, look.room); background.addColorStop(1, look.deep);
  ctx.fillStyle = background; ctx.fillRect(0, 0, STUDIO_W, STUDIO_H);
  panel(ctx, 48, 39, 864, 340, 36, '#101720', '#ffffff29');
  panel(ctx, 61, 52, 838, 317, 24, look.deep);
  const light = ctx.createRadialGradient(479, 134, 12, 479, 170, 375);
  light.addColorStop(0, look.trim + 'a4'); light.addColorStop(1, look.trim + '02');
  ctx.fillStyle = light; ctx.fillRect(61, 52, 838, 317);
  drawThemeWindow(ctx, theme);
  for (const x of [38, 921]) {
    ctx.fillStyle = look.light + '42'; ctx.fillRect(x, 76, 3, 268);
    for (let y = 100; y < 344; y += 36) panel(ctx, x - 5, y, 13, 11, 3, look.deep, look.trim);
  }
  for (const [x, y] of [[74, 77], [884, 77], [74, 348], [884, 348]]) {
    oval(ctx, x, y, 4, 4, look.light);
  }
  panel(ctx, 387, 25, 186, 36, 12, '#101923', look.trim);
  oval(ctx, 408, 43, 4, 4, '#ff726d');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '800 15px system-ui';
  ctx.fillStyle = '#ffffff'; ctx.fillText('CABINE DE COURSE', 486, 43);
}

function drawThemeWindow(ctx: Ctx, theme: ThemeId): void {
  const look = wardrobe[theme];
  switch (theme) {
    case 'scrap':
      for (const x of [108, 806]) {
        panel(ctx, x, 93, 44, 271, 17, '#665444', look.trim);
        for (const y of [114, 198, 294]) panel(ctx, x - 8, y, 60, 16, 5, '#a17a5b');
      }
      break;
    case 'toy':
      for (const [x, y, color] of [[90, 256, '#dc6952'], [783, 242, '#edac4b'], [104, 173, '#498d9c']] as const) {
        panel(ctx, x, y, 75, 58, 8, color);
        for (const dx of [17, 47]) panel(ctx, x + dx, y - 10, 14, 14, 4, color);
      }
      break;
    case 'classic':
      for (let x = 70; x < 874; x += 22) {
        ctx.fillStyle = ((x - 70) / 22) % 2 ? '#f5eadb54' : '#09141aa0'; ctx.fillRect(x, 318, 22, 22);
        ctx.fillStyle = ((x - 70) / 22) % 2 ? '#09141aa0' : '#f5eadb54'; ctx.fillRect(x, 340, 22, 22);
      }
      break;
    case 'mayhem':
      for (let x = 94; x < 855; x += 53) {
        const y = 85 + Math.sin((x - 92) / 758 * Math.PI) * 58;
        poly(ctx, [[x, y], [x + 38, y + 6], [x + 18, y + 43]], x % 2 ? '#e79d52a0' : '#d56569a0');
      }
      break;
    case 'retro':
      for (let i = 0; i < 13; i++) {
        ctx.fillStyle = i % 2 ? '#ee93be35' : '#38e7e833';
        ctx.fillRect(69 + i * 64, 130 + (i % 3) * 12, 55, 215 - (i % 3) * 12);
      }
      break;
    case 'neon':
      ctx.strokeStyle = look.light + '42'; ctx.lineWidth = 3;
      for (let x = 106; x < 899; x += 91) {
        ctx.beginPath(); ctx.moveTo(x, 98); ctx.lineTo(x + 24, 315); ctx.lineTo(480, 351); ctx.stroke();
      }
  }
}

export function paintDesk(ctx: Ctx, theme: ThemeId, speaker?: 'direct' | 'analyse'): void {
  const look = wardrobe[theme];
  panel(ctx, 74, 393, 812, 138, 30, '#071118', look.trim);
  panel(ctx, 82, 398, 796, 23, 10, look.room);
  panel(ctx, 90, 423, 780, 3, 1, look.light + 'b0');
  drawDeskLabel(ctx, 298, 'BIP', 'DIRECT', speaker === 'direct', look.light);
  drawDeskLabel(ctx, 662, 'CLAC', 'ANALYSE', speaker === 'analyse', '#f8ae82');
  for (const x of [130, 829]) for (let i = 0; i < 3; i++) panel(ctx, x + i * 11, 455, 6, 39, 2, '#d7e5ef37');
}

function drawDeskLabel(ctx: Ctx, x: number, name: string, role: string, active: boolean, color: string): void {
  panel(ctx, x - 103, 440, 206, 58, 13, active ? '#243b43' : '#15202b', active ? color : '#586775');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.font = '900 29px system-ui'; ctx.fillText(name, x, 460);
  ctx.fillStyle = '#e0edee'; ctx.font = '750 12px system-ui'; ctx.fillText(role, x, 485);
  if (active) oval(ctx, x + 80, 454, 4, 4, color);
}
