/* =================================================================
   لوحة توليبا — التكلفة والهامش والنسخ الاحتياطي
   -----------------------------------------------------------------
   اللوحة مقفولة برقم سري. مفيش أي بيانات منتجات أو تكاليف بتتحمّل
   في الصفحة أو الـ DOM قبل ما الرقم يتكتب صح. الرقم نفسه متخزن
   كـ hash مع salt، مش نص صريح.
   ================================================================= */
(function () {
  "use strict";

  var T = window.TULIPA || {};
  var C = window.TulipaCore;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  var state = {
    products: [],
    tab: "products",
    unlocked: false,
    booted: false,
    pendingCode: null
  };

  /* ================= التشفير ================= */
  function randHex(bytes) {
    var a = new Uint8Array(bytes);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (b) {
      return ("0" + b.toString(16)).slice(-2);
    }).join("");
  }

  function fallbackHash(text) {
    var h1 = 5381, h2 = 52711;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charCodeAt(i);
      h1 = ((h1 << 5) + h1 + ch) >>> 0;
      h2 = ((h2 << 5) + h2 + ch * 31) >>> 0;
    }
    return "f" + h1.toString(16) + h2.toString(16);
  }

  function sha(text) {
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      var buf = new TextEncoder().encode(text);
      return window.crypto.subtle.digest("SHA-256", buf).then(function (d) {
        return Array.prototype.map.call(new Uint8Array(d), function (b) {
          return ("0" + b.toString(16)).slice(-2);
        }).join("");
      })["catch"](function () { return fallbackHash(text); });
    }
    return Promise.resolve(fallbackHash(text));
  }

  var CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  function newCode() {
    var a = new Uint8Array(8);
    (window.crypto || window.msCrypto).getRandomValues(a);
    var out = "";
    for (var i = 0; i < 8; i++) out += CODE_CHARS.charAt(a[i] % CODE_CHARS.length);
    return out.slice(0, 4) + "-" + out.slice(4);
  }
  function normCode(s) {
    return String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  function pinRecord() {
    var rec = C.read(C.KEYS.pin, null);
    if (!rec || typeof rec !== "object" || !rec.hash) return null;
    return rec;
  }

  /* ================= البوابة ================= */
  function showScreen(id) {
    ["setupForm", "codeBox", "unlockForm", "recoveryForm"].forEach(function (k) {
      var el = document.getElementById(k);
      if (el) el.hidden = k !== id;
    });
    $("#gate").hidden = false;
    $("#app").hidden = true;
    $("#tabs").hidden = true;
    $("#dashActions").hidden = true;
  }

  function openGate() {
    var rec = pinRecord();
    if (C.read(C.KEYS.pin, null) && !rec) C.drop(C.KEYS.pin); /* نسخة قديمة أو تالفة */
    if (!rec) {
      $("#setupTitle").textContent = "اقفلي اللوحة برقم سري";
      $("#setupErr").textContent = "";
      showScreen("setupForm");
      setTimeout(function () { var el = $("#pin1"); if (el) el.focus(); }, 60);
    } else {
      $("#unlockErr").textContent = "";
      showScreen("unlockForm");
      setTimeout(function () { var el = $("#unlockPin"); if (el) el.focus(); }, 60);
    }
  }

  function unlock() {
    state.unlocked = true;
    $("#gate").hidden = true;
    $("#app").hidden = false;
    $("#tabs").hidden = false;
    $("#dashActions").hidden = false;
    boot();
  }

  function relock() {
    state.unlocked = false;
    state.booted = false;
    /* بنفضّي اللي اتزرع في الصفحة، مش بس بنخفيه */
    ["#prodBody", "#stats", "#profitStats", "#profitBody", "#ordersBody", "#pinArea"].forEach(function (s) {
      var el = $(s);
      if (el) el.innerHTML = "";
    });
    state.products = [];
    openGate();
  }

  function doSetup(e) {
    e.preventDefault();
    var a = ($("#pin1").value || "").trim();
    var b = ($("#pin2").value || "").trim();
    var err = $("#setupErr");
    if (!/^\d{4,8}$/.test(a)) { err.textContent = "٤ أرقام على الأقل، أرقام إنجليزي بس"; return; }
    if (a !== b) { err.textContent = "الرقمين مش زي بعض"; return; }
    err.textContent = "";

    var salt = randHex(16), rSalt = randHex(16), code = newCode();
    Promise.all([sha(salt + ":" + a), sha(rSalt + ":" + normCode(code))]).then(function (h) {
      C.write(C.KEYS.pin, {
        v: 1,
        salt: salt,
        hash: h[0],
        rSalt: rSalt,
        rHash: h[1],
        at: new Date().toISOString()
      });
      state.pendingCode = code;
      $("#codeValue").textContent = code;
      $("#codeSaved").checked = false;
      $("#enterDash").disabled = true;
      $("#pin1").value = "";
      $("#pin2").value = "";
      showScreen("codeBox");
    });
  }

  function doUnlock(e) {
    e.preventDefault();
    var rec = pinRecord();
    var pin = ($("#unlockPin").value || "").trim();
    if (!rec) { openGate(); return; }
    sha(rec.salt + ":" + pin).then(function (h) {
      if (h === rec.hash) {
        $("#unlockPin").value = "";
        $("#unlockErr").textContent = "";
        unlock();
      } else {
        $("#unlockErr").textContent = "الرقم مش مظبوط";
      }
    });
  }

  function doRecovery(e) {
    e.preventDefault();
    var rec = pinRecord();
    var code = normCode($("#recoveryCode").value);
    if (!rec) { openGate(); return; }
    if (!code) { $("#recoveryErr").textContent = "اكتبي الكود"; return; }
    sha(rec.rSalt + ":" + code).then(function (h) {
      if (h === rec.rHash) {
        C.drop(C.KEYS.pin);
        $("#recoveryCode").value = "";
        $("#recoveryErr").textContent = "";
        $("#setupTitle").textContent = "حطي رقم سري جديد";
        $("#setupErr").textContent = "";
        showScreen("setupForm");
        toast("الكود صح ✓ حطي رقم جديد");
      } else {
        $("#recoveryErr").textContent = "الكود مش مظبوط";
      }
    });
  }

  function wipe() {
    if (!confirm("هيتم مسح كل حاجة: المنتجات، التكاليف، الطلبات، والرقم السري. مفيش رجوع بعد كده.")) return;
    if (prompt("اكتبي كلمة مسح للتأكيد") !== "مسح") { toast("اتلغى"); return; }
    [C.KEYS.products, C.KEYS.orders, C.KEYS.pin, C.KEYS.meta, C.KEYS.customer, C.KEYS.cart].forEach(C.drop);
    state.products = [];
    state.booted = false;
    openGate();
  }

  /* ================= تحميل البيانات (بعد الفتح بس) ================= */
  function loadDefaults() {
    if (window.TULIPA_PRODUCTS) return Promise.resolve();
    return new Promise(function (resolve) {
      var s = document.createElement("script");
      s.src = "assets/js/products.js";
      s.onload = resolve;
      s.onerror = resolve;
      document.head.appendChild(s);
    });
  }

  function boot() {
    if (state.booted) { setTab(state.tab); return; }
    state.booted = true;
    loadDefaults().then(function () {
      load();
      renderProducts();
      renderOrders();
      renderBackupInfo();
      renderPinArea();
      setTab("products");
    });
  }

  function normalize(p, i) {
    function n(v) { return v === null || v === undefined || v === "" ? null : Number(v); }
    return {
      id: p.id || "p" + Date.now() + i,
      name: p.name || "منتج جديد",
      cat: p.cat || "",
      price: n(p.price),
      oldPrice: n(p.oldPrice),
      cost: n(p.cost),
      stock: n(p.stock),
      image: p.image || "",
      images: Array.isArray(p.images) ? p.images : [],
      variants: Array.isArray(p.variants) ? p.variants : [],
      desc: p.desc || "",
      tag: p.tag || "",
      status: p.status === "published" ? "published" : "draft"
    };
  }

  function load() {
    var saved = C.read(C.KEYS.products, null);
    if (!saved || !saved.length) {
      saved = C.defaults().map(normalize);
      C.write(C.KEYS.products, saved);
    }
    state.products = saved.map(normalize);
  }

  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      C.write(C.KEYS.products, state.products);
      flashSaved();
    }, 350);
  }

  function flashSaved() {
    var el = $("#saveState");
    if (!el) return;
    el.textContent = "اتحفظ على جهازك ✓";
    el.classList.add("is-on");
    setTimeout(function () { el.classList.remove("is-on"); }, 1600);
  }

  /* ================= الحسابات ================= */
  function profitOf(p) {
    if (p.price == null || p.cost == null) return null;
    return p.price - p.cost;
  }
  function marginOf(p) {
    var pr = profitOf(p);
    if (pr == null || !p.price) return null;
    return (pr / p.price) * 100;
  }
  function markupOf(p) {
    var pr = profitOf(p);
    if (pr == null || !p.cost) return null;
    return (pr / p.cost) * 100;
  }
  function pct(v) { return v == null ? "—" : v.toFixed(0) + "٪"; }

  /* ================= الرسم ================= */
  function rowHtml(p) {
    var pr = profitOf(p);
    var mg = marginOf(p);
    var cls = mg == null ? "" : (mg >= 30 ? " is-good" : (mg < 15 ? " is-bad" : ""));
    return '<tr data-id="' + C.esc(p.id) + '">' +
      '<td data-label="المنتج"><input class="cell-input cell-name" data-field="name" value="' + C.esc(p.name) + '" aria-label="اسم المنتج">' +
        '<button class="pub-chip' + (p.status === "published" ? " is-on" : "") + '" type="button" data-pub="' + C.esc(p.id) + '">' +
        (p.status === "published" ? "منشور" : "مسودة") + "</button></td>" +
      '<td data-label="التكلفة"><input class="cell-input" type="number" min="0" step="0.5" inputmode="decimal" data-field="cost" value="' + (p.cost == null ? "" : p.cost) + '" placeholder="—" aria-label="التكلفة"></td>' +
      '<td data-label="سعر البيع"><input class="cell-input" type="number" min="0" step="0.5" inputmode="decimal" data-field="price" value="' + (p.price == null ? "" : p.price) + '" placeholder="—" aria-label="سعر البيع"></td>' +
      '<td data-label="الربح" class="num profit">' + (pr == null ? "—" : C.fmt(pr)) + "</td>" +
      '<td data-label="الهامش" class="num margin' + cls + '">' + pct(mg) + "</td>" +
      '<td data-label="المخزون"><input class="cell-input" type="number" min="0" step="1" inputmode="numeric" data-field="stock" value="' + (p.stock == null ? "" : p.stock) + '" placeholder="—" aria-label="المخزون"></td>' +
      '<td class="cell-del"><button class="del" type="button" data-del="' + C.esc(p.id) + '" aria-label="امسحي المنتج">✕</button></td>' +
      "</tr>";
  }

  function renderProducts() {
    $("#prodBody").innerHTML = state.products.map(rowHtml).join("");
    renderStats();
  }

  function renderStats() {
    var withCost = state.products.filter(function (p) { return p.cost != null && p.price; });
    var avg = withCost.length
      ? withCost.reduce(function (s, p) { return s + marginOf(p); }, 0) / withCost.length
      : null;
    var invCost = state.products.reduce(function (s, p) {
      return s + (p.cost != null && p.stock ? p.cost * p.stock : 0);
    }, 0);
    var potential = state.products.reduce(function (s, p) {
      var pr = profitOf(p);
      return s + (pr != null && p.stock ? pr * p.stock : 0);
    }, 0);

    var html =
      stat("عدد المنتجات", state.products.length) +
      stat("متوسط الهامش", avg == null ? "—" : pct(avg), avg == null ? "" : (avg >= 30 ? "is-good" : (avg < 15 ? "is-warn" : ""))) +
      stat("تكلفة المخزون", C.fmt(invCost)) +
      stat("ربح متوقع لو اتباع كله", C.fmt(potential), potential > 0 ? "is-good" : "");

    $("#stats").innerHTML = html;
    $("#profitStats").innerHTML = html;
  }

  function stat(label, value, cls) {
    return '<div class="stat ' + (cls || "") + '"><span>' + C.esc(label) + "</span><b>" + C.esc(value) + "</b></div>";
  }

  function renderProfit() {
    var rows = state.products
      .filter(function (p) { return profitOf(p) != null; })
      .sort(function (a, b) { return marginOf(b) - marginOf(a); });

    if (!rows.length) {
      $("#profitBody").innerHTML = '<tr><td colspan="5" class="empty">لسه مفيش تكاليف. حطي التكلفة وسعر البيع في تاب المنتجات.</td></tr>';
      return;
    }
    $("#profitBody").innerHTML = rows.map(function (p) {
      var pr = profitOf(p), mg = marginOf(p), mk = markupOf(p);
      var cls = mg >= 30 ? "is-good" : (mg < 15 ? "is-bad" : "");
      return "<tr>" +
        '<td data-label="المنتج">' + C.esc(p.name) + "</td>" +
        '<td data-label="الربح للقطعة" class="num">' + C.fmt(pr) + "</td>" +
        '<td data-label="الهامش" class="num margin ' + cls + '">' + pct(mg) + "</td>" +
        '<td data-label="الماركب" class="num">' + pct(mk) + "</td>" +
        '<td data-label="ربح المخزون" class="num">' + (p.stock ? C.fmt(pr * p.stock) : "—") + "</td>" +
        "</tr>";
    }).join("");
  }

  function renderOrders() {
    var all = C.orders();
    if (!all.length) {
      $("#ordersBody").innerHTML = '<tr><td colspan="6" class="empty">مفيش طلبات متسجلة على الجهاز ده.</td></tr>';
      return;
    }
    $("#ordersBody").innerHTML = all.map(function (o) {
      var d = new Date(o.at);
      var date = d.toLocaleDateString("ar-EG", { day: "2-digit", month: "2-digit", year: "numeric" });
      var count = (o.rows || []).reduce(function (s, r) { return s + r.qty; }, 0);
      return "<tr>" +
        '<td data-label="رقم الطلب">' + C.esc(o.id) + "</td>" +
        '<td data-label="التاريخ">' + C.esc(date) + "</td>" +
        '<td data-label="الاسم">' + C.esc(o.customer.name) + "</td>" +
        '<td data-label="الموبايل">' + C.esc(o.customer.phone) + "</td>" +
        '<td data-label="القطع">' + count + "</td>" +
        '<td data-label="الإجمالي">' + C.fmt(o.totals.total) + "</td>" +
        "</tr>";
    }).join("");
  }

  /* ================= تنزيل واستيراد ================= */
  function download(filename, text, type) {
    var blob = new Blob([text], { type: type || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      a.remove();
    }, 500);
  }

  function stamp() {
    var d = new Date();
    function p(n) { return String(n).padStart(2, "0"); }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  function exportJson() {
    var data = {
      app: "tulipa-store",
      version: 1,
      exportedAt: new Date().toISOString(),
      products: state.products,
      orders: C.orders()
    };
    download("tulipa-backup-" + stamp() + ".json", JSON.stringify(data, null, 2), "application/json");
    C.write(C.KEYS.meta, { lastBackup: new Date().toISOString() });
    renderBackupInfo();
    toast("النسخة اتنزلت ✓");
  }

  function importJson(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var data;
      try {
        data = JSON.parse(String(reader.result));
      } catch (e) {
        toast("الملف مش مقروء");
        return;
      }
      var list = data && (data.products || (Array.isArray(data) ? data : null));
      if (!list || !list.length) {
        toast("الملف مش فيه منتجات");
        return;
      }
      if (!confirm("هيتم استبدال المنتجات اللي على الجهاز باللي في الملف. نكمل؟")) return;
      state.products = list.map(normalize);
      C.write(C.KEYS.products, state.products);
      if (data.orders && Array.isArray(data.orders) && confirm("فيه طلبات في الملف كمان. أضيفها للسجل؟")) {
        C.write(C.KEYS.orders, data.orders);
        renderOrders();
      }
      renderProducts();
      renderProfit();
      toast("اتستورد ✓");
    };
    reader.readAsText(file);
  }

  /* التكاليف عمرها ما بتتنشر: الملف ده بيروح على النت */
  function productsJs() {
    var body = state.products.map(function (p) {
      var rows = [
        "    id: " + JSON.stringify(p.id),
        "    name: " + JSON.stringify(p.name),
        "    cat: " + JSON.stringify(p.cat || ""),
        "    price: " + (p.price == null ? "null" : p.price),
        "    oldPrice: " + (p.oldPrice == null ? "null" : p.oldPrice),
        "    stock: " + (p.stock == null ? "null" : p.stock),
        "    tag: " + JSON.stringify(p.tag || ""),
        "    desc: " + JSON.stringify(p.desc || ""),
        "    image: " + JSON.stringify(p.image || ""),
        "    status: " + JSON.stringify(p.status || "draft"),
        "    images: " + JSON.stringify(p.images || []),
        "    variants: " + JSON.stringify(p.variants || []),
        "    // التكلفة بتفضل على جهازك، وعمرها ما بتتنشر في الملف ده",
        "    cost: null"
      ];
      return "  {\n" + rows.join(",\n") + "\n  }";
    }).join(",\n");

    return "/* منتجات توليبا — الملف ده بيتحط في assets/js/products.js */\n" +
      "window.TULIPA_PRODUCTS = [\n" + body + "\n];\n";
  }

  function exportProducts() {
    download("products.js", productsJs(), "text/javascript;charset=utf-8");
    toast("products.js اتنزل ✓");
  }

  function exportOrdersCsv() {
    var all = C.orders();
    if (!all.length) { toast("مفيش طلبات"); return; }
    var lines = ["رقم الطلب,التاريخ,الاسم,الموبايل,المحافظة,العنوان,القطع,الإجمالي"];
    all.forEach(function (o) {
      var count = (o.rows || []).reduce(function (s, r) { return s + r.qty; }, 0);
      lines.push([
        o.id, o.at, o.customer.name, o.customer.phone, o.customer.gov,
        (o.customer.address || "").replace(/,/g, " "), count, o.totals.total
      ].join(","));
    });
    download("tulipa-orders-" + stamp() + ".csv", "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8");
    toast("CSV اتنزل ✓");
  }

  /* ================= منطقة الرقم السري ================= */
  function renderPinArea() {
    var box = $("#pinArea");
    if (!box) return;
    box.innerHTML =
      '<p class="mini">اللوحة مقفولة على الجهاز ده. لو نسيتي الرقم، كود الرجوع هو طريقك.</p>' +
      '<button class="btn btn-ghost btn-block" type="button" id="changePinBtn">غيّري الرقم السري</button>' +
      '<button class="btn btn-ghost btn-block" type="button" id="newCodeBtn">اعملي كود رجوع جديد</button>' +
      '<div id="pinFormArea"></div>';
  }

  function pinForm(kind) {
    var area = $("#pinFormArea");
    if (!area) return;
    if (kind === "change") {
      area.innerHTML =
        '<div class="pin-row"><input id="curPin" type="password" inputmode="numeric" maxlength="8" placeholder="الرقم الحالي" aria-label="الرقم الحالي"></div>' +
        '<div class="pin-row"><input id="newPin" type="password" inputmode="numeric" maxlength="8" placeholder="الرقم الجديد" aria-label="الرقم الجديد"></div>' +
        '<div class="pin-row"><input id="newPin2" type="password" inputmode="numeric" maxlength="8" placeholder="تأكيد الجديد" aria-label="تأكيد الرقم الجديد"></div>' +
        '<button class="btn btn-primary btn-block" type="button" id="savePin">احفظي</button>' +
        '<p class="gate-err" id="pinFormErr"></p>';
    } else {
      area.innerHTML =
        '<div class="pin-row"><input id="curPin2" type="password" inputmode="numeric" maxlength="8" placeholder="الرقم الحالي" aria-label="الرقم الحالي"></div>' +
        '<button class="btn btn-primary btn-block" type="button" id="makeCode">طلّعي كود جديد</button>' +
        '<p class="gate-err" id="pinFormErr"></p>';
    }
  }

  function saveNewPin() {
    var rec = pinRecord();
    var cur = ($("#curPin").value || "").trim();
    var a = ($("#newPin").value || "").trim();
    var b = ($("#newPin2").value || "").trim();
    var err = $("#pinFormErr");
    if (!rec) return;
    if (!/^\d{4,8}$/.test(a)) { err.textContent = "٤ أرقام على الأقل، أرقام إنجليزي بس"; return; }
    if (a !== b) { err.textContent = "الرقمين مش زي بعض"; return; }
    sha(rec.salt + ":" + cur).then(function (h) {
      if (h !== rec.hash) { err.textContent = "الرقم الحالي مش مظبوط"; return; }
      var salt = randHex(16);
      return sha(salt + ":" + a).then(function (nh) {
        C.write(C.KEYS.pin, {
          v: 1, salt: salt, hash: nh,
          rSalt: rec.rSalt, rHash: rec.rHash,
          at: new Date().toISOString()
        });
        renderPinArea();
        toast("الرقم اتغير ✓ كود الرجوع القديم لسه شغال");
      });
    });
  }

  function makeNewCode() {
    var rec = pinRecord();
    var cur = ($("#curPin2").value || "").trim();
    var err = $("#pinFormErr");
    if (!rec) return;
    sha(rec.salt + ":" + cur).then(function (h) {
      if (h !== rec.hash) { err.textContent = "الرقم مش مظبوط"; return; }
      var rSalt = randHex(16), code = newCode();
      return sha(rSalt + ":" + normCode(code)).then(function (rh) {
        C.write(C.KEYS.pin, {
          v: 1, salt: rec.salt, hash: rec.hash,
          rSalt: rSalt, rHash: rh,
          at: rec.at
        });
        $("#codeValue").textContent = code;
        $("#codeSaved").checked = false;
        $("#enterDash").disabled = true;
        state.pendingCode = code;
        $("#app").hidden = true;
        $("#tabs").hidden = true;
        $("#dashActions").hidden = true;
        $("#gate").hidden = false;
        showScreen("codeBox");
      });
    });
  }

  /* ================= التوست ================= */
  var toastTimer = null;
  function toast(msg) {
    var el = $("#toast");
    el.textContent = msg;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("is-on"); }, 2200);
  }

  /* ================= التابات ================= */
  function setTab(name) {
    state.tab = name;
    $$(".tab").forEach(function (b) { b.classList.toggle("is-active", b.dataset.tab === name); });
    $$("[data-panel]").forEach(function (p) { p.hidden = p.dataset.panel !== name; });
    if (name === "profit") { renderProfit(); renderStats(); }
    if (name === "orders") renderOrders();
    if (name === "backup") { renderBackupInfo(); renderPinArea(); }
  }

  function renderBackupInfo() {
    var meta = C.read(C.KEYS.meta, null) || {};
    var el = $("#lastBackup");
    if (el) {
      el.textContent = meta.lastBackup
        ? "آخر نسخة: " + new Date(meta.lastBackup).toLocaleString("ar-EG")
        : "لسه ماخدتيش نسخة احتياطية.";
    }
    var info = $("#storageInfo");
    if (info) {
      var bytes = 0;
      try {
        Object.keys(C.KEYS).forEach(function (k) {
          var raw = localStorage.getItem(C.KEYS[k]);
          if (raw) bytes += raw.length;
        });
      } catch (e) {}
      info.textContent = "المساحة المستخدمة: " + (bytes / 1024).toFixed(1) + " كيلوبايت من مساحة المتصفح.";
    }
  }

  /* ================= الأحداث ================= */
  function bind() {
    $("#setupForm").addEventListener("submit", doSetup);
    $("#unlockForm").addEventListener("submit", doUnlock);
    $("#recoveryForm").addEventListener("submit", doRecovery);
    $("#showRecovery").addEventListener("click", function () { showScreen("recoveryForm"); });
    $("#backToUnlock").addEventListener("click", function () { showScreen("unlockForm"); });
    $("#wipeDash").addEventListener("click", wipe);

    $("#codeSaved").addEventListener("change", function (e) {
      $("#enterDash").disabled = !e.target.checked;
    });
    $("#copyCode").addEventListener("click", function () {
      var code = $("#codeValue").textContent;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(function () { toast("اتنسخ ✓"); });
      } else {
        toast("الكود: " + code);
      }
    });
    $("#enterDash").addEventListener("click", function () {
      unlock();
    });

    $("#tabs").addEventListener("click", function (e) {
      var b = e.target.closest(".tab");
      if (b) setTab(b.dataset.tab);
    });

    document.addEventListener("input", function (e) {
      var input = e.target.closest("[data-field]");
      if (!input) return;
      var tr = input.closest("tr");
      var p = state.products.filter(function (x) { return x.id === tr.dataset.id; })[0];
      if (!p) return;
      var field = input.dataset.field;
      if (field === "name") {
        p.name = input.value;
      } else {
        p[field] = input.value === "" ? null : Number(input.value);
      }
      var pr = profitOf(p), mg = marginOf(p);
      var profitCell = tr.querySelector(".profit");
      var marginCell = tr.querySelector(".margin");
      if (profitCell) profitCell.textContent = pr == null ? "—" : C.fmt(pr);
      if (marginCell) {
        marginCell.textContent = pct(mg);
        marginCell.className = "num margin" + (mg == null ? "" : (mg >= 30 ? " is-good" : (mg < 15 ? " is-bad" : "")));
      }
      renderStats();
      save();
    });

    document.addEventListener("click", function (e) {
      var del = e.target.closest("[data-del]");
      if (del) {
        var p = state.products.filter(function (x) { return x.id === del.dataset.del; })[0];
        if (p && confirm("تشيلي " + p.name + " من اللوحة؟")) {
          state.products = state.products.filter(function (x) { return x.id !== p.id; });
          C.write(C.KEYS.products, state.products);
          renderProducts();
          renderProfit();
        }
        return;
      }
      if (e.target.id === "addProduct") {
        state.products.unshift(normalize({ name: "منتج جديد" }, 0));
        C.write(C.KEYS.products, state.products);
        renderProducts();
        var first = $(".cell-name");
        if (first) { first.focus(); first.select(); }
        return;
      }
      if (e.target.id === "exportJson") { exportJson(); return; }
      if (e.target.id === "exportProducts") { exportProducts(); return; }
      if (e.target.id === "exportOrders") { exportOrdersCsv(); return; }
      if (e.target.dataset && e.target.dataset.pub) {
        var pp = state.products.filter(function (x) { return x.id === e.target.dataset.pub; })[0];
        if (pp) {
          var hasPhoto = (pp.images && pp.images.length) || (pp.variants && pp.variants.length);
          if (pp.status !== "published" && !hasPhoto) {
            toast("المنتج من غير صورة، مش هينفع يظهر");
            return;
          }
          if (pp.status !== "published" && pp.price == null) {
            toast("هيظهر في المتجر بعلامة السعر قريباً");
          }
          pp.status = pp.status === "published" ? "draft" : "published";
          C.write(C.KEYS.products, state.products);
          renderProducts();
          toast(pp.status === "published" ? "المنتج بقى في المتجر ✓" : "المنتج اتخبى من المتجر");
        }
        return;
      }
      if (e.target.id === "changePinBtn") { pinForm("change"); return; }
      if (e.target.id === "newCodeBtn") { pinForm("code"); return; }
      if (e.target.id === "savePin") { saveNewPin(); return; }
      if (e.target.id === "makeCode") { makeNewCode(); return; }
      if (e.target.id === "clearOrders") {
        if (confirm("هيتم مسح سجل الطلبات من الجهاز. الأرقام اللي في واتساب مش هتتأثر. نكمل؟")) {
          C.write(C.KEYS.orders, []);
          renderOrders();
          toast("السجل اتمسح");
        }
        return;
      }
      if (e.target.id === "resetProducts") {
        if (confirm("هيتم استبدال المنتجات والأسعار بالنسخة الأصلية، والتكاليف اللي كتبتيها هتروح. نكمل؟")) {
          state.products = C.defaults().map(normalize);
          C.write(C.KEYS.products, state.products);
          renderProducts();
          renderProfit();
          toast("رجعت للأصل");
        }
        return;
      }
      if (e.target.id === "lockBtn") {
        relock();
        return;
      }
    });

    $("#importJson").addEventListener("change", function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) importJson(f);
      e.target.value = "";
    });
  }

  /* ================= تشغيل ================= */
  function init() {
    var c = (T.brand && T.brand.colors) || {};
    var map = { primary: "--primary", primaryDark: "--primary-dark", accent: "--accent", bg: "--bg", surface: "--surface", text: "--text", muted: "--muted", line: "--line" };
    Object.keys(map).forEach(function (k) {
      if (c[k]) document.documentElement.style.setProperty(map[k], c[k]);
    });

    bind();
    openGate();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
