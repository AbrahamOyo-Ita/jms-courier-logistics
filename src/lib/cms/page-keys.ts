/** Names shared by the public pages and the content editor. */

/** Wording used on many pages: the footer, the menus' feature panels, shared buttons. */
export const SHARED_PAGE = "site";

/** Stored beside the page's own wording. Not text a page could contain. */
export const SEO_TITLE = "@seo:title";
export const SEO_DESCRIPTION = "@seo:description";

/** Names and summaries of help topics and articles, which other pages list too. Read-only: each is saved with its own page. */
export const HELP_NAMES = "@help";

export const textTag = (page: string) => `page-text:${page}`;
export const settingTag = (key: string) => `site-setting:${key}`;

/** "/" → "home", "/partners/riders" → "partners/riders". */
export const pageKey = (path: string) => path.replace(/^\/+|\/+$/g, "") || "home";
export const pagePath = (key: string) => (key === "home" ? "/" : `/${key}`);
