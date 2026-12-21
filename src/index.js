
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};

function response(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...cors,
      "Content-Type": "application/json"
    }
  });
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
        service: "Auto Post Draft Manager",
        version: "1.0.0",
        database: env.DB ? "configured" : "pending",
        bloggerOAuth: "pending",
        autoPublishing: false,
        message: "Draft-only management system"
      });
    }

    // Database must be configured before using these routes.
    if (!env.DB) {
      return response({
        error: "Database not configured",
        message: "Configure the D1 database binding named DB."
      }, 503);
    }

    // Protect management endpoints.
    const token = env.ADMIN_TOKEN;
    if (!token) {
      return response({ error: "ADMIN_TOKEN is not configured" }, 503);
    }

    const authorization = request.headers.get("Authorization");
    if (authorization !== `Bearer ${token}`) {
      return response({ error: "Unauthorized" }, 401);
    }

    try {
      // BLOGS: List websites
      if (path === "/api/blogs" && method === "GET") {
        const result = await env.DB.prepare(
          "SELECT * FROM blogs ORDER BY id DESC"
        ).all();

        return response({ blogs: result.results || [] });
      }

      // BLOGS: Add website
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
          `INSERT INTO blogs (name, url, created_at)
           VALUES (?, ?, ?)`
        ).bind(
          String(data.name).slice(0, 150),
          parsed.toString(),
          new Date().toISOString()
        ).run();

        return response({
          success: true,
          id: result.meta.last_row_id
        }, 201);
      }

      // DRAFTS: List saved drafts
      if (path === "/api/drafts" && method === "GET") {
        const result = await env.DB.prepare(
          "SELECT * FROM drafts ORDER BY id DESC"
        ).all();

        return response({ drafts: result.results || [] });
      }

      // DRAFTS: Save article as a draft
      if (path === "/api/drafts" && method === "POST") {
        const data = await request.json();

        if (!data.title || !data.content) {
          return response({
            error: "Title and content are required"
          }, 400);
        }

        const result = await env.DB.prepare(
          `INSERT INTO drafts
          (blog_id, title, content, category, keyword, description, status, created_at)
          VALUES (?, ?, ?, ?, ?, ?, 'draft', ?)`
        ).bind(
          data.blog_id || null,
          String(data.title).slice(0, 300),
          String(data.content),
          String(data.category || "").slice(0, 150),
          String(data.keyword || "").slice(0, 200),
          String(data.description || "").slice(0, 500),
          new Date().toISOString()
        ).run();

        return response({
          success: true,
          id: result.meta.last_row_id,
          status: "draft",
          published: false
        }, 201);
      }

      // RESEARCH: Save keyword ideas
      if (path === "/api/research" && method === "POST") {
        const data = await request.json();

        if (!data.keyword) {
          return response({ error: "Keyword required" }, 400);
        }

        const result = await env.DB.prepare(
          `INSERT INTO research
          (keyword, category, created_at)
          VALUES (?, ?, ?)`
        ).bind(
          String(data.keyword).slice(0, 200),
          String(data.category || "").slice(0, 150),
          new Date().toISOString()
        ).run();

        return response({
          success: true,
          id: result.meta.last_row_id
        }, 201);
      }

      // Publishing is intentionally disabled.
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
