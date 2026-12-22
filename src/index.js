
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};

const APP_NAME = "Auto Post Draft Manager";

function response(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" }
  });
}

function clean(value, max = 500) {
  return String(value || "").trim().slice(0, max);
}

function decodeXML(value) {
  return String(value || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function rssItems(xml, source, limit = 12) {
  const items = [];
  const matches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];

  for (const item of matches.slice(0, limit)) {
    const get = tag => {
      const match = item.match(new RegExp(
        `<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"
      ));
      return match ? decodeXML(match[1]).replace(/<[^>]*>/g, "").trim() : "";
    };

    const title = get("title");
    const link = get("link");

    if (title) items.push({
      title: title.slice(0, 300),
      link: link.slice(0, 1000),
      source
    });
  }

  return items;
}

function nicheFor(blog) {
  const value = `${blog.name} ${blog.url}`.toLowerCase();

  if (value.includes("newzz4bolly") || value.includes("bolly")) {
    return {
      niche: "Bollywood and entertainment",
      category: "Bollywood, Celebrities, Movies, Reviews, Trailers, OTT, Box Office",
      queries: [
        "Bollywood latest news",
        "Indian actors and celebrities",
        "upcoming Bollywood movies",
        "OTT releases and movie reviews"
      ]
    };
  }

  if (value.includes("breakingnews") || value.includes("breaking news")) {
    return {
      niche: "General news and current affairs",
      category: "Breaking News, Pakistan News, World News, Technology, Current Affairs",
      queries: [
        "Pakistan latest news",
        "world news today",
        "latest technology news",
        "current affairs Pakistan"
      ]
    };
  }

  if (value.includes("urdu") || value.includes("shayri")) {
    return {
      niche: "Urdu poetry and literature",
      category: "Urdu Shayari, Mohabbat, Sad Poetry, 2 Line Poetry, Urdu Poets",
      queries: [
        "Urdu poetry",
        "two line Urdu poetry",
        "sad Urdu poetry",
        "famous Urdu poets and ghazals"
      ]
    };
  }

  return {
    niche: blog.name,
    category: "General",
    queries: [blog.name]
  };
}

async function fetchText(url) {
  const result = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 AutoPostDraftManager/1.0",
      "Accept": "application/rss+xml, application/xml, application/json, text/plain"
    },
    signal: AbortSignal.timeout(10000)
  });

  if (!result.ok) throw new Error(`Source returned ${result.status}`);
  return await result.text();
}

async function getResearchIdeas(blog) {
  const niche = nicheFor(blog);
  const ideas = [];
  const errors = [];

  // Google Trends Pakistan RSS
  try {
    const xml = await fetchText(
      "https://trends.google.com/trending/rss?geo=PK"
    );
    ideas.push(...rssItems(xml, "Google Trends", 15));
  } catch (error) {
    errors.push("Google Trends: " + error.message);
  }

  // Google News RSS for the selected website niche
  try {
    const query = encodeURIComponent(niche.queries[0]);
    const url =
      `https://news.google.com/rss/search?q=${query}` +
      "&hl=en-PK&gl=PK&ceid=PK:en";
    const xml = await fetchText(url);
    ideas.push(...rssItems(xml, "Google News", 15));
  } catch (error) {
    errors.push("Google News: " + error.message);
  }

  // Google Search Suggestions
  for (const term of niche.queries.slice(0, 3)) {
    try {
      const url =
        "https://suggestqueries.google.com/complete/search" +
        `?client=firefox&q=${encodeURIComponent(term)}`;
      const data = JSON.parse(await fetchText(url));
      const suggestions = Array.isArray(data[1]) ? data[1] : [];

      for (const title of suggestions) {
        ideas.push({
          title: String(title).slice(0, 300),
          link: "",
          source: "Google Search Suggestions"
        });
      }
    } catch (error) {
      errors.push("Search Suggestions: " + error.message);
    }
  }

  const unique = new Map();

  for (const idea of ideas) {
    const key = idea.title.toLowerCase().trim();
    if (key && !unique.has(key)) unique.set(key, idea);
  }

  return {
    blog: { id: blog.id, name: blog.name, url: blog.url },
    niche: niche.niche,
    categories: niche.category,
    topics: Array.from(unique.values()).slice(0, 40),
    sources: ["Google Trends", "Google Search Suggestions", "Google News"],
    errors
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (path === "/" || path === "/api/health") {
      return response({
        status: "online",
        service: APP_NAME,
        version: "2.0.0",
        database: env.DB ? "configured" : "pending",
        bloggerOAuth: "pending",
        autoPublishing: false,
        message: "Draft-only management system"
      });
    }

    if (!env.DB) {
      return response({ error: "Database not configured" }, 503);
    }

    if (!env.ADMIN_TOKEN) {
      return response({ error: "ADMIN_TOKEN is not configured" }, 503);
    }

    if (request.headers.get("Authorization") !== `Bearer ${env.ADMIN_TOKEN}`) {
      return response({ error: "Unauthorized" }, 401);
    }

    try {
      // BLOGS: List
      if (path === "/api/blogs" && method === "GET") {
        const result = await env.DB.prepare(
          "SELECT * FROM blogs ORDER BY id DESC"
        ).all();

        return response({ blogs: result.results || [] });
      }

      // BLOGS: Add
      if (path === "/api/blogs" && method === "POST") {
        const data = await request.json();
        if (!data.name || !data.url) {
          return response({ error: "Blog name and URL required" }, 400);
        }

        let parsed;
        try {
          parsed = new URL(data.url);
          if (!["https:", "http:"].includes(parsed.protocol)) throw Error();
        } catch {
          return response({ error: "Invalid blog URL" }, 400);
        }

        const result = await env.DB.prepare(
          "INSERT INTO blogs (name, url, created_at) VALUES (?, ?, ?)"
        ).bind(
          clean(data.name, 150),
          parsed.toString(),
          new Date().toISOString()
        ).run();

        return response({ success: true, id: result.meta.last_row_id }, 201);
      }

      // RESEARCH: Fetch ideas for one connected blog
      if (path === "/api/research/fetch" && method === "POST") {
        const data = await request.json();
        const blogId = Number(data.blog_id);

        if (!Number.isInteger(blogId) || blogId < 1) {
          return response({ error: "Select a valid connected blog" }, 400);
        }

        const blog = await env.DB.prepare(
          "SELECT * FROM blogs WHERE id = ?"
        ).bind(blogId).first();

        if (!blog) return response({ error: "Connected blog not found" }, 404);

        const result = await getResearchIdeas(blog);
        return response({ success: true, ...result });
      }

      // RESEARCH: List saved topics
      if (path === "/api/research" && method === "GET") {
        const blogId = url.searchParams.get("blog_id");
        let result;

        if (blogId) {
          result = await env.DB.prepare(
            `SELECT research.*, blogs.name AS blog_name
             FROM research LEFT JOIN blogs ON research.blog_id = blogs.id
             WHERE research.blog_id = ? ORDER BY research.id DESC`
          ).bind(Number(blogId)).all();
        } else {
          result = await env.DB.prepare(
            `SELECT research.*, blogs.name AS blog_name
             FROM research LEFT JOIN blogs ON research.blog_id = blogs.id
             ORDER BY research.id DESC`
          ).all();
        }

        return response({ research: result.results || [] });
      }

      // RESEARCH: Save selected topic
      if (path === "/api/research" && method === "POST") {
        const data = await request.json();
        const keyword = clean(data.keyword, 200);
        const category = clean(data.category, 150);
        const blogId = data.blog_id ? Number(data.blog_id) : null;

        if (!keyword) return response({ error: "Keyword required" }, 400);

        if (blogId) {
          const blog = await env.DB.prepare(
            "SELECT id FROM blogs WHERE id = ?"
          ).bind(blogId).first();

          if (!blog) return response({ error: "Connected blog not found" }, 404);
        }

        const duplicate = await env.DB.prepare(
          `SELECT id FROM research
           WHERE LOWER(keyword) = LOWER(?) AND
           ((blog_id = ?) OR (blog_id IS NULL AND ? IS NULL))
           LIMIT 1`
        ).bind(keyword, blogId, blogId).first();

        if (duplicate) {
          return response({
            success: true,
            duplicate: true,
            id: duplicate.id,
            message: "This topic is already saved for this blog."
          });
        }

        const details = JSON.stringify(data.details || {});
        const result = await env.DB.prepare(
          `INSERT INTO research
           (keyword, category, created_at, blog_id, details)
           VALUES (?, ?, ?, ?, ?)`
        ).bind(
          keyword,
          category,
          new Date().toISOString(),
          blogId,
          details
        ).run();

        return response({
          success: true,
          id: result.meta.last_row_id,
          blog_id: blogId
        }, 201);
      }

      // DRAFTS: List
      if (path === "/api/drafts" && method === "GET") {
        const result = await env.DB.prepare(
          "SELECT * FROM drafts ORDER BY id DESC"
        ).all();

        return response({ drafts: result.results || [] });
      }

      // DRAFTS: Save as draft only
      if (path === "/api/drafts" && method === "POST") {
        const data = await request.json();

        if (!data.title || !data.content) {
          return response({ error: "Title and content are required" }, 400);
        }

        const result = await env.DB.prepare(
          `INSERT INTO drafts
           (blog_id, title, content, category, keyword, description, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'draft', ?)`
        ).bind(
          data.blog_id || null,
          clean(data.title, 300),
          String(data.content),
          clean(data.category, 150),
          clean(data.keyword, 200),
          clean(data.description, 500),
          new Date().toISOString()
        ).run();

        return response({
          success: true,
          id: result.meta.last_row_id,
          status: "draft",
          published: false
        }, 201);
      }

      // Publishing is permanently disabled in this version.
      if (path.includes("publish")) {
        return response({
          error: "Publishing disabled",
          autoPublishing: false
        }, 403);
      }

      return response({ error: "API route not found" }, 404);

    } catch (error) {
      return response({
        error: "Server error",
        message: error.message
      }, 500);
    }
  }
};
