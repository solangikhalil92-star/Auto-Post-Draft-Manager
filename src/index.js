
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


const AI_MODEL = "@cf/openai/gpt-oss-20b";

function aiText(r) {
  if (typeof r === "string") return r;
  if (r && r.response) return String(r.response);
  if (r && r.choices && r.choices[0] && r.choices[0].message) return String(r.choices[0].message.content || "");
  return JSON.stringify(r || {});
}
function aiJSON(s) {
  const t = String(s || "").trim();
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("AI returned invalid JSON.");
  return JSON.parse(t.slice(a, b + 1));
}
async function askAI(env, system, user, maxTokens) {
  const r = await env.AI.run(AI_MODEL, {
    messages:[{role:"system",content:system},{role:"user",content:user}],
    max_tokens:maxTokens || 7000,
    temperature:0.35
  });
  return aiText(r);
}
function detailsObject(v) {
  if (!v) return {};
  if (typeof v === "object") return v;
  try { return JSON.parse(v); } catch { return {}; }
}
function httpUrl(v) {
  try {
    const u = new URL(String(v || ""));
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch { return ""; }
}
async function blogInternalLinks(blog) {
  try {
    const xml = await fetchText(String(blog.url).replace(/\/+$/, "") + "/feeds/posts/default?alt=rss&max-results=25");
    return rssItems(xml, "Internal blog", 25).map(x => ({title:x.title,url:httpUrl(x.link)})).filter(x => x.url);
  } catch { return []; }
}
async function topicResearch(keyword) {
  const items = [];
  try {
    const xml = await fetchText("https://news.google.com/rss/search?q=" + encodeURIComponent(keyword) + "&hl=en-PK&gl=PK&ceid=PK:en");
    items.push(...rssItems(xml, "Google News", 12));
  } catch {}
  try {
    const raw = await fetchText("https://suggestqueries.google.com/complete/search?client=firefox&q=" + encodeURIComponent(keyword));
    const data = JSON.parse(raw);
    (Array.isArray(data[1]) ? data[1] : []).slice(0, 12).forEach(x => items.push({title:String(x),link:"",source:"Google suggestions"}));
  } catch {}
  return items;
}
async function generateArticle(env, blog, data) {
  const niche = nicheFor(blog);
  const poetry = niche.niche === "Urdu poetry and literature" ||
    data.content_profile === "urdu_poetry_english_article" || data.poetry_mode === true;
  const keyword = clean(data.keyword || data.title, 200);
  if (!keyword) throw new Error("Enter a topic or target keyword.");
  const research = await topicResearch(keyword);
  const internal = await blogInternalLinks(blog);
  const researchDetails = detailsObject(data.research_details);
  const briefText = await askAI(env,
    "You are an SEO researcher. Return only valid JSON. Never invent search volumes, keyword difficulty, facts or sources. Analyze real user intent and useful coverage.",
    "Topic: " + keyword + "\nWebsite: " + blog.name + "\nNiche: " + niche.niche +
    "\nResearch suggestions: " + JSON.stringify(research) +
    "\nReturn JSON keys: search_intent, primary_question, direct_answer, secondary_keywords, related_topics, entities (name and relevance), related_questions, outline, content_gaps, unique_value_angle, factual_cautions.",
    2600
  );
  let brief;
  try { brief = aiJSON(briefText); }
  catch { brief = {search_intent:"Informational",primary_question:keyword,direct_answer:"",secondary_keywords:[],related_topics:[],entities:[],related_questions:[],outline:[],content_gaps:[],unique_value_angle:"Answer the reader's question with practical detail.",factual_cautions:["Verify current facts before publishing."]}; }

  const prompt = [
    "Write an original, genuinely useful article in " + (poetry ? "English" : clean(data.language || "English",40)) + ".",
    "Return ONLY valid JSON with title, keyword, category, description, content, image_suggestions.",
    "Content must be semantic HTML with one H1, logical H2/H3, direct answer near the start, useful paragraphs, lists where useful, and 4-6 relevant FAQs with direct answers.",
    "Answer the actual search question. Cover related topics, entities, secondary concepts and user questions naturally. Avoid filler, repetition, keyword stuffing and copied wording.",
    "Use only these internal links when relevant: " + JSON.stringify(internal),
    "Use only these source headlines as research leads; never invent a source URL: " + JSON.stringify(research.filter(x => x.link)),
    "Do not fabricate facts, quotes, dates, statistics, sources, credentials or poet attributions. Mark uncertain/current facts for human review.",
    "Target about " + Math.max(700,Math.min(2200,Number(data.word_count)||1100)) + " useful words.",
    poetry ? "URDU POETRY PROFILE: prose, headings, meta description, FAQs and alt text must be English. Poetry lines must be authentic Urdu script inside <blockquote dir=\"rtl\" lang=\"ur\">. Explain meaning and emotion in English outside poetry blocks. Never use Roman Urdu." : "",
    "Create exactly 3 or 4 image suggestions, each with placement, section_topic, poetry_reference, poetry_meaning, emotion, prompt, alt, visual_type. Prompts must match the specific section, not generic stock images.",
    "Use meta description under 160 characters. No scripts, style tags, fake links, or schema scripts."
  ].join("\n");
  const article = aiJSON(await askAI(env, "You are an expert people-first editor and semantic SEO specialist. Output valid JSON only.", prompt, 8500));
  const images = Array.isArray(article.image_suggestions) ? article.image_suggestions.slice(0,4) : [];
  while (images.length < 3) images.push({
    placement:images.length ? "Relevant section image" : "Featured image",
    section_topic:keyword, poetry_reference:"", poetry_meaning:"", emotion:"",
    prompt:"Original editorial visual about " + keyword + ", no text, no logos, no watermark.",
    alt:keyword + " editorial illustration", visual_type:"image"
  });
  return {
    title:clean(article.title || data.title || keyword,300),
    keyword:clean(article.keyword || keyword,200),
    category:clean(article.category || data.category || niche.category,180),
    description:clean(article.description,160),
    content:safeArticleHTML(article.content || ""),
    image_suggestions:images,
    seo_brief:brief,
    internal_links_found:internal.length,
    research_signals:research.length,
    image_generation_status:"prompts_only",
    generated_images:[],
    model:AI_MODEL,
    word_count_target:Number(data.word_count)||1100,
    content_profile:poetry ? "urdu_poetry_english_article" : "standard"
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
        version: "3.0.0",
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


      if (path === "/api/drafts/generate" && method === "POST") {
        const data = await request.json();
        const blogId = Number(data.blog_id);
        if (!Number.isInteger(blogId) || blogId < 1) return response({error:"Select a valid connected blog."},400);
        const blog = await env.DB.prepare("SELECT * FROM blogs WHERE id=?").bind(blogId).first();
        if (!blog) return response({error:"Connected blog not found."},404);
        const generated = await generateArticle(env, blog, data);
        return response({success:true,generated,saved:false,published:false});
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
