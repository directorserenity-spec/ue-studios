import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, readFileSync, readdirSync, writeFileSync, lstatSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, relative, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = resolve(root, 'dist');
const releases = join(root, 'releases');
const archive = join(releases, 'ue-studios-siteground.zip');
const digest = data => createHash('sha256').update(data).digest('hex');
const env = { ...process.env, UE_PUBLIC_LAUNCH:'true', UE_PUBLIC_ORIGIN:'https://uestudios.com.cy' };
assert.notEqual(env.VERCEL_ENV,'preview','Refusing to release from a preview');
mkdirSync(releases, {recursive:true});
for (const path of [archive,archive+'.sha256',out]) rmSync(path,{recursive:true,force:true});
for (const file of ['build.mjs','scripts/check.mjs']) {
  execFileSync(process.execPath,[file],{cwd:root,env,stdio:'inherit'});
}
function collect(dir) {
  const paths = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir,name);
    const stat = lstatSync(path);
    assert(!stat.isSymbolicLink() && !name.startsWith('.'), 'Unexpected file '+name);
    if (stat.isDirectory()) paths.push(...collect(path));
    else {
      const file = relative(out,path).replaceAll('\\','/');
      assert(stat.isFile() && /^(?:([a-z0-9-]+\/)*index\.html|assets\/[a-z0-9.-]+\.(?:webp|svg|js|css|json)|favicon\.(?:ico|png)|apple-touch-icon\.png|booking\.php|sitemap\.xml|robots\.txt)$/.test(file),file);
      paths.push(file);
    }
  }
  return paths;
}
const files = collect(out).sort();
assert(files.includes('booking.php') && files.includes('index.html') && files.includes('sitemap.xml') && files.includes('robots.txt'));
assert.equal(files.filter(f=>f.endsWith('.html')).length,39);
execFileSync('zip',['-q','-X','-9',archive,...files],{cwd:out});
execFileSync('unzip',['-tq',archive],{stdio:'inherit'});
const zipHash = digest(readFileSync(archive));
writeFileSync(archive+'.sha256',zipHash+'  ue-studios-siteground.zip\n');
console.log(files.length+' public files. SHA-256 '+zipHash);
