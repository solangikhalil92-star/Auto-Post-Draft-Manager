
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
  const items = [], matches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  for (const item of matches.slice(0,limit)) {
    const get = tag => { const m=item.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`,"i")); return m?decodeXML(m[1]).replace(/<[^>]*>/g,"").trim():""; };
    const title=get("title"),link=get("link"),pubDate=get("pubDate"),publishedAt=pubDate?Date.parse(pubDate):null;
    if(title) items.push({title:title.slice(0,300),link:link.slice(0,1000),source,publishedAt:Number.isFinite(publishedAt)?publishedAt:null});
  } return items;
}

function nicheFor(blog) {
  const value = `${blog.name} ${blog.url}`.toLowerCase();

  if (value.includes("newzz4bolly") || value.includes("bolly")) {
    return {
      niche: "Bollywood and entertainment",
      category: "Bollywood, Celebrities, Movies, Reviews, Trailers, OTT, Box Office",
      queries: [
        "Bollywood latest industry news",
        "Bollywood movie announcements trailers first looks",
        "Bollywood awards winners nominations ceremonies",
        "Bollywood songs music videos chart hits",
        "Bollywood celebrity fashion red carpet events",
        "Bollywood actors actresses interviews achievements",
        "Bollywood OTT releases streaming premieres",
        "Bollywood box office reviews casting directors"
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

async function getResearchIdeas(blog, requestedHours = 10) {
  const niche = nicheFor(blog);
  // Strict freshness requirement: only topics published/trending within the last 5 hours.
  const hours = 5;
  const now = Date.now();
  const cutoff = now - hours * 3600000;
  const ideas = [];
  const errors = [];
  const isBollywood = niche.niche === "Bollywood and entertainment";
  const isUrduPoetry = niche.niche === "Urdu poetry and literature";
  // Worldwide coverage: search the niche in major entertainment and Urdu-reading markets.
  // All feeds still pass the strict 5-hour publication timestamp filter below.
  const regions = [
    {hl:"en-IN",gl:"IN",ceid:"IN:en",name:"India"},
    {hl:"en-US",gl:"US",ceid:"US:en",name:"United States"},
    {hl:"en-GB",gl:"GB",ceid:"GB:en",name:"United Kingdom"},
    {hl:"en-CA",gl:"CA",ceid:"CA:en",name:"Canada"},
    {hl:"en-AU",gl:"AU",ceid:"AU:en",name:"Australia"},
    {hl:"en-PK",gl:"PK",ceid:"PK:en",name:"Pakistan"},
    {hl:"en-AE",gl:"AE",ceid:"AE:en",name:"United Arab Emirates"},
    {hl:"en-BD",gl:"BD",ceid:"BD:en",name:"Bangladesh"},
    {hl:"en-SG",gl:"SG",ceid:"SG:en",name:"Singapore"},
    {hl:"en-MY",gl:"MY",ceid:"MY:en",name:"Malaysia"},
    {hl:"en-ZA",gl:"ZA",ceid:"ZA:en",name:"South Africa"},
    {hl:"en-NZ",gl:"NZ",ceid:"NZ:en",name:"New Zealand"},
    {hl:"en-IE",gl:"IE",ceid:"IE:en",name:"Ireland"},
    {hl:"en-PH",gl:"PH",ceid:"PH:en",name:"Philippines"}
  ];
  const categoryQueries = isBollywood ? [
    ["Bollywood Industry News","Bollywood Hindi film industry latest developments announcements"],
    ["Movies & Upcoming Releases","Bollywood Hindi movie upcoming release date announcement cast director"],
    ["Trailers, Teasers & First Looks","Bollywood film trailer teaser poster first look character reveal"],
    ["Awards & Achievements","Bollywood awards winners nominations Filmfare National Film Awards actors"],
    ["Songs & Music Releases","Bollywood new song music video soundtrack playback singer composer release"],
    ["Hit Songs & Music Charts","Bollywood song hit chart trending music video views"],
    ["Celebrity Fashion & Red Carpet","Bollywood celebrities fashion red carpet best dressed outfit look"],
    ["Celebrity Events & Appearances","Bollywood stars celebrity event appearance premiere gala festival"],
    ["Actors & Actresses","Bollywood actor actress interview statement career announcement achievement"],
    ["OTT Releases & Streaming","Bollywood Hindi film OTT release Netflix Prime Video JioHotstar streaming"],
    ["Box Office & Collections","Bollywood box office collection opening weekend blockbuster"],
    ["Movie Reviews & Audience Response","Bollywood Hindi movie review audience reaction performance"],
    ["Dance Numbers & Music Videos","Bollywood dance number song video choreography performance"],
    ["Casting, Directors & Production","Bollywood film casting director producer production announcement"],
    ["Behind the Scenes & Promotions","Bollywood movie behind the scenes making promotional campaign"]
  ] : niche.niche === "General news and current affairs" ? [
    ["Pakistan Breaking News","Pakistan latest breaking news"],["Pakistan Politics","Pakistan politics government parliament"],["Pakistan Economy","Pakistan economy business inflation"],["World News","world international breaking news"],["Technology & AI","technology artificial intelligence latest news"],["Cricket & Sports","Pakistan cricket sports latest news"],["Entertainment","Pakistan entertainment celebrities dramas"],["Current Affairs","Pakistan current affairs today"]
  ] : niche.niche === "Urdu poetry and literature" ? [
    ["Urdu Poetry","Urdu poetry latest popular ghazal"],["Urdu Shayari","Urdu shayari mohabbat sad poetry"],["Urdu Poets","Urdu poets literary news works"],["Poetry & Literature","South Asian poetry literature books"]
  ] : niche.queries.slice(0,8).map(q=>[niche.category || "Website niche",q]);
  const inWindow = item => item.publishedAt && item.publishedAt >= cutoff && item.publishedAt <= now;
  // Broad enough to cover Hindi-film industry stories, without accepting generic entertainment headlines.
  const entertainmentMatch = /bollywood|hindi cinema|hindi film|hindi movie|filmfare|national film award|iifa|zee cine|screen award|star screen|ranbir kapoor|alia bhatt|shah rukh khan|srk|salman khan|deepika padukone|ranveer singh|akshay kumar|katrina kaif|hrithik roshan|aamir khan|kareena kapoor|kiara advani|kartik aaryan|kriti sanon|shahid kapoor|varun dhawan|ajay devgn|vicky kaushal|triptii dimri|janhvi kapoor|ananya panday|sidharth malhotra|yash raj|dharma productions|t-series|maddock films|sanjay leela bhansali/i;

  // Fetch source feeds concurrently so topic search does not wait for each RSS request serially.
  const trendsResults = await Promise.all(regions.map(async region => {
    try {
      const xml = await fetchText("https://trends.google.com/trending/rss?geo=" + region.gl);
      return {region,items:rssItems(xml,"Google Trends · " + region.name,30),error:null};
    } catch(e) { return {region,items:[],error:"Google Trends " + region.name + ": " + e.message}; }
  }));
  for (const batch of trendsResults) {
    if (batch.error) { errors.push(batch.error); continue; }
    for (const item of batch.items) {
      if (!inWindow(item)) continue;
      // For unclassified sites, rely on niche-targeted Google News queries rather than broad trends.
      if (!isBollywood && !isUrduPoetry) continue;
      if (isBollywood && !entertainmentMatch.test(item.title)) continue;
      if (!isBollywood && niche.niche === "General news and current affairs" && !/pakistan|pakistani|world|news|government|politic|cricket|economy|technology|ai/i.test(item.title)) continue;
      if (!isBollywood && niche.niche === "Urdu poetry and literature" && !/urdu|poetry|shayari|poet|ghazal|literature|book/i.test(item.title)) continue;
      const ageHours = Math.max(0,(now-item.publishedAt)/3600000);
      ideas.push({...item,category:"Google Trends · niche match",region:batch.region.name,trend_signal:"Google Trends RSS · timestamp verified",trend_score:100,trend_label:"Trending search",age_hours:Math.round(ageHours*10)/10,freshness_window_hours:hours});
    }
  }

  // Google News: targeted niche queries across regions, fetched in parallel with strict timestamp filtering.
  const newsJobs = categoryQueries.flatMap(([category,query]) => regions.map(async region => {
    try {
      const rssUrl = "https://news.google.com/rss/search?q=" + encodeURIComponent(query) + "&hl=" + region.hl + "&gl=" + region.gl + "&ceid=" + region.ceid;
      const fresh = rssItems(await fetchText(rssUrl),"Google News · " + category + " · " + region.name,12).filter(inWindow);
      return {category,region,items:fresh,error:null};
    } catch(e) { return {category,region,items:[],error:category + " " + region.name + ": " + e.message}; }
  }));
  const newsResults = await Promise.all(newsJobs);
  for (const batch of newsResults) {
    if (batch.error) { errors.push(batch.error); continue; }
    for (const item of batch.items) {
      if (isBollywood && !entertainmentMatch.test(item.title)) continue;
      if (isUrduPoetry && !/urdu|poetry|shayari|poet|ghazal|literature|book|mushaira/i.test(item.title)) continue;
      const ageHours = Math.max(0,(now-item.publishedAt)/3600000);
      ideas.push({...item,category:batch.category,region:batch.region.name,age_hours:Math.round(ageHours*10)/10,freshness_window_hours:hours,trend_signal:"Recent niche news coverage",trend_score:Math.max(50,Math.round(90-ageHours*4)),trend_label:ageHours<=2?"Very recent":ageHours<=5?"Fresh topic":"Recent topic"});
    }
  }

  const unique = new Map();
  for (const item of ideas) {
    const key = item.title.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
    if (!key) continue;
    const previous = unique.get(key);
    if (!previous) unique.set(key,{...item,matched_sources:[item.source],trend_score:Number(item.trend_score || 0)});
    else {
      previous.matched_sources = [...new Set([...(previous.matched_sources || []),item.source])];
      previous.trend_score = Math.min(100,Math.max(previous.trend_score,Number(item.trend_score || 0))+8);
      previous.trend_label = previous.trend_score >= 90 ? "High trend signal":"Multi-source topic";
      if (!previous.link && item.link) previous.link = item.link;
    }
  }
  const topics = Array.from(unique.values())
    .map(item=>({...item,source_count:item.matched_sources.length}))
    .sort((a,b)=>b.trend_score-a.trend_score || (b.publishedAt || 0)-(a.publishedAt || 0))
    .slice(0,isBollywood?25:60);
  return {
    blog:{id:blog.id,name:blog.name,url:blog.url},
    niche:niche.niche,
    target_region:"Worldwide · 14 countries/markets",
    categories:niche.category,
    topics,
    source_count:categoryQueries.length*regions.length+regions.length,
    freshness_window_hours:hours,
    strict_freshness_filter:true,
    freshness_policy:"Only topics with a source publication timestamp within the latest 5 hours are accepted; older and future-dated topics are excluded. Untimestamped Google Trends feed items are excluded from strict freshness mode.",
    trend_method:"Worldwide Google Trends RSS plus niche-targeted Google News RSS across 14 countries/markets; relevance, freshness and multi-region/source matches rank topics. Trend scores are signals, not verified search-volume measurements.",
    freshness_rule:"Google News articles must have publication timestamps in the selected last 1–10 hours. Google Trends entries are included only when their RSS publication timestamp is present and falls within the latest 5 hours. Bollywood results are filtered to entertainment/cinema headlines.",
    sources:["Google Trends RSS · 14 worldwide markets with strict timestamp and niche filters","Google News RSS · niche-specific searches across 14 worldwide markets"],
    errors
  };
}
function safeArticleHTML(value) {
  return String(value || "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "")
    .replace(/<(iframe|object|embed|form)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/\s(?:on[a-z]+|srcdoc)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(['"])\s*javascript:[\s\S]*?\2/gi, '$1="#"')
    .trim();
}

async function ensureBloggerTables(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS blogger_auth (id INTEGER PRIMARY KEY CHECK(id=1), email TEXT, refresh_token_enc TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS blogger_oauth_state (state TEXT PRIMARY KEY, created_at TEXT NOT NULL)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS blogger_blog_map (local_blog_id INTEGER PRIMARY KEY, blogger_blog_id TEXT NOT NULL, blogger_blog_url TEXT, updated_at TEXT NOT NULL)").run();
}
function base64Bytes(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i=0;i<binary.length;i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
async function encryptRefreshToken(value, secret) {
  if (!secret) throw new Error("TOKEN_ENCRYPTION_KEY is required.");
  const rawKey = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(value));
  const all = new Uint8Array(12 + encrypted.byteLength);
  all.set(iv,0); all.set(new Uint8Array(encrypted),12);
  let binary = "";
  all.forEach(b => binary += String.fromCharCode(b));
  return btoa(binary);
}
async function decryptRefreshToken(value, secret) {
  if (!secret) throw new Error("TOKEN_ENCRYPTION_KEY is missing.");
  const all = base64Bytes(value);
  const rawKey = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["decrypt"]);
  const clear = await crypto.subtle.decrypt({name:"AES-GCM",iv:all.slice(0,12)},key,all.slice(12));
  return new TextDecoder().decode(clear);
}
function googleRedirectUri(request, env) {
  return env.GOOGLE_REDIRECT_URI || new URL(request.url).origin + "/oauth/google/callback";
}
async function bloggerAccessToken(env) {
  await ensureBloggerTables(env);
  const auth = await env.DB.prepare("SELECT * FROM blogger_auth WHERE id=1").first();
  if (!auth) throw new Error("Google Blogger account is not connected.");
  const refresh = await decryptRefreshToken(auth.refresh_token_enc, env.TOKEN_ENCRYPTION_KEY);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method:"POST",
    headers:{"Content-Type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({
      client_id:env.GOOGLE_CLIENT_ID,
      client_secret:env.GOOGLE_CLIENT_SECRET,
      refresh_token:refresh,
      grant_type:"refresh_token"
    })
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) throw new Error(data.error_description || data.error || "Google token refresh failed.");
  return data.access_token;
}
async function bloggerListBlogs(token) {
  const res = await fetch("https://www.googleapis.com/blogger/v3/users/self/blogs?fetchUserInfo=true", {
    headers:{Authorization:"Bearer " + token}
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error && data.error.message || "Could not read Blogger blogs.");
  return data.items || [];
}
async function syncBloggerMappings(env, token) {
  await ensureBloggerTables(env);
  const local = await env.DB.prepare("SELECT * FROM blogs").all();
  const remote = await bloggerListBlogs(token);
  const normalize = v => String(v || "").replace(/^https?:\/\//i,"").replace(/^www\./i,"").replace(/\/+$/,"").toLowerCase();
  const mappings = [];
  for (const blog of local.results || []) {
    const match = remote.find(item => normalize(item.url) === normalize(blog.url));
    if (!match) continue;
    await env.DB.prepare(
      "INSERT INTO blogger_blog_map (local_blog_id,blogger_blog_id,blogger_blog_url,updated_at) VALUES (?,?,?,?) ON CONFLICT(local_blog_id) DO UPDATE SET blogger_blog_id=excluded.blogger_blog_id,blogger_blog_url=excluded.blogger_blog_url,updated_at=excluded.updated_at"
    ).bind(blog.id,String(match.id),match.url || "",new Date().toISOString()).run();
    mappings.push({local_blog_id:blog.id,blog_name:blog.name,blogger_blog_id:match.id,url:match.url});
  }
  return {mappings,remote_count:remote.length};
}
async function createBloggerDraft(env, data) {
  await ensureBloggerTables(env);
  const blog = await env.DB.prepare("SELECT * FROM blogs WHERE id=?").bind(Number(data.blog_id)).first();
  if (!blog) throw new Error("Selected local blog does not exist.");
  const token = await bloggerAccessToken(env);
  let mapping = await env.DB.prepare("SELECT * FROM blogger_blog_map WHERE local_blog_id=?").bind(blog.id).first();
  if (!mapping) {
    await syncBloggerMappings(env,token);
    mapping = await env.DB.prepare("SELECT * FROM blogger_blog_map WHERE local_blog_id=?").bind(blog.id).first();
  }
  if (!mapping) throw new Error("This blog URL was not found in the connected Google account. Confirm the correct Google account owns it, then use Sync Blogger Blogs.");
  const labels = clean(data.category,180).split(",").map(x=>x.trim()).filter(Boolean).slice(0,20);
  const publishNow = data.publish === true;
  const res = await fetch("https://www.googleapis.com/blogger/v3/blogs/" + encodeURIComponent(mapping.blogger_blog_id) + "/posts/?isDraft=" + (publishNow ? "false" : "true"),{
    method:"POST",
    headers:{Authorization:"Bearer " + token,"Content-Type":"application/json"},
    body:JSON.stringify({kind:"blogger#post",title:clean(data.title,300),content:safeArticleHTML(data.content),labels})
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error && result.error.message || (publishNow ? "Blogger publish failed." : "Blogger draft save failed."));
  return {success:true,published:publishNow,status:publishNow?"published":"draft",blogger_post_id:result.id,blogger_url:result.url || "",blog_name:blog.name};
}

async function generateImageAssets(env, suggestions, articleContext = {}) {
  if (!env.CF_ACCOUNT_ID || !env.CF_IMAGES_TOKEN) {
    return {status:"not_configured",images:[],message:"Set CF_ACCOUNT_ID and CF_IMAGES_TOKEN to enable generated image files and public hosting."};
  }
  if (!env.AI || typeof env.AI.run !== "function") {
    return {status:"ai_binding_missing",images:[],message:"Workers AI binding AI is missing. Configure the AI binding in Cloudflare Worker settings."};
  }
  const list = (Array.isArray(suggestions) ? suggestions : []).slice(0,4);
  if (!list.length) return {status:"no_prompts",images:[],message:"Article generator returned no image prompts. Check image_suggestions in the generation response."};
  const images = await Promise.all(list.map(async (item,index) => {
    try {
      const imageBrief = [
        "Create one polished original AI digital DRAWING / illustrated editorial poster, not a photograph or stock photo. Match this visual style: vivid professional semi-realistic cartoon portrait illustration, bold clean linework, smooth painterly shading, expressive recognizable subject, cinematic studio lighting, rich blue-and-gold color palette, dramatic film-set atmosphere, detailed background props, polished magazine-cover composition. Use this illustrated drawing style consistently for every article image, adapting the subject and scene to the exact topic and section.",
        "WEBSITE NICHE: " + clean(articleContext.niche || "Not specified",240) + ".",
        "EXACT ARTICLE TOPIC: " + clean(articleContext.topic || "Not specified",300) + ".",
        "ARTICLE TITLE: " + clean(articleContext.title || "",300) + ".",
        "ARTICLE CATEGORY: " + clean(articleContext.category || "",160) + ".",
        "THIS IMAGE'S SECTION: " + clean(item.section_topic || item.placement || articleContext.topic || "",300) + ".",
        "IMAGE ALT DESCRIPTION: " + clean(item.alt || "",240) + ".",
        "VISUAL TYPE: " + clean(item.visual_type || "editorial illustration",120) + ".",
        "SECTION-SPECIFIC VISUAL BRIEF: " + clean(item.prompt || "",900) + ".",
        "NICHE VISUAL MATCH: For Bollywood articles, make the image unmistakably film-entertainment related and specific to the named movie, celebrity, trailer, event or article section; do not create generic news imagery. For Urdu poetry, create an appropriate literary/poetic scene that matches the exact verse, theme, emotion and section (such as calligraphy-free poetry book, ink pen, moonlit setting, symbolic romantic/sad imagery); never use Bollywood celebrity or unrelated news visuals.",
        "The illustration must visibly represent the exact article topic and this section, not merely the broad website niche. Use topic-recognizable subjects, objects, setting and visual details. Do not substitute a generic image, unrelated subject, or generic industry icon. If the topic names a specific real-world subject, depict that subject accurately without inventing identifying details.",
        "Use the same polished colorful digital-drawing style as a cinematic celebrity/film-set illustration: strong visual storytelling, bold outlines, smooth shading, professional lighting, and topic-specific scene details. Keep the image visually appealing and article-ready. No text, letters, logos, watermarks, borders, collages, or image grids."
      ].join("\\n");
      const output = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", {
        prompt:clean(imageBrief,1800),
        steps:4
      });
      let bytes;
      if (output instanceof ArrayBuffer) bytes = new Uint8Array(output);
      else if (output && output.image instanceof ArrayBuffer) bytes = new Uint8Array(output.image);
      else if (output && typeof output.image === "string") bytes = base64Bytes(output.image);
      else if (output instanceof Uint8Array) bytes = output;
      else throw new Error("Image model returned an unsupported format.");
      // Flux commonly returns PNG bytes; detect signature instead of mislabeling them as JPEG.
      let mime = "image/png";
      let extension = ".png";
      if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
        mime = "image/jpeg";
        extension = ".jpg";
      } else if (!(bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)) {
        throw new Error("Workers AI image output is not a recognized PNG or JPEG file (bytes: " + bytes.length + ").");
      }
      const form = new FormData();
      form.append("file",new Blob([bytes],{type:mime}),"apdm-" + Date.now() + "-" + index + extension);
      form.append("metadata",JSON.stringify({alt:item.alt || "",source:"Auto Post Draft Manager"}));
      const upload = await fetch("https://api.cloudflare.com/client/v4/accounts/" + env.CF_ACCOUNT_ID + "/images/v1",{
        method:"POST",
        headers:{Authorization:"Bearer " + env.CF_IMAGES_TOKEN},
        body:form
      });
      const rawUpload = await upload.text();
      let data = {};
      try { data = rawUpload ? JSON.parse(rawUpload) : {}; } catch {}
      if (!upload.ok || !data.success) {
        const detail = (data.errors || []).map(e => e.message || e.code).filter(Boolean).join("; ");
        throw new Error("Cloudflare Images upload HTTP " + upload.status + ": " + (detail || rawUpload.slice(0,400) || "Upload failed."));
      }
      const variants = data.result && Array.isArray(data.result.variants) ? data.result.variants : [];
      const publicUrl = variants.find(v=>v.startsWith("https://imagedelivery.net/")) || variants[0];
      if (!publicUrl || !publicUrl.startsWith("https://imagedelivery.net/")) throw new Error("Upload completed but Cloudflare returned no valid public image URL.");
      // Do not HEAD-check Cloudflare delivery URLs: image delivery/custom variants can reject HEAD
      // even when normal browser GET rendering works. Verify the URL shape and trust the Images API upload result.
      let delivery;
      try { delivery = new URL(publicUrl); } catch { throw new Error("Cloudflare Images returned a malformed delivery URL."); }
      if (delivery.protocol !== "https:" || delivery.hostname !== "imagedelivery.net" || !delivery.pathname.split("/").filter(Boolean).length) {
        throw new Error("Cloudflare Images returned an invalid public delivery URL.");
      }
      return {success:true,url:delivery.href,alt:item.alt || item.section_topic || articleContext.topic || "Article illustration",placement:item.placement || "",section_topic:item.section_topic || "",mime_type:mime,image_id:data.result.id};
    } catch (error) {
      return {success:false,error:error.message,alt:item.alt || "",placement:item.placement || ""};
    }
  }));
  return {status:images.some(x=>x.success)?"generated":"failed",images,message:images.filter(x=>x.success).length + " of " + images.length + " images generated."};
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
    "\nSaved topic research context: " + JSON.stringify(researchDetails).slice(0,4500) +
    "\nReturn JSON keys: search_intent, primary_question, direct_answer, secondary_keywords, related_topics, entities (name and relevance), related_questions, outline, content_gaps, unique_value_angle, factual_cautions.",
    2600
  );
  let brief;
  try { brief = aiJSON(briefText); }
  catch { brief = {search_intent:"Informational",primary_question:keyword,direct_answer:"",secondary_keywords:[],related_topics:[],entities:[],related_questions:[],outline:[],content_gaps:[],unique_value_angle:"Answer the reader's question with practical detail.",factual_cautions:["Verify current facts before publishing."]}; }

  const prompt = [
    "Write an original, genuinely useful article in " + clean(data.language || "English",40) + ".",
    "Return ONLY valid JSON with title, keyword, category, description, content, image_suggestions.",
    "STRICT TOPIC LOCK / NO TOPIC DRIFT: The PRIMARY topic is exactly: " + keyword + ". This exact topic is the article subject, not just a keyword hint. Stay on it from title and H1 through every H2/H3, paragraph, list, image and FAQ. Do not broaden into a different topic, adjacent person/product, general category, unrelated news, or generic filler. The title and first H1 must clearly state this topic. The opening paragraph must answer the question about this exact topic. Every section must directly explain a relevant part of this exact topic; remove sections that do not. If a working title is supplied, use it only if it accurately matches the primary topic: " + clean(data.title || "",300) + ".",
    "STRICT NICHE MATCH: Website niche is " + niche.niche + ". Bollywood sites must produce only Bollywood/Hindi film industry news, stars, actors, films, trailers, OTT, reviews, awards or box-office content that directly matches the chosen topic. Urdu poetry sites must produce only Urdu poetry/Shayari/literary content directly matching the chosen topic, with accurate Urdu verses/poet context and explanations; never drift into general news or Bollywood. The entire article, title, category, FAQs and all image concepts must fit both the selected topic and this website niche.",
    "The content field must contain the FULL finished article in one continuous semantic HTML document, not a teaser, outline, multipart response, or instructions to continue. Use one H1, logical topic-specific H2/H3, direct answer near the start, useful paragraphs, lists where useful, and 4-6 FAQs with direct answers. Do not split the article into separate output parts or place article sections only in seo_brief.",
    "BLOGGER ARTICLE FORMAT REFERENCE: Build content as one complete <article>...</article> HTML block, matching a polished movie-guide/editorial post: one <h1> headline with topic and useful details; 2 informative intro paragraphs; a relevant featured image figure; specific <h2> sections; concise paragraphs; cast/specification details as <ul><li> where appropriate; additional inline image figures between relevant sections; audience/review or practical information only when verifiable; legitimate external reference links when useful; 4-6 <h3> FAQ questions followed by direct <p> answers; and a concluding paragraph. Adapt sections to the actual subject—do not force movie-only sections on other niches. Use Blogger-compatible simple HTML only. Every image figure must have <img src=\"REAL_HOSTED_IMAGE_URL\" alt=\"descriptive alt text\"> and optional <figcaption>; never output image-generation prompts, placeholder URLs, empty alt attributes, or a separate image-prompt block inside the article body.",
    "ALL SEO OPTIMIZATION MUST BE APPLIED NATURALLY INSIDE THE ARTICLE CONTENT, not shown as a separate SEO report, checklist, research brief, keyword dump, score, or instructions outside the article. Use search intent, direct answer, semantically related terms, relevant entities, topical subtopics, clear H2/H3 structure, useful internal links, accurate external citations when available, descriptive image alt text, and concise FAQ answers organically in the article. Do not expose planning notes to readers.",
    "Answer the actual search question about the exact primary topic. Cover only directly relevant related topics, entities, secondary concepts and user questions naturally. Keep every heading and FAQ specific to the primary topic. Avoid filler, repetition, keyword stuffing and copied wording.",
    "PEOPLE-FIRST / SEMANTIC SEO EDITORIAL RULES: First infer the dominant intent (informational, navigational, commercial or transactional) and the reader’s real task. Start with a concise, standalone answer to the main question in the first 1–2 paragraphs, then explain how/why/when, steps, eligibility, comparisons, costs, limitations, examples or troubleshooting only where the subject requires them. Cover relevant entities, synonyms, related subtopics, context and natural follow-up questions; do not dump keyword lists or force unrelated entities. Use a single descriptive H1, meaningful H2s in a logical journey, H3s only as nested subsections, short readable paragraphs, bullets/numbered steps and tables only when they genuinely clarify. Avoid vague headings, repeated intros/conclusions, padded word counts, keyword stuffing and templated filler. Give specific actionable detail, original synthesis, examples or clear caveats that add value beyond a generic summary. Keep title, meta description, opening, headings and article body aligned with the same search intent; no clickbait. FAQs must be distinct, realistic query-style questions with direct non-repetitive answers, and must not merely repeat headings. Internal links: use existing site feed URLs only, link to relevant supporting posts naturally with descriptive anchors, never invent URLs or force links. External links: use only known credible primary/official sources or URLs present in the research results; link only when they support a factual claim, and do not fabricate source names or URLs. If trustworthy sources are unavailable, do not pretend the article is researched or cited; identify current facts needing human verification. AdSense/publisher quality: no scraped/rewritten/copied article, misleading claims, thin content, fake author expertise, unsupported medical/financial/legal advice, excessive affiliate/promotional language, or ad-like filler. Keep editorial content distinct from ads and sponsorships. Content must stand alone as useful information; an article quality checklist is not a guarantee of AdSense approval or Google rankings.",
    "LINK RULE: " + clean(data.link_strategy || "Both internal and external", 80) + ". Follow this choice strictly.",
    "QUALITY SETTINGS: " + JSON.stringify(data.quality_settings || {}) + ". Apply enabled settings; do not force disabled items.",
    "IMAGE PREFERENCE: " + clean(data.image_preference || "3-4 relevant images", 80) + ". Produce at least three useful visual suggestions unless the topic genuinely does not benefit from visuals.",
    "Use only these internal links when relevant: " + JSON.stringify(internal),
    "Use only these source headlines as research leads; never invent a source URL: " + JSON.stringify(research.filter(x => x.link)),
    "Do not fabricate facts, quotes, dates, statistics, sources, credentials or poet attributions. Mark uncertain/current facts for human review.",
    "Target about " + Math.max(700,Math.min(2200,Number(data.word_count)||1100)) + " useful words.",
    poetry ? "URDU POETRY PROFILE: prose, headings, meta description, FAQs and alt text must be English. Poetry lines must be authentic Urdu script inside <blockquote dir=\"rtl\" lang=\"ur\">. Explain meaning and emotion in English outside poetry blocks. Never use Roman Urdu." : "",
    "Create exactly 3 or 4 distinct, topic-specific image suggestions, each with placement, section_topic, poetry_reference, poetry_meaning, emotion, prompt, alt, visual_type. Design them as polished editorial promotional-poster / magazine-cover style visuals that make the article more engaging (strong focal subject, clean composition, high-contrast tasteful color palette, cinematic lighting, professional graphic-design feel), but NOT as ads selling a product and NOT with fake text, prices, logos, badges, watermark or call-to-action text. Each image must illustrate a different useful section or the featured topic; avoid duplicates and generic stock-style scenes. Compose for 16:9 web article display and legibility at mobile size. Alt must be concise descriptive accessibility text (roughly 8-18 words) describing what is actually depicted and its exact-topic relevance; never empty or keyword-stuffed. section_topic should copy a clear phrase from a real H2 heading. Every visual must depict the exact primary topic and match a specific relevant H2. When images are generated and hosted, insert actual hosted image URLs as figure/img/figcaption HTML immediately below their matching H2 inside the FULL content field. Never leave hosted image URLs only in a separate suggestions object; Blogger draft content must contain inline images. If actual images cannot be generated, return honest prompts-only status; never fake image URLs or claim prompt text is an embedded image. Motion-poster GIF must be assembled from actual generated/hosted visuals, not fake animation claims; preserve descriptive alt text and include a caption that accurately says it is an animated visual.",
    "Use meta description under 160 characters. No scripts, style tags, fake links, or schema scripts."
  ].join("\n");
  const article = aiJSON(await askAI(env, "You are a senior people-first content strategist, semantic SEO researcher, fact-conscious journalist and AdSense-quality editor. Write genuinely useful original material that satisfies real search intent. Output valid JSON only. Never promise Google ranking or AdSense approval. Do not imitate or paraphrase one source too closely. Research leads are not evidence; use verifiable sources only and do not fabricate citations.", prompt, 8500));
  const images = Array.isArray(article.image_suggestions) ? article.image_suggestions.slice(0,4) : [];
  while (images.length < 3) images.push({
    placement:images.length ? "Relevant section image" : "Featured image",
    section_topic:keyword, poetry_reference:"", poetry_meaning:"", emotion:"",
    prompt:"Original editorial visual about " + keyword + ", no text, no logos, no watermark.",
    alt:keyword + " editorial illustration", visual_type:"image"
  });
  const tokenize = value => new Set(String(value || "").toLowerCase().split(/[^a-z0-9]+/).filter(x => x.length > 2));
  const topicTokens = tokenize(keyword + " " + (article.title || ""));
  const duplicateCandidates = internal.map(post => {
    const tokens = tokenize(post.title);
    const common = [...topicTokens].filter(token => tokens.has(token)).length;
    const score = topicTokens.size ? common / topicTokens.size : 0;
    return {title:post.title,url:post.url,topic_overlap:Math.round(score * 100)};
  }).filter(post => post.topic_overlap >= 40).sort((a,b) => b.topic_overlap-a.topic_overlap).slice(0,5);
  return {
    title:clean(article.title || data.title || keyword,300),
    keyword:keyword,
    category:clean(article.category || data.category || niche.category,180),
    description:clean(article.description,160),
    content:safeArticleHTML(article.content || ""),
    image_suggestions:images,
    seo_brief:brief,
    internal_links_found:internal.length,
    research_signals:research.length,
    duplicate_review:{checked_existing_post_titles:internal.length,potential_topic_overlaps:duplicateCandidates,warning:"This is a title/topic overlap check, not a plagiarism detector."},
    image_generation_status:"prompts_only",
    generated_images:[],
    model:AI_MODEL,
    word_count_target:Number(data.word_count)||1100,
    content_profile:poetry ? "urdu_poetry_english_article" : "standard"
  };
}



async function ensureUserBloggerTables(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS saas_blogger_accounts (user_id TEXT PRIMARY KEY,email TEXT NOT NULL,refresh_token_enc TEXT NOT NULL,updated_at TEXT NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS saas_blogger_states (state TEXT PRIMARY KEY,user_id TEXT NOT NULL,created_at TEXT NOT NULL)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS saas_blogger_blog_map (user_id TEXT NOT NULL,local_blog_id INTEGER NOT NULL,blogger_blog_id TEXT NOT NULL,blogger_blog_url TEXT,updated_at TEXT NOT NULL,PRIMARY KEY(user_id,local_blog_id),FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE)").run();
}
function userBloggerRedirectUri(request,env) {
  return env.GOOGLE_BLOGGER_REDIRECT_URI || new URL(request.url).origin + "/api/saas/blogger/callback";
}
function normalizeBlogUrl(value) {
  return String(value || "").replace(/^https?:\/\//i,"").replace(/^www\./i,"").replace(/\/+$/,"").toLowerCase();
}
async function userBloggerAccessToken(env,userId) {
  await ensureUserBloggerTables(env);
  const account=await env.DB.prepare("SELECT * FROM saas_blogger_accounts WHERE user_id=?").bind(userId).first();
  if(!account) throw new Error("Connect your Google Blogger account first.");
  const refresh=await decryptRefreshToken(account.refresh_token_enc,env.TOKEN_ENCRYPTION_KEY);
  const tokenRes=await fetch("https://oauth2.googleapis.com/token",{
    method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,refresh_token:refresh,grant_type:"refresh_token"})
  });
  const tokenData=await tokenRes.json();
  if(!tokenRes.ok||!tokenData.access_token) throw new Error(tokenData.error_description||tokenData.error||"Could not refresh Blogger access.");
  return tokenData.access_token;
}
async function syncUserBloggerBlogs(env,userId,accessToken) {
  await ensureUserBloggerTables(env);
  const remoteRes=await fetch("https://www.googleapis.com/blogger/v3/users/self/blogs?fetchUserInfo=true",{headers:{Authorization:"Bearer "+accessToken}});
  const remoteData=await remoteRes.json();
  if(!remoteRes.ok) throw new Error(remoteData.error?.message||"Could not retrieve Blogger blogs.");
  const local=await env.DB.prepare("SELECT id,name,url FROM blogs WHERE owner_id=?").bind(userId).all();
  const mappings=[];
  for(const blog of local.results||[]) {
    const match=(remoteData.items||[]).find(item=>normalizeBlogUrl(item.url)===normalizeBlogUrl(blog.url));
    if(!match) continue;
    await env.DB.prepare("INSERT INTO saas_blogger_blog_map (user_id,local_blog_id,blogger_blog_id,blogger_blog_url,updated_at) VALUES (?,?,?,?,?) ON CONFLICT(user_id,local_blog_id) DO UPDATE SET blogger_blog_id=excluded.blogger_blog_id,blogger_blog_url=excluded.blogger_blog_url,updated_at=excluded.updated_at")
      .bind(userId,blog.id,String(match.id),match.url||"",new Date().toISOString()).run();
    mappings.push({local_blog_id:blog.id,blog_name:blog.name,blogger_blog_id:String(match.id),url:match.url||""});
  }
  return {mappings,remote_count:(remoteData.items||[]).length,unmatched_local:(local.results||[]).filter(b=>!mappings.some(m=>m.local_blog_id===b.id)).map(b=>({id:b.id,name:b.name,url:b.url}))};
}

async function ensureSaaSAuthTables(env) {
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE COLLATE NOCASE,password_hash TEXT NOT NULL,password_salt TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'user',created_at TEXT NOT NULL,last_login_at TEXT)").run();
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS user_sessions (token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires_at TEXT NOT NULL,created_at TEXT NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE)").run();
 await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id)").run();
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS auth_rate_limits (bucket_key TEXT PRIMARY KEY,window_started_at TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0)").run();
}
async function ensureGoogleAuthTables(env) {
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS google_auth_states (state TEXT PRIMARY KEY,created_at TEXT NOT NULL)").run();
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS google_auth_links (google_sub TEXT PRIMARY KEY,user_id TEXT NOT NULL UNIQUE,email TEXT NOT NULL,created_at TEXT NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE)").run();
}
function googleSignInRedirectUri(request,env) {
 return env.GOOGLE_AUTH_REDIRECT_URI || new URL(request.url).origin + "/api/auth/google/callback";
}
async function consumeAuthRateLimit(env,request,email,action) {
 const now=new Date(),nowIso=now.toISOString(),cutoff=new Date(now.getTime()-15*60*1000).toISOString();
 const ip=request.headers.get("CF-Connecting-IP")||"unknown";
 const keys=[action+":ip:"+await hashSessionToken(ip)];
 if(email) keys.push(action+":email:"+await hashSessionToken(email));
 let allowed=true;
 for(const key of keys) {
  await env.DB.prepare("INSERT INTO auth_rate_limits (bucket_key,window_started_at,attempts) VALUES (?,?,1) ON CONFLICT(bucket_key) DO UPDATE SET attempts=CASE WHEN auth_rate_limits.window_started_at < ? THEN 1 ELSE auth_rate_limits.attempts+1 END,window_started_at=CASE WHEN auth_rate_limits.window_started_at < ? THEN excluded.window_started_at ELSE auth_rate_limits.window_started_at END")
   .bind(key,nowIso,cutoff,cutoff).run();
  const row=await env.DB.prepare("SELECT attempts FROM auth_rate_limits WHERE bucket_key=?").bind(key).first();
  if(Number(row?.attempts||0)>8) allowed=false;
 }
 await env.DB.prepare("DELETE FROM auth_rate_limits WHERE window_started_at < ?").bind(new Date(now.getTime()-48*60*60*1000).toISOString()).run();
 return allowed;
}

function bytesToHex(bytes) { return Array.from(new Uint8Array(bytes)).map(x=>x.toString(16).padStart(2,"0")).join(""); }
async function hashSessionToken(token) { return bytesToHex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))); }
async function passwordDigest(password,salt) {
 const material=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);
 return bytesToHex(await crypto.subtle.deriveBits({name:"PBKDF2",salt:new TextEncoder().encode(salt),iterations:210000,hash:"SHA-256"},material,256));
}
async function createUserSession(env,userId) {
 const token=bytesToHex(crypto.getRandomValues(new Uint8Array(32))),tokenHash=await hashSessionToken(token),now=new Date(),expires=new Date(now.getTime()+30*86400000).toISOString();
 await env.DB.prepare("INSERT INTO user_sessions (token_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)").bind(tokenHash,userId,expires,now.toISOString()).run();
 return {token,expires_at:expires};
}
async function resolveUserSession(env,request) {
 const header=request.headers.get("Authorization")||"",token=header.startsWith("Bearer ")?header.slice(7):"";
 if(!token)return null;
 const tokenHash=await hashSessionToken(token);
 const row=await env.DB.prepare("SELECT users.id,users.email,users.role,user_sessions.expires_at FROM user_sessions JOIN users ON users.id=user_sessions.user_id WHERE user_sessions.token_hash=?").bind(tokenHash).first();
 if(!row||Date.parse(row.expires_at)<=Date.now()){if(row)await env.DB.prepare("DELETE FROM user_sessions WHERE token_hash=?").bind(tokenHash).run();return null;}
 return row;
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
        bloggerOAuth: env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.TOKEN_ENCRYPTION_KEY ? "configured" : "needs_setup",
        autoPublishing: false,
        message: "Draft-only management system"
      });
    }


    if (path === "/oauth/google/callback" && method === "GET") {
      try {
        if (!env.DB || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.TOKEN_ENCRYPTION_KEY) {
          return new Response("OAuth setup incomplete. Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and TOKEN_ENCRYPTION_KEY.",{status:503});
        }
        await ensureBloggerTables(env);
        const state = url.searchParams.get("state") || "";
        const code = url.searchParams.get("code") || "";
        const saved = await env.DB.prepare("SELECT state,created_at FROM blogger_oauth_state WHERE state=?").bind(state).first();
        const stateAge = saved ? Date.now() - Date.parse(saved.created_at) : Number.POSITIVE_INFINITY;
        if (!saved || !code || stateAge > 15 * 60 * 1000) {
          if (saved) await env.DB.prepare("DELETE FROM blogger_oauth_state WHERE state=?").bind(state).run();
          return new Response("OAuth state invalid or expired. Return to the dashboard and reconnect.",{status:400});
        }
        await env.DB.prepare("DELETE FROM blogger_oauth_state WHERE state=?").bind(state).run();
        const tokenRes = await fetch("https://oauth2.googleapis.com/token",{
          method:"POST",
          headers:{"Content-Type":"application/x-www-form-urlencoded"},
          body:new URLSearchParams({
            code,client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,
            redirect_uri:googleRedirectUri(request,env),grant_type:"authorization_code"
          })
        });
        const tokenData = await tokenRes.json();
        if (!tokenRes.ok || !tokenData.refresh_token) {
          return new Response("Google authorization failed: " + (tokenData.error_description || tokenData.error || "Refresh token missing. Revoke app access and reconnect with consent."),{status:400});
        }
        const encrypted = await encryptRefreshToken(tokenData.refresh_token,env.TOKEN_ENCRYPTION_KEY);
        const profileRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo",{headers:{Authorization:"Bearer " + tokenData.access_token}});
        const profile = profileRes.ok ? await profileRes.json() : {};
        await env.DB.prepare("INSERT INTO blogger_auth (id,email,refresh_token_enc,updated_at) VALUES (1,?,?,?) ON CONFLICT(id) DO UPDATE SET email=excluded.email,refresh_token_enc=excluded.refresh_token_enc,updated_at=excluded.updated_at")
          .bind(clean(profile.email,250),encrypted,new Date().toISOString()).run();
        const target = env.DASHBOARD_URL || "https://solangikhalil92-star.github.io/Auto-Post-Draft-Manager/";
        return Response.redirect(target + (target.includes("?")?"&":"?") + "blogger_connected=1",302);
      } catch (error) {
        return new Response("OAuth error: " + error.message,{status:500});
      }
    }

    if (!env.DB) {
      return response({ error: "Database not configured" }, 503);
    }


    // Public SaaS authentication foundation. Existing content APIs remain admin-only
    // until every query is migrated to enforce owner_id isolation.

    if (path === "/api/saas/blogger/callback" && method === "GET") {
      try {
        if(!env.DB||!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET||!env.TOKEN_ENCRYPTION_KEY) {
          return new Response("Blogger OAuth is not configured. Check Worker secrets.",{status:503});
        }
        await ensureUserBloggerTables(env);
        const state=url.searchParams.get("state")||"",code=url.searchParams.get("code")||"",oauthError=url.searchParams.get("error")||"";
        const saved=state?await env.DB.prepare("SELECT user_id,created_at FROM saas_blogger_states WHERE state=?").bind(state).first():null;
        const target=env.DASHBOARD_URL||"https://solangikhalil92-star.github.io/Auto-Post-Draft-Manager/saas.html";
        const finish=(status)=>Response.redirect(target+(target.includes("?")?"&":"?")+"blogger_oauth="+encodeURIComponent(status),302);
        if(oauthError) { if(saved) await env.DB.prepare("DELETE FROM saas_blogger_states WHERE state=?").bind(state).run(); return finish("denied"); }
        if(!saved||!code||Date.now()-Date.parse(saved.created_at)>15*60*1000) {
          if(saved) await env.DB.prepare("DELETE FROM saas_blogger_states WHERE state=?").bind(state).run();
          return finish("expired");
        }
        await env.DB.prepare("DELETE FROM saas_blogger_states WHERE state=?").bind(state).run();
        const tokenRes=await fetch("https://oauth2.googleapis.com/token",{
          method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
          body:new URLSearchParams({code,client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:userBloggerRedirectUri(request,env),grant_type:"authorization_code"})
        });
        const tokenData=await tokenRes.json();
        if(!tokenRes.ok||!tokenData.refresh_token) return finish("token_error");
        const profileRes=await fetch("https://www.googleapis.com/oauth2/v2/userinfo",{headers:{Authorization:"Bearer "+tokenData.access_token}});
        const profile=profileRes.ok?await profileRes.json():{};
        const email=clean(profile.email,254).toLowerCase();
        if(!email||profile.verified_email!==true) return finish("profile_error");
        const encrypted=await encryptRefreshToken(tokenData.refresh_token,env.TOKEN_ENCRYPTION_KEY);
        await env.DB.prepare("INSERT INTO saas_blogger_accounts (user_id,email,refresh_token_enc,updated_at) VALUES (?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,refresh_token_enc=excluded.refresh_token_enc,updated_at=excluded.updated_at")
          .bind(saved.user_id,email,encrypted,new Date().toISOString()).run();
        await env.DB.prepare("DELETE FROM saas_blogger_blog_map WHERE user_id=?").bind(saved.user_id).run();
        return finish("connected");
      } catch(error) {
        console.error("Per-user Blogger OAuth callback failed",String(error&&error.stack||error));
        const target=env.DASHBOARD_URL||"https://solangikhalil92-star.github.io/Auto-Post-Draft-Manager/saas.html";
        return Response.redirect(target+(target.includes("?")?"&":"?")+"blogger_oauth=error",302);
      }
    }

    if (path.startsWith("/api/auth/")) {
      if (!env.DB) return response({error:"Database not configured"},503);
      try {
        await ensureSaaSAuthTables(env);
        if(path==="/api/auth/google/start"&&method==="GET"){
          if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET)return response({error:"Google Sign-In is not configured on this Worker. Configure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET."},503);
          await ensureGoogleAuthTables(env);
          const state=bytesToHex(crypto.getRandomValues(new Uint8Array(24)));
          await env.DB.prepare("INSERT INTO google_auth_states (state,created_at) VALUES (?,?)").bind(state,new Date().toISOString()).run();
          const params=new URLSearchParams({
            client_id:env.GOOGLE_CLIENT_ID,
            redirect_uri:googleSignInRedirectUri(request,env),
            response_type:"code",
            scope:"openid email profile",
            state,
            prompt:"select_account"
          });
          return Response.redirect("https://accounts.google.com/o/oauth2/v2/auth?"+params.toString(),302);
        }
        if(path==="/api/auth/google/callback"&&method==="GET"){
          const state=url.searchParams.get("state")||"",code=url.searchParams.get("code")||"",error=url.searchParams.get("error")||"";
          const target=env.DASHBOARD_URL||"https://solangikhalil92-star.github.io/Auto-Post-Draft-Manager/";
          const params=new URLSearchParams();
          if(error)params.set("google_error",error);
          else if(code&&state){params.set("google_code",code);params.set("google_state",state);}
          else params.set("google_error","invalid_callback");
          return Response.redirect(target+(target.includes("?")?"&":"?")+params.toString(),302);
        }
        if(path==="/api/auth/google/exchange"&&method==="POST"){
          if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET)return response({error:"Google Sign-In is not configured on this Worker."},503);
          await ensureGoogleAuthTables(env);
          const data=await request.json(),code=String(data.code||""),state=String(data.state||"");
          if(!code||!state)return response({error:"Google authorization code or state is missing."},400);
          const saved=await env.DB.prepare("SELECT state,created_at FROM google_auth_states WHERE state=?").bind(state).first();
          if(!saved||Date.now()-Date.parse(saved.created_at)>15*60*1000){
            if(saved)await env.DB.prepare("DELETE FROM google_auth_states WHERE state=?").bind(state).run();
            return response({error:"Google sign-in session expired. Please try again."},400);
          }
          await env.DB.prepare("DELETE FROM google_auth_states WHERE state=?").bind(state).run();
          const tokenRes=await fetch("https://oauth2.googleapis.com/token",{
            method:"POST",
            headers:{"Content-Type":"application/x-www-form-urlencoded"},
            body:new URLSearchParams({code,client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:googleSignInRedirectUri(request,env),grant_type:"authorization_code"})
          });
          const tokenData=await tokenRes.json();
          if(!tokenRes.ok||!tokenData.access_token)return response({error:tokenData.error_description||tokenData.error||"Google token exchange failed."},401);
          const profileRes=await fetch("https://www.googleapis.com/oauth2/v2/userinfo",{headers:{Authorization:"Bearer "+tokenData.access_token}});
          const profile=await profileRes.json();
          const email=clean(profile.email,254).toLowerCase(),googleSub=String(profile.id||"");
          if(!profileRes.ok||!googleSub||!email||profile.verified_email!==true)return response({error:"Google did not return a verified email address."},401);
          let linked=await env.DB.prepare("SELECT user_id FROM google_auth_links WHERE google_sub=?").bind(googleSub).first();
          let userId=linked&&linked.user_id;
          if(!userId){
            const existing=await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first();
            userId=existing&&existing.id;
            if(!userId){
              userId=crypto.randomUUID();
              const salt=bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
              const unusablePassword=bytesToHex(crypto.getRandomValues(new Uint8Array(48)));
              const digest=await passwordDigest(unusablePassword,salt);
              await env.DB.prepare("INSERT INTO users (id,email,password_hash,password_salt,role,created_at,last_login_at) VALUES (?,?,?,?,'user',?,?)")
                .bind(userId,email,digest,salt,new Date().toISOString(),new Date().toISOString()).run();
            } else {
              await env.DB.prepare("UPDATE users SET last_login_at=? WHERE id=?").bind(new Date().toISOString(),userId).run();
            }
            await env.DB.prepare("INSERT INTO google_auth_links (google_sub,user_id,email,created_at) VALUES (?,?,?,?)")
              .bind(googleSub,userId,email,new Date().toISOString()).run();
          } else {
            await env.DB.prepare("UPDATE users SET last_login_at=? WHERE id=?").bind(new Date().toISOString(),userId).run();
          }
          const user=await env.DB.prepare("SELECT id,email,role FROM users WHERE id=?").bind(userId).first();
          if(!user)return response({error:"Could not create your account. Please try again."},500);
          return response({success:true,user,...await createUserSession(env,userId)});
        }
        if (path === "/api/auth/signup" && method === "POST") {
          const data=await request.json(),email=clean(data.email,254).toLowerCase(),password=String(data.password||"");
          if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return response({error:"Enter a valid email address."},400);
          if(password.length<10||password.length>128)return response({error:"Password must be 10–128 characters."},400);
          if(!await consumeAuthRateLimit(env,request,email,"signup"))return response({error:"Too many signup attempts. Please wait 15 minutes and try again."},429);
          if(await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first())return response({error:"An account with this email already exists."},409);
          const id=crypto.randomUUID(),salt=bytesToHex(crypto.getRandomValues(new Uint8Array(16))),digest=await passwordDigest(password,salt);
          await env.DB.prepare("INSERT INTO users (id,email,password_hash,password_salt,role,created_at) VALUES (?,?,?,?, 'user', ?)").bind(id,email,digest,salt,new Date().toISOString()).run();
          return response({success:true,user:{id,email,role:"user"},...await createUserSession(env,id)},201);
        }
        if(path==="/api/auth/login"&&method==="POST"){
          const data=await request.json(),email=clean(data.email,254).toLowerCase(),password=String(data.password||"");
          if(!await consumeAuthRateLimit(env,request,email,"login"))return response({error:"Too many login attempts. Please wait 15 minutes and try again."},429);
          const user=await env.DB.prepare("SELECT id,email,password_hash,password_salt,role FROM users WHERE email=?").bind(email).first();
          if(!user||!password||await passwordDigest(password,user.password_salt)!==user.password_hash)return response({error:"Email or password is incorrect."},401);
          await env.DB.prepare("UPDATE users SET last_login_at=? WHERE id=?").bind(new Date().toISOString(),user.id).run();
          return response({success:true,user:{id:user.id,email:user.email,role:user.role},...await createUserSession(env,user.id)});
        }
        if(path==="/api/auth/me"&&method==="GET"){
          const user=await resolveUserSession(env,request);
          return user?response({authenticated:true,user:{id:user.id,email:user.email,role:user.role},expires_at:user.expires_at}):response({authenticated:false},401);
        }
        if(path==="/api/auth/logout"&&method==="POST"){
          const h=request.headers.get("Authorization")||"",token=h.startsWith("Bearer ")?h.slice(7):"";
          if(token)await env.DB.prepare("DELETE FROM user_sessions WHERE token_hash=?").bind(await hashSessionToken(token)).run();
          return response({success:true});
        }
        return response({error:"Authentication route not found"},404);
      }catch(error){return response({error:"Authentication service error. Please try again."},500);}
    }


    // Tenant-scoped free SaaS API. These routes never read or modify legacy-admin rows.
    if (path.startsWith("/api/saas/")) {
      const user = await resolveUserSession(env, request);
      if (!user) return response({error:"Please sign in to continue."},401);
      try {

        if(path==="/api/saas/blogger/status" && method==="GET") {
          await ensureUserBloggerTables(env);
          const account=await env.DB.prepare("SELECT email,updated_at FROM saas_blogger_accounts WHERE user_id=?").bind(user.id).first();
          const maps=await env.DB.prepare("SELECT local_blog_id,blogger_blog_id,blogger_blog_url FROM saas_blogger_blog_map WHERE user_id=?").bind(user.id).all();
          return response({connected:!!account,email:account?.email||"",connected_at:account?.updated_at||"",mappings:maps.results||[]});
        }
        if(path==="/api/saas/blogger/connect" && method==="POST") {
          if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET||!env.TOKEN_ENCRYPTION_KEY) return response({error:"Google Blogger OAuth is not configured. Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and TOKEN_ENCRYPTION_KEY to Cloudflare Worker secrets."},503);
          await ensureUserBloggerTables(env);
          const state=bytesToHex(crypto.getRandomValues(new Uint8Array(24)));
          await env.DB.prepare("INSERT INTO saas_blogger_states (state,user_id,created_at) VALUES (?,?,?)").bind(state,user.id,new Date().toISOString()).run();
          const params=new URLSearchParams({
            client_id:env.GOOGLE_CLIENT_ID,redirect_uri:userBloggerRedirectUri(request,env),response_type:"code",
            scope:"openid email profile https://www.googleapis.com/auth/blogger",
            access_type:"offline",prompt:"consent select_account",include_granted_scopes:"true",state
          });
          return response({authorization_url:"https://accounts.google.com/o/oauth2/v2/auth?"+params.toString()});
        }
        if(path==="/api/saas/blogger/sync" && method==="POST") {
          await ensureUserBloggerTables(env);
          const accessToken=await userBloggerAccessToken(env,user.id);
          return response({success:true,...await syncUserBloggerBlogs(env,user.id,accessToken)});
        }
        if(path==="/api/saas/blogger/disconnect" && method==="POST") {
          await ensureUserBloggerTables(env);
          await env.DB.prepare("DELETE FROM saas_blogger_accounts WHERE user_id=?").bind(user.id).run();
          await env.DB.prepare("DELETE FROM saas_blogger_blog_map WHERE user_id=?").bind(user.id).run();
          await env.DB.prepare("DELETE FROM saas_blogger_states WHERE user_id=?").bind(user.id).run();
          return response({success:true,connected:false});
        }
        if(path==="/api/saas/blogger/drafts" && method==="POST") {
          await ensureUserBloggerTables(env);
          const data=await request.json(),draftId=Number(data.draft_id);
          if(!Number.isInteger(draftId)||draftId<1) return response({error:"Choose a saved article first."},400);
          const draft=await env.DB.prepare("SELECT * FROM drafts WHERE id=? AND owner_id=?").bind(draftId,user.id).first();
          if(!draft) return response({error:"Saved article was not found in your account."},404);
          const blog=await env.DB.prepare("SELECT id,name,url FROM blogs WHERE id=? AND owner_id=?").bind(draft.blog_id,user.id).first();
          if(!blog) return response({error:"The article's website is not available in your account."},404);
          const accessToken=await userBloggerAccessToken(env,user.id);
          let mapping=await env.DB.prepare("SELECT * FROM saas_blogger_blog_map WHERE user_id=? AND local_blog_id=?").bind(user.id,blog.id).first();
          if(!mapping) {
            await syncUserBloggerBlogs(env,user.id,accessToken);
            mapping=await env.DB.prepare("SELECT * FROM saas_blogger_blog_map WHERE user_id=? AND local_blog_id=?").bind(user.id,blog.id).first();
          }
          if(!mapping) return response({error:"This website was not found in the connected Google account. Connect the Google account that owns this Blogger site, then Sync Blogger Blogs."},409);
          const labels=clean(draft.category,180).split(",").map(x=>x.trim()).filter(Boolean).slice(0,20);
          const postRes=await fetch("https://www.googleapis.com/blogger/v3/blogs/"+encodeURIComponent(mapping.blogger_blog_id)+"/posts/?isDraft=true",{
            method:"POST",headers:{Authorization:"Bearer "+accessToken,"Content-Type":"application/json"},
            body:JSON.stringify({kind:"blogger#post",title:clean(draft.title,300),content:safeArticleHTML(draft.content),labels})
          });
          const post=await postRes.json();
          if(!postRes.ok) return response({error:post.error?.message||"Blogger draft creation failed."},502);
          return response({success:true,status:"draft",published:false,blogger_post_id:post.id,url:post.url||"",blog_name:blog.name,message:"Article was saved as a Blogger draft. It has not been published."},201);
        }

        if (path === "/api/saas/blogs" && method === "GET") {
          const rows = await env.DB.prepare("SELECT id,name,url,created_at FROM blogs WHERE owner_id=? ORDER BY id DESC").bind(user.id).all();
          return response({blogs:rows.results || []});
        }
        if (path === "/api/saas/blogs" && method === "POST") {
          const data=await request.json();
          if(!clean(data.name,150)||!httpUrl(data.url)) return response({error:"A valid website name and HTTP(S) URL are required."},400);
          const parsed=new URL(data.url);
          const existing=await env.DB.prepare("SELECT id FROM blogs WHERE owner_id=? AND url=?").bind(user.id,parsed.href).first();
          if(existing) return response({error:"This website is already in your account."},409);
          const legacyUnique=await env.DB.prepare("SELECT owner_id FROM blogs WHERE url=? LIMIT 1").bind(parsed.href).first();
          if(legacyUnique && legacyUnique.owner_id!==user.id) return response({error:"This website URL is already registered in the current database. A database upgrade is required before another account can add the same URL."},409);
          const result=await env.DB.prepare("INSERT INTO blogs (name,url,created_at,owner_id) VALUES (?,?,?,?)").bind(clean(data.name,150),parsed.href,new Date().toISOString(),user.id).run();
          return response({success:true,id:result.meta.last_row_id},201);
        }
        if (path === "/api/saas/research/ideas" && method === "POST") {
          const data=await request.json(),blogId=Number(data.blog_id);
          if(!Number.isInteger(blogId)||blogId<1)return response({error:"Choose a valid website."},400);
          const blog=await env.DB.prepare("SELECT id,name,url FROM blogs WHERE id=? AND owner_id=?").bind(blogId,user.id).first();
          if(!blog)return response({error:"Website not found in your account."},404);
          return response({success:true,...await getResearchIdeas(blog)});
        }
        if (path === "/api/saas/research" && method === "GET") {
          const blogId=url.searchParams.get("blog_id");
          let result;
          if(blogId) {
            const owned=await env.DB.prepare("SELECT id FROM blogs WHERE id=? AND owner_id=?").bind(Number(blogId),user.id).first();
            if(!owned)return response({error:"Website not found in your account."},404);
            result=await env.DB.prepare("SELECT id,blog_id,keyword,category,details,created_at FROM research WHERE owner_id=? AND blog_id=? ORDER BY id DESC LIMIT 200").bind(user.id,Number(blogId)).all();
          } else {
            result=await env.DB.prepare("SELECT id,blog_id,keyword,category,details,created_at FROM research WHERE owner_id=? ORDER BY id DESC LIMIT 200").bind(user.id).all();
          }
          return response({research:result.results||[]});
        }
        if (path === "/api/saas/research" && method === "POST") {
          const data=await request.json(),blogId=Number(data.blog_id),keyword=clean(data.keyword,200);
          if(!Number.isInteger(blogId)||blogId<1||!keyword)return response({error:"Choose your website and enter a topic."},400);
          const owned=await env.DB.prepare("SELECT id FROM blogs WHERE id=? AND owner_id=?").bind(blogId,user.id).first();
          if(!owned)return response({error:"Website not found in your account."},404);
          const result=await env.DB.prepare("INSERT INTO research (keyword,category,created_at,blog_id,details,owner_id) VALUES (?,?,?,?,?,?)").bind(keyword,clean(data.category,150),new Date().toISOString(),blogId,JSON.stringify(data.details||{}),user.id).run();
          return response({success:true,id:result.meta.last_row_id},201);
        }
        if (path === "/api/saas/drafts" && method === "GET") {
          const result=await env.DB.prepare("SELECT id,blog_id,title,content,category,keyword,description,status,created_at FROM drafts WHERE owner_id=? ORDER BY id DESC LIMIT 100").bind(user.id).all();
          return response({drafts:result.results||[]});
        }
        if (path === "/api/saas/drafts" && method === "POST") {
          const data=await request.json(),blogId=Number(data.blog_id);
          if(!clean(data.title,300)||!String(data.content||"").trim())return response({error:"Article title and content are required."},400);
          const owned=await env.DB.prepare("SELECT id FROM blogs WHERE id=? AND owner_id=?").bind(blogId,user.id).first();
          if(!owned)return response({error:"Website not found in your account."},404);
          const result=await env.DB.prepare("INSERT INTO drafts (blog_id,title,content,category,keyword,description,status,created_at,owner_id) VALUES (?,?,?,?,?,?, 'draft',?,?)").bind(blogId,clean(data.title,300),safeArticleHTML(data.content),clean(data.category,150),clean(data.keyword,200),clean(data.description,500),new Date().toISOString(),user.id).run();
          return response({success:true,id:result.meta.last_row_id,status:"draft"},201);
        }
        const deleteMatch=path.match(/^\/api\/saas\/drafts\/(\d+)$/);
        if(deleteMatch && method==="DELETE") {
          const result=await env.DB.prepare("DELETE FROM drafts WHERE id=? AND owner_id=?").bind(Number(deleteMatch[1]),user.id).run();
          return response({success:true,deleted:Number(result.meta.changes||0)>0});
        }
        if(path==="/api/saas/generate" && method==="POST") {
          let stage="reading generation request";
          try {
            const data=await request.json(),blogId=Number(data.blog_id);
            stage="validating selected website";
            const blog=await env.DB.prepare("SELECT id,name,url FROM blogs WHERE id=? AND owner_id=?").bind(blogId,user.id).first();
            if(!blog)return response({error:"Website not found in your account."},404);

            stage="AI research and article generation";
            const generated=await generateArticle(env,blog,data);

            stage="Cloudflare image generation";
            if(env.CF_ACCOUNT_ID&&env.CF_IMAGES_TOKEN) {
              const assets=await generateImageAssets(env,generated.image_suggestions,{
                topic:generated.keyword,title:generated.title,category:generated.category,niche:nicheFor(blog).niche
              });
              generated.generated_images=assets.images||[];
              generated.image_generation_status=assets.status||"unknown";
              generated.image_generation_message=assets.message||"";
              generated.image_generation_errors=assets.errors||generated.generated_images.filter(x=>!x.success).map(x=>x.error||"Image generation failed.");
              for(const asset of generated.generated_images.filter(x=>x.success&&x.url).reverse()) {
                const esc=v=>String(v||"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
                const figure='<figure><img src="'+esc(asset.url)+'" alt="'+esc(asset.alt)+'" loading="lazy" width="1200" height="675" style="display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover"><figcaption>'+esc(asset.alt)+'</figcaption></figure>';
                const heads=[...generated.content.matchAll(/<h2\b[^>]*>[\s\S]*?<\/h2>/gi)];
                const target=String(asset.section_topic||asset.placement||"").toLowerCase();
                const match=heads.find(h=>target&&h[0].toLowerCase().includes(target));
                const pos=match?match.index+match[0].length:(heads[0]?heads[0].index+heads[0][0].length:-1);
                if(pos>=0)generated.content=generated.content.slice(0,pos)+figure+generated.content.slice(pos);
              }
            } else {
              generated.generated_images=[];
              generated.image_generation_status="not_configured";
              generated.image_generation_errors=["Cloudflare Images credentials are not configured on this Worker."];
              generated.image_generation_message="Set CF_ACCOUNT_ID and CF_IMAGES_TOKEN as Worker secrets to enable image generation and hosting.";
            }
            return response({success:true,generated});
          } catch(error) {
            const raw=String(error&&error.message||error||"Unknown error");
            console.error("SaaS article generation failed", {stage,error:String(error&&error.stack||raw)});
            const safeDetail=clean(raw,500)
              .replace(/Bearer\s+[A-Za-z0-9._-]+/gi,"Bearer [redacted]")
              .replace(/(client_secret|access_token|refresh_token|api[_-]?key)\s*[:=]\s*[^\s,;]+/gi,"$1=[redacted]");
            return response({success:false,stage,error:"Article generation failed during "+stage+": "+safeDetail},500);
          }
        }
        if(path==="/api/saas/blogger/status" && method==="GET") {
          await ensureUserBloggerTables(env); const account=await env.DB.prepare("SELECT email,updated_at FROM saas_blogger_accounts WHERE user_id=?").bind(user.id).first(); return response({connected:!!account,available:true,email:account?.email||"",connected_at:account?.updated_at||""});
        }
        return response({error:"SaaS route not found."},404);
      } catch(error) {
        if(/UNIQUE constraint failed: users\.email/i.test(String(error.message||""))) return response({error:"An account with this email already exists."},409);
        return response({error:"SaaS request failed. Please try again."},500);
      }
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

        const result = await getResearchIdeas(blog, data.hours || 10);

        // Replace this blog's saved topic list with fresh trend results only.
        await env.DB.prepare("DELETE FROM research WHERE blog_id = ?").bind(blogId).run();
        for (const topic of (result.topics || []).slice(0, 40)) {
          await env.DB.prepare(
            `INSERT INTO research (keyword, category, created_at, blog_id, details)
             VALUES (?, ?, ?, ?, ?)`
          ).bind(
            clean(topic.title, 200),
            clean(result.categories, 150),
            new Date().toISOString(),
            blogId,
            JSON.stringify({source: topic.source || "Trending research", link: topic.link || "", niche: result.niche || ""})
          ).run();
        }

        return response({ success: true, replaced_saved_topics: true, saved_topic_count: Math.min((result.topics || []).length, 40), ...result });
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

        if (env.CF_ACCOUNT_ID && env.CF_IMAGES_TOKEN) {
          const generatedAssets = await generateImageAssets(env, generated.image_suggestions, {
            topic:generated.keyword,
            title:generated.title,
            category:generated.category,
            niche:nicheFor(blog).niche || ""
          });
          generated.generated_images = generatedAssets.images;
          generated.image_generation_status = generatedAssets.status;
          generated.image_generation_message = generatedAssets.message;
          generated.image_generation_errors = generatedAssets.errors || generatedAssets.images.filter(x=>!x.success).map(x=>x.error);
          for (const asset of generatedAssets.images.filter(x=>x.success).reverse()) {
            const safeAlt = String(asset.alt || asset.section_topic || "Editorial image related to " + generated.keyword).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
            const safeUrl = String(asset.url || "").replace(/"/g,"&quot;").replace(/</g,"&lt;");
            const safeCaption = safeAlt;
            const figure = '<figure class="article-image"><img src="' + safeUrl + '" alt="' + safeAlt + '" loading="lazy" width="1200" height="675" style="display:block;width:100%;max-width:100%;height:auto;aspect-ratio:16/9;object-fit:cover"><figcaption>' + safeCaption + '</figcaption></figure>';
            const sectionWords = String(asset.section_topic || asset.placement || "").trim().toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>3);
            let insertAt = -1;
            const headingMatches = [...generated.content.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)];
            for (const match of headingMatches) {
              const headingText = match[1].replace(/<[^>]+>/g,"").toLowerCase();
              if (sectionWords.length && sectionWords.some(word=>headingText.includes(word))) {
                insertAt = match.index + match[0].length;
                break;
              }
            }
            if (insertAt >= 0) {
              generated.content = generated.content.slice(0,insertAt) + figure + generated.content.slice(insertAt);
            } else {
              const firstHeading = generated.content.match(/<h2\b[^>]*>[\s\S]*?<\/h2>/i);
              if (firstHeading) {
                const pos = firstHeading.index + firstHeading[0].length;
                generated.content = generated.content.slice(0,pos) + figure + generated.content.slice(pos);
              } else {
                generated.content = generated.content.replace(/<\/p>/i,"</p>" + figure);
              }
            }
          }
        } else {
          generated.image_generation_message = "Image prompts are ready. Configure Cloudflare Images credentials to generate and host actual images.";
        }
        return response({success:true,generated,saved:false,published:false});
      }


      if (path === "/api/blogger/status" && method === "GET") {
        await ensureBloggerTables(env);
        const auth = await env.DB.prepare("SELECT email FROM blogger_auth WHERE id=1").first();
        const mapped = await env.DB.prepare("SELECT COUNT(*) AS total FROM blogger_blog_map").first();
        return response({connected:!!auth,email:auth && auth.email || "",mapped_blogs:Number(mapped && mapped.total || 0),configured:!!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.TOKEN_ENCRYPTION_KEY)});
      }

      if (path === "/api/blogger/connect" && method === "POST") {
        if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.TOKEN_ENCRYPTION_KEY) {
          return response({error:"Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and TOKEN_ENCRYPTION_KEY Worker secrets first."},503);
        }
        await ensureBloggerTables(env);
        const state = crypto.randomUUID();
        await env.DB.prepare("INSERT INTO blogger_oauth_state (state,created_at) VALUES (?,?)").bind(state,new Date().toISOString()).run();
        const params = new URLSearchParams({
          client_id:env.GOOGLE_CLIENT_ID,
          redirect_uri:googleRedirectUri(request,env),
          response_type:"code",
          scope:"https://www.googleapis.com/auth/blogger openid email",
          access_type:"offline",
          prompt:"consent",
          state
        });
        return response({authorization_url:"https://accounts.google.com/o/oauth2/v2/auth?" + params.toString()});
      }

      if (path === "/api/blogger/sync" && method === "POST") {
        const token = await bloggerAccessToken(env);
        return response({success:true,...await syncBloggerMappings(env,token)});
      }

      if (path === "/api/blogger/save-draft" && method === "POST") {
        const data = await request.json();
        if (!data.blog_id || !data.title || !data.content) return response({error:"Blog, title and content are required."},400);
        return response(await createBloggerDraft(env,data),201);
      }



      if (path === "/api/images/proxy" && method === "GET") {
        const imageUrl = url.searchParams.get("url") || "";
        let parsed;
        try { parsed = new URL(imageUrl); } catch { return response({error:"Invalid image URL."},400); }
        if (parsed.protocol !== "https:" || parsed.hostname !== "imagedelivery.net") {
          return response({error:"Only Cloudflare Images delivery URLs can be proxied."},400);
        }
        const upstream = await fetch(parsed.toString());
        if (!upstream.ok) return response({error:"Could not retrieve hosted image."},502);
        return new Response(upstream.body,{
          status:200,
          headers:{...cors,"Content-Type":upstream.headers.get("Content-Type") || "image/jpeg","Cache-Control":"private, max-age=300"}
        });
      }

      if (path === "/api/images/upload-gif" && method === "POST") {
        if (!env.CF_ACCOUNT_ID || !env.CF_IMAGES_TOKEN) {
          return response({error:"Configure CF_ACCOUNT_ID and CF_IMAGES_TOKEN to upload animated GIFs."},503);
        }
        const form = await request.formData();
        const file = form.get("file");
        if (!file || typeof file.arrayBuffer !== "function") return response({error:"GIF file is required."},400);
        if (file.type !== "image/gif") return response({error:"Only image/gif files are accepted."},415);
        if (file.size > 10 * 1024 * 1024) return response({error:"GIF must be 10 MB or smaller."},413);
        const uploadForm = new FormData();
        uploadForm.append("file",file,"auto-post-motion-poster.gif");
        uploadForm.append("metadata",JSON.stringify({source:"Auto Post Draft Manager",animated:true}));
        const upload = await fetch("https://api.cloudflare.com/client/v4/accounts/" + env.CF_ACCOUNT_ID + "/images/v1",{
          method:"POST",
          headers:{Authorization:"Bearer " + env.CF_IMAGES_TOKEN},
          body:uploadForm
        });
        const result = await upload.json();
        if (!upload.ok || !result.success) return response({error:result.errors && result.errors[0] && result.errors[0].message || "Cloudflare Images GIF upload failed."},502);
        const variants = result.result && result.result.variants || [];
        const imageUrl = variants.find(v=>/public/i.test(v)) || variants[0];
        if (!imageUrl) return response({error:"Cloudflare Images did not return a public GIF URL."},502);
        return response({success:true,url:imageUrl,animated:true,content_type:"image/gif"});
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

        const blogId = data.blog_id ? Number(data.blog_id) : null;

        // Keep only the newest Manager draft for this blog.
        // This never deletes posts from Blogger itself.
        if (blogId) {
          await env.DB.prepare("DELETE FROM drafts WHERE blog_id = ?").bind(blogId).run();
        }

        const result = await env.DB.prepare(
          `INSERT INTO drafts
           (blog_id, title, content, category, keyword, description, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'draft', ?)`
        ).bind(
          blogId,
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

      // Delete a saved post record from Manager only; never call Blogger delete.
      const draftDeleteMatch = path.match(/^\/api\/drafts\/(\d+)$/);
      if (draftDeleteMatch && method === "DELETE") {
        const draftId = Number(draftDeleteMatch[1]);
        const result = await env.DB.prepare("DELETE FROM drafts WHERE id = ?").bind(draftId).run();
        return response({
          success: true,
          deleted: Number(result.meta.changes || 0) > 0,
          scope: "manager_database_only",
          bloggerPostDeleted: false
        });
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
