/* =================================================================
   توليبا كوزماتكس — المنطق المشترك (السلة، الخصومات، الحسابات)
   الملف ده مستخدم في المتجر وفي لوحة التحكم.
   ================================================================= */
(function () {
  "use strict";

  var T = window.TULIPA || {};

  var KEYS = {
    cart: "tulipa_cart_v1",
    code: "tulipa_code_v1",
    products: "tulipa_products_v1",
    orders: "tulipa_orders_v1",
    customer: "tulipa_customer_v1",
    pin: "tulipa_pin_v1",
    meta: "tulipa_meta_v1"
  };

  /* ---------------- تخزين ---------------- */
  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function drop(key) {
    try { localStorage.removeItem(key); } catch (e) {}
  }

  /* ---------------- أرقام وكلام ---------------- */
  function num(n) {
    var v = Number(n);
    return isFinite(v) ? v : 0;
  }

  function fmt(n) {
    return num(n).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " ج.م";
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ---------------- المنتجات ---------------- */
  function defaults() {
    return (window.TULIPA_PRODUCTS || []).map(function (p) {
      return Object.assign({}, p);
    });
  }

  /* المتجر بيقرأ من ملف products.js.
     لو اللينك فيه ?local=1 بيقرأ من تعديلات لوحة التحكم على الجهاز ده (للمعاينة). */
  function useLocal() {
    try {
      return new URLSearchParams(location.search).get("local") === "1";
    } catch (e) {
      return false;
    }
  }

  function products() {
    if (useLocal()) {
      var saved = read(KEYS.products, null);
      if (saved && saved.length) return saved;
    }
    return defaults();
  }

  function productById(id) {
    var list = products();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  /* المنتج بيظهر في المتجر لو منشور وعنده صورة واسم.
     السعر مش شرط للظهور: اللي من غير سعر بيكتب "السعر قريباً". */
  function isPublished(p) {
    return !!p && p.status !== "draft" && !!p.name && gallery(p).length > 0;
  }

  function shopProducts() {
    return products().filter(isPublished);
  }

  function variantOf(p, id) {
    if (!p || !p.variants || !p.variants.length) return null;
    if (!id) return p.variants[0];
    for (var i = 0; i < p.variants.length; i++) if (p.variants[i].id === id) return p.variants[i];
    return p.variants[0];
  }

  /* الأحجام: المنتج ممكن يكون ليه أكتر من حجم، وكل حجم بسعره */
  function sizeOf(p, id) {
    if (!p || !p.sizes || !p.sizes.length) return null;
    if (!id) return p.sizes[0];
    for (var i = 0; i < p.sizes.length; i++) if (p.sizes[i].id === id) return p.sizes[i];
    return p.sizes[0];
  }

  function priceOf(p, sizeId) {
    if (!p) return null;
    var sz = sizeOf(p, sizeId);
    if (sz && sz.price != null) return num(sz.price);
    return p.price == null ? null : num(p.price);
  }

  /* أقل سعر: اللي بيتعرض في الكارت على إنه "من" */
  function basePrice(p) {
    if (!p) return null;
    if (p.sizes && p.sizes.length) {
      var m = null;
      p.sizes.forEach(function (x) { if (x.price != null && (m === null || x.price < m)) m = x.price; });
      if (m !== null) return m;
    }
    return p.price == null ? null : num(p.price);
  }

  /* صور المنتج: أول حاجة صور اللون المختار، وبعدها صور باقي الألوان،
     وبعدين صور المنتج العامة. كده كل صور المنتج بتظهر في المعرض مهما كان
     اللون اللي واقف عليه، ومفيش صورة بتتكرر. */
  function gallery(p, variantId) {
    if (!p) return [];
    var out = [];
    function add(list) {
      if (!list || !list.length) return;
      for (var i = 0; i < list.length; i++) {
        var src = list[i];
        if (src && out.indexOf(src) === -1) out.push(src);
      }
    }
    if (p.variants && p.variants.length) {
      var v = variantOf(p, variantId);
      if (v) add(v.images);
      for (var k = 0; k < p.variants.length; k++) add(p.variants[k].images);
    }
    add(p.images);
    return out;
  }

  function cover(p, variantId) {
    var g = gallery(p, variantId);
    return g.length ? g[0] : "assets/img/placeholder.svg";
  }

  function categories() {
    var seen = {}, out = [];
    products().forEach(function (p) {
      if (p.cat && !seen[p.cat]) { seen[p.cat] = 1; out.push(p.cat); }
    });
    return out;
  }

  /* ---------------- السلة ---------------- */
  function cart() {
    var c = read(KEYS.cart, []);
    return Array.isArray(c) ? c : [];
  }

  function keyOf(id, variant) {
    return id + "|" + (variant || "");
  }

  function parseKey(k) {
    var parts = String(k || "").split("|");
    return { id: parts[0], variant: parts[1] || "" };
  }

  function saveCart(items) {
    write(KEYS.cart, items);
    try {
      document.dispatchEvent(new CustomEvent("cart:change"));
    } catch (e) {
      var ev = document.createEvent("Event");
      ev.initEvent("cart:change", true, true);
      document.dispatchEvent(ev);
    }
  }

  function addToCart(id, qty, variant) {
    qty = Math.max(1, parseInt(qty, 10) || 1);
    var p = productById(id);
    if (!p || priceOf(p, variant) == null) return false;
    variant = variant || "";
    var k = keyOf(id, variant);
    var c = cart();
    var found = null;
    for (var i = 0; i < c.length; i++) if (keyOf(c[i].id, c[i].variant) === k) found = c[i];
    if (found) found.qty = Math.min(99, found.qty + qty);
    else c.push({ id: id, qty: qty, variant: variant });
    saveCart(c);
    return true;
  }

  function setQty(id, qty, variant) {
    qty = parseInt(qty, 10) || 0;
    var k = keyOf(id, variant);
    var c = cart().filter(function (i) { return keyOf(i.id, i.variant) !== k; });
    if (qty > 0) c.push({ id: id, qty: Math.min(99, qty), variant: variant || "" });
    saveCart(c);
  }

  function removeFromCart(id, variant) {
    var k = keyOf(id, variant);
    saveCart(cart().filter(function (i) { return keyOf(i.id, i.variant) !== k; }));
  }

  function clearCart() {
    saveCart([]);
  }

  function cartCount() {
    return cart().reduce(function (s, i) { return s + (parseInt(i.qty, 10) || 0); }, 0);
  }

  function qtyOf(id, variant) {
    var k = keyOf(id, variant);
    var n = 0;
    cart().forEach(function (i) { if (keyOf(i.id, i.variant) === k) n += parseInt(i.qty, 10) || 0; });
    return n;
  }

  /* بنحوّل السلة لصفوف كاملة بأسعارها */
  function lines() {
    var list = products(), out = [];
    cart().forEach(function (item) {
      var p = null;
      for (var i = 0; i < list.length; i++) if (list[i].id === item.id) p = list[i];
      if (!p || priceOf(p, item.variant) == null) return;
      var v = variantOf(p, item.variant);
      var sz = sizeOf(p, item.variant);
      var label = (p.variants && p.variants.length && v && v.label)
        ? " — " + v.label
        : (sz && sz.label ? " — " + sz.label : "");
      out.push({
        key: keyOf(p.id, item.variant),
        id: p.id,
        variant: item.variant || "",
        variantLabel: (p.variants && p.variants.length && v && v.label) ? v.label : (sz && sz.label ? sz.label : ""),
        name: p.name + label,
        image: cover(p, item.variant),
        price: priceOf(p, item.variant),
        oldPrice: p.oldPrice == null ? null : num(p.oldPrice),
        qty: parseInt(item.qty, 10) || 1
      });
    });
    return out;
  }

  /* ---------------- الخصومات ---------------- */
  function findCode(entered) {
    var code = String(entered || "").trim().toUpperCase();
    if (!code) return null;
    var list = (T.discounts && T.discounts.codes) || [];
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].code).toUpperCase() === code) return list[i];
    }
    return null;
  }

  function ruleAmount(rule, subtotal) {
    if (!rule) return 0;
    if (rule.type === "percent") return subtotal * (num(rule.value) / 100);
    return num(rule.value);
  }

  /* ---------------- الشحن ----------------
     مصدر واحد لسعر الشحن: السطر اللي تحت خانة المحافظة
     والإجمالي في السلة الاتنين بيقروا من هنا. */
  function shipBase(gov) {
    var ship = T.shipping || {};
    var by = ship.byGov || {};
    var v = (gov && by[gov] != null) ? by[gov] : ship.flat;
    return num(v);
  }

  function shippingFor(gov, subtotal) {
    var ship = T.shipping || {};
    var base = shipBase(gov);
    var freeOver = ship.freeOver == null ? Infinity : num(ship.freeOver);
    var sub = num(subtotal);
    var free = sub > 0 && isFinite(freeOver) && sub >= freeOver;
    var gap = (sub > 0 && isFinite(freeOver)) ? Math.max(0, freeOver - sub) : 0;
    return {
      base: base,
      cost: free ? 0 : base,
      free: free,
      freeOver: freeOver,
      gap: gap
    };
  }

  function totals(rows, enteredCode, gov) {
    rows = rows || lines();
    var subtotal = rows.reduce(function (s, l) { return s + l.price * l.qty; }, 0);
    var itemCount = rows.reduce(function (s, l) { return s + l.qty; }, 0);

    var best = { amount: 0, label: "", kind: null };
    var codeState = { entered: String(enteredCode || "").trim(), valid: false, error: "", label: "" };

    /* خصم أوتوماتيك على عدد القطع */
    var qRules = (T.discounts && T.discounts.quantity) || [];
    qRules.forEach(function (r) {
      if (itemCount >= num(r.minItems)) {
        var a = Math.min(ruleAmount(r, subtotal), subtotal);
        if (a > best.amount) best = { amount: a, label: r.label || "خصم", kind: "auto" };
      }
    });

    /* كود الخصم */
    if (codeState.entered) {
      var rule = findCode(codeState.entered);
      if (!rule) {
        codeState.error = "الكود ده مش موجود";
      } else if (subtotal < num(rule.minSubtotal)) {
        codeState.error = "الكود شغال على طلبات فوق " + fmt(rule.minSubtotal);
      } else {
        codeState.valid = true;
        codeState.label = rule.label || ("خصم " + rule.code);
        var ca = Math.min(ruleAmount(rule, subtotal), subtotal);
        if (ca > best.amount) best = { amount: ca, label: codeState.label, kind: "code" };
        else if (ca > 0) codeState.note = "فيه خصم أحسن اتطبق";
      }
    }

    var sf = shippingFor(gov, subtotal);
    var shipping = 0;
    var freeShipGap = 0;
    if (subtotal > 0) {
      shipping = sf.cost;
      freeShipGap = sf.gap;
    }

    var discount = Math.min(best.amount, subtotal);
    var total = subtotal - discount + shipping;

    return {
      subtotal: subtotal,
      discount: discount,
      discountLabel: best.label,
      discountKind: best.kind,
      code: codeState,
      shipping: shipping,
      freeShipGap: freeShipGap,
      total: total,
      itemCount: itemCount
    };
  }

  /* ---------------- الطلبات ---------------- */
  function orderId() {
    var d = new Date();
    function p(n) { return String(n).padStart(2, "0"); }
    return "TUL-" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" +
      p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }

  function orderText(order) {
    var t = order.totals;
    var out = [];
    out.push("🌷 طلب جديد من موقع توليبا — " + order.id);
    out.push("");
    out.push("الاسم: " + order.customer.name);
    out.push("الموبايل: " + order.customer.phone);
    out.push("المحافظة: " + order.customer.gov);
    out.push("العنوان: " + order.customer.address);
    if (order.customer.notes) out.push("ملاحظات: " + order.customer.notes);
    out.push("");
    out.push("الطلب:");
    order.rows.forEach(function (l) {
      out.push("• " + l.name + " × " + l.qty + " = " + fmt(l.price * l.qty) +
        (l.qty > 1 ? " (" + fmt(l.price) + " للواحدة)" : ""));
    });
    out.push("");
    out.push("المجموع: " + fmt(t.subtotal));
    if (t.discount > 0) out.push("الخصم (" + t.discountLabel + "): −" + fmt(t.discount));
    out.push("الشحن: " + (t.shipping === 0 ? "مجاني" : fmt(t.shipping)));
    out.push("الإجمالي: " + fmt(t.total));
    return out.join("\n");
  }

  function saveOrder(order) {
    var all = read(KEYS.orders, []);
    if (!Array.isArray(all)) all = [];
    all.unshift({
      id: order.id,
      at: new Date().toISOString(),
      customer: order.customer,
      rows: order.rows,
      totals: order.totals
    });
    write(KEYS.orders, all.slice(0, 500));
    return true;
  }

  function orders() {
    var all = read(KEYS.orders, []);
    return Array.isArray(all) ? all : [];
  }

  /* ---------------- واتساب ---------------- */
  function waNumber() {
    var n = String((T.contact && T.contact.whatsapp) || "").replace(/[^\d]/g, "");
    if (!n) return "";
    if (n.indexOf("00") === 0) n = n.slice(2);
    if (n.charAt(0) === "0") n = "20" + n.slice(1);
    return n;
  }

  function waLink(text) {
    var n = waNumber();
    if (!n) return "";
    return "https://wa.me/" + n + "?text=" + encodeURIComponent(text || "");
  }

  /* ---------------- محافظات ---------------- */
  /* القايمة بتتولد من جدول الأسعار نفسه، عشان مفيش محافظة تظهر
     من غير سعر ولا سعر يفضل من غير محافظة. */
  var GOVERNORATES = (function () {
    var by = (T.shipping && T.shipping.byGov) || {};
    var list = Object.keys(by);
    return list.length ? list : [
      "القاهرة", "الجيزة", "الإسكندرية", "القليوبية", "الدقهلية", "الشرقية",
      "الغربية", "المنوفية", "البحيرة", "كفر الشيخ", "دمياط", "بورسعيد",
      "الإسماعيلية", "السويس", "شمال سيناء", "جنوب سيناء", "بني سويف", "الفيوم",
      "المنيا", "أسيوط", "سوهاج", "قنا", "الأقصر", "أسوان", "البحر الأحمر",
      "الوادي الجديد", "مرسى مطروح"
    ];
  })();

  window.TulipaCore = {
    KEYS: KEYS,
    read: read,
    write: write,
    drop: drop,
    num: num,
    fmt: fmt,
    esc: esc,
    products: products,
    shopProducts: shopProducts,
    isPublished: isPublished,
    productById: productById,
    variantOf: variantOf,
    sizeOf: sizeOf,
    priceOf: priceOf,
    basePrice: basePrice,
    gallery: gallery,
    cover: cover,
    keyOf: keyOf,
    parseKey: parseKey,
    qtyOf: qtyOf,
    categories: categories,
    defaults: defaults,
    cart: cart,
    addToCart: addToCart,
    setQty: setQty,
    removeFromCart: removeFromCart,
    clearCart: clearCart,
    cartCount: cartCount,
    lines: lines,
    totals: totals,
    shipBase: shipBase,
    shippingFor: shippingFor,
    findCode: findCode,
    orderId: orderId,
    orderText: orderText,
    saveOrder: saveOrder,
    orders: orders,
    waNumber: waNumber,
    waLink: waLink,
    GOVERNORATES: GOVERNORATES
  };
})();
