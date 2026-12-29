import { createElement } from 'react';
import { PlanDrawing } from '../components/FloorPlan2D';
import { renderDetached } from './renderMarkup';
import type { GarageConfig } from './types';

const PNG_WIDTH = 1400;

/** Rzut 2D jako samodzielny plik SVG: z wymiarami i pismem zapisanym w środku. */
export function floorPlanToSvg(config: GarageConfig): string {
  return renderDetached(createElement(PlanDrawing, { config }), (container) => {
    const svg = container.querySelector('svg');
    if (!svg) return '';
    const { width, height } = svg.viewBox.baseVal;
    svg.setAttribute('width', String(PNG_WIDTH));
    svg.setAttribute('height', String(Math.round((PNG_WIDTH * height) / width)));
    svg.setAttribute('font-family', 'Arial, Helvetica, sans-serif');
    svg.setAttribute('font-size', svg.style.getPropertyValue('--plan-font').replace('px', ''));
    svg.removeAttribute('style');
    svg.removeAttribute('class');
    return new XMLSerializer().serializeToString(svg);
  });
}

/** Ten sam rzut jako PNG, bo wiele skrzynek blokuje załączniki SVG. Przy błędzie oddaje pusty tekst. */
export async function floorPlanToPng(svg: string): Promise<string> {
  if (!svg) return '';
  try {
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}
