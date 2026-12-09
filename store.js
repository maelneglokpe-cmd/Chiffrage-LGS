/* Couche de données de Chiffrage LGS.
 * Deux modes :
 *  - "remote" : base partagée Supabase (si config.js renseigne url + key), connexion e-mail / mot de passe ;
 *  - "local"  : stockage dans le navigateur de l'appareil (aucun compte, rien n'est partagé).
 * Elle expose la même interface que l'ancienne base : db.collection(x).onSnapshot(), db.doc("x/y").set/update/delete/onSnapshot().
 */
(function (root) {
  "use strict";
  var TABLE = "lgs_docs";
  var SB_SRC = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js";

  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  /* ---------- Façade commune : (list/get/put/del/onChange) -> db ---------- */
  function facade(P) {
    var subs = {};
    function refresh(coll) {
      return P.list(coll).then(function (rows) {
        (subs[coll] || []).slice().forEach(function (s) { s.push(rows); });
      }, function () {
        (subs[coll] || []).slice().forEach(function (s) { if (s.err) s.err(); });
      });
    }
    function subscribe(coll, push, err) {
      var s = { push: push, err: err };
      (subs[coll] = subs[coll] || []).push(s);
      refresh(coll);
      return function () { subs[coll] = (subs[coll] || []).filter(function (x) { return x !== s; }); };
    }
    P.onChange(function (coll) { if (subs[coll] && subs[coll].length) refresh(coll); });
    function snapOf(rows) {
      return { docs: rows.map(function (r) { return { id: r.id, data: function () { return clone(r.data); } }; }) };
    }
    function docSnap(rows, id) {
      var r = rows.filter(function (x) { return x.id === id; })[0];
      return { exists: !!r, data: function () { return r ? clone(r.data) : undefined; }, metadata: { fromCache: false } };
    }
    return {
      collection: function (name) {
        return {
          onSnapshot: function (ok, err) {
            return subscribe(name, function (rows) { ok(snapOf(rows)); }, err);
          },
          get: function () { return P.list(name).then(snapOf); }
        };
      },
      doc: function (path) {
        var i = path.indexOf("/"), c = path.slice(0, i), id = path.slice(i + 1);
        return {
          set: function (data) { return P.put(c, id, clone(data)).then(function () { return refresh(c); }); },
          update: function (patch) {
            return P.get(c, id).then(function (old) {
              if (!old) throw new Error("introuvable");
              return P.put(c, id, Object.assign({}, old, clone(patch)));
            }).then(function () { return refresh(c); });
          },
          delete: function () { return P.del(c, id).then(function () { return refresh(c); }); },
          /* Verrou court : { holder, ttlMs } -> { acquired } */
          acquire: function (o) { return P.acquire(c, id, o.holder, o.ttlMs || 10000).then(function (ok) { return { acquired: !!ok }; }); },
          onSnapshot: function (ok, err) {
            return subscribe(c, function (rows) { ok(docSnap(rows, id)); }, err);
          }
        };
      }
    };
  }

  /* ---------- Mode local (navigateur) ---------- */
  function localProvider(ls) {
    var KEY = "lgs-db", cbs = [];
    function read() { try { return JSON.parse(ls.getItem(KEY)) || {}; } catch (e) { return {}; } }
    function write(o) { ls.setItem(KEY, JSON.stringify(o)); }
    if (root.addEventListener) root.addEventListener("storage", function (e) {
      if (e.key === KEY) { var o = read(); Object.keys(o).forEach(function (c) { cbs.forEach(function (f) { f(c); }); }); }
    });
    return {
      list: function (c) { var o = read()[c] || {}; return Promise.resolve(Object.keys(o).map(function (id) { return { id: id, data: o[id] }; })); },
      get: function (c, id) { var o = read()[c] || {}; return Promise.resolve(o[id] ? clone(o[id]) : null); },
      put: function (c, id, data) {
        try { var o = read(); (o[c] = o[c] || {})[id] = data; write(o); return Promise.resolve(); }
        catch (e) { return Promise.reject(e); }
      },
      del: function (c, id) { try { var o = read(); if (o[c]) delete o[c][id]; write(o); return Promise.resolve(); } catch (e) { return Promise.reject(e); } },
      acquire: function (c, id, holder, ttl) {
        var o = read(), cur = (o[c] || {})[id], now = Date.now();
        if (cur && cur.holder !== holder && cur.until > now) return Promise.resolve(false);
        (o[c] = o[c] || {})[id] = { holder: holder, until: now + ttl }; write(o);
        return Promise.resolve(true);
      },
      onChange: function (f) { cbs.push(f); }
    };
  }

  /* ---------- Mode partagé (Supabase) ---------- */
  function remoteProvider(sb) {
    var cbs = [], started = false;
    function fail(r) { if (r && r.error) throw r.error; return r; }
    function start() {
      if (started) return; started = true;
      sb.channel("lgs-docs").on("postgres_changes", { event: "*", schema: "public", table: TABLE }, function (p) {
        var r = (p.new && p.new.coll) ? p.new : p.old;
        if (r && r.coll) cbs.forEach(function (f) { f(r.coll); });
      }).subscribe();
    }
    return {
      list: function (c) {
        start();
        return sb.from(TABLE).select("id,data").eq("coll", c).then(function (r) { fail(r); return r.data || []; });
      },
      get: function (c, id) {
        return sb.from(TABLE).select("data").eq("coll", c).eq("id", id).maybeSingle().then(function (r) { fail(r); return r.data ? r.data.data : null; });
      },
      put: function (c, id, data) {
        return sb.from(TABLE).upsert({ coll: c, id: id, data: data, updated_at: new Date().toISOString() }, { onConflict: "coll,id" }).then(fail);
      },
      del: function (c, id) { return sb.from(TABLE).delete().eq("coll", c).eq("id", id).then(fail); },
      acquire: function (c, id, holder, ttl) {
        return sb.rpc("lgs_acquire", { p_holder: holder, p_ttl_ms: ttl }).then(function (r) { fail(r); return r.data === true; });
      },
      onChange: function (f) { cbs.push(f); }
    };
  }

  /* ---------- Téléchargement de fichier (PDF) ---------- */
  function downloader(doc) {
    return {
      save: function (f) {
        return new Promise(function (ok, ko) {
          try {
            var type = /\.json$/i.test(f.filename) ? "application/json" : /\.csv$/i.test(f.filename) ? "text/csv" : "application/pdf";
            var blob = new Blob([f.data], { type: type });
            var url = URL.createObjectURL(blob), a = doc.createElement("a");
            a.href = url; a.download = f.filename; a.style.display = "none";
            doc.body.appendChild(a); a.click();
            setTimeout(function () { doc.body.removeChild(a); URL.revokeObjectURL(url); }, 1000);
            ok();
          } catch (e) { ko(e); }
        });
      }
    };
  }

  /* ---------- Écran de connexion ---------- */
  function loginScreen(doc, sb) {
    return new Promise(function (resolve) {
      var o = doc.createElement("div");
      o.style.cssText = "position:fixed;inset:0;z-index:9999;background:#13301c;display:flex;align-items:center;justify-content:center;padding:16px;font-family:inherit";
      o.innerHTML = '<form style="background:#faf9f4;border-radius:14px;padding:26px;max-width:340px;width:100%;box-shadow:0 10px 40px rgba(0,0,0,.35)">' +
        '<h2 style="margin:0 0 4px;font:600 22px Fraunces,Georgia,serif;color:#13301c">Chiffrage LGS</h2>' +
        '<p style="margin:0 0 16px;color:#555;font-size:14px">Connectez-vous avec le compte créé pour vous.</p>' +
        '<label style="display:block;font-size:13px;margin-bottom:4px">E-mail</label>' +
        '<input name="e" type="email" autocomplete="username" required style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #cfcab8;border-radius:8px;margin-bottom:12px;font-size:16px">' +
        '<label style="display:block;font-size:13px;margin-bottom:4px">Mot de passe</label>' +
        '<input name="p" type="password" autocomplete="current-password" required style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #cfcab8;border-radius:8px;margin-bottom:12px;font-size:16px">' +
        '<div class="lgs-err" style="color:#b3261e;font-size:13px;min-height:18px;margin-bottom:8px"></div>' +
        '<button type="submit" style="width:100%;padding:12px;border:0;border-radius:8px;background:#1d5b33;color:#fff;font-size:16px;cursor:pointer">Se connecter</button></form>';
      doc.body.appendChild(o);
      var form = o.querySelector("form"), err = o.querySelector(".lgs-err");
      form.addEventListener("submit", function (ev) {
        ev.preventDefault(); err.textContent = "";
        sb.auth.signInWithPassword({ email: form.e.value.trim(), password: form.p.value }).then(function (r) {
          if (r.error) { err.textContent = "E-mail ou mot de passe incorrect."; return; }
          doc.body.removeChild(o); resolve(r.data.session);
        }, function () { err.textContent = "Connexion impossible. Vérifiez votre réseau."; });
      });
    });
  }

  function loadScript(doc, src) {
    return new Promise(function (ok, ko) {
      var s = doc.createElement("script"); s.src = src; s.onload = ok; s.onerror = function () { ko(new Error("script")); };
      doc.head.appendChild(s);
    });
  }

  /* open() -> Promise<{db, mode, dl, logout}> ; ne rejette jamais : retombe en mode local avec une alerte "warn". */
  function open(opts) {
    opts = opts || {};
    var cfg = opts.config || root.LGS_CONFIG || {};
    var doc = opts.document || root.document;
    var ls = opts.localStorage || root.localStorage;
    var dl = opts.downloader || (doc ? downloader(doc) : null);
    function local(warn) {
      return { db: facade(localProvider(ls)), mode: "local", dl: dl, warn: warn || "", logout: null };
    }
    if (!cfg.url || !cfg.key) return Promise.resolve(local(""));
    var getLib = opts.supabase ? Promise.resolve(opts.supabase) :
      (root.supabase ? Promise.resolve(root.supabase) : loadScript(doc, SB_SRC).then(function () { return root.supabase; }));
    return getLib.then(function (lib) {
      var sb = lib.createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true } });
      return sb.auth.getSession().then(function (r) {
        var s = r && r.data && r.data.session;
        return s ? s : loginScreen(doc, sb);
      }).then(function () {
        return { db: facade(remoteProvider(sb)), mode: "remote", dl: dl, warn: "",
          logout: function () { return sb.auth.signOut().then(function () { root.location.reload(); }); } };
      });
    }).catch(function () {
      return local("La base partagée est inaccessible : l'application fonctionne en local sur cet appareil.");
    });
  }

  root.LGSStore = { open: open, _facade: facade, _local: localProvider, _remote: remoteProvider };
})(typeof window !== "undefined" ? window : globalThis);
