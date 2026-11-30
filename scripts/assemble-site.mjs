// Puts the public site together for GitHub Pages: the KompassMe app at /, and the same app as
// one file to download for computers without internet. The design prototype and the Lern-Studio
// are not part of the public site (change log 9).
import { cpSync, rmSync } from 'node:fs';
rmSync('site', { recursive: true, force: true });
cpSync('apps/reader/dist', 'site', { recursive: true });
cpSync('apps/reader/dist-single/kompassme.html', 'site/kompassme-offline.html');
console.log('site assembled');
