#!/usr/bin/env node
import { mkdir, rm, readdir, stat, copyFile } from 'node:fs/promises';
import path from 'node:path';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const directoriesToCopy = ['public', 'src', 'styles'];

const copyEntry = async (source, destination) => {
  const entryStat = await stat(source);
  if (entryStat.isDirectory()) {
    await mkdir(destination, { recursive: true });
    const children = await readdir(source);
    await Promise.all(
      children.map((name) => copyEntry(path.join(source, name), path.join(destination, name)))
    );
  } else {
    await copyFile(source, destination);
  }
};

const build = async () => {
  await rm(distDir, { recursive: true, force: true });
  await mkdir(distDir, { recursive: true });

  for (const directory of directoriesToCopy) {
    const source = path.join(rootDir, directory);
    try {
      await stat(source);
      await copyEntry(source, path.join(distDir, directory));
    } catch (error) {
      if (error.code === 'ENOENT') {
        console.warn(`Skipping missing directory: ${directory}`);
      } else {
        throw error;
      }
    }
  }

  console.log(`Build output written to ${distDir}`);
};

build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
