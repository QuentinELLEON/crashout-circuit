/** Habille la cabine et ses deux commentateurs selon l'ambiance de la séance. */
import type { ThemeId } from '../../server/protocol/theme.js';

type BoothLook = {
  room: string; deep: string; trim: string; light: string;
  bip: string; clac: string; stripe: string;
};

export const wardrobe: Record<ThemeId, BoothLook> = {
  neon: { room: '#262045', deep: '#0f1028', trim: '#9068f8', light: '#81f4ff', bip: '#3a3278', clac: '#281f53', stripe: '#67f5e1' },
  scrap: { room: '#42382f', deep: '#201b1a', trim: '#b67a4c', light: '#ffd29e', bip: '#8a583e', clac: '#505958', stripe: '#e8a660' },
  toy: { room: '#245e6a', deep: '#102d3a', trim: '#f78359', light: '#ffcf52', bip: '#e58a31', clac: '#35729a', stripe: '#fdf0be' },
  classic: { room: '#29483f', deep: '#111f24', trim: '#ed7060', light: '#ffddb1', bip: '#ac4246', clac: '#2c5361', stripe: '#fff3da' },
  mayhem: { room: '#4d3025', deep: '#251824', trim: '#e07060', light: '#ffc16b', bip: '#9e533d', clac: '#63485b', stripe: '#ffd282' },
  retro: { room: '#35417c', deep: '#161d48', trim: '#e26fac', light: '#ffe470', bip: '#194f9b', clac: '#a44775', stripe: '#71efd9' },
};
