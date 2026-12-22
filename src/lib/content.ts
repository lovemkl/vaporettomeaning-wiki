import fs from "fs";
import path from "path";
import { CONTENT_TYPES as CONFIG_CONTENT_TYPES } from "@/config/navigation";
import { routing, type Locale } from "@/i18n/routing";
import manifestData from "../../content-manifest.json";

// 从统一配置导入内容类型
export const CONTENT_TYPES = CONFIG_CONTENT_TYPES;

/**
 * 将文件名转换为 URL-safe slug
 * 所有非字母数字连字符下划线的字符（冒号、问号、井号、空格等）替换为 -
 * 合并连续的 -，去掉首尾 -
 */
export function fileNameToSlug(fileName: string): string {
  return fileName
    .replace(/\.mdx$/, "")
    .replace(/[^a-zA-Z0-9\-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * 根据 slug 在目录中反查真实文件名（不含 .mdx）
 * 例如 slug="gelum-boss" → 返回 "gelum:boss"
 */
export function findFileBySlug(dir: string, slug: string, basePath: string[] = []): string | null {
  if (!fs.existsSync(dir)) return null;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = safeJoin(dir, entry.name);
    if (entry.isDirectory()) {
      const result = findFileBySlug(fullPath, slug, [...basePath, entry.name]);
      if (result) return result;
    } else if (entry.name.endsWith(".mdx")) {
      const fileName = entry.name.replace(".mdx", "");
      const entrySlug = [...basePath, fileNameToSlug(fileName)].join("/");
      if (entrySlug === slug) {
        return [...basePath, fileName].join("/");
      }
    }
  }
  return null;
}

// 通用 Metadata 接口（与 MDX 文件 export const metadata 对应）
export interface ContentMetadata {
  title: string;
  description: string;
  category: string;
  date: string;
  lastModified?: string;
  image?: string;
  badge?: string;
  summary?: string;
}

// Heading 结构（从 MDX 源文件提取）
export interface Heading {
  id: string;
  text: string;
  level: number;
}

// 内容项接口
export interface ContentItem {
  slug: string;
  segments: string[];
  contentType: string;
  locale: Locale;
  metadata: ContentMetadata;
}

// 内容数据接口（含 MDX 组件）
export type ContentData = {
  slug: string;
  segments: string[];
  contentType: string;
  locale: Locale;
  metadata: ContentMetadata;
  MDXContent: React.ComponentType;
  headings: Heading[];
};

const CONTENT_ROOT = path.join(process.cwd(), "content");

// 由语言、栏目、文章路径拼出来的文件路径必须落在 content/ 目录内
function safeJoin(base: string, ...segments: string[]): string {
  const root = path.resolve(CONTENT_ROOT) + path.sep;
  const target = path.resolve(base, ...segments);
  if (target !== path.resolve(CONTENT_ROOT) && !target.startsWith(root)) {
    throw new Error(`path escapes ${CONTENT_ROOT}`);
  }
  return target;
}

/**
 * 从 MDX 源文件中提取 ## 和 ### 标题
 */
function extractHeadings(mdxSource: string): Heading[] {
  const headings: Heading[] = [];
  const lines = mdxSource.split("\n");
  for (const line of lines) {
    const match = line.match(/^(#{2,3})\s+(.+)/);
    if (match) {
      const level = match[1].length;
      const text = match[2].replace(/\{[^}]*\}/g, "").trim();
      const id = text
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");
      headings.push({ id, text, level });
    }
  }
  return headings;
}

/**
 * 读取 MDX 源文件并提取 headings
 */
function getHeadingsFromFile(filePath: string): Heading[] {
  try {
    const source = fs.readFileSync(filePath, "utf-8");
    return extractHeadings(source);
  } catch {
    return [];
  }
}

/**
 * 辅助函数：递归获取目录下所有 MDX 文件的 slug 路径
 */
function getSlugsFromDirectory(dir: string, basePath: string[] = []): string[][] {
  // Workers 运行时 fs.readdirSync 不可用——优先读构建时生成的内容清单
  const dirParts = dir.split("/");
  const mLang = dirParts[dirParts.length - 2];
  const mCt = dirParts[dirParts.length - 1];
  const mSlugs = (manifestData as Record<string, Record<string, string[]>>)?.[mLang]?.[mCt];
  if (mSlugs?.length) return mSlugs.map((s) => [s]);

  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const paths: string[][] = [];

  for (const entry of entries) {
    const fullPath = safeJoin(dir, entry.name);
    if (entry.isDirectory()) {
      paths.push(...getSlugsFromDirectory(fullPath, [...basePath, entry.name]));
    } else if (entry.name.endsWith(".mdx")) {
      const fileName = entry.name.replace(".mdx", "");
      paths.push([...basePath, fileNameToSlug(fileName)]);
    }
  }
  return paths;
}

/**
 * 获取所有内容列表（支持递归读取嵌套目录）
 * 使用动态 import 获取 MDX 文件的 metadata
 */
export async function getAllContent(contentType: string, language: Locale): Promise<ContentItem[]> {
  let readLocale: Locale = language;
  let contentDir = safeJoin(CONTENT_ROOT, language, contentType);
  if (!fs.existsSync(contentDir)) {
    // 该语言无内容目录时回退英文，避免非英语列表页为空
    readLocale = routing.defaultLocale;
    contentDir = safeJoin(CONTENT_ROOT, readLocale, contentType);
  }
  const slugPaths = getSlugsFromDirectory(contentDir);

  const items = await Promise.all(
    slugPaths.map(async (segments) => {
      const slug = segments.join("/");
      try {
        const realSlug = findFileBySlug(contentDir, slug) || slug;
        const mod = await import(`../../content/${readLocale}/${contentType}/${realSlug}.mdx`);
        return {
          slug,
          segments,
          contentType,
          locale: readLocale,
          metadata: mod.metadata as ContentMetadata,
        } satisfies ContentItem;
      } catch {
        return null;
      }
    }),
  );

  return items
    .filter((item): item is ContentItem => Boolean(item))
    .sort((a, b) => a.metadata.title.localeCompare(b.metadata.title));
}

/**
 * 获取单个内容项（含 MDX 渲染后的内容组件）
 * 使用动态 import 直接导入 .mdx 文件
 */
export async function getContent(contentType: string, slugSegments: string[], language: Locale): Promise<ContentData | null> {
  const currentSlug = slugSegments.join("/");
  const contentDir = safeJoin(CONTENT_ROOT, language, contentType);

  try {
    const realSlug = findFileBySlug(contentDir, currentSlug) || currentSlug;
    const mdxPath = safeJoin(contentDir, `${realSlug}.mdx`);
    const { default: MDXContent, metadata } = await import(
      `../../content/${language}/${contentType}/${realSlug}.mdx`
    );

    return {
      slug: currentSlug,
      segments: slugSegments,
      contentType,
      locale: language,
      metadata: metadata as ContentMetadata,
      MDXContent,
      headings: getHeadingsFromFile(mdxPath),
    };
  } catch {
    // Fallback 到英文
    if (language !== routing.defaultLocale) {
      try {
        const enContentDir = safeJoin(CONTENT_ROOT, routing.defaultLocale, contentType);
        const enRealSlug = findFileBySlug(enContentDir, currentSlug) || currentSlug;
        const enMdxPath = safeJoin(enContentDir, `${enRealSlug}.mdx`);
        const { default: MDXContent, metadata } = await import(
          `../../content/${routing.defaultLocale}/${contentType}/${enRealSlug}.mdx`
        );
        return {
          slug: currentSlug,
          segments: slugSegments,
          contentType,
          locale: routing.defaultLocale,
          metadata: metadata as ContentMetadata,
          MDXContent,
          headings: getHeadingsFromFile(enMdxPath),
        };
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * 导航分组结构（用于动态 Wiki Navigation）
 */
export interface NavGroup {
  /** 分组标题，来自目录名转人类可读格式，如 "bosses" → "Bosses" */
  title: string;
  /** 该分组下的文章数量 */
  count: number;
  /** 分组 slug（即目录名，如 "bosses"） */
  slug: string;
  /** 文章链接列表 */
  links: Array<{ label: string; href: string; badge?: string }>;
}

// 分组标题映射：slug → 人类可读标题（默认英文）
const GROUP_TITLES: Record<string, string> = {
  guide: "Guides",
  beasts: "Beasts",
  arenas: "Arenas",
  tips: "Tips & Tactics",
};

// 西语分组标题映射
const GROUP_TITLES_ES: Record<string, string> = {
  guide: "Guías", beasts: "Bestias", arenas: "Arenas", tips: "Consejos y tácticas",
};
const GROUP_TITLES_PT: Record<string, string> = {
  guide: "Guias", beasts: "Feras", arenas: "Arenas", tips: "Dicas e táticas",
};
const GROUP_TITLES_DE: Record<string, string> = {
  guide: "Guides", beasts: "Bestien", arenas: "Arenen", tips: "Tipps & Taktik",
};

// locale → 分组标题映射
const GROUP_TITLES_BY_LOCALE: Record<string, Record<string, string>> = {
  es: GROUP_TITLES_ES, pt: GROUP_TITLES_PT, de: GROUP_TITLES_DE,
};

// locale → "Overview" 翻译
const OVERVIEW_LABEL_BY_LOCALE: Record<string, string> = {
  es: "Resumen", pt: "Visão geral", de: "Übersicht",
};

// 分组排序顺序
const GROUP_ORDER: string[] = [
  "guide", "weapons", "gangs", "codes",
];

/**
 * 动态生成 Wiki Navigation 分组
 * 扫描 content/<locale>/ 下的所有 MDX 文件，按子目录分组
 * 同时为列表页添加 Overview 入口
 */
/**
 * 全站导航（运行时可用）。
 * getDynamicNavigation 要读 content/ 目录，而 Workers 上没有文件系统，线上会得到没有文章链接的分组：
 * 侧边栏、目录页里就没有任何文章链接。这里改为从构建期内容清单枚举栏目和文章，标题用 getAllContent() 的 metadata。
 */
export async function getSiteNavigation(language: Locale = "en"): Promise<NavGroup[]> {
  let locale = language;
  if (!(manifestData as Record<string, Record<string, string[]>>)[locale]) locale = routing.defaultLocale;
  const manifest = (manifestData as Record<string, Record<string, string[]>>)[locale] || {};
  const groups = await Promise.all(
    Object.keys(manifest).map(async (groupSlug): Promise<NavGroup | null> => {
      // 跳过不在 CONTENT_TYPES 中的栏目，避免生成会 404 的链接
      if (!CONTENT_TYPES.includes(groupSlug as typeof CONTENT_TYPES[number])) return null;
      const items = await getAllContent(groupSlug, locale);
      if (items.length === 0) return null;
      const overviewLabel = OVERVIEW_LABEL_BY_LOCALE[locale] || "Overview";
      const links: NavGroup["links"] = [
        { label: overviewLabel, href: `/${groupSlug}` },
        ...items.map((item) => ({ label: item.metadata.title, href: `/${groupSlug}/${item.slug}` })),
      ];
      const localTitles = GROUP_TITLES_BY_LOCALE[locale] || {};
      const groupTitle = localTitles[groupSlug] || GROUP_TITLES[groupSlug] || groupSlug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      return { title: groupTitle, count: items.length, slug: groupSlug, links };
    }),
  );
  const siteGroups = groups.filter((group): group is NavGroup => group !== null);
  siteGroups.sort((a, b) => {
    const ai = GROUP_ORDER.indexOf(a.slug);
    const bi = GROUP_ORDER.indexOf(b.slug);
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
  });
  return siteGroups;
}

export function getDynamicNavigation(language: Locale = "en"): NavGroup[] {
  let localeDir = safeJoin(CONTENT_ROOT, language);
  if (!fs.existsSync(localeDir)) localeDir = safeJoin(CONTENT_ROOT, routing.defaultLocale);
  if (!fs.existsSync(localeDir)) return [];

  const entries = fs.readdirSync(localeDir, { withFileTypes: true });
  const groups: NavGroup[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const groupSlug = entry.name;
    // 跳过不在 CONTENT_TYPES 中的目录，避免显示会 404 的导航链接
    if (!CONTENT_TYPES.includes(groupSlug as typeof CONTENT_TYPES[number])) continue;
    const groupDir = safeJoin(localeDir, groupSlug);
    const slugPaths = getSlugsFromDirectory(groupDir);

    if (slugPaths.length === 0) continue;

    const links: NavGroup["links"] = [];
    // 添加 Overview 入口（按 locale 翻译）
    const overviewLabel = OVERVIEW_LABEL_BY_LOCALE[language] || "Overview";
    links.push({ label: overviewLabel, href: `/${groupSlug}` });

    for (const segments of slugPaths) {
      const articleSlug = segments.join("/");
      const mdxFilePath = findFileBySlug(groupDir, articleSlug);
      if (!mdxFilePath) continue;

      const fullPath = safeJoin(groupDir, `${mdxFilePath}.mdx`);
      let title = segments[segments.length - 1].replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      let badge: string | undefined;

      try {
        const source = fs.readFileSync(fullPath, "utf-8");
        // 提取 metadata.title
        const titleMatch = source.match(/title:\s*["'](.+?)["']/);
        if (titleMatch) title = titleMatch[1];
        // 提取 metadata.badge
        const badgeMatch = source.match(/badge:\s*["'](.+?)["']/);
        if (badgeMatch) badge = badgeMatch[1];
      } catch {
        // 读取失败用默认标题
      }

      links.push({ label: title, href: `/${groupSlug}/${articleSlug}`, badge });
    }

    // 优先使用 locale 特定标题，否则回退到英文默认
    const localTitles = GROUP_TITLES_BY_LOCALE[language] || {};
    const groupTitle = localTitles[groupSlug] || GROUP_TITLES[groupSlug] || groupSlug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

    groups.push({
      title: groupTitle,
      count: links.length - 1, // 减去 Overview
      slug: groupSlug,
      links,
    });
  }

  // 按 GROUP_ORDER 排序
  groups.sort((a, b) => {
    const ai = GROUP_ORDER.indexOf(a.slug);
    const bi = GROUP_ORDER.indexOf(b.slug);
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
  });

  return groups;
}

/**
 * 获取所有内容路径（用于 generateStaticParams）
 */
export async function getAllContentPaths(language: Locale) {
  const loc = (manifestData as Record<string, Record<string, string[]>>)?.[language];
  if (loc && Object.keys(loc).length) {
    return Object.entries(loc).flatMap(([ct, slugs]) => slugs.map((slug) => ({ contentType: ct, slug: [slug] })));
  }
  const localeDir = safeJoin(CONTENT_ROOT, language);
  if (!fs.existsSync(localeDir)) return [];
  const entries = fs.readdirSync(localeDir, { withFileTypes: true });
  const contentTypeDirs = entries.filter((entry) => entry.isDirectory());
  const paths = contentTypeDirs.flatMap((entry) => {
    const segments = getSlugsFromDirectory(safeJoin(localeDir, entry.name));
    return segments.map((slug) => ({ contentType: entry.name, slug }));
  });
  return paths;
}
