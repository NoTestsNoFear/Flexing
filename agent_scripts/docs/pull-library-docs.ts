import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

type LibraryConfig = {
  description: string;
  docsUrl: string;
  pageUrlPrefix: string;
  sitemapUrl: string;
  siteOrigin: string;
};

const libraryConfigs: Record<string, LibraryConfig> = {
  'ai-sdk': {
    description: 'Vercel AI SDK documentation',
    docsUrl: 'https://ai-sdk.dev/docs/introduction',
    pageUrlPrefix: '/docs',
    sitemapUrl: 'https://ai-sdk.dev/sitemap.xml',
    siteOrigin: 'https://ai-sdk.dev',
  },
  openrouter: {
    description: 'OpenRouter documentation',
    docsUrl: 'https://openrouter.ai/docs/quickstart',
    pageUrlPrefix: '/docs',
    sitemapUrl: 'https://openrouter.ai/sitemap.xml',
    siteOrigin: 'https://openrouter.ai',
  },
};

const usage = [
  'Usage: npm run docs:pull -- <library>',
  '',
  'Available libraries:',
  ...Object.entries(libraryConfigs).map(
    ([libraryName, config]) => `- ${libraryName}: ${config.description}`,
  ),
].join('\n');

const requestedLibrary = process.argv[2];

if (!requestedLibrary || !(requestedLibrary in libraryConfigs)) {
  console.error(usage);
  process.exit(1);
}

const config = libraryConfigs[requestedLibrary];
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '../..');
const docsRoot = path.join(repoRoot, '.agent-docs');
const libraryRoot = path.join(docsRoot, requestedLibrary);

try {
  mkdirSync(docsRoot, { recursive: true });

  const sitemapXml = runCommand(
    'curl',
    ['-L', '--silent', '--show-error', '--fail', '--compressed', config.sitemapUrl],
    repoRoot,
    true,
  );
  const pageUrls = extractUrlsFromSitemap(sitemapXml).filter((pageUrl) =>
    pageUrl.startsWith(`${config.siteOrigin}${config.pageUrlPrefix}`),
  );

  rmSync(libraryRoot, { force: true, recursive: true });
  mkdirSync(libraryRoot, { recursive: true });

  for (const pageUrl of pageUrls) {
    const pathname = new URL(pageUrl).pathname;
    const markdownUrl = `${pageUrl}.md`;
    const destinationPath = path.join(
      libraryRoot,
      'pages',
      `${pathname.replace(/^\/+/, '')}.md`,
    );
    const markdown = runCommand(
      'curl',
      ['-L', '--silent', '--show-error', '--fail', '--compressed', markdownUrl],
      repoRoot,
      true,
    );

    mkdirSync(path.dirname(destinationPath), { recursive: true });
    writeFileSync(destinationPath, markdown);
  }

  console.log(`Pulled ${requestedLibrary} docs into ${path.relative(repoRoot, libraryRoot)}`);
  console.log(`Cached ${pageUrls.length} markdown pages from ${config.siteOrigin}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

function runCommand(
  command: string,
  args: string[],
  cwd: string,
  captureStdout = false,
): string {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    stdio: captureStdout ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  });

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(
      `Command failed: ${command} ${args.join(' ')}${
        result.stderr ? `\n${result.stderr}` : ''
      }`,
    );
  }

  return captureStdout ? result.stdout : '';
}

function extractUrlsFromSitemap(sitemapXml: string): string[] {
  return Array.from(sitemapXml.matchAll(/<loc>(.*?)<\/loc>/g), (match) => match[1]);
}
