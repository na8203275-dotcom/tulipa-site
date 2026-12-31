/* صفحة المنتج: خمس خانات بالترتيب — إيه هو، يناسب مين، مين يشهد له، لو مش عاجبك، ليه النهاردة.
   الخانات الفاضية (تقييمات/سياسة) مش بتظهر خالص لحد ما يبقى فيها كلام حقيقي. */
(function () {
  var C = window.TulipaCore, T = window.TULIPA, COPY = window.TULIPA_COPY || {};
  var root = document.getElementById("productRoot");
  var id = new URLSearchParams(location.search).get("id") || "";
  var p = C.productById(id);

  function esc(s) { return C.esc(s); }

  /* نفس ألوان البراند اللي في صفحة المتجر */
  (function theme() {
    var c = (T.brand && T.brand.colors) || {};
    var map = { primary: "--primary", primaryDark: "--primary-dark", accent: "--accent",
                bg: "--bg", surface: "--surface", text: "--text", muted: "--muted", line: "--line" };
    Object.keys(map).forEach(function (k) {
      if (c[k]) document.documentElement.style.setProperty(map[k], c[k]);
    });
  })();

  if (!p) {
    root.innerHTML = '<div class="pp-empty"><h1>المنتج مش موجود</h1><p>يمكن اللينك قديم أو المنتج اتشال.</p><a class="btn btn-primary" href="index.html">رجّعي للمنتجات</a></div>';
    return;
  }

  document.title = p.name + " — توليبا كوزماتكس";

  var copy = COPY[p.id] || {};
  var imgs = C.gallery(p);
  var sizes = (p.sizes && p.sizes.length) ? p.sizes : null;
  var sizeId = sizes ? sizes[0].id : "";

  var priceHtml = C.priceOf(p, sizeId) == null
    ? '<span class="price price-soon">السعر قريباً</span>'
    : '<span class="price" id="ppPrice">' + C.fmt(C.priceOf(p, sizeId)) + "</span>" +
      (p.oldPrice ? '<span class="price-old">' + C.fmt(p.oldPrice) + "</span>" : "");

  var ctaHtml = C.priceOf(p, sizeId) == null
    ? '<a class="btn btn-ghost btn-block" href="index.html">السعر بيتحدد — كلميني من صفحة المنتجات</a>'
    : '<button class="btn btn-primary btn-block" type="button" id="ppAdd">ضيفي للسلة</button>';

  var today = C.priceOf(p, sizeId) == null
    ? "السعر لسه بيتحدد، فمفيش حاجة تدفعيها دلوقتي. ابعتيني على واتساب وأقولك السعر وميعاد الشحن قبل ما تطلبي."
    : "لو طلبتي النهاردة: الشحن بياخد " + (T.shipping.estimate || "") + " لكل محافظات مصر، وفوق " +
      C.fmt(T.shipping.freeOver) + " الشحن مجاني. وفيه كود خصم " + T.discounts.codes[0].code +
      " بخصم " + T.discounts.codes[0].value + "٪.";

  var blocks = [
    { title: "إيه هو", text: copy.what || p.desc || "", list: copy.whatList || null },
    { title: "يناسب مين", text: copy.who || "" },
    { title: "مين يشهد له", text: copy.vouches || "" },
    { title: "لو مش عاجبك", text: copy.policy || "" },
    { title: "ليه تطلبي النهاردة", text: today }
  ].filter(function (b) { return b.text && String(b.text).trim(); });

  var blocksHtml = blocks.map(function (b, i) {
    var listHtml = (b.list && b.list.length)
      ? '<ul class="pp-list">' + b.list.map(function (x) {
          return (x && typeof x === "object" && x.group)
            ? '<li class="pp-list-group">' + esc(x.group) + "</li>"
            : "<li>" + esc(x) + "</li>";
        }).join("") + "</ul>"
      : "";
    return '<li><h2><span class="pp-num">' + (i + 1) + "</span> " + esc(b.title) + "</h2><p>" + esc(b.text) + "</p>" + listHtml + "</li>";
  }).join("");

  var revs = (window.TULIPA_REVIEWS || []).filter(function (r) {
    return (r.products || []).indexOf(p.id) >= 0;
  }).slice(0, 4);
  var reviewsHtml = revs.length
    ? '<section class="pp-reviews"><h2>من رسايل العميلات</h2>' +
      '<div class="reviews-grid">' + revs.map(function (r) {
        return '<blockquote class="review">' + esc(r.text) + "</blockquote>";
      }).join("") + "</div></section>"
    : "";

  var thumbs = imgs.length > 1
    ? '<div class="pp-thumbs">' + imgs.map(function (src, i) {
        return '<button class="pp-thumb' + (i === 0 ? " is-active" : "") + '" type="button" data-src="' + esc(src) + '"><img src="' + esc(src) + '" alt="" loading="lazy"></button>';
      }).join("") + "</div>"
    : "";

  root.innerHTML =
    '<nav class="pp-crumb"><a href="index.html">كل المنتجات</a> <span>/</span> <span>' + esc(p.cat || "") + "</span></nav>" +
    '<article class="pp">' +
      '<div class="pp-media"><img id="ppMain" src="' + esc(imgs[0]) + '" alt="' + esc(p.name) + '">' + thumbs + "</div>" +
      '<div class="pp-head">' +
        (p.tag ? '<span class="pp-tag">' + esc(p.tag) + "</span>" : "") +
        '<h1 class="pp-title">' + esc(p.name) + "</h1>" +
        '<div class="pp-price">' + priceHtml + "</div>" +
        (sizes
          ? '<div class="sizes pp-sizes"><span class="swatch-label">الحجم: <b id="ppSizeLabel">' + esc(sizes[0].label) + "</b></span>" +
            '<div class="size-row">' + sizes.map(function (x) {
              return '<button class="size-chip' + (x.id === sizeId ? " is-active" : "") + '" type="button" data-size="' + esc(x.id) + '">' +
                esc(x.label) + " <b>" + C.fmt(x.price) + "</b></button>";
            }).join("") + "</div></div>"
          : "") +
        ctaHtml +
      "</div>" +
      '<ol class="pp-blocks">' + blocksHtml + "</ol>" +
      reviewsHtml +
    "</article>";

  var main = document.getElementById("ppMain");
  root.querySelectorAll(".pp-thumb").forEach(function (b) {
    b.addEventListener("click", function () {
      main.src = b.getAttribute("data-src");
      root.querySelectorAll(".pp-thumb").forEach(function (x) { x.classList.remove("is-active"); });
      b.classList.add("is-active");
    });
  });

  root.querySelectorAll("[data-size]").forEach(function (b) {
    b.addEventListener("click", function () {
      sizeId = b.getAttribute("data-size");
      var sz = C.sizeOf(p, sizeId);
      root.querySelectorAll("[data-size]").forEach(function (x) { x.classList.remove("is-active"); });
      b.classList.add("is-active");
      var pr = document.getElementById("ppPrice");
      if (pr && sz) pr.textContent = C.fmt(sz.price);
      var lb = document.getElementById("ppSizeLabel");
      if (lb && sz) lb.textContent = sz.label;
    });
  });

  var add = document.getElementById("ppAdd");
  if (add) add.addEventListener("click", function () {
    C.addToCart(p.id, 1, sizeId || "");
    add.textContent = "اتضاف للسلة ✓";
    setTimeout(function () { location.href = "index.html"; }, 600);
  });
})();
