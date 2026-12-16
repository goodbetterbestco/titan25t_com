import { copyFile, mkdir, readdir } from 'node:fs/promises';

await mkdir('dist', { recursive: true });
// Never include stray files or follow an output symlink into the checkout.
for (const entry of await readdir('dist', { withFileTypes: true })) {
  if (!entry.isFile() || !['index.html', '_headers', 'Fusion_Sheet_Metal.pdf'].includes(entry.name)) {
    throw new Error('Unexpected build output in dist/ — ' + entry.name);
  }
}
await copyFile('Titan25T_Part_Review.html', 'dist/index.html');
await copyFile('_headers', 'dist/_headers');
await copyFile('Fusion_Sheet_Metal.pdf', 'dist/Fusion_Sheet_Metal.pdf');
