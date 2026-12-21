import { saveKnowledgeArticle, setKnowledgeAiApproval } from "@/app/admin/actions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Knowledge base" };

function slugify(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function ArticleEditor({ article, canApprove }: {
  article?: {
    id: string;
    title: string;
    slug: string;
    category: string;
    summary: string | null;
    content: string;
    is_published: boolean;
    approved_for_ai: boolean;
  };
  canApprove: boolean;
}) {
  return (
    <article className="admin-kb-card">
      <div className="admin-kb-card-head">
        <div>
          <span className="admin-kicker">{article ? "ARTICLE EDITOR" : "NEW ARTICLE"}</span>
          <h2>{article?.title || "Create a knowledge article"}</h2>
          {article && <div className="admin-kb-meta"><span>/{article.slug}</span><span>{article.category}</span></div>}
        </div>
        {article && <div className="admin-kb-flags"><span className="admin-kb-flag">{article.is_published ? "Published" : "Draft"}</span><span className={article.approved_for_ai ? "admin-kb-flag approved" : "admin-kb-flag"}>{article.approved_for_ai ? "AI approved" : "Not AI approved"}</span></div>}
      </div>
      <form action={saveKnowledgeArticle} className="admin-kb-form">
        {article && <input type="hidden" name="articleId" value={article.id} />}
        <label>Article title<input name="title" required minLength={3} maxLength={160} defaultValue={article?.title || ""} placeholder="e.g. How our website development process works" /></label>
        <label>Category<input name="category" required maxLength={80} defaultValue={article?.category || ""} placeholder="Services, Process, Pricing..." /></label>
        <label>URL slug<input name="slug" maxLength={100} defaultValue={article?.slug || ""} placeholder="generated-from-title" /></label>
        <label>Short summary<input name="summary" maxLength={500} defaultValue={article?.summary || ""} placeholder="A short description for quick reference" /></label>
        <label className="wide">Article content<textarea name="content" required minLength={30} maxLength={50000} rows={8} defaultValue={article?.content || ""} placeholder="Write the full article or approved internal guidance here..." /></label>
        <div className="admin-kb-checks wide"><label><input type="checkbox" name="isPublished" defaultChecked={article?.is_published || false} /> Publish this article</label></div>
        <div className="admin-kb-actions wide"><button type="submit" className="admin-kb-save">{article ? "Save article" : "Create article"}</button>{article?.approved_for_ai && <p className="admin-kb-hint">Saving edits automatically removes AI approval until an owner/admin reviews the updated content again.</p>}</div>
      </form>
      {article && canApprove && (
        <form action={setKnowledgeAiApproval} className="admin-kb-approval" style={{ marginTop: 12 }}>
          <input type="hidden" name="articleId" value={article.id} />
          <input type="hidden" name="approved" value={String(!article.approved_for_ai)} />
          <button type="submit">{article.approved_for_ai ? "Revoke AI approval" : "Approve for AI use"}</button>
        </form>
      )}
    </article>
  );
}

export default async function AdminKnowledgePage() {
  const supabase = await createSupabaseServerClient();
  const [{ data: articles, error }, { data: claimsData }] = await Promise.all([
    supabase.from("knowledge_articles").select("id,title,slug,category,summary,content,is_published,approved_for_ai,updated_at").order("updated_at", { ascending: false }).limit(100),
    supabase.auth.getClaims()
  ]);
  const claims = claimsData?.claims as Record<string, unknown> | undefined;
  const metadata = claims?.app_metadata as Record<string, unknown> | undefined;
  const role = String(metadata?.role || "");
  const canEdit = ["owner", "admin", "editor"].includes(role);
  const canApprove = ["owner", "admin"].includes(role);
  const publishedCount = articles?.filter((item) => item.is_published).length ?? 0;
  const approvedCount = articles?.filter((item) => item.approved_for_ai).length ?? 0;

  return (
    <div className="admin-page">
      <div className="admin-page-heading"><div><span className="admin-kicker">CONTENT GOVERNANCE</span><h1>Knowledge base<span>.</span></h1><p>Maintain trusted service information, internal guidance and approved AI reference material.</p></div><span className="admin-count">{articles?.length ?? 0} articles</span></div>
      <div className="admin-metrics" style={{ gridTemplateColumns: "repeat(3,minmax(0,1fr))" }}>
        <div className="admin-metric-card"><span className="admin-metric-top">Total articles</span><strong>{articles?.length ?? 0}</strong><small>Stored knowledge records</small></div>
        <div className="admin-metric-card"><span className="admin-metric-top">Published</span><strong>{publishedCount}</strong><small>Visible as published content</small></div>
        <div className="admin-metric-card"><span className="admin-metric-top">AI approved</span><strong>{approvedCount}</strong><small>Explicitly approved reference material</small></div>
      </div>
      <p className="admin-dashboard-note">Publishing and AI approval are separate. Only the platform owner or an admin can approve content for AI use. Editing an approved article automatically revokes its approval.</p>
      {error ? <section className="admin-panel"><div className="admin-empty"><strong>Could not load knowledge articles.</strong><p>{error.message}</p></div></section> : (
        <>
          {canEdit && <div className="admin-kb-create"><ArticleEditor canApprove={canApprove} /></div>}
          <div className="admin-kb-list">
            {articles?.length ? articles.map((article) => <ArticleEditor key={article.id} article={article} canApprove={canApprove} />) : <section className="admin-panel"><div className="admin-empty"><strong>No knowledge articles yet.</strong><p>Create the first article to start building the agency knowledge base. It will not be used by AI until explicitly approved.</p></div></section>}
          </div>
          {!canEdit && <p className="admin-dashboard-note">Your role has read-only access to knowledge articles.</p>}
        </>
      )}
    </div>
  );
}
