import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const $ = (id) => document.getElementById(id);
const configured = SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("PASTE_") && !SUPABASE_ANON_KEY.includes("PASTE_");
if (!configured) {
  $("setupNotice").classList.remove("hidden");
  $("authPanel").classList.remove("hidden");
  $("authForm").addEventListener("submit", e => { e.preventDefault(); $("authMessage").textContent = "Add your Supabase settings first, then reload this page."; });
} else {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  let mode = "signup";
  let currentUser = null;

  const message = (id, text, error=false) => { $(id).textContent = text; $(id).className = "message " + (error ? "error" : ""); };
  const setMode = (next) => {
    mode = next;
    $("nameWrap").classList.toggle("hidden", mode !== "signup");
    $("displayName").required = mode === "signup";
    $("authSubmit").textContent = mode === "signup" ? "Create my account" : "Sign in";
    $("showSignup").classList.toggle("active", mode === "signup");
    $("showLogin").classList.toggle("active", mode === "login");
    message("authMessage", "");
  };
  $("showSignup").addEventListener("click", () => setMode("signup"));
  $("showLogin").addEventListener("click", () => setMode("login"));

  $("authForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("email").value.trim();
    const password = $("password").value;
    $("authSubmit").disabled = true;
    try {
      if (mode === "signup") {
        const display_name = $("displayName").value.trim();
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { display_name } } });
        if (error) throw error;
        if (!data.session) message("authMessage", "Check your email for a confirmation link. Then come back and sign in.");
        else message("authMessage", "Account created!");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) { message("authMessage", err.message || "Could not complete sign-in.", true); }
    finally { $("authSubmit").disabled = false; }
  });

  if ($("logout")) $("logout").addEventListener("click", () => supabase.auth.signOut());
  $("refresh").addEventListener("click", loadFeed);

  async function ensureProfile(user) {
    const display = user.user_metadata?.display_name || "Fra9ja member";
    const { error } = await supabase.from("profiles").upsert({ id: user.id, display_name: display }, { onConflict: "id", ignoreDuplicates: true });
    if (error) console.warn("Profile setup:", error.message);
    const { data } = await supabase.from("profiles").select("display_name,bio").eq("id", user.id).maybeSingle();
    $("profileName").value = data?.display_name || display;
    $("profileBio").value = data?.bio || "";
  }

  async function loadFeed() {
    $("feed").innerHTML = '<div class="panel muted">Loading posts…</div>';
    const { data: posts, error } = await supabase.from("posts")
      .select("id,body,created_at,author_id,profiles(display_name),comments(id,body,created_at,author_id,profiles(display_name))")
      .eq("is_hidden", false).order("created_at", { ascending: false }).limit(50);
    if (error) { $("feed").textContent = "Could not load the feed: " + error.message; return; }
    $("feed").replaceChildren();
    if (!posts?.length) { $("feed").innerHTML = '<div class="panel muted">No posts yet. Be the first to share something positive!</div>'; return; }
    for (const post of posts) {
      const card = document.createElement("article"); card.className = "panel post";
      const head = document.createElement("div"); head.className = "post-head";
      const author = document.createElement("strong"); author.textContent = post.profiles?.display_name || "Fra9ja member";
      const date = document.createElement("span"); date.className = "tiny muted"; date.textContent = new Date(post.created_at).toLocaleString();
      head.append(author, date);
      const body = document.createElement("p"); body.className = "post-body"; body.textContent = post.body;
      const actions = document.createElement("div"); actions.className = "post-actions";
      const report = document.createElement("button"); report.className = "text-button"; report.textContent = "Report";
      report.addEventListener("click", async () => {
        const reason = prompt("Why are you reporting this post? Please keep it brief.");
        if (!reason?.trim()) return;
        const { error } = await supabase.from("reports").insert({ reporter_id: currentUser.id, post_id: post.id, reason: reason.trim().slice(0,500) });
        alert(error ? "Could not submit report: " + error.message : "Report submitted. Thank you.");
      });
      actions.append(report);
      if (post.author_id === currentUser.id) {
        const del = document.createElement("button"); del.className = "text-button danger"; del.textContent = "Delete my post";
        del.addEventListener("click", async () => {
          if (!confirm("Delete this post?")) return;
          const { error } = await supabase.from("posts").delete().eq("id", post.id);
          if (error) alert(error.message); else loadFeed();
        }); actions.append(del);
      }
      const commentForm = document.createElement("form"); commentForm.className = "comment-form";
      const input = document.createElement("input"); input.maxLength = 500; input.placeholder = "Write a comment…"; input.required = true; input.setAttribute("aria-label","Write a comment");
      const send = document.createElement("button"); send.className = "secondary"; send.textContent = "Comment";
      commentForm.append(input, send);
      commentForm.addEventListener("submit", async e => {
        e.preventDefault();
        const { error } = await supabase.from("comments").insert({ post_id: post.id, author_id: currentUser.id, body: input.value.trim() });
        if (error) alert(error.message); else loadFeed();
      });
      card.append(head, body, actions);
      for (const c of (post.comments || []).slice(0,20)) {
        const line = document.createElement("p"); line.className = "comment-line";
        const who = document.createElement("strong"); who.textContent = (c.profiles?.display_name || "Member") + ": ";
        line.append(who, document.createTextNode(c.body)); card.append(line);
      }
      card.append(commentForm); $("feed").append(card);
    }
  }

  $("postForm").addEventListener("submit", async e => {
    e.preventDefault();
    const body = $("postBody").value.trim(); if (!body) return;
    const { error } = await supabase.from("posts").insert({ author_id: currentUser.id, body });
    if (error) message("postMessage", error.message, true);
    else { $("postBody").value = ""; message("postMessage", "Your post is live."); loadFeed(); }
  });

  $("profileForm").addEventListener("submit", async e => {
    e.preventDefault();
    const display_name = $("profileName").value.trim();
    const bio = $("profileBio").value.trim();
    if (!display_name) return message("profileMessage", "Please add a display name.", true);
    const { error } = await supabase.from("profiles").update({ display_name, bio }).eq("id", currentUser.id);
    message("profileMessage", error ? error.message : "Profile saved.", !!error);
  });

  function renderSession(user) {
  currentUser = user;

  $("authPanel").classList.toggle("hidden", !!user);
  $("appPanel").classList.toggle("hidden", !user);

  if (user) {
    ensureProfile(user).catch(error => {
      console.error("Profile setup failed:", error);
    });

    loadFeed().catch(error => {
      console.error("Feed loading failed:", error);
    });
  }
  }
  supabase.auth.onAuthStateChange((_event, session) => {
  setTimeout(() => {
    renderSession(session?.user || null);
  }, 0);
});
  supabase.auth.getSession().then(({ data, error }) => {
  const result = data?.session ? "SESSION FOUND" : "NO SESSION";
  $("authMessage").textContent = result + (error ? " — " + error.message : "");
  renderSession(data?.session?.user || null);
});
}
