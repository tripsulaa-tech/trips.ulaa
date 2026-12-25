// Warn-only design consistency guard (approved system 2026-12-25):
// buttons/inputs rounded-md 44px, chips/icon rounded-full 44px, cards rounded-lg, modals rounded-2xl.
// Warns on raw <button> without focus ring in public pages + all admin (Batches A/B/C) + components and off-tier radius. Never fails build yet.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const roots=['src/pages','src/sections','src/components','src/admin'];
let warnings=0;
function walk(dir){for(const e of readdirSync(dir)){const p=join(dir,e);if(statSync(p).isDirectory())walk(p);else if(p.endsWith('.tsx'))check(p);}}
function check(file){const s=readFileSync(file,'utf8');const lines=s.split('\n');
 lines.forEach((l,i)=>{if(l.trim().startsWith('//'))return;if(l.includes('<button')){const ctx=lines.slice(i,i+24).join('\n');
  if(!ctx.includes('focus-visible:ring')&&!ctx.includes('focus-visible:outline')&&!ctx.includes('actionClass(')&&!ctx.includes('className={cls}')&&!ctx.includes('segBtn(')&&!ctx.includes('deskIconBtn')&&!ctx.includes('helpBtn')&&!ctx.includes('outlineBtn')&&!ctx.includes('pillBtn(')&&!ctx.includes('ICON_BUTTON')&&!ctx.includes('className={primary')&&!ctx.includes('className={action')&&!ctx.includes('className={chip(')&&!ctx.includes('className={BTN_')&&!ctx.includes('className={smallBtn')&&!ctx.includes('className={primaryBtn')&&!ctx.includes('className={iconBtn')&&!ctx.includes('className={cls}')&&!ctx.includes('className={className}')&&!ctx.includes('className={style}')&&!ctx.includes('className={base')&&!ctx.includes('className={pillClass(')&&!ctx.includes('className={MIX_COLOR')&&!ctx.includes('${smallBtn}')&&!ctx.includes('${primaryBtn}')&&!l.includes('className="hidden"')){console.warn(`[design] ${file}:${i+1} raw <button> without focus ring — use Button component or add focus-visible ring + 44px target`);warnings++;}}
  const m=l.match(/\brounded-(sm|xl|3xl)\b|\brounded(?=["\s])/g);
  if(m){console.warn(`[design] ${file}:${i+1} off-tier radius ${m.join(',')} — tiers: md buttons/inputs, lg cards, 2xl modals, full chips/icons`);warnings++;}});}
roots.forEach(walk);
console.log(`[design] consistency check: ${warnings} warning(s)`);
