import { copyFile, mkdir, readdir, unlink } from 'node:fs/promises';

await mkdir('dist', { recursive: true });
// Never include stray files or follow an output symlink into the checkout.
for (const entry of await readdir('dist', { withFileTypes: true })) {
  // Retire the prior build's generated guide on existing checkouts.
  if (entry.isFile() && entry.name === 'Fusion_Sheet_Metal.pdf') {
    await unlink('dist/Fusion_Sheet_Metal.pdf');
    continue;
  }
  if (!entry.isFile() || !['index.html', '_headers'].includes(entry.name)) {
    throw new Error('Unexpected build output in dist/ — ' + entry.name);
  }
}
await copyFile('Titan25T_Part_Review.html', 'dist/index.html');
await copyFile('_headers', 'dist/_headers');
