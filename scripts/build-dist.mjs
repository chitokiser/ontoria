import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

// 오직 공개 웹 서비스에 필요한 파일/폴더만 배포 (supabase/, netlify/, docs/, contracts/.env 등 원천 차단)
const PUBLIC_ROOT_FILES = [
  "index.html",
  "games.html",
  "mypage.html",
  "tournaments.html",
  "admin.html",
  "offline.html",
  "mmo.html",
  "shop.html",
  "myworld.html",
  "gold-trader.html",
  "googled28314da59a433c9.html",
  "sw.js",
  "manifest.webmanifest",
  "robots.txt",
  "sitemap.xml",
  "e70bf52cdc214c768c9ba8898cb33a1a.txt"
];

const PUBLIC_DIRS = [
  "assets",
  "games",
  "logo",
  "billiards-game"
];

const IGNORE_NAMES = new Set([
  ".DS_Store",
  "Thumbs.db",
  "desktop.ini"
]);

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (IGNORE_NAMES.has(entry) || entry.endsWith(".tmp")) continue;
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function collectFiles(dir, predicate, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      collectFiles(full, predicate, out);
    } else if (predicate(full)) {
      out.push(full);
    }
  }
  return out;
}

async function main() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  for (const file of PUBLIC_ROOT_FILES) {
    const src = path.join(ROOT, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(DIST, file));
    }
  }

  for (const dir of PUBLIC_DIRS) {
    copyRecursive(path.join(ROOT, dir), path.join(DIST, dir));
  }

  let esbuild = null;
  try {
    esbuild = await import("esbuild");
  } catch {
    console.warn("[build-dist] esbuild not installed — skipping JS minification.");
  }

  if (!esbuild) {
    console.log("[build-dist] Copied public assets to dist/ (without minification).");
    return;
  }

  let jsCount = 0;
  let htmlScriptCount = 0;
  let bytesBefore = 0;
  let bytesAfter = 0;

  // 1) assets/js 및 games 내 .js 파일 압축·식별자 난독화 (ES module export 보존)
  const jsFiles = [
    ...collectFiles(path.join(DIST, "assets", "js"), (f) => f.endsWith(".js") && !f.endsWith(".min.js")),
    ...collectFiles(path.join(DIST, "games"), (f) => f.endsWith(".js") && !f.endsWith(".min.js"))
  ];

  for (const file of jsFiles) {
    const raw = fs.readFileSync(file, "utf8");
    try {
      const result = await esbuild.transform(raw, {
        loader: "js",
        minify: true,
        target: "es2020",
        legalComments: "none"
      });
      fs.writeFileSync(file, result.code, "utf8");
      bytesBefore += Buffer.byteLength(raw, "utf8");
      bytesAfter += Buffer.byteLength(result.code, "utf8");
      jsCount += 1;
    } catch (err) {
      console.warn(`[build-dist] Skip JS minify (${path.relative(DIST, file)}):`, err.message);
    }
  }

  // 2) games/*.html 내부 인라인 <script> 압축·식별자 난독화
  const gameHtmlFiles = collectFiles(path.join(DIST, "games"), (f) => f.endsWith(".html"));
  const scriptTagRe = /(<script\b([^>]*)>)([\s\S]*?)(<\/script>)/gi;

  for (const htmlFile of gameHtmlFiles) {
    const html = fs.readFileSync(htmlFile, "utf8");
    const parts = [];
    let lastIndex = 0;
    let match;

    while ((match = scriptTagRe.exec(html)) !== null) {
      parts.push(html.slice(lastIndex, match.index));
      const [full, openTag, attrs, body, closeTag] = match;
      const isExternal = /\bsrc\s*=/i.test(attrs);
      const isNonJsType = /\btype\s*=\s*["'](?!text\/javascript|application\/javascript|module)[^"']+["']/i.test(attrs);

      if (isExternal || isNonJsType || !body.trim()) {
        parts.push(full);
      } else {
        try {
          const result = await esbuild.transform(body, {
            loader: "js",
            minify: true,
            target: "es2020",
            legalComments: "none"
          });
          bytesBefore += Buffer.byteLength(body, "utf8");
          bytesAfter += Buffer.byteLength(result.code, "utf8");
          htmlScriptCount += 1;
          parts.push(`${openTag}${result.code}${closeTag}`);
        } catch (err) {
          console.warn(`[build-dist] Skip inline script (${path.relative(DIST, htmlFile)}):`, err.message);
          parts.push(full);
        }
      }
      lastIndex = match.index + full.length;
    }

    parts.push(html.slice(lastIndex));
    fs.writeFileSync(htmlFile, parts.join(""), "utf8");
  }

  const savedPct = bytesBefore > 0 ? (((bytesBefore - bytesAfter) / bytesBefore) * 100).toFixed(1) : "0.0";
  console.log(
    `[build-dist] Done: ${jsCount} JS files + ${htmlScriptCount} game inline scripts minified ` +
    `(${(bytesBefore / 1024).toFixed(1)} KB -> ${(bytesAfter / 1024).toFixed(1)} KB, -${savedPct}%).`
  );
}

main().catch((err) => {
  console.error("[build-dist] Failed:", err);
  process.exit(1);
});
