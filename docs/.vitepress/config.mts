import { defineConfig } from 'vitepress'
import { generateSidebar, generateNav } from './sidebar.mjs'
import { generateSitemap } from './sitemap.mjs'
import { generateRssFeed } from './rss.mjs'
import { toAbsoluteUrl } from './url.mjs'
import fs from 'node:fs'
import path from 'node:path'

// 自动生成顶部导航和侧边栏
const autoNav = generateNav()
const autoSidebar = generateSidebar()

// 站点基础信息
const SITE_URL = 'https://blog.shenzjd.com'
const SITE_TITLE = '神族九帝'
const SITE_DESC = '前端技术博客 - 面试题、学习笔记、AI探索'

// 从正文首段提取摘要，作为 OG/Twitter 描述的兜底（缺 description 字段时）
function extractExcerpt(relativePath: string): string {
  try {
    const fp = path.resolve(process.cwd(), 'docs', relativePath)
    const raw = fs.readFileSync(fp, 'utf-8')
    const m = raw.match(/^---\s*\n[\s\S]*?\n---\n?/)
    const body = m ? raw.slice(m[0].length) : raw
    let inCode = false
    for (const line of body.split('\n')) {
      const t = line.trim()
      if (t.startsWith('```')) { inCode = !inCode; continue }
      if (inCode) continue
      if (!t || t.startsWith('#') || t.startsWith('![') || t.startsWith('<') || /^>\s?/.test(t)) continue
      if (/^[-*+]\s/.test(t) || /^\d+\.\s/.test(t) || /^>{3,}$/.test(t)) continue
      if (/^[-*_]{3,}$/.test(t)) continue
      if (/^\|/.test(t)) continue
      if (t.startsWith(':::') || t.startsWith('{%')) continue
      const desc = t
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/<[^>]+>/g, '')
        .replace(/https?:\/\/\S+/g, '')
        .replace(/[*_`]/g, '')
        .trim()
      if (desc.length < 6) continue
      return desc.length > 120 ? desc.slice(0, 120) + '…' : desc
    }
  } catch {
    /* ignore */
  }
  return ''
}

export default defineConfig({
  title: SITE_TITLE,
  description: SITE_DESC,
  lang: 'zh-CN',
  lastUpdated: true,
  cleanUrls: true,
  ignoreDeadLinks: true,

  // 构建后生成 sitemap 和 RSS
  buildEnd: async () => {
    await generateSitemap(SITE_URL)
    await generateRssFeed(SITE_URL, SITE_TITLE, SITE_DESC)
  },

  markdown: {
    html: false,
  },

  vite: {
    build: {
      chunkSizeWarningLimit: 2000,
    },
  },

  head: [
    ['link', { rel: 'icon', href: 'https://cdn.jsdmirror.com/gh/wu529778790/img.shenzjd.com@master/blog/imgx-20260701-180125-c1ub.webp' }],
    ['link', { rel: 'manifest', href: '/manifest.webmanifest' }],
    ['link', { rel: 'apple-touch-icon', href: 'https://cdn.jsdmirror.com/gh/wu529778790/img.shenzjd.com@master/blog/imgx-20260701-180125-c1ub.webp' }],
    ['meta', { name: 'theme-color', content: '#2563EB' }],
    ['meta', { name: 'mobile-web-app-capable', content: 'yes' }],
    ['meta', { name: 'apple-mobile-web-app-capable', content: 'yes' }],
    ['meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'default' }],
    ['meta', { name: 'author', content: '神族九帝' }],
    ['meta', { name: 'keywords', content: '前端,面试题,JavaScript,Vue,React,TypeScript,AI' }],
    // Open Graph 基础标签
    ['meta', { property: 'og:site_name', content: SITE_TITLE }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:locale', content: 'zh_CN' }],
    // og:url 由 transformHead 按页面生成（统一的 clean URL），此处不再给全站默认值
    // Twitter Card
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'twitter:site', content: '@shenzujiudi' }],
    // RSS 自动发现
    ['link', { rel: 'alternate', type: 'application/rss+xml', title: `${SITE_TITLE} RSS`, href: '/feed.xml' }],
    // 自建 Umami 统计（analytics.shenzjd.com）
    ['script', { defer: '', src: 'https://analytics.shenzjd.com/script.js', 'data-website-id': 'abc84c84-3317-4d52-b1ac-3d02248e3108', 'data-domains': 'blog.shenzjd.com' }],
  ],

  // 动态生成每页的 canonical / OG 标签
  // 规范地址统一用 clean URL（无 .html、无未编码空格中文），与 sitemap / RSS / 站内文章链接保持同一套
  transformHead({ pageData }) {
    const head: Record<string, string>[] = []
    const url = toAbsoluteUrl(pageData.relativePath, SITE_URL)
    const title = pageData.frontmatter?.title || pageData.title || SITE_TITLE
    const description = pageData.frontmatter?.description || pageData.description || extractExcerpt(pageData.relativePath) || SITE_DESC
    const isLocked = Boolean(pageData.frontmatter?.password)

    // 密码保护页：不让搜索引擎收录（正文预览仍可见，防君子不防君子破解，但没必要进索引）
    if (isLocked) {
      head.push(['meta', { name: 'robots', content: 'noindex, follow' }])
    } else {
      head.push(['link', { rel: 'canonical', href: url }])
    }

    head.push(['meta', { property: 'og:title', content: title }])
    head.push(['meta', { property: 'og:description', content: description }])
    head.push(['meta', { property: 'og:url', content: url }])
    head.push(['meta', { name: 'twitter:title', content: title }])
    head.push(['meta', { name: 'twitter:description', content: description }])
    head.push(['meta', { name: 'description', content: description }])

    if (pageData.frontmatter?.cover) {
      head.push(['meta', { property: 'og:image', content: `${SITE_URL}${pageData.frontmatter.cover}` }])
      head.push(['meta', { name: 'twitter:image', content: `${SITE_URL}${pageData.frontmatter.cover}` }])
    }

    return head
  },

  themeConfig: {
    siteTitle: SITE_TITLE,
    nav: [
      { text: '首页', link: '/' },
      ...autoNav.filter((item: any) => item.text !== '首页'),
    ],
    socialLinks: [
      { icon: 'github', link: 'https://github.com/wu529778790' }
    ],
    sidebar: autoSidebar,
    search: {
      provider: 'local'
    },
    editLink: {
      pattern: 'https://github.com/wu529778790/wu529778790.github.io/edit/master/docs/:path',
      text: '在 GitHub 上编辑此页'
    },
    footer: {
      copyright: 'Copyright © 2026 神族九帝',
      message: '基于 VitePress 构建 · 专注前端与 AI 实战'
    }
  }
})
