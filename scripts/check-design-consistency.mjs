// Design consistency guard (fails build on violations) (approved system 2026-12-25):
// buttons/inputs rounded-md 44px, chips rounded-md, icon rounded-full 44px, cards rounded-lg, modals rounded-2xl.
// Fails on raw <button> without focus ring in public pages + all admin + components and off-tier radius. Fix: use Button component, or add focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 + min-h-[44px] sm:min-h-[36px]; radius tiers md/lg/2xl/full only.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const roots=['src/pages','src/sections','src/components','src/admin'];
let warnings=0;
function walk(dir){for(const e of readdirSync(dir)){const p=join(dir,e);if(statSync(p).isDirectory())walk(p);else if(p.endsWith('.tsx'))check(p);}}
function check(file){const s=readFileSync(file,'utf8');const lines=s.split('\n');
 lines.forEach((l,i)=>{if(l.trim().startsWith('//'))return;if(l.includes('<button')){const ctx=lines.slice(i,i+24).join('\n');
  if(!ctx.includes('focus-visible:ring')&&!ctx.includes('focus-visible:outline')&&!ctx.includes('actionClass(')&&!ctx.includes('className={cls}')&&!ctx.includes('segBtn(')&&!ctx.includes('deskIconBtn')&&!ctx.includes('helpBtn')&&!ctx.includes('outlineBtn')&&!ctx.includes('pillBtn(')&&!ctx.includes('ICON_BUTTON')&&!ctx.includes('className={primary')&&!ctx.includes('className={action')&&!ctx.includes('className={chip(')&&!ctx.includes('className={BTN_')&&!ctx.includes('className={smallBtn')&&!ctx.includes('className={primaryBtn')&&!ctx.includes('className={iconBtn')&&!ctx.includes('className={cls}')&&!ctx.includes('className={className}')&&!ctx.includes('className={style}')&&!ctx.includes('className={base')&&!ctx.includes('className={pillClass(')&&!ctx.includes('className={MIX_COLOR')&&!ctx.includes('${smallBtn}')&&!ctx.includes('${primaryBtn}')&&!l.includes('className="hidden"')){console.error(`[design] ERROR ${file}:${i+1} raw <button> without focus ring — fix: use Button component, or add 'focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 min-h-[44px] sm:min-h-[36px]'`);warnings++;}}
  const b=l.match(/\bbg-[a-z-]+-bg0\b/g);
  if(b){console.error(`[design] ERROR ${file}:${i+1} broken token class ${b.join(',')} (generates no CSS) — fix: use bg-success-fg / bg-danger-fg / bg-warning-fg for solid fills, or bg-*-bg for soft fills`);warnings++;}
  const m=l.match(/\brounded-(sm|xl|3xl)\b|\brounded(?=["\s])/g);
  if(m){console.error(`[design] ERROR ${file}:${i+1} off-tier radius ${m.join(',')} — fix: rounded-md buttons/inputs, rounded-lg cards, rounded-2xl modals, rounded-md chips, rounded-full icons`);warnings++;}});}
roots.forEach(walk);
if(warnings>0){console.error(`[design] consistency check FAILED: ${warnings} violation(s) — fix the lines above, then rebuild. System: buttons/inputs rounded-md 44px, chips rounded-md, icons rounded-full 44px, cards rounded-lg, modals rounded-2xl, focus ring on every button.`);process.exit(1);}
console.log('[design] consistency check passed: 0 violations');
