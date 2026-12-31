// Talks to the server of the admin site. The server answers only after signing in, and
// each change answers with all orders and settings, so the page is never behind.

export const store = (() => {
  const call = async (method, path, body) => {
    const response = await fetch(path, {
      method, signal: AbortSignal.timeout?.(20000),
      ...(method !== "GET" && { headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) })
    });
    const answer = await response.json();
    if (!response.ok) throw answer;
    return answer;
  };

  let on, timer, changes = 0;
  // New orders show up by themselves while the page is open, also in a tab at the back,
  // because the sound of a new order must not wait until someone looks
  const later = () => { clearTimeout(timer); timer = setTimeout(look, 20000); };
  const look = async () => {
    clearTimeout(timer);
    const before = changes;
    try {
      const answer = await call("GET", "/api/orders");
      // An answer from before a change would show the old status again for a moment
      if (before === changes) on.news(answer);
      later();
    } catch (error) {
      if (error?.code === "login") on.out();
      else { on.late(error?.code); later(); }
    }
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden && timer) look(); });

  const change = async (method, path, body) => {
    changes++;
    try { on.news(await call(method, path, body)); } finally { changes++; }
  };
  return {
    watch: listeners => { on = listeners; look(); },
    signIn: async password => { await call("POST", "/api/session", { password }); await look(); },
    signOut: async () => { await call("DELETE", "/api/session"); clearTimeout(timer); },
    changeOrder: (key, what) => change("PATCH", "/api/orders", { key, ...what }),
    addOrder: order => change("POST", "/api/orders", order),
    saveSettings: settings => change("PATCH", "/api/settings", settings)
  };
})();
