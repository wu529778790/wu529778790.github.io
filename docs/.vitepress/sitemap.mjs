import fs from 'fs'
import path from 'path'
import { toCleanPath } from './url.mjs'

const docsDir = path.resolve(process.cwd(), 'docs')
const distDir = path.resolve(process.cwd(), 'docs/.vitepress/dist')

// 提取 frontmatter
function extractFrontmatter(content) {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---/)
  if (!match) return {}
  const lines = match[1].split('\n')
  const fm = {}
  for (const line of lines) {
    const m = line.match(/^(\w[\w-]*):\s*(.+)$/)
    if (m) fm[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
  }
  return fm
}

// 扫描所有文章
function scanPosts(dir) {
  const posts = []
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      posts.push(...scanPosts(fullPath))
    } else if (entry.name.endsWith('.md') && entry.name !== 'index.md') {
      const content = fs.readFileSync(fullPath, 'utf-8')
      const fm = extractFrontmatter(content)
      if (fm.password) continue // 受密码保护页不进 sitemap
      // 与页面 canonical 保持同一套 clean URL（无 .html，路径已百分号编码）
      const url = toCleanPath(fullPath.replace(docsDir, ''))
      posts.push({
        url,
        date: fm.date ? new Date(fm.date) : new Date(),
        title: fm.title || entry.name.replace('.md', ''),
      })
    }
  }
  return posts
}

// 转义 XML 特殊字符（部分旧文章文件名含 &，URL 必须转义否则 sitemap.xml 非法）
function escapeXml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export async function generateSitemap(siteUrl) {
  const posts = scanPosts(docsDir)
  posts.sort((a, b) => b.date.getTime() - a.date.getTime())

  const now = new Date().toISOString().split('T')[0]
  // 只输出合理范围内的日期：2000-01-01 之后且不晚于今天。
  // 个别旧文章 frontmatter 是脏数据（如 1962-04-16），GSC 会判「日期无效」导致整个 sitemap 报错，这类条目省略 lastmod（规范里该字段可选）
  const isValidDate = (d) => {
    const t = d instanceof Date ? d.getTime() : NaN
    return Number.isFinite(t) && t >= Date.UTC(2000, 0, 1) && d.getTime() <= Date.now() + 86400000
  }
  const urls = posts.map(p => {
    const loc = escapeXml(`${siteUrl}${p.url}`)
    const lastmod = isValidDate(p.date) ? `\n    <lastmod>${p.date.toISOString().split('T')[0]}</lastmod>` : ''
    return `  <url>
    <loc>${loc}</loc>${lastmod}
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>`
  }).join('\n')

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${siteUrl}/</loc>
    <lastmod>${now}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
${urls}
</urlset>
`

  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemap)
  console.log(`[sitemap] Generated ${posts.length + 1} URLs -> sitemap.xml`)
}
