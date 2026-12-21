// 站内规范 URL 生成：与 VitePress cleanUrls 保持一致（无 .html 后缀），路径逐段百分号编码
// 供 config.mts(transformHead)、sitemap.mjs、rss.mjs、scripts/generate-posts.mjs 共用，避免各写一套

export const SITE_URL = 'https://blog.shenzjd.com'

/**
 * 把相对 docs 的 md 路径转成站点绝对路径（clean URL 形式）
 * 例：'09.AI/10.Agent/24.Agentic RAG.md' -> '/09.AI/10.Agent/24.Agentic%20RAG'
 *     'index.md' -> '/'
 */
export function toCleanPath(relativePath) {
  let p = String(relativePath).replace(/\\/g, '/').replace(/^\/+/, '')
  if (p === 'index.md' || p === 'index' || p === '') return '/'
  p = p.replace(/\.md$/, '')
  if (p === 'index') return '/'
  if (p.endsWith('/index')) p = p.slice(0, -'index'.length)
  const encoded = p.split('/').map((seg) => encodeURIComponent(seg)).join('/')
  return '/' + encoded
}

/** 拼出带域名的绝对规范 URL */
export function toAbsoluteUrl(relativePath, siteUrl = SITE_URL) {
  return `${siteUrl}${toCleanPath(relativePath)}`
}
