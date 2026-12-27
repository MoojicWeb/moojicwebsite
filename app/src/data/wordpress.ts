import DOMPurify from 'dompurify';
import type { BlogPost } from './blog';

const apiUrl = import.meta.env.VITE_WORDPRESS_API_URL?.replace(/\/$/, '');

interface WordPressPost {
  slug: string;
  date: string;
  status: string;
  sticky: boolean;
  title: { rendered: string };
  excerpt: { rendered: string };
  content: { rendered: string };
  meta?: { moojic_seo_title?: string; moojic_seo_description?: string };
  _embedded?: { 'wp:featuredmedia'?: Array<{ source_url?: string }> };
}

export function isWordPressBlogConfigured(): boolean {
  return Boolean(apiUrl);
}

function plainText(html: string): string {
  const element = document.createElement('textarea');
  element.innerHTML = DOMPurify.sanitize(html, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
  return element.value.trim();
}

function publicImage(value?: string): string {
  if (value && apiUrl) {
    try {
      const imageUrl = new URL(value, apiUrl);
      if (imageUrl.protocol === 'https:' || imageUrl.protocol === 'http:') {
        return imageUrl.href;
      }
    } catch {
      // Keep the default image when WordPress returns an invalid URL.
    }
  }
  return '/assets/ai_curation_visual.jpg';
}

function fromWordPress(post: WordPressPost): BlogPost {
  return {
    slug: post.slug,
    title: plainText(post.title.rendered),
    date: post.date.slice(0, 10),
    excerpt: plainText(post.excerpt.rendered),
    image: publicImage(post._embedded?.['wp:featuredmedia']?.[0]?.source_url),
    featured: post.sticky,
    seoTitle: post.meta?.moojic_seo_title || undefined,
    seoDescription: post.meta?.moojic_seo_description || undefined,
    canonicalUrl: `https://www.moojic.com/blog/${post.slug}`,
    contentHtml: DOMPurify.sanitize(post.content.rendered, {
      ALLOWED_TAGS: ['p', 'br', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'a', 'ul', 'ol', 'li', 'blockquote', 'figure', 'figcaption', 'img', 'hr', 'pre', 'code', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
      ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'width', 'height', 'loading', 'colspan', 'rowspan'],
    }),
  };
}

async function fetchPosts(parameters: Record<string, string>) {
  const url = new URL(`${apiUrl}/posts`);
  Object.entries({ ...parameters, status: 'publish', _embed: '1' }).forEach(([key, value]) => {
    url.searchParams.set(key, value);
  });
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`WordPress posts request failed (${response.status})`);
  const posts: WordPressPost[] = await response.json();
  if (!Array.isArray(posts)) throw new Error('Invalid WordPress posts response');
  return { posts, pages: Number(response.headers.get('X-WP-TotalPages') || '1') };
}

export async function fetchWordPressPosts(): Promise<BlogPost[]> {
  const first = await fetchPosts({ per_page: '100', page: '1' });
  const remaining = Array.from({ length: Math.max(0, first.pages - 1) }, (_, index) =>
    fetchPosts({ per_page: '100', page: String(index + 2) }));
  const all = [first, ...(await Promise.all(remaining))].flatMap(result => result.posts);
  return all.filter(post => post.status === 'publish').map(fromWordPress);
}

export async function fetchWordPressPost(slug: string): Promise<BlogPost | undefined> {
  const { posts } = await fetchPosts({ slug, per_page: '1' });
  const post = posts.find(item => item.slug === slug && item.status === 'publish');
  return post && fromWordPress(post);
}
