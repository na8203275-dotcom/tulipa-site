/* =================================================================
   توليبا كوزماتكس — المتجر
   ================================================================= */
(function () {
  "use strict";

  var T = window.TULIPA || {};
  var C = window.TulipaCore;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  var state = {
    filter: "الكل",
    code: C.read(C.KEYS.code, ""),
    step: "cart",
    openProduct: null,
    openQty: 1,
    lastOrder: null,
    sending: false
  };

  /* ---------------- الألوان والبراند ---------------- */
  function applyTheme() {
    var c = (T.brand && T.brand.colors) || {};
    var map = {
      primary: "--primary",
      primaryDark: "--primary-dark",
      accent: "--accent",
      bg: "--bg",
      surface: "--surface",
      text: "--text",
      muted: "--muted",
      line: "--line"
    };
    Object.keys(map).forEach(function (k) {
      if (c[k]) document.documentElement.style.setProperty(map[k], c[k]);
    });
  }

  function renderBrand() {
    var logo = $("#brandLogo");
    var mark = $("#brandMark");
    var logoPath = T.brand && T.brand.logo;
    if (logoPath) {
      logo.src = logoPath;
      logo.alt = T.brand.name;
      logo.hidden = false;
      mark.style.display = "none";
    } else {
      logo.hidden = true;
      mark.style.display = "";
    }
    var nameEl = $("#brandName");
    if (nameEl) {
      nameEl.textContent = (T.brand && T.brand.wordmark) || "";
      nameEl.hidden = !!logoPath;
    }
    var tag = $("#brandTag");
    if (tag) tag.textContent = (T.brand && T.brand.tagline) || "";
    document.title = ((T.brand && T.brand.name) || "توليبا") + " — سكين كير مصري";
    if (!T.setup || T.setup.pricesConfirmed !== true) {
      var bar = $("#setupBar");
      if (bar) bar.hidden = false;
    }
  }

  /* الشريط الأخضر ثابت فوق، فبنقيس ارتفاعه عشان الهيدر يزح تحته بالظبط */
  function setMarqueeHeight() {
    var bar = document.querySelector(".marquee");
    if (!bar) return;
    document.documentElement.style.setProperty("--marquee-h", bar.offsetHeight + "px");
  }

  function renderMarquee() {
    var el = $("#marquee");
    if (!el) return;
    var ship = T.shipping || {};
    var bits = [];
    if (ship.freeOver) bits.push("شحن مجاني على الطلبات فوق " + C.fmt(ship.freeOver));
    if (ship.flat && !ship.freeOver) bits.push("الشحن " + C.fmt(ship.flat));
    var code = (T.discounts && T.discounts.codes && T.discounts.codes[0]) ? T.discounts.codes[0] : null;
    if (code) bits.push("كود " + code.code + " — " + (code.label || "خصم"));
    if (!bits.length) bits.push("أهلاً بيكي في توليبا");
    var line = bits.join("  ·  ") + "  ·  ";
    var half = line.repeat(4);
    el.innerHTML = '<span class="marquee-track"><span>' + C.esc(half) + "</span><span>" + C.esc(half) + "</span></span>";
    setMarqueeHeight();
  }

  /* ---------------- الفلاتر ---------------- */
  function renderCategories() {
    var box = $("#catTiles");
    if (!box) return;
    var cats = ["الكل"].concat(C.categories());
    box.innerHTML = cats.map(function (c) {
      var active = c === state.filter ? " is-active" : "";
      return '<button class="tile' + active + '" type="button" data-cat="' + C.esc(c) + '">' +
        '<span class="tile-ico">' + catIcon(c) + "</span>" +
        '<span class="tile-label">' + C.esc(c) + "</span>" +
        "</button>";
    }).join("");
  }

  function catIcon(cat) {
    var paths = {
      "سيرومات": '<path d="M12 3h5v4l-2 3v11H9V10L7 7V3z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
      "كريمات": '<circle cx="12" cy="13" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 7h8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
      "شفايف": '<path d="M5 13c3-3 11-3 14 0-3 4-11 4-14 0z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
      "إكسسوارات": '<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 4.5v15" stroke="currentColor" stroke-width="1.6"/>',
      "غسول": '<path d="M12 3.5s6 6.6 6 10.4a6 6 0 01-12 0c0-3.8 6-10.4 6-10.4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
      "الكل": '<path d="M12 20s-7-4.4-7-9a4 4 0 017-2.6A4 4 0 0119 11c0 4.6-7 9-7 9z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>'
    };
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (paths[cat] || paths["الكل"]) + "</svg>";
  }

  /* ---------------- كروت المنتجات ---------------- */
  function renderProducts() {
    var grid = $("#productGrid");
    if (!grid) return;
    var list = C.shopProducts().filter(function (p) {
      return state.filter === "الكل" || p.cat === state.filter;
    });
    if (!list.length) {
      grid.innerHTML = '<p class="empty">مفيش منتجات في القسم ده.</p>';
      return;
    }
    grid.innerHTML = list.map(cardHtml).join("");
  }

  function cardHtml(p) {
    var hasVar = p.variants && p.variants.length;
    var hasSize = p.sizes && p.sizes.length;
    var inCart = C.qtyOf(p.id, "");
    var base = C.basePrice(p);
    var priceHtml = base == null
      ? '<span class="price price-soon">السعر قريباً</span>'
      : '<span class="price">' + (hasSize ? '<i class="price-from">من </i>' : "") + C.fmt(base) + "</span>" +
        (p.oldPrice ? '<span class="price-old">' + C.fmt(p.oldPrice) + "</span>" : "");

    var action = "";
    if (base == null) {
      action = "";
    } else if (hasVar || hasSize) {
      action = '<button class="quick-add" type="button" data-open="' + C.esc(p.id) + '" aria-label="اختاري اللون">+</button>';
    } else if (inCart) {
      action = '<span class="qty-pill">' +
        '<button type="button" data-dec="' + C.esc(p.id) + '" data-var="" aria-label="قللي">−</button>' +
        "<b>" + inCart + "</b>" +
        '<button type="button" data-inc="' + C.esc(p.id) + '" data-var="" aria-label="زوّدي">+</button>' +
        "</span>";
    } else {
      action = '<button class="quick-add" type="button" data-add="' + C.esc(p.id) + '" data-var="" aria-label="ضيفي ' + C.esc(p.name) + ' للسلة">+</button>';
    }

    var badge = p.tag ? '<span class="badge">' + C.esc(p.tag) + "</span>" : "";
    if (p.oldPrice && p.price != null) {
      var off = Math.round((1 - p.price / p.oldPrice) * 100);
      if (off > 0) badge = '<span class="badge badge-sale">خصم ' + off + "٪</span>";
    }

    return '<article class="card">' +
      '<button class="card-media" type="button" data-open="' + C.esc(p.id) + '" aria-label="' + C.esc(p.name) + '">' +
        '<img src="' + C.esc(C.cover(p)) + '" alt="' + C.esc(p.name) + '" width="600" height="800" loading="lazy">' +
        badge +
      "</button>" +
      '<div class="card-body">' +
        '<h3 class="card-title"><button type="button" data-open="' + C.esc(p.id) + '">' + C.esc(p.name) + "</button></h3>" +
        (hasVar ? '<p class="card-variants">' + p.variants.length + " ألوان</p>" : "") +
        '<div class="card-foot">' + priceHtml + action + "</div>" +
      "</div>" +
      "</article>";
  }

  /* ---------------- شيت المنتج ---------------- */
  function openProduct(id) {
    var p = C.productById(id);
    if (!p) return;
    state.openProduct = p;
    state.openQty = 1;
    state.openVariant = (p.variants && p.variants.length) ? p.variants[0].id : "";
    state.openSize = (p.sizes && p.sizes.length) ? p.sizes[0].id : "";
    state.galleryIndex = 0;
    renderProductSheet();
    openSheet($("#productSheet"));
  }

  function renderProductSheet() {
    var p = state.openProduct;
    var box = $("#productSheetBody");
    if (!p || !box) return;

    var imgs = C.gallery(p, state.openVariant);
    var v = C.variantOf(p, state.openVariant);

    var galleryHtml = imgs.length
      ? '<div class="gallery"><div class="gallery-track" id="galleryTrack">' +
          imgs.map(function (src, i) {
            return '<figure class="gallery-slide"><img src="' + C.esc(src) + '" alt="' + C.esc(p.name) + '" loading="' + (i ? "lazy" : "eager") + '"></figure>';
          }).join("") +
        "</div>" +
        (imgs.length > 1 ? '<span class="gallery-count" id="galleryCount">1 / ' + imgs.length + "</span>" : "") +
        "</div>" +
        (imgs.length > 1
          ? '<div class="thumbs" id="thumbs">' + imgs.map(function (src, i) {
              return '<button class="thumb' + (i === 0 ? " is-active" : "") + '" type="button" data-thumb="' + i + '" aria-label="صورة ' + (i + 1) + '"><img src="' + C.esc(src) + '" alt=""></button>';
            }).join("") + "</div>"
          : "")
      : '<div class="gallery gallery-empty">مفيش صورة للمنتج ده لسه</div>';

    var sizeHtml = hasSize
      ? '<div class="sizes"><span class="swatch-label">الحجم: <b>' + C.esc((C.sizeOf(p, state.openSize) || {}).label || "") + "</b></span>" +
        '<div class="size-row">' + p.sizes.map(function (x) {
          return '<button class="size-chip' + (x.id === state.openSize ? " is-active" : "") + '" type="button" data-size="' + C.esc(x.id) + '">' +
            C.esc(x.label) + ' <b>' + C.fmt(x.price) + "</b></button>";
        }).join("") + "</div></div>"
      : "";

    var swatchHtml = (p.variants && p.variants.length)
      ? '<div class="swatches"><span class="swatch-label">اللون: <b>' + C.esc(v ? v.label : "") + "</b></span>" +
        '<div class="swatch-row">' + p.variants.map(function (x) {
          return '<button class="swatch' + (x.id === state.openVariant ? " is-active" : "") + '" type="button" data-variant="' + C.esc(x.id) + '" style="--sw:' + C.esc(x.color || "#ccc") + '" aria-label="' + C.esc(x.label) + '" title="' + C.esc(x.label) + '"><span></span></button>';
        }).join("") + "</div></div>"
      : "";

    var hasSize = p.sizes && p.sizes.length;
    var curPrice = C.priceOf(p, state.openSize);
    var priceHtml = curPrice == null
      ? '<p class="sheet-price price-soon">السعر قريباً</p>'
      : '<p class="sheet-price">' + C.fmt(curPrice) +
        (p.oldPrice ? ' <span class="price-old">' + C.fmt(p.oldPrice) + "</span>" : "") + "</p>";

    var cta = p.price == null
      ? '<p class="hint">محتاجة تعرفي السعر؟ كلميني على واتساب.</p>' +
        (C.waNumber()
          ? '<a class="btn btn-ghost btn-block" href="' + C.esc(C.waLink("مساء الخير، عايزة أعرف سعر " + p.name)) + '" target="_blank" rel="noopener">اسألي على واتساب</a>'
          : "")
      : '<div class="qty-row"><span>الكمية</span><span class="qty-pill qty-pill-lg">' +
        '<button type="button" data-pqty="-1" aria-label="قللي">−</button><b>' + state.openQty + "</b>" +
        '<button type="button" data-pqty="1" aria-label="زوّدي">+</button></span></div>' +
        '<button class="btn btn-primary btn-block" type="button" data-add-sheet="' + C.esc(p.id) + '">ضيفي للسلة</button>';

    box.innerHTML = galleryHtml +
      (p.tag ? '<span class="badge badge-inline">' + C.esc(p.tag) + "</span>" : "") +
      "<h2>" + C.esc(p.name) + "</h2>" +
      (p.desc ? '<p class="sheet-desc">' + C.esc(p.desc) + "</p>" : "") +
      priceHtml +
      sizeHtml +
      swatchHtml +
      (p.price == null
        ? ""
        : '<p class="sheet-note">' + C.esc((T.shipping && T.shipping.note) || "") +
          " · التوصيل " + C.esc((T.shipping && T.shipping.estimate) || "") + "</p>") +
      cta +
      '<a class="btn btn-ghost btn-block sheet-pp" href="product.html?id=' + C.esc(p.id) + '">صفحة المنتج</a>';

    var track = $("#galleryTrack");
    if (track) {
      track.addEventListener("scroll", onGalleryScroll, { passive: true });
    }
  }

  function galleryIndexNow() {
    var track = $("#galleryTrack");
    if (!track) return 0;
    var w = track.clientWidth || 1;
    return Math.min(track.children.length - 1, Math.round(Math.abs(track.scrollLeft) / w));
  }

  function onGalleryScroll() {
    var i = galleryIndexNow();
    state.galleryIndex = i;
    var c = $("#galleryCount");
    var track = $("#galleryTrack");
    if (c && track) c.textContent = (i + 1) + " / " + track.children.length;
    $$("#thumbs .thumb").forEach(function (b, n) {
      b.classList.toggle("is-active", n === i);
    });
  }

  function scrollToSlide(i) {
    var track = $("#galleryTrack");
    if (!track) return;
    var rtl = getComputedStyle(track).direction === "rtl";
    track.scrollTo({ left: (rtl ? -1 : 1) * i * track.clientWidth, behavior: "smooth" });
  }

  /* ---------------- السلة ---------------- */
  function currentGov() {
    var el = $("#fGov");
    return el ? el.value : "";
  }

  /* السطر الرفيع تحت خانة المحافظة: سعر شحن المحافظة المختارة.
     بياخد الرقم من نفس دالة الشحن اللي الإجمالي بيستخدمها. */
  function renderShipLine() {
    var el = $("#shipLine");
    if (!el) return;
    var gov = currentGov();
    if (!gov) {
      el.textContent = "";
      el.hidden = true;
      return;
    }
    var sub = C.totals(C.lines(), state.code, gov).subtotal;
    var sf = C.shippingFor(gov, sub);
    var txt;
    if (sf.cost === 0) {
      txt = "الشحن مجاني على الطلب ده";
    } else if (isFinite(sf.freeOver) && sf.freeOver > 0) {
      txt = "الشحن " + C.fmt(sf.base) + " · مجاني فوق " + C.fmt(sf.freeOver);
    } else {
      txt = "الشحن " + C.fmt(sf.base);
    }
    el.textContent = txt;
    el.hidden = false;
  }

  function renderCart() {
    var rows = C.lines();
    var t = C.totals(rows, state.code, currentGov());

    var count = C.cartCount();
    var badge = $("#cartCount");
    if (badge) {
      badge.textContent = count;
      badge.hidden = count === 0;
    }

    var bar = $("#cartBar");
    if (bar) {
      if (count > 0 && state.step === "cart") {
        bar.hidden = false;
        $("#cartBarCount").textContent = count + (count === 1 ? " منتج" : " منتجات");
        $("#cartBarTotal").textContent = C.fmt(t.total);
      } else {
        bar.hidden = true;
      }
    }

    var box = $("#cartItems");
    if (!box) return;

    if (!rows.length) {
      box.innerHTML = '<div class="cart-empty">' +
        '<svg class="empty-mark" viewBox="0 0 64 64" aria-hidden="true"><use href="#tulip"></use></svg>' +
        "<p>السلة فاضية لسه.</p>" +
        '<button class="btn btn-ghost" type="button" data-close-cart>اتفرجي على المنتجات</button>' +
        "</div>";
      $("#cartTotals").innerHTML = "";
      $("#cartFoot").innerHTML = "";
      $("#promoWrap").hidden = true;
      return;
    }

    $("#promoWrap").hidden = false;

    box.innerHTML = rows.map(function (l) {
      return '<div class="cart-line">' +
        '<img src="' + C.esc(l.image) + '" alt="" width="72" height="72">' +
        '<div class="cart-line-main">' +
          '<p class="cart-line-name">' + C.esc(l.name) + "</p>" +
          '<p class="cart-line-price">' + C.fmt(l.price * l.qty) +
            (l.qty > 1 ? ' <span class="cart-unit">(' + C.fmt(l.price) + " للواحدة)</span>" : "") + "</p>" +
        "</div>" +
        '<div class="cart-line-side">' +
          '<span class="qty-pill">' +
            '<button type="button" data-cart-dec="' + C.esc(l.key) + '" aria-label="قللي">−</button>' +
            "<b>" + l.qty + "</b>" +
            '<button type="button" data-cart-inc="' + C.esc(l.key) + '" aria-label="زوّدي">+</button>' +
          "</span>" +
          '<button class="link-danger" type="button" data-cart-del="' + C.esc(l.key) + '">شيل</button>' +
        "</div>" +
        "</div>";
    }).join("");

    var totalsHtml =
      '<dl class="totals">' +
        "<div><dt>المجموع</dt><dd>" + C.fmt(t.subtotal) + "</dd></div>" +
        (t.discount > 0 ? '<div class="is-discount"><dt>' + C.esc(t.discountLabel) + "</dt><dd>−" + C.fmt(t.discount) + "</dd></div>" : "") +
        '<div><dt>الشحن</dt><dd>' + (t.shipping === 0 ? "مجاني" : C.fmt(t.shipping)) + "</dd></div>" +
        '<div class="is-total"><dt>الإجمالي</dt><dd>' + C.fmt(t.total) + "</dd></div>" +
      "</dl>" +
      (t.freeShipGap > 0 ? '<p class="ship-hint">فاضل ' + C.fmt(t.freeShipGap) + " ويوصلك الشحن ببلاش</p>" : "");

    $("#cartTotals").innerHTML = totalsHtml;

    $("#cartFoot").innerHTML =
      '<button class="btn btn-primary btn-block" type="button" data-step="info">كمّلي الطلب</button>' +
      '<button class="btn btn-ghost btn-block" type="button" data-close-cart>رجّعي للمنتجات</button>';

    var msg = $("#promoMsg");
    if (msg) {
      if (t.code.error) { msg.textContent = t.code.error; msg.className = "promo-msg is-err"; }
      else if (t.code.valid) {
        msg.textContent = t.code.note ? "الكود اتسجل، بس فيه خصم أحسن اتطبق." : "الكود اتطبق ✓";
        msg.className = "promo-msg is-ok";
      } else { msg.textContent = ""; msg.className = "promo-msg"; }
    }
    var input = $("#promoInput");
    if (input && document.activeElement !== input) input.value = state.code || "";

    renderShipLine();
  }

  /* ---------------- خطوات الطلب ---------------- */
  function goStep(step) {
    state.step = step;
    $$(".cart-step").forEach(function (el) {
      el.hidden = el.getAttribute("data-step-name") !== step;
    });
    if (step === "confirm") { hideSubmitError(); renderConfirm(); }
    renderCart();
    var sheet = $("#cartSheet");
    if (sheet) sheet.scrollTop = 0;
    var body = $(".sheet-body", sheet);
    if (body) body.scrollTop = 0;
  }

  function customerFromForm() {
    var f = $("#checkoutForm");
    return {
      name: $("#fName").value.trim(),
      phone: $("#fPhone").value.trim(),
      gov: $("#fGov").value,
      address: $("#fAddress").value.trim(),
      notes: $("#fNotes").value.trim()
    };
  }

  function validateCustomer(c) {
    var errs = {};
    if (c.name.length < 3) errs.name = "اكتبي اسمك بالكامل";
    var digits = c.phone.replace(/[^\d]/g, "");
    if (!/^(01\d{9}|201\d{9}|00201\d{9})$/.test(digits)) errs.phone = "رقم الموبايل مش مظبوط (مثال: 01012345678)";
    if (!c.gov) errs.gov = "اختاري المحافظة";
    if (c.address.length < 10) errs.address = "اكتبي العنوان بالتفصيل (الشارع، رقم العمارة، علامة مميزة)";
    return errs;
  }

  function showErrors(errs) {
    ["name", "phone", "gov", "address"].forEach(function (k) {
      var el = $("[data-err=" + k + "]");
      if (!el) return;
      el.textContent = errs[k] || "";
      el.hidden = !errs[k];
    });
  }

  function renderConfirm() {
    var rows = C.lines();
    var c = customerFromForm();
    var t = C.totals(rows, state.code, c.gov);
    var box = $("#confirmBody");
    if (!box) return;
    box.innerHTML =
      '<div class="confirm-block">' +
        "<h3>بيانات التوصيل</h3>" +
        "<p>" + C.esc(c.name) + "<br>" + C.esc(c.phone) + "<br>" +
        C.esc(c.gov) + " — " + C.esc(c.address) +
        (c.notes ? "<br><span class=\"muted\">" + C.esc(c.notes) + "</span>" : "") + "</p>" +
        '<button class="link" type="button" data-step="info">تعديل</button>' +
      "</div>" +
      '<div class="confirm-block">' +
        "<h3>الطلب</h3>" +
        rows.map(function (l) {
          return '<div class="confirm-line"><span>' + C.esc(l.name) + " × " + l.qty + "</span><b>" + C.fmt(l.price * l.qty) + "</b></div>";
        }).join("") +
      "</div>" +
      '<dl class="totals">' +
        "<div><dt>المجموع</dt><dd>" + C.fmt(t.subtotal) + "</dd></div>" +
        (t.discount > 0 ? '<div class="is-discount"><dt>' + C.esc(t.discountLabel) + "</dt><dd>−" + C.fmt(t.discount) + "</dd></div>" : "") +
        '<div><dt>الشحن</dt><dd>' + (t.shipping === 0 ? "مجاني" : C.fmt(t.shipping)) + "</dd></div>" +
        '<div class="is-total"><dt>الإجمالي</dt><dd>' + C.fmt(t.total) + "</dd></div>" +
      "</dl>";
  }

  /* ---------------- إنهاء الطلب ---------------- */
  function setSubmitBusy(busy) {
    var btn = $("#confirmForm button[type=submit]");
    if (!btn) return;
    btn.disabled = !!busy;
    btn.textContent = busy ? "بنبعت الطلب..." : "أكدي الطلب";
  }

  function showSubmitError(fields) {
    var el = $("#orderErr");
    if (!el) return;
    var msg = "الطلب مامشيش. اتأكدي من النت وجربي تاني — بياناتك لسه زي ما هي.";
    if (fields && fields.length) msg = "في حاجة في البيانات ناقصة أو مش مظبوطة. راجعيها وجربي تاني.";
    el.textContent = msg;
    el.hidden = false;
  }

  function hideSubmitError() {
    var el = $("#orderErr");
    if (el) { el.textContent = ""; el.hidden = true; }
  }

  function submitOrder() {
    var c = customerFromForm();
    var errs = validateCustomer(c);
    if (Object.keys(errs).length) { goStep("info"); showErrors(errs); return; }

    var rows = C.lines();
    if (!rows.length) { goStep("cart"); return; }
    if (state.sending) return;

    hideSubmitError();
    state.sending = true;
    setSubmitBusy(true);

    var t = C.totals(rows, state.code, c.gov);
    var order = { id: C.orderId(), customer: c, rows: rows, totals: t };

    var body = {
      orderId: order.id,
      customer: c,
      rows: rows.map(function (l) {
        return { key: l.key, name: l.name, qty: l.qty, price: l.price };
      }),
      totals: {
        subtotal: t.subtotal,
        shipping: t.shipping,
        discount: t.discount,
        total: t.total,
        discountLabel: t.discountLabel || ""
      },
      page: location.pathname,
      clientTs: new Date().toISOString()
    };

    fetch("/api/order", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    })
      .then(function (res) {
        return res.json().then(function (j) { return { status: res.status, body: j }; });
      })
      .then(function (r) {
        state.sending = false;
        setSubmitBusy(false);
        if (!r.body || !r.body.ok) { showSubmitError(r.body && r.body.fields); return; }
        order.id = r.body.id || order.id;
        state.lastOrder = { order: order };
        C.saveOrder(order);
        C.write(C.KEYS.customer, c);
        C.clearCart();
        C.drop(C.KEYS.code);
        state.code = "";
        goStep("done");
        renderDone();
      })
      .catch(function () {
        state.sending = false;
        setSubmitBusy(false);
        showSubmitError(null);
      });
  }

  function doneContactHtml() {
    var phone = (T.contact && T.contact.whatsapp) || "";
    if (!phone) return "";
    return '<p class="done-contact">ولو محتاجة حاجة، كلميني على <a href="tel:+' + C.waNumber() + '"><bdi dir="ltr">' + C.esc(phone) + "</bdi></a></p>";
  }

  function renderDone() {
    var box = $("#doneBody");
    if (!box || !state.lastOrder) return;
    var o = state.lastOrder.order;
    box.innerHTML =
      '<svg class="done-mark" viewBox="0 0 64 64" aria-hidden="true"><use href="#tulip"></use></svg>' +
      "<h2>وصلنا طلبك</h2>" +
      '<p class="done-sub">رقم الطلب <b>' + C.esc(o.id) + "</b></p>" +
      "<p>سجلنا الطلب بتفاصيله، وهنكلمك على " + C.esc(o.customer.phone) + " لتأكيد التفاصيل والشحن.</p>" +
      doneContactHtml() +
      '<div class="done-actions">' +
        '<button class="btn btn-primary btn-block" type="button" data-close-cart>تمام</button>' +
      "</div>";
  }


  /* ---------------- الأسئلة والتواصل ---------------- */
  function renderFaq() {
    var box = $("#faqList");
    if (!box) return;
    var items = ((T.faq) || []).filter(function (f) { return f.a && f.a.trim(); });
    if (!items.length) { $("#faq").hidden = true; return; }
    box.innerHTML = items.map(function (f) {
      return '<details class="faq-item"><summary>' + C.esc(f.q) + "</summary><p>" + C.esc(f.a) + "</p></details>";
    }).join("");
  }

  function renderReviews() {
    /* الكلام كله في reviews.js — من غير أسماء ومن غير نجوم. */
    var all = window.TULIPA_REVIEWS || [];
    var list = all.filter(function (r) { return r.home; });
    var sec = $("#reviews");
    if (!sec) return;
    if (!list.length) { sec.hidden = true; return; }
    sec.hidden = false;
    $("#reviewsGrid").innerHTML = list.map(function (r) {
      return '<blockquote class="review">' + C.esc(r.text) + "</blockquote>";
    }).join("");
  }

  /* اسكرينات العميلات: شريط بيتسحب، وكل صورة تتكبر لما تتضغط. */
  function renderReviewShots() {
    var shots = window.TULIPA_REVIEW_SHOTS || [];
    var wrap = $("#reviewShots");
    if (!wrap) return;
    if (!shots.length) { wrap.parentNode.hidden = true; return; }
    wrap.innerHTML = shots.map(function (s, i) {
      return '<button type="button" class="shot" data-i="' + i + '" aria-label="' + C.esc(s.alt) + '">' +
        '<img src="' + s.src + '" width="' + s.w + '" height="' + s.h + '" alt="' + C.esc(s.alt) + '"' +
        (i < 2 ? "" : ' loading="lazy"') + ' decoding="async">' +
        "</button>";
    }).join("");

    var box = document.getElementById("shotBox");
    if (!box) {
      box = document.createElement("div");
      box.className = "lightbox";
      box.id = "shotBox";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      box.setAttribute("aria-label", "صورة مكبرة");
      box.innerHTML = '<button type="button" class="lightbox-close" aria-label="إغلاق">&#215;</button><img alt="">';
      document.body.appendChild(box);
    }
    var big = box.querySelector("img");
    var lastFocus = null;

    function close() {
      if (!box.classList.contains("is-open")) return;
      box.classList.remove("is-open");
      document.body.classList.remove("no-scroll");
      big.removeAttribute("src");
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    function open(i, trigger) {
      var s = shots[i];
      if (!s) return;
      lastFocus = trigger || null;
      big.src = s.src;
      big.alt = s.alt;
      box.classList.add("is-open");
      document.body.classList.add("no-scroll");
    }

    wrap.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".shot") : null;
      if (!b) return;
      open(parseInt(b.getAttribute("data-i"), 10), b);
    });
    box.addEventListener("click", close);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" || e.key === "Esc") close();
    });
  }

  function renderContact() {
    var link = C.waLink("مساء الخير، عندي سؤال عن منتجات توليبا.");
    var waBtn = $("#waBtn"), hdr = $("#headerWa");
    if (link) {
      [waBtn, hdr].forEach(function (a) {
        if (!a) return;
        a.href = link;
        a.target = "_blank";
        a.rel = "noopener";
        a.hidden = false;
      });
    } else {
      if (waBtn) waBtn.hidden = true;
      if (hdr) hdr.hidden = true;
    }
    var fb = $("#fbBtn");
    if (fb) {
      var url = (T.contact && T.contact.facebook) || "";
      if (url) { fb.href = url; fb.hidden = false; } else fb.hidden = true;
    }
  }

  /* ---------------- شيت عام ---------------- */
  var lastFocus = null;

  function openSheet(sheet) {
    if (!sheet) return;
    lastFocus = document.activeElement;
    sheet.hidden = false;
    requestAnimationFrame(function () { sheet.classList.add("is-open"); });
    $("#scrim").classList.add("is-open");
    document.body.classList.add("no-scroll");
    var close = $(".sheet-close", sheet);
    if (close) close.focus();
  }

  function closeSheets() {
    $$(".sheet").forEach(function (s) {
      s.classList.remove("is-open");
      window.setTimeout(function () { s.hidden = true; }, 220);
    });
    $("#scrim").classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    if (state.step !== "cart") { state.step = "cart"; renderCart(); }
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function openCart(step) {
    goStep(step || "cart");
    openSheet($("#cartSheet"));
  }

  /* ---------------- توست ---------------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("is-on"); }, 1800);
  }

  /* ---------------- الأحداث ---------------- */
  function bind() {
    document.addEventListener("click", function (e) {
      var t = e.target.closest("[data-add],[data-inc],[data-dec],[data-open],[data-cat],[data-cart-inc],[data-cart-dec],[data-cart-del],[data-step],[data-close-cart],[data-add-sheet],[data-pqty],[data-apply-code],[data-variant],[data-size],[data-thumb]");

      if (e.target.closest("[data-close-sheet]") || e.target.id === "scrim") { closeSheets(); return; }
      if (e.target.closest("#cartBtn") || e.target.closest("#cartBarBtn")) { openCart("cart"); return; }
      if (!t) return;

      var d = t.dataset;

      if (d.cat) {
        state.filter = d.cat;
        renderCategories();
        renderProducts();
        return;
      }
      if (d.open) { openProduct(d.open); return; }
      if (d.add) { if (C.addToCart(d.add, 1, d.var || "")) toast("اتضاف للسلة ✓"); return; }
      if (d.inc) { C.setQty(d.inc, C.qtyOf(d.inc, d.var || "") + 1, d.var || ""); return; }
      if (d.dec) { C.setQty(d.dec, C.qtyOf(d.dec, d.var || "") - 1, d.var || ""); return; }
      if (d.cartInc) { var ka = C.parseKey(d.cartInc); C.setQty(ka.id, C.qtyOf(ka.id, ka.variant) + 1, ka.variant); return; }
      if (d.cartDec) { var kb = C.parseKey(d.cartDec); C.setQty(kb.id, C.qtyOf(kb.id, kb.variant) - 1, kb.variant); return; }
      if (d.cartDel) { var kc = C.parseKey(d.cartDel); C.removeFromCart(kc.id, kc.variant); return; }
      if (d.variant !== undefined) { state.openVariant = d.variant; state.galleryIndex = 0; renderProductSheet(); return; }
      if (d.size !== undefined) { state.openSize = d.size; renderProductSheet(); return; }
      if (d.thumb !== undefined) { scrollToSlide(parseInt(d.thumb, 10) || 0); return; }
      if (d.step) { goStep(d.step); return; }
      if (d.closeCart !== undefined) { closeSheets(); return; }
      if (d.addSheet) {
        if (C.addToCart(d.addSheet, state.openQty, state.openVariant || state.openSize || "")) {
          closeSheets();
          toast("اتضاف للسلة ✓");
        }
        return;
      }
      if (d.pqty) {
        state.openQty = Math.max(1, Math.min(20, state.openQty + parseInt(d.pqty, 10)));
        renderProductSheet();
        return;
      }
      if (d.applyCode !== undefined) { applyCode(); return; }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeSheets();
    });

    var promo = $("#promoForm");
    if (promo) {
      promo.addEventListener("submit", function (e) { e.preventDefault(); applyCode(); });
    }

    var form = $("#checkoutForm");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var errs = validateCustomer(customerFromForm());
        showErrors(errs);
        if (!Object.keys(errs).length) goStep("confirm");
      });
    }

    var govSel = $("#fGov");
    if (govSel) {
      govSel.addEventListener("change", function () {
        renderShipLine();
        renderCart();
        if (state.step === "confirm") renderConfirm();
      });
    }

    var confirmForm = $("#confirmForm");
    if (confirmForm) {
      confirmForm.addEventListener("submit", function (e) { e.preventDefault(); submitOrder(); });
    }

    document.addEventListener("cart:change", function () {
      renderProducts();
      renderCart();
      if (state.openProduct) renderProductSheet();
    });
  }

  function applyCode() {
    var input = $("#promoInput");
    if (!input) return;
    state.code = input.value.trim().toUpperCase();
    C.write(C.KEYS.code, state.code);
    renderCart();
  }

  /* ---------------- تشغيل ---------------- */
  function init() {
    applyTheme();
    renderBrand();
    renderMarquee();
    renderCategories();
    renderProducts();
    renderCart();
    renderFaq();
    renderReviews();
    renderReviewShots();
    renderContact();

    var gov = $("#fGov");
    if (gov) {
      gov.innerHTML = '<option value="">اختاري المحافظة</option>' +
        C.GOVERNORATES.map(function (g) { return '<option value="' + C.esc(g) + '">' + C.esc(g) + "</option>"; }).join("");
    }
    var saved = C.read(C.KEYS.customer, null);
    if (saved) {
      if ($("#fName")) $("#fName").value = saved.name || "";
      if ($("#fPhone")) $("#fPhone").value = saved.phone || "";
      if ($("#fGov")) $("#fGov").value = saved.gov || "";
      if ($("#fAddress")) $("#fAddress").value = saved.address || "";
    }
    bind();
    renderShipLine();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
