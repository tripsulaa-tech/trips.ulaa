import sharp from 'sharp';
import { mkdir, copyFile, readFile, writeFile, access } from 'node:fs/promises';

await mkdir('logo-backup', { recursive: true });

for (const name of ['ULAA-logo-Header.png', 'ULAA-logo-Header-Biege.png', 'ULAA-logo-Footer.png']) {
  const backup = `logo-backup/${name}`;
  await access(backup).catch(() => copyFile(`public/${name}`, backup));
  const input = await readFile(backup);
  const output = await sharp(input)
    .resize({ width: 600, withoutEnlargement: true })
    .png({ palette: true, quality: 90, compressionLevel: 9 })
    .toBuffer();
  if (output.length < input.length) await writeFile(`public/${name}`, output);
  console.log(name, Math.round(input.length / 1024), 'KB ->', Math.round(Math.min(output.length, input.length) / 1024), 'KB');
}