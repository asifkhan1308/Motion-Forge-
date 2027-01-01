/*
 * Shopping and payment templates, and more pieces for pricing pages.
 * Drawn with the kit in core/saas-parts.js: card pixels, origin top left,
 * motion times as fractions of the template's length.
 */
(function (root, factory) {
  factory(typeof window !== "undefined" && window.document ? window.MF.saasParts : require("../saas-parts.js"));
})(this, function (P) {
  "use strict";

  var A = P.add, E = P.EASE;

  function num(v, d) { v = Number(v); return isNaN(v) ? d : v; }
  function lim(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  /* "One, Two, Three" -> ["One", "Two", "Three"], filled up from d. */
  function parts(s, n, d) {
    var a = String(s == null ? "" : s).split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    while (a.length < n && d && d[a.length]) { a.push(d[a.length]); }
    return a.slice(0, n);
  }
  /* The number in "$1,240.50" */
  function amount(s, d) { var m = /-?[\d,]*\.?\d+/.exec(String(s)); return m ? Number(m[0].replace(/,/g, "")) : d; }
  /* A price written like another one: like("$96.00", 76.8) -> "$76.80" */
  function like(s, v) {
    var m = /-?[\d,]*\.?\d+/.exec(String(s)), dec = m && /\.(\d+)$/.exec(m[0]), whole = P.comma(Math.floor(v + 1e-9)), t;
    t = dec ? whole + "." + (v - Math.floor(v + 1e-9)).toFixed(dec[1].length).slice(2) : P.comma(Math.round(v));
    return m ? String(s).replace(m[0], t) : t;
  }
  /* Small paper bits that fly out from a point and fade. */
  function confetti(k, name, x, y, n, reach, at) {
    var cols = ["primary", "secondary", "success", "warning", "pink"], i;
    for (i = 0; i < n; i++) {
      (function (i) {
        var a = Math.PI * 2 * i / n + (i % 3) * 0.22, r = reach * (0.72 + (i * 7 % 5) * 0.08), dx = Math.cos(a) * r, dy = Math.sin(a) * r * 0.86;
        k.g(name + " " + (i + 1), { move: [[at, 0, 0, E.OUT], [Math.min(1, at + 0.24), dx, dy]], scale: [[at, 0, E.OUT], [at + 0.06, 100]], op: [[at + 0.12, 100, E.IN], [Math.min(1, at + 0.3), 0]], rot: [[at, 0, E.OUT], [Math.min(1, at + 0.28), i % 2 ? 160 : -140]] }, function () {
          if (i % 3 === 0) { k.dot(x, y, 7, { f: cols[i % 5] }); } else { k.box(x - 6, y - 9, 12, 18, { f: cols[i % 5], rr: 3 }); }
        });
      })(i);
    }
  }

  /* ---------- Shop ---------- */

  A({
    id: "shop-checkout-form", name: "Checkout Form", cat: "commerce", tags: ["checkout", "payment", "form", "card", "buy"], move: "pop", ease: "out", style: "Shop", pop: true, dur: 3.4,
    desc: "Email and card details type themselves in, the order total sits beside them, and Pay turns into a green tick.",
    controls: [["productName", "Product", "Pro plan, yearly"], ["priceText", "Price", "$96.00"], ["emailText", "Email", "maya@acme.com"], ["buttonLabel", "Button", "Pay now"]]
  }, {
    w: 1000, h: 600, enter: 0.2,
    best: "Showing how few steps it takes to buy, or how your payment form looks.",
    tip: "Change Product and Price and the summary adds up again. Each field is its own text layer, so you can retime the typing."
  }, function (k, c, w, h) {
    var m = 44, lw = 496, rx = 612, rw = w - rx - m, pay = 0.74, price = amount(c.priceText, 96), tax = price * 0.08, by = h - m - 66;
    k.g("Summary panel", null, function () { k._corners(rx - 32, 0, w - rx + 32, h, [0, k.cr, k.cr, 0], { f: "raised" }); });
    k.g("Form title", { rise: [0.04, 0.2, 16] }, function () { k.text("Checkout", m, 58, 32, { w: 700, n: "Title" }); k.icon("lock", m + lw - 104, 58, 20, { c: "success" }); k.text("Secure", m + lw - 84, 58, 17, { c: "muted", n: "Secure" }); });
    k.g("Email field", { rise: [0.08, 0.24, 16] }, function () { k.field(m, 132, lw, 58, "Email", c.emailText, { icon: "mail", sz: 20, fx: { do: "type", at: [0.18, 0.34] } }); });
    k.g("Card field", { rise: [0.11, 0.27, 16] }, function () { k.field(m, 238, lw, 58, "Card number", "4242 4242 4242 4242", { icon: "card", sz: 20, f: "mono", fx: { do: "type", at: [0.34, 0.52] } }); });
    k.g("Date and code", { rise: [0.14, 0.3, 16] }, function () {
      k.field(m, 344, 236, 58, "Expires", "08 / 29", { sz: 20, f: "mono", fx: { do: "type", at: [0.52, 0.59] } });
      k.field(m + 260, 344, 236, 58, "Security code", "\u2022\u2022\u2022", { sz: 20, f: "mono", fx: { do: "type", at: [0.59, 0.64] } });
    });
    k.g("Pay button", { rise: [0.17, 0.33, 16], press: pay }, function () { k.box(m, by, lw, 66, { f: "primary", r: 14 }); });
    k.g("Paid fill", { fade: [pay + 0.1, pay + 0.15] }, function () { k.box(m, by, lw, 66, { f: "success", r: 14 }); });
    k.g("Pay label", { rise: [0.17, 0.33, 16], out: [pay + 0.04, pay + 0.08] }, function () { k.text(c.buttonLabel, m + lw / 2, by + 33, 22, { w: 700, al: "c", c: "on", mw: lw - 80, n: "Text" }); });
    k.g("Paid label", { pop: [pay + 0.12, pay + 0.22, 60] }, function () { k.icon("check", m + lw / 2 - 44, by + 33, 26, { c: "white", sw: 3 }); k.text("Paid", m + lw / 2 - 20, by + 33, 23, { w: 700, c: "white", n: "Text" }); });
    k.g("Order", { rise: [0.12, 0.3, 16] }, function () {
      k.text("Your order", rx, 58, 21, { w: 700, n: "Title" });
      k.box(rx, 100, 68, 68, { f: "primary/20", r: 14 }); k.icon("box", rx + 34, 134, 34, { c: "primary" });
      k.text(c.productName, rx + 86, 122, 19, { w: 600, mw: rw - 86, n: "Product" }); k.text("1 item", rx + 86, 149, 16.5, { c: "muted", n: "Quantity" });
      k.line(rx, 204, rx + rw, 204, { cap: 1 });
    });
    k.g("Sums", { rise: [0.16, 0.34, 16] }, function () {
      [["Subtotal", like(c.priceText, price)], ["Tax", like(c.priceText, tax)]].forEach(function (r, i) { k.text(r[0], rx, 240 + i * 38, 18, { c: "muted", n: r[0] }); k.text(r[1], rx + rw, 240 + i * 38, 18, { al: "r", n: r[0] + " value" }); });
      k.line(rx, 312, rx + rw, 312, { cap: 1 });
      k.text("Total", rx, 352, 21, { w: 700, n: "Total" });
      k.text(like(c.priceText, price + tax), rx + rw, 352, 30, { w: 700, al: "r", mw: rw - 90, fx: { do: "count", at: [0.26, 0.6] }, n: "Total value" });
    });
    k.g("Receipt note", { pop: [pay + 0.16, pay + 0.25, 80] }, function () { k.box(rx, 420, rw, 74, { f: "success/14", s: "success/45", sw: 1.5, r: 12 }); k.icon("mail", rx + 34, 457, 24, { c: "success" }); k.text("Receipt sent", rx + 62, 446, 18, { w: 700, mw: rw - 76, n: "Title" }); k.text(c.emailText, rx + 62, 470, 15.5, { c: "muted", mw: rw - 76, n: "Email" }); });
    k.cursor([[0.56, w * 0.62, h + 60], [pay - 0.02, m + lw * 0.62, by + 40], [pay + 0.1, m + lw * 0.62, by + 40], [pay + 0.24, m + lw + 60, h + 50]], { click: pay, style: "pointer" });
  });

  A({
    id: "shop-cart-drawer", name: "Cart Drawer", cat: "commerce", tags: ["cart", "bag", "shopping", "drawer", "free shipping"], move: "right", ease: "out", style: "Shop", pop: true, dur: 2.8,
    desc: "A shopping bag slides in from the side, three items arrive, the free-shipping bar fills up and the subtotal counts.",
    controls: [["cartTitle", "Title", "Your bag"], ["itemsList", "Items", "Trail jacket, Canvas tote, Wool socks"], ["subtotalText", "Subtotal", "$164.00"], ["buttonLabel", "Button", "Check out"], ["freeShipping", "Free Shipping Bar", true]]
  }, {
    w: 560, h: 860, enter: 0.2,
    best: "Online shop walkthroughs and ads that show several products at once.",
    tip: "List up to three items, separated by commas; the prices add up to your Subtotal. Drop product photos over the Photo layers."
  }, function (k, c, w, h) {
    var m = 36, items = parts(c.itemsList, 3, []), total = amount(c.subtotalText, 164), share = [[1], [0.62, 0.38], [0.54, 0.29, 0.17]][Math.max(0, items.length - 1)], top = c.freeShipping === false ? 104 : 196, cols = [["primary", "secondary"], ["s3", "s4"], ["s5", "pink"]], left = total;
    k.g("Header", { rise: [0.06, 0.22, 14] }, function () { k.text(c.cartTitle, m, 56, 30, { w: 700, mw: 320, n: "Title" }); k.pill(items.length + (items.length === 1 ? " item" : " items"), w - m - 50, 56, 16, { al: "r", f: "raised2", c: "muted" }); k.icon("x", w - m - 12, 56, 24, { c: "muted" }); });
    if (c.freeShipping !== false) {
      k.g("Free shipping", { rise: [0.1, 0.28, 14] }, function () { k.box(m, 98, w - m * 2, 78, { f: "raised", r: 14 }); k.progress(m + 20, 146, w - m * 2 - 40, 12, 100, { f: "success", at: 0.3, len: 0.34 }); });
      k.g("Almost there", { fade: [0.12, 0.28], out: [0.48, 0.52] }, function () { k.text("A little more for free shipping", m + 20, 122, 17, { mw: w - m * 2 - 40, n: "Text" }); });
      k.g("Shipping is free", { rise: [0.52, 0.62, 12] }, function () { k.icon("truck", m + 34, 121, 24, { c: "success" }); k.text("You get free shipping", m + 56, 122, 17, { w: 700, c: "success", mw: 360, n: "Text" }); });
    }
    k.list(items, "Item", { at: 0.18, step: 0.09, len: 0.22, in: "right", d: 60 }, function (name, i) {
      var y = top + i * 146, pc = i === items.length - 1 ? left : Math.round(total * share[i]);
      left -= pc;
      k.photo(m, y, 112, 122, { r: 14, c: cols[i][0], c2: cols[i][1] });
      k.text(name, m + 134, y + 26, 20, { w: 600, mw: 226, n: "Name" });
      k.text(["Size M \u00b7 Forest", "One size \u00b7 Sand", "Size 42 \u00b7 Grey"][i], m + 134, y + 55, 16.5, { c: "muted", mw: 226, n: "Detail" });
      k.box(m + 134, y + 78, 104, 38, { s: "line", sw: 1.5, r: 10 }); k.icon("minus", m + 154, y + 97, 16, { c: "muted" }); k.text("1", m + 186, y + 97, 17, { w: 600, al: "c", n: "Quantity" }); k.icon("plus", m + 218, y + 97, 16, { c: "muted" });
      k.text(like(c.subtotalText, pc), w - m, y + 26, 19, { w: 700, al: "r", n: "Price" });
      k.icon("trash", w - m - 10, y + 97, 20, { c: "faint" });
    });
    k.g("Footer", { rise: [0.3, 0.5, 20] }, function () {
      k.line(m, h - 192, w - m, h - 192, { cap: 1 });
      k.text("Subtotal", m, h - 152, 20, { c: "muted", n: "Label" }); k.text(c.subtotalText, w - m, h - 152, 30, { w: 700, al: "r", mw: 260, fx: { do: "count", at: [0.4, 0.74] }, n: "Subtotal" });
    });
    k.g("Check out button", { rise: [0.36, 0.56, 20], press: 0.88 }, function () { k.button(c.buttonLabel, m, h - 110, w - m * 2, 70, { f: "primary", c: "on", sz: 22, icon: "lock", r: 14 }); });
    k.cursor([[0.7, w + 40, h - 220], [0.87, w * 0.62, h - 70]], { click: 0.88, style: "pointer" });
  });

  A({
    id: "shop-product-card", name: "Product Card Add to Cart", cat: "commerce", tags: ["product", "add to cart", "sale", "swatch", "price"], move: "rise", ease: "out", style: "Shop", pop: true, dur: 2.8, loop: false,
    desc: "A product card with photo, rating and sale price. A color is picked, the button is pressed and a tick confirms it.",
    controls: [["productName", "Product", "Everyday Backpack"], ["priceText", "Price", "$78.00"], ["oldPriceText", "Old Price", "$110.00"], ["buttonLabel", "Button", "Add to cart"], ["ratingText", "Rating", "4.8 (312)"]]
  }, {
    w: 520, h: 760, enter: 0.24,
    best: "Shop ads and catalog pages: one product, one clear action.",
    tip: "Put your product shot on top of the Product photo in the precomp. Leave Old Price empty when there is no sale."
  }, function (k, c, w, h) {
    var m = 30, sale = String(c.oldPriceText || "").trim(), off = sale ? Math.round((1 - amount(c.priceText, 1) / Math.max(0.01, amount(sale, 1))) * 100) : 0, by = h - m - 68, press = 0.68, pw = k.width(c.priceText, 34, { w: 700 });
    k.g("Product photo", { fade: [0.02, 0.18] }, function () { k.photo(m, m, w - m * 2, 396, { r: 18, c: "primary", c2: "secondary" }); });
    k.g("Photo after color change", { fade: [0.42, 0.52] }, function () { k.photo(m, m, w - m * 2, 396, { r: 18, c: "s3", c2: "s4" }); });
    if (sale && off > 0) { k.g("Sale tag", { pop: [0.2, 0.36, 30] }, function () { k.pill("-" + off + "%", m + 20, m + 40, 18, { f: "danger", c: "white", w: 700 }); }); }
    k.g("Heart", { pop: [0.24, 0.4, 30] }, function () { k.dot(w - m - 42, m + 42, 25, { f: "solid" }); k.icon("heart", w - m - 42, m + 43, 26, { c: "danger" }); });
    k.g("Name", { rise: [0.1, 0.28, 18] }, function () { k.text(c.productName, m, 468, 28, { w: 700, mw: w - m * 2, n: "Product" }); });
    k.g("Rating", { rise: [0.14, 0.32, 18] }, function () { k.stars(m, 506, 22, 5); k.text(c.ratingText, m + 134, 507, 17, { c: "muted", mw: 220, n: "Rating" }); });
    k.g("Price", { rise: [0.18, 0.36, 18] }, function () { k.text(c.priceText, m, 562, 34, { w: 700, mw: 220, n: "Price" }); if (sale) { k.text(sale, m + pw + 18, 565, 21, { c: "muted", mw: 140, n: "Old price" }); k.line(m + pw + 14, 565, m + pw + 22 + Math.min(140, k.width(sale, 21)), 565, { s: "muted", sw: 2, an: { draw: [0.34, 0.44] } }); } });
    k.g("Colors", { rise: [0.2, 0.38, 18] }, function () { ["primary", "s3", "s5"].forEach(function (f, i) { k.dot(w - m - 104 + i * 46, 563, 15, { f: f }); }); });
    k.g("Color ring", { fade: [0.26, 0.36], move: [[0.38, 0, 0, E.INOUT], [0.46, 46, 0]] }, function () { k.dot(w - m - 104, 563, 21, { s: "text", sw: 2.5 }); });
    k.g("Cart button", { rise: [0.24, 0.42, 20], press: press }, function () { k.box(m, by, w - m * 2, 68, { f: "primary", r: 14 }); });
    k.g("Button label", { fade: [0.3, 0.42], out: [press + 0.05, press + 0.09] }, function () { k.icon("cart", w / 2 - k.width(c.buttonLabel, 22, { w: 700 }) / 2 - 20, by + 34, 25, { c: "on" }); k.text(c.buttonLabel, w / 2 + 14, by + 34, 22, { w: 700, al: "c", c: "on", mw: 300, n: "Text" }); });
    k.g("Added label", { pop: [press + 0.1, press + 0.2, 60] }, function () { k.icon("check", w / 2 - 46, by + 34, 26, { c: "on", sw: 3 }); k.text("Added", w / 2 - 22, by + 34, 23, { w: 700, c: "on", n: "Text" }); });
    k.cursor([[0.22, w + 30, 640], [0.38, w - m - 56, 572], [0.48, w - m - 56, 572], [press - 0.02, w * 0.6, by + 44]], { click: [0.4, press], style: "pointer" });
  });

  A({
    id: "shop-payment-success", name: "Payment Success", cat: "commerce", tags: ["payment", "success", "receipt", "confetti", "paid"], move: "pop", ease: "bounce", style: "Shop", pop: true, dur: 2.6,
    desc: "A tick draws itself in a green circle, paper bits fly, the amount counts up and a short receipt slides in.",
    controls: [["headline", "Headline", "Payment received"], ["amountText", "Amount", "$1,240.00"], ["payeeName", "Paid To", "Acme Studio"], ["methodText", "Method", "Card ending 4242"], ["confetti", "Confetti", true]]
  }, {
    w: 600, h: 700, enter: 0.24, pad: 170, poster: 0.62,
    best: "The happy end of any purchase, invoice or upgrade story.",
    tip: "Turn Confetti off for banks and business tools. The receipt rows are separate layers you can rename."
  }, function (k, c, w, h) {
    var cx = w / 2, m = 44;
    k.g("Halo", { pop: [0.04, 0.24, 0], pulse: null }, function () { k.dot(cx, 142, 92, { f: "success/16" }); });
    k.g("Circle", { pop: [0.08, 0.28, 0] }, function () { k.dot(cx, 142, 66, { f: "success" }); });
    k.g("Tick", null, function () { k.poly([[cx - 27, 144], [cx - 8, 163], [cx + 29, 122]], { s: "white", sw: 11, an: { draw: [0.24, 0.42, E.INOUT] } }); });
    if (c.confetti !== false) { confetti(k, "Paper bit", cx, 142, 16, 250, 0.28); }
    k.g("Headline", { rise: [0.26, 0.44, 18] }, function () { k.text(c.headline, cx, 276, 25, { al: "c", c: "muted", mw: w - m * 2, n: "Text" }); });
    k.g("Amount", { rise: [0.3, 0.48, 18] }, function () { k.text(c.amountText, cx, 338, 62, { w: 800, al: "c", mw: w - m * 2, fx: { do: "count", at: [0.3, 0.66] }, n: "Amount" }); });
    k.g("Receipt", { rise: [0.4, 0.6, 24] }, function () { k.box(m, 408, w - m * 2, h - 408 - m, { f: "raised", s: "line", sw: 1.5, r: 16 }); });
    k.list([["Paid to", c.payeeName], ["Method", c.methodText], ["Reference", "MF-20418"], ["Status", null]], "Receipt row", { at: 0.48, step: 0.05, len: 0.18, d: 14 }, function (r, i) {
      var y = 450 + i * 56;
      k.text(r[0], m + 26, y, 18.5, { c: "muted", n: "Label" });
      if (r[1]) { k.text(r[1], w - m - 26, y, 18.5, { w: 600, al: "r", mw: 300, n: "Value" }); } else { k.pill("Completed", w - m - 24, y, 16.5, { al: "r", f: "success/18", c: "success", icon: "check" }); }
      if (i < 3) { k.line(m + 26, y + 28, w - m - 26, y + 28, { cap: 1, sw: 1.5 }); }
    });
  });

  A({
    id: "shop-credit-card", name: "Credit Card Shine", cat: "commerce", tags: ["credit card", "bank", "fintech", "wallet", "3d"], move: "tilt", ease: "apple", style: "Fintech", pop: true, dur: 2.4,
    desc: "A bank card swings into view, its number appears group by group and a band of light runs across it.",
    controls: [["bankName", "Bank", "Northwind"], ["holderName", "Name on Card", "MAYA LIN"], ["lastDigits", "Last Digits", "4242"], ["expiresText", "Expires", "08/29"], ["cardLevel", "Card Type", "Business"]]
  }, {
    w: 820, h: 516, card: { f: "primary", flat: 1, r: 30 }, enter: 0.34,
    best: "Fintech launches, wallets and anything about paying.",
    tip: "The card takes your brand's primary color. Pitch (X) and Yaw (Y) in the Style tab change the angle it comes in from."
  }, function (k, c, w, h) {
    var m = 54, d = String(c.lastDigits || "").replace(/\D/g, "").slice(-4) || "4242", cr = k.cr;
    k.layer("Pattern", { clip: [[0, 0, 0, w, h]], cr: cr });
    k.g("Pattern", { drift: [-24, 14, 4] }, function () { k.dot(w * 0.92, h * 0.06, 250, { f: "white/9" }); k.dot(w * 0.66, h * 1.06, 290, { f: "black/12" }); k.dot(w * 0.98, h * 0.86, 170, { f: "white/7" }); });
    k.layer("Print");
    k.g("Edge", null, function () { k.box(1.5, 1.5, w - 3, h - 3, { s: "white/30", sw: 2, rr: cr - 1 }); });
    k.g("Bank", { fade: [0.16, 0.36] }, function () { k.icon("spark", m + 16, 74, 38, { c: "on" }); k.text(c.bankName, m + 48, 74, 34, { w: 700, c: "on", mw: 380, n: "Bank" }); k.text(c.cardLevel, w - m, 74, 22, { c: "on/75", al: "r", mw: 200, n: "Card type" }); });
    k.g("Chip", { fade: [0.2, 0.4] }, function () {
      k.box(m, 164, 88, 66, { f: "#E8C877", rr: 12 }); k.box(m + 28, 164, 32, 66, { s: "#9A7B34", sw: 2.5, rr: 8 });
      k.line(m, 186, m + 28, 186, { s: "#9A7B34", sw: 2.5, cap: 1 }); k.line(m, 208, m + 28, 208, { s: "#9A7B34", sw: 2.5, cap: 1 }); k.line(m + 60, 186, m + 88, 186, { s: "#9A7B34", sw: 2.5, cap: 1 }); k.line(m + 60, 208, m + 88, 208, { s: "#9A7B34", sw: 2.5, cap: 1 });
    });
    k.g("Contactless", { fade: [0.24, 0.44] }, function () { [18, 32, 46].forEach(function (r, i) { k.arc(m + 106, 197, r, 14, 36, { s: "on/80", sw: 5, an: { fade: [0.26 + i * 0.05, 0.36 + i * 0.05] } }); }); });
    ["\u2022\u2022\u2022\u2022", "\u2022\u2022\u2022\u2022", "\u2022\u2022\u2022\u2022", d].forEach(function (g, i) { k.g("Digits " + (i + 1), { rise: [0.3 + i * 0.06, 0.46 + i * 0.06, 18] }, function () { k.text(g, m + i * 184, 310, 46, { f: "mono", w: 600, c: "on", n: "Text" }); }); });
    k.g("Holder", { rise: [0.5, 0.68, 14] }, function () { k.text("Card holder", m, 398, 16.5, { c: "on/65", n: "Label" }); k.text(c.holderName, m, 432, 26, { w: 600, c: "on", mw: 400, n: "Name" }); });
    k.g("Expires", { rise: [0.54, 0.72, 14] }, function () { k.text("Expires", w - m - 190, 398, 16.5, { c: "on/65", n: "Label" }); k.text(c.expiresText, w - m - 190, 432, 26, { w: 600, c: "on", mw: 110, n: "Date" }); });
    k.g("Mark", { pop: [0.58, 0.76, 40] }, function () { k.dot(w - m - 50, 424, 25, { f: "white/85" }); k.dot(w - m - 20, 424, 25, { f: "white/45" }); });
    k.layer("Light", { clip: [[0, 0, 0, w, h]], cr: cr });
    k.g("Light", { move: [[0.44, 0, 0, E.INOUT], [0.92, w + 520, 0]] }, function () { k.poly([[-260, h + 10], [-120, -10], [-10, -10], [-150, h + 10]], { f: "white/20", close: 1 }); k.poly([[-120, h + 10], [20, -10], [52, -10], [-88, h + 10]], { f: "white/28", close: 1 }); });
  });

  A({
    id: "shop-coupon-apply", name: "Coupon Code Applied", cat: "commerce", tags: ["coupon", "discount", "promo code", "sale", "price drop"], move: "pop", ease: "out", style: "Shop", dur: 2.6,
    desc: "A discount code types itself in, Apply is pressed, the old price is crossed out and the new one drops in.",
    controls: [["couponCode", "Code", "SPRING20"], ["priceText", "Price", "$80.00"], ["discountPct", "Discount", 20, 5, 90, 5, "%"], ["productName", "Product", "Yearly membership"]]
  }, {
    w: 800, h: 380, enter: 0.24,
    best: "Sale announcements: people see the code and what it saves them.",
    tip: "The new price is worked out from Price and Discount. Say the code out loud when it is typed; both land together."
  }, function (k, c, w, h) {
    var m = 40, off = lim(num(c.discountPct, 20), 1, 99), price = amount(c.priceText, 80), now = like(c.priceText, price * (1 - off / 100)), at = 0.5, ow = Math.min(200, k.width(c.priceText, 30, { w: 600 }));
    k.g("Product", { rise: [0.05, 0.22, 14] }, function () { k.box(m, m, 74, 74, { f: "primary/20", r: 16 }); k.icon("tag", m + 37, m + 37, 38, { c: "primary" }); k.text(c.productName, m + 98, m + 22, 24, { w: 700, mw: 330, n: "Product" }); k.text("Billed today", m + 98, m + 54, 17.5, { c: "muted", n: "Detail" }); });
    k.g("Full price", { rise: [0.08, 0.25, 14], move: [[at + 0.08, 0, 0, E.OUT], [at + 0.2, 0, -26]] }, function () { k.text(c.priceText, w - m, m + 40, 30, { w: 600, al: "r", mw: 200, n: "Price" }); });
    k.g("Crossed out", { move: [[at + 0.08, 0, 0, E.OUT], [at + 0.2, 0, -26]] }, function () { k.line(w - m - ow - 6, m + 40, w - m + 6, m + 40, { s: "danger", sw: 4, an: { draw: [at + 0.06, at + 0.16] } }); });
    k.g("New price", { pop: [at + 0.14, at + 0.3, 60] }, function () { k.text(now, w - m, m + 58, 44, { w: 800, al: "r", c: "success", mw: 240, n: "New price" }); });
    k.line(m, 146, w - m, 146, { cap: 1 });
    k.g("Code field", { rise: [0.1, 0.28, 16] }, function () { k.box(m, 178, w - m * 2 - 180, 74, { f: "raised", s: "primary", sw: 2.5, r: 14, dash: [10, 8] }); k.icon("gift", m + 40, 215, 28, { c: "primary" }); k.text(c.couponCode, m + 76, 215, 27, { f: "mono", w: 700, mw: w - m * 2 - 290, fx: { do: "type", at: [0.2, 0.42] }, n: "Code" }); });
    k.g("Apply button", { rise: [0.13, 0.31, 16], press: at }, function () { k.button("Apply", w - m - 160, 178, 160, 74, { f: "primary", c: "on", sz: 22, r: 14 }); });
    k.g("Saving", { rise: [at + 0.12, at + 0.28, 18] }, function () { k.box(m, 282, w - m * 2, 62, { f: "success/14", s: "success/45", sw: 1.5, r: 14 }); k.icon("check", m + 34, 313, 24, { c: "success", sw: 3 }); k.text("Code applied. You save " + off + "%", m + 62, 313, 20, { w: 600, mw: 420, n: "Text" }); k.text("-" + like(c.priceText, price * off / 100), w - m - 24, 313, 21, { w: 700, al: "r", c: "success", n: "Saving" }); });
    k.cursor([[0.3, w + 40, h + 20], [at - 0.03, w - m - 70, 224], [at + 0.14, w - m - 70, 224], [at + 0.3, w - 10, h + 40]], { click: at, style: "pointer" });
  });

  A({
    id: "shop-order-tracking", name: "Order Tracking", cat: "commerce", tags: ["delivery", "shipping", "tracking", "package", "truck"], move: "rise", ease: "out", style: "Shop", dur: 3,
    desc: "A truck drives along the delivery line, each stop lights up as it passes and the arrival time is confirmed.",
    controls: [["orderNumber", "Order", "Order #20418"], ["etaText", "Arrival", "Arrives today, 2 to 4 pm"], ["stopsList", "Stops", "Ordered, Packed, On its way, Delivered"], ["currentStop", "Current Stop", 3, 1, 4, 1]]
  }, {
    w: 1040, h: 430, enter: 0.22,
    best: "Shipping updates and explaining how your delivery works.",
    tip: "Current Stop decides how far the truck goes. Rename the four stops, separated by commas, to fit any process."
  }, function (k, c, w, h) {
    var m = 56, names = parts(c.stopsList, 4, ["Ordered", "Packed", "On its way", "Delivered"]), n = names.length, now = Math.round(lim(num(c.currentStop, 3), 1, n)) - 1, x0 = m + 54, x1 = w - m - 54, y = 236, step = (x1 - x0) / Math.max(1, n - 1), go = 0.24, end = 0.78, icons = ["cart", "box", "truck", "home"], far = step * now, passed = function (i) { return now ? go + (end - go) * Math.pow(i / now, 0.9) : go; };
    k.g("Header", { rise: [0.04, 0.2, 16] }, function () { k.text(c.orderNumber, m, 62, 29, { w: 700, mw: 440, n: "Order" }); k.pill(now === n - 1 ? "Delivered" : "Live", w - m, 62, 18, { al: "r", f: "success/18", c: "success", dot: "success" }); });
    k.g("Line", { fade: [0.08, 0.22] }, function () { k.line(x0, y, x1, y, { s: "raised2", sw: 10 }); });
    if (now) { k.g("Driven", null, function () { k.line(x0, y, x0 + far, y, { s: "primary", sw: 10, an: { draw: [go, end, E.INOUT] } }); }); }
    names.forEach(function (s, i) {
      var on = i <= now, a = passed(i), x = x0 + i * step;
      k.g("Stop " + (i + 1), { pop: [0.1 + i * 0.03, 0.26 + i * 0.03, 40] }, function () { k.dot(x, y, 30, { f: "solid" }); k.dot(x, y, 30, { f: "raised", s: "edge", sw: 2.5 }); k.icon(icons[i] || "check", x, y, 28, { c: "muted" }); k.text(s, x, y + 62, 19, { w: 600, al: "c", mw: step - 16, n: "Name" }); });
      if (on) { k.g("Reached " + (i + 1), { pop: [Math.max(0, a - 0.03), a + 0.09, 50] }, function () { k.dot(x, y, 31, { f: i === now ? "primary" : "success" }); k.icon(i === now ? (icons[i] || "check") : "check", x, y, 28, { c: i === now ? "on" : "white", sw: 2.6 }); }); }
    });
    if (now) { k.g("Truck", { fade: [go - 0.06, go], move: [[go, 0, 0, E.INOUT], [end, far, 0]], out: [end - 0.02, end + 0.02] }, function () { k.box(x0 - 34, y - 92, 68, 46, { f: "primary", r: 12 }); k.icon("truck", x0, y - 69, 32, { c: "on" }); k.poly([[x0 - 8, y - 47], [x0 + 8, y - 47], [x0, y - 38]], { f: "primary", close: 1 }); }); }
    k.g("Arrival", { rise: [end - 0.04, end + 0.14, 18] }, function () { k.box(m, h - 92, w - m * 2, 60, { f: "primary/14", r: 14 }); k.icon("clock", m + 34, h - 62, 25, { c: "primary" }); k.text(c.etaText, m + 62, h - 62, 21, { w: 600, mw: w - m * 2 - 90, n: "Text" }); });
  });

  A({
    id: "shop-booking-slots", name: "Booking a Time", cat: "commerce", tags: ["booking", "appointment", "calendar", "schedule", "time slot"], move: "pop", ease: "out", style: "Booking", dur: 3.2,
    desc: "A day is picked in a month view, the free times appear next to it, one is chosen and the booking is confirmed.",
    controls: [["serviceName", "Service", "Product demo, 30 min"], ["dayNumber", "Day", 14, 1, 30, 1], ["timeText", "Time", "2:30 pm"], ["monthName", "Month", "June"], ["buttonLabel", "Confirmation", "You are booked"]]
  }, {
    w: 940, h: 640, enter: 0.2,
    best: "Salons, clinics, coaches and demo calls: booking in two clicks.",
    tip: "Set Day and Time to match your story; the pointer finds them by itself. Free days have a dot under the number."
  }, function (k, c, w, h) {
    var m = 40, day = Math.round(lim(num(c.dayNumber, 14), 1, 30)), first = 2, cw = 66, ch = 66, gx = m, gy = 188, sx = 560, i, pos = function (d) { var p = d - 1 + first; return [gx + (p % 7) * cw + cw / 2, gy + Math.floor(p / 7) * ch + ch / 2]; }, dp = pos(day), slots = ["9:00 am", "11:15 am", String(c.timeText), "4:00 pm"], d1 = 0.3, d2 = 0.62, sy = 176;
    k.g("Header", { rise: [0.03, 0.18, 14] }, function () { k.text(c.serviceName, m, 58, 28, { w: 700, mw: 460, n: "Service" }); k.text(c.monthName, m, 116, 21, { w: 600, mw: 240, n: "Month" }); k.icon("chevl", m + 400, 116, 22, { c: "muted" }); k.icon("chevr", m + 440, 116, 22, { c: "muted" }); });
    k.g("Weekdays", { fade: [0.06, 0.2] }, function () { ["M", "T", "W", "T", "F", "S", "S"].forEach(function (s, i) { k.text(s, gx + i * cw + cw / 2, 164, 16, { c: "faint", w: 600, al: "c", n: "Weekday " + (i + 1) }); }); });
    k.g("Picked day", { pop: [d1, d1 + 0.12, 30] }, function () { k.box(dp[0] - 27, dp[1] - 27, 54, 54, { f: "primary", r: 14 }); });
    k.g("Free days", { fade: [0.18, 0.32] }, function () { for (i = 6; i <= 30; i++) { if (i !== day && (i * 7) % 5 < 2) { k.dot(pos(i)[0], pos(i)[1] + 20, 3, { f: "primary" }); } } });
    /* One text layer per column, so the calendar stays a handful of layers. */
    [0, 1, 2, 3, 4, 5, 6].forEach(function (col) {
      var days = [], r, d;
      for (r = 0; r < 5; r++) { d = r * 7 + col - first + 1; days.push(d < 1 || d > 30 || d === day ? "" : String(d)); }
      while (days.length && !days[days.length - 1]) { days.pop(); }
      for (r = 0; r < days.length && !days[r]; r++) { /* the column's first week */ }
      k.text(days.slice(r), gx + col * cw + cw / 2, gy + ch / 2 + r * ch, 19, { al: "c", lh: ch / 19, an: { fade: [0.08 + col * 0.015, 0.22 + col * 0.015] }, n: "Column " + (col + 1) });
    });
    k.g("Picked date", { fade: [0.12, 0.26] }, function () { k.text(String(day), dp[0], dp[1], 19, { al: "c", w: 700, n: "Date" }); });
    k.g("Picked date on color", { fade: [d1 + 0.02, d1 + 0.08] }, function () { k.text(String(day), dp[0], dp[1], 19, { al: "c", w: 700, c: "on", n: "Date" }); });
    k.g("Divider", { fade: [0.1, 0.24] }, function () { k.line(sx - 28, m, sx - 28, h - m, { cap: 1 }); });
    k.g("Slots title", { rise: [d1 + 0.04, d1 + 0.18, 14] }, function () { k.text(c.monthName + " " + day, sx, 116, 21, { w: 600, mw: 300, n: "Date" }); });
    slots.forEach(function (s, i) {
      k.g("Slot " + (i + 1), { rise: [d1 + 0.05 + i * 0.03, d1 + 0.2 + i * 0.03, 18], press: i === 2 ? d2 : null }, function () { k.box(sx, sy + i * 78, w - m - sx, 62, { f: "raised", s: "line", sw: 1.5, r: 14 }); k.text(s, sx + (w - m - sx) / 2, sy + i * 78 + 31, 20, { w: 600, al: "c", mw: 260, an: i === 2 ? { op: [[d1 + 0.11, 0, E.OUT], [d1 + 0.26, 100, E.EVEN], [d2 + 0.03, 100, E.EVEN], [d2 + 0.07, 0]] } : null, n: "Time" }); });
    });
    k.g("Chosen slot", { fade: [d2 + 0.03, d2 + 0.09] }, function () { k.box(sx, sy + 156, w - m - sx, 62, { f: "primary", r: 14 }); k.text(c.timeText, sx + (w - m - sx) / 2, sy + 187, 20, { w: 700, al: "c", c: "on", mw: 220, n: "Time" }); k.icon("check", w - m - 32, sy + 187, 24, { c: "on", sw: 3 }); });
    k.g("Confirmation", { rise: [d2 + 0.14, d2 + 0.3, 22] }, function () { k.box(sx, h - m - 104, w - m - sx, 104, { f: "success/14", s: "success/45", sw: 1.5, r: 16 }); k.dot(sx + 46, h - m - 52, 24, { f: "success" }); k.icon("check", sx + 46, h - m - 52, 26, { c: "white", sw: 3 }); k.text(c.buttonLabel, sx + 86, h - m - 66, 21, { w: 700, mw: 230, n: "Title" }); k.text("Invite sent by email", sx + 86, h - m - 36, 16.5, { c: "muted", mw: 230, n: "Detail" }); });
    k.cursor([[0.12, w * 0.5, h + 40], [d1 - 0.02, dp[0] + 6, dp[1] + 8], [d1 + 0.12, dp[0] + 6, dp[1] + 8], [d2 - 0.02, sx + 190, sy + 194], [d2 + 0.12, sx + 190, sy + 194], [d2 + 0.26, w + 20, sy + 150]], { click: [d1, d2], style: "pointer" });
  });

  A({
    id: "shop-invoice-paid", name: "Invoice Stamped Paid", cat: "commerce", tags: ["invoice", "bill", "stamp", "accounting", "freelance"], move: "rise", ease: "out", style: "Finance", dur: 2.6,
    desc: "An invoice fills in line by line, the total adds up and a PAID stamp slams down across it.",
    controls: [["companyName", "From", "Acme Studio"], ["clientName", "To", "Northwind Ltd"], ["invoiceNumber", "Number", "INV-0042"], ["totalText", "Total", "$3,600.00"], ["stampText", "Stamp", "PAID"]]
  }, {
    w: 640, h: 820, enter: 0.22,
    best: "Billing, bookkeeping and freelancer tools: from sent to paid in one shot.",
    tip: "The three lines are shares of your Total. Change the Stamp to SENT or OVERDUE for other stories."
  }, function (k, c, w, h) {
    var m = 48, total = amount(c.totalText, 3600), rows = [["Design", 0.5], ["Development", 0.35], ["Support, one month", 0.15]], sw = Math.max(210, Math.min(330, k.width(c.stampText, 64, { w: 800 }) + 76)), at = 0.68, right = w - m, sx = m + 24 + sw / 2, sy = 656;
    k.g("Head", { rise: [0.04, 0.2, 14] }, function () { k.box(m, m, 58, 58, { f: "primary", r: 14 }); k.icon("spark", m + 29, m + 29, 32, { c: "on" }); k.text("Invoice", right, m + 18, 30, { w: 700, al: "r", n: "Title" }); k.text(c.invoiceNumber, right, m + 50, 17.5, { f: "mono", c: "muted", al: "r", mw: 240, n: "Number" }); });
    k.g("Addresses", { rise: [0.08, 0.24, 14] }, function () { k.text("From", m, 156, 16, { c: "faint", n: "From" }); k.text(c.companyName, m, 184, 20, { w: 600, mw: 250, n: "Company" }); k.text("Bill to", w / 2 + 20, 156, 16, { c: "faint", n: "Bill to" }); k.text(c.clientName, w / 2 + 20, 184, 20, { w: 600, mw: 250, n: "Client" }); });
    k.g("Table head", { fade: [0.12, 0.26] }, function () { k.box(m, 234, w - m * 2, 46, { f: "raised", r: 10 }); k.text("Item", m + 18, 257, 16.5, { c: "muted", n: "Item" }); k.text("Amount", right - 18, 257, 16.5, { c: "muted", al: "r", n: "Amount" }); });
    k.list(rows, "Line", { at: 0.18, step: 0.07, len: 0.18, in: "left", d: 26 }, function (r, i) { var y = 318 + i * 62; k.text(r[0], m + 18, y, 19.5, { mw: 300, n: "Item" }); k.text(like(c.totalText, total * r[1]), right - 18, y, 19.5, { w: 600, al: "r", n: "Amount" }); k.line(m, y + 31, right, y + 31, { cap: 1, sw: 1.5 }); });
    k.g("Total", { rise: [0.4, 0.56, 16] }, function () { k.text("Total", m + 18, 536, 24, { w: 700, n: "Label" }); k.text(c.totalText, right - 18, 536, 34, { w: 800, al: "r", mw: 320, fx: { do: "count", at: [0.4, 0.62] }, n: "Total" }); });
    k.g("Payment note", { fade: [0.46, 0.6] }, function () { k.box(m, 584, w - m * 2, 1.5, { f: "line", rr: 0 }); k.text("Thank you for working with us.", m + 18, h - 48, 18, { c: "muted", n: "Thanks" }); });
    k.g("Signature", null, function () { k.curve([[right - 156, 692], [right - 134, 652], [right - 120, 696], [right - 98, 664], [right - 82, 692], [right - 54, 656], [right - 20, 686]], { s: "primary", sw: 3.5, an: { draw: [0.5, 0.66, E.INOUT] } }); k.line(right - 170, 714, right - 4, 714, { s: "edge", sw: 1.5, cap: 1, an: { fade: [0.46, 0.56] } }); k.text("Signed", right - 4, 738, 15.5, { c: "faint", al: "r", an: { fade: [0.46, 0.56] }, n: "Signed" }); });
    k.g("Stamp", { rot: [[0, -14], [1, -14]], scale: [[at - 0.1, 230, E.IN], [at, 94, E.OUT], [at + 0.06, 100]], op: [[at - 0.1, 0, E.EVEN], [at - 0.05, 100]] }, function () { k.box(sx - sw / 2, sy - 59, sw, 118, { f: "solid/82", s: "success", sw: 8, rr: 18 }); k.box(sx - sw / 2 + 13, sy - 46, sw - 26, 92, { s: "success", sw: 2.5, rr: 10 }); k.text(c.stampText, sx, sy, 64, { w: 800, al: "c", c: "success", mw: sw - 50, n: "Text" }); }, { pv: [sx, sy] });
    k.g("Stamp dust", { op: [[at, 0, E.EVEN], [at + 0.01, 100, E.OUT], [at + 0.2, 0]], scale: [[at, 70, E.OUT], [at + 0.2, 128]] }, function () { k.oval(sx, sy, sw + 80, 200, { s: "success/50", sw: 5 }); }, { pv: [sx, sy] });
  });

  A({
    id: "shop-review-list", name: "Customer Reviews", cat: "commerce", tags: ["reviews", "rating", "stars", "social proof", "feedback"], move: "rise", ease: "out", style: "Shop", pop: true, dur: 2.8,
    desc: "The average rating counts up next to a bar for each star, and three written reviews slide in.",
    controls: [["ratingText", "Rating", "4.9"], ["reviewCount", "Reviews", "2,184 reviews"], ["firstReview", "First Review", "Set up in ten minutes and it just works."], ["secondReview", "Second Review", "Support answered before I finished my coffee."], ["thirdReview", "Third Review", "We switched the whole team in a day."]]
  }, {
    w: 1080, h: 600, enter: 0.22, csv: "5 stars, 86\n4 stars, 10\n3 stars, 3\n2 stars, 1\n1 star, 0",
    best: "Building trust before the price or the call to action.",
    tip: "Paste your real star counts in the data box; the bars take their lengths from them. Keep each review under ten words."
  }, function (k, c, w, h) {
    var m = 48, lw = 330, rx = m + lw + 56, rows = k.data().slice(0, 5), max = Math.max.apply(null, rows.map(function (r) { return r.value; }).concat([1])), sum = rows.reduce(function (a, r) { return a + Math.max(0, r.value); }, 0) || 1, people = ["Devon Park", "Priya Shah", "Kenji Ito"];
    k.g("Rating", { rise: [0.04, 0.22, 18] }, function () { k.text(c.ratingText, m, 118, 112, { w: 800, mw: 200, fx: { do: "count", at: [0.08, 0.46] }, n: "Rating" }); k.stars(m + 2, 204, 32, 5, 0.18); k.text(c.reviewCount, m, 248, 19, { c: "muted", mw: lw, n: "Reviews" }); });
    k.list(rows, "Star row", { at: 0.14, step: 0.04, len: 0.16, in: "left", d: 18 }, function (r, i, a) { var y = 316 + i * 48; k.text(r.label, m, y, 17, { c: "muted", mw: 78, n: "Label" }); k.progress(m + 88, y - 6, lw - 148, 12, 100 * r.value / max, { f: "warning", at: a + 0.06, len: 0.3 }); k.text(Math.round(100 * r.value / sum) + "%", m + lw, y, 17, { al: "r", n: "Share" }); });
    k.list([c.firstReview, c.secondReview, c.thirdReview], "Review", { at: 0.26, step: 0.12, len: 0.24, in: "right", d: 60 }, function (t, i) {
      var y = m + i * 172, bw = w - m - rx;
      k.box(rx, y, bw, 156, { f: "raised", s: "line", sw: 1.5, r: 18 });
      k.stars(rx + 26, y + 34, 20, 5); k.text(["Today", "Yesterday", "Last week"][i], rx + bw - 26, y + 34, 16, { c: "faint", al: "r", n: "When" });
      k.para(t, rx + 26, y + 74, bw - 52, 22, { w: 600, max: 1, n: "Review" });
      k.avatar(rx + 42, y + 121, 16, i + 1); k.text(people[i], rx + 68, y + 121, 17, { c: "muted", n: "Name" }); k.icon("check", rx + 94 + k.width(people[i], 17), y + 121, 17, { c: "success", sw: 3 }); k.text("Verified", rx + 110 + k.width(people[i], 17), y + 121, 15.5, { c: "success", n: "Verified" });
    });
  });

  A({
    id: "shop-tap-to-pay", name: "Tap to Pay", cat: "commerce", tags: ["contactless", "terminal", "phone", "pay", "nfc"], move: "fade", ease: "out", style: "Fintech", dur: 2.6,
    desc: "A phone leans toward a card reader, waves pass between them and the reader's screen turns green.",
    controls: [["amountText", "Amount", "$18.40"], ["merchantName", "Shop", "Corner Coffee"], ["doneText", "Result", "Approved"]]
  }, {
    w: 1040, h: 640, card: null, enter: 0.1,
    best: "In-store payments, wallets and event tickets.",
    tip: "The beep belongs at the middle, when the screen turns green. Use the Glass Whoosh or Success Chord sound there."
  }, function (k, c, w, h) {
    var tx = 610, ty = 90, tw = 330, th = 500, at = 0.5, scr;
    function held(more) { var a = { move: [[0, -260, 110, E.OUT], [0.26, 0, 0, E.EVEN], [0.8, 0, 0, E.INOUT], [0.96, -26, 14]], rot: [[0, -4, E.OUT], [0.28, 9, E.EVEN], [0.8, 9, E.INOUT], [0.96, 5]] }, key; for (key in more) { a[key] = more[key]; } return a; }
    k.layer("Reader", { shadow: 1 });
    k.g("Reader body", { right: [0, 0.22, 70] }, function () { k.box(tx, ty, tw, th, { f: "raised2", rr: k.pal.brutalist ? 0 : 40 }); k.box(tx, ty, tw, th, { f: "solid", s: "edge", sw: 3, rr: k.pal.brutalist ? 0 : 40 }); k.box(tx + 26, ty + 28, tw - 52, 214, { f: "raised", s: "line", sw: 1.5, r: 18 }); });
    k.g("Keys", { right: [0, 0.22, 70] }, function () { k.box(tx + 34, ty + 272, 76, 44, { f: "raised2", r: 12, rp: [[3, 93, 0], [4, 0, 55]] }); });
    k.g("Reader screen", { right: [0, 0.22, 70], out: [at + 0.02, at + 0.06] }, function () { k.text(c.merchantName, tx + tw / 2, ty + 70, 20, { c: "muted", al: "c", mw: tw - 90, n: "Shop" }); k.text(c.amountText, tx + tw / 2, ty + 128, 50, { w: 800, al: "c", mw: tw - 90, n: "Amount" }); k.text("Hold your phone near", tx + tw / 2, ty + 192, 18, { al: "c", c: "primary", mw: tw - 80, n: "Hint" }); });
    k.g("Approved screen", { fade: [at + 0.04, at + 0.09] }, function () { k.box(tx + 26, ty + 28, tw - 52, 214, { f: "success", r: 18 }); });
    k.g("Approved", { pop: [at + 0.07, at + 0.2, 40] }, function () { k.dot(tx + tw / 2, ty + 108, 44, { s: "white", sw: 6 }); k.poly([[tx + tw / 2 - 19, ty + 109], [tx + tw / 2 - 5, ty + 123], [tx + tw / 2 + 21, ty + 94]], { s: "white", sw: 8 }); k.text(c.doneText, tx + tw / 2, ty + 196, 27, { w: 700, al: "c", c: "white", mw: tw - 80, n: "Text" }); }, { pv: [tx + tw / 2, ty + 130] });
    k.layer("Waves");
    [0, 1, 2].forEach(function (i) { k.g("Wave " + (i + 1), { op: [[0.26 + i * 0.05, 0, E.EVEN], [0.3 + i * 0.05, 100, E.EVEN], [0.48, 100, E.EVEN], [0.56, 0]] }, function () { k.arc(506, 260, 34 + i * 30, 14, 36, { s: i === 0 ? "primary" : (i === 1 ? "primary/70" : "primary/40"), sw: 9 }); }); });
    k.layer("Phone", { shadow: 1 });
    k.g("Phone", held({ op: [[0, 0, E.EVEN], [0.1, 100]] }), function () {
      scr = k.phone(190, 60, 262, 520, { f: "solid" });
      k.box(scr.x + 18, scr.y + 78, scr.w - 36, 138, { f: "primary", r: 16 }); k.icon("spark", scr.x + 44, scr.y + 106, 24, { c: "on" }); k.text("Northwind", scr.x + 62, scr.y + 106, 16.5, { w: 700, c: "on", n: "Card name" }); k.text("\u2022\u2022\u2022\u2022 4242", scr.x + 34, scr.y + 186, 16.5, { f: "mono", c: "on", n: "Card number" });
      k.text(c.amountText, scr.x + scr.w / 2, scr.y + 276, 34, { w: 800, al: "c", mw: scr.w - 40, n: "Amount" });
    }, { pv: [320, 330] });
    k.g("Ready to pay", held({ fade: [0.12, 0.26], out: [at + 0.04, at + 0.08] }), function () { k.icon("wifi", 321, 432, 46, { c: "primary" }); k.text("Ready", 321, 482, 18, { al: "c", c: "muted", n: "Text" }); }, { pv: [320, 330] });
    k.g("Phone done", held({ fade: [at + 0.1, at + 0.18] }), function () { k.dot(321, 440, 34, { f: "success", an: { pop: [at + 0.08, at + 0.24, 30] } }); k.icon("check", 321, 440, 36, { c: "white", sw: 3 }); k.text("Paid", 321, 498, 19, { w: 700, al: "c", n: "Text" }); }, { pv: [320, 330] });
  });

  /* ---------- Pricing and calls to action ---------- */

  A({
    id: "cta-countdown-offer", name: "Offer Countdown", cat: "pricing-cta", tags: ["countdown", "timer", "deadline", "sale", "urgency"], move: "rise", ease: "out", style: "Launch", pop: true, dur: 4,
    desc: "Four clock tiles show the time left, the seconds really tick down, and the offer price sits next to a button.",
    controls: [["headline", "Headline", "Launch price ends in"], ["daysLeft", "Days", 2, 0, 99, 1], ["hoursLeft", "Hours", 14, 0, 23, 1], ["minutesLeft", "Minutes", 36, 0, 59, 1], ["priceText", "Price", "$49"], ["oldPriceText", "Old Price", "$79"], ["ctaText", "Button", "Get the deal"]]
  }, {
    w: 1100, h: 460, enter: 0.16,
    best: "Launch weeks, holiday sales and early-bird tickets.",
    tip: "The seconds count down in real time for as long as the template runs. Set Duration to a whole number of seconds."
  }, function (k, c, w, h) {
    var m = 52, two = function (v) { v = Math.round(num(v, 0)); return v < 10 ? "0" + v : String(v); }, secs = Math.max(1, Math.round(k.dur)), tiles = [[two(c.daysLeft), "days"], [two(c.hoursLeft), "hours"], [two(c.minutesLeft), "minutes"], [null, "seconds"]], tw = 150, gap = 18, rx = m + tiles.length * tw + 3 * gap + 60, rw = w - m - rx, pw = Math.min(150, k.width(c.priceText, 62, { w: 800 }));
    k.g("Headline", { rise: [0.02, 0.14, 16] }, function () { k.icon("clock", m + 16, 66, 32, { c: "primary" }); k.text(c.headline, m + 46, 66, 30, { w: 700, mw: 600, n: "Text" }); });
    tiles.forEach(function (t, i) {
      var x = m + i * (tw + gap), last = i === 3;
      k.g("Tile " + (i + 1), { rise: [0.05 + i * 0.025, 0.2 + i * 0.025, 40] }, function () { k.box(x, 122, tw, 184, { f: last ? "primary" : "raised", s: last ? null : "line", sw: 1.5, r: 18 }); if (t[0]) { k.text(t[0], x + tw / 2, 200, 76, { w: 800, al: "c", f: "mono", n: "Number" }); } k.line(x + 12, 206, x + tw - 12, 206, { s: last ? "black/18" : "bg/45", sw: 3, cap: 1 }); k.text(t[1], x + tw / 2, 274, 18, { al: "c", c: last ? "on/80" : "muted", n: "Unit" }); });
    });
    k.layer("Seconds");
    (function () {
      var x = m + 3 * (tw + gap) + tw / 2, j, s, a, b;
      for (j = 0; j < Math.min(12, secs + 1); j++) {
        s = 45 - j; a = j / k.dur; b = (j + 1) / k.dur;
        if (a >= 1) { break; }
        k.g("Second " + (j + 1), { op: [[Math.max(0, a - 0.001), j ? 0 : 0, E.HOLD], [Math.max(0.001, a), 100, E.HOLD], [Math.min(1, b), b >= 1 ? 100 : 0]], move: j ? [[a, 0, -20, E.OUT], [Math.min(1, a + 0.14 / k.dur), 0, 0]] : [[0.12, 0, 40, E.OUT], [0.27, 0, 0]] }, function () { k.text(two(s), x, 200, 76, { w: 800, al: "c", f: "mono", c: "on", n: "Number" }); });
      }
    })();
    k.layer("Offer");
    k.g("Price", { rise: [0.14, 0.28, 24] }, function () { k.text(c.priceText, rx, 176, 62, { w: 800, mw: 150, n: "Price" }); if (String(c.oldPriceText || "").trim()) { k.text(c.oldPriceText, rx + pw + 16, 184, 28, { c: "muted", mw: 100, n: "Old price" }); k.line(rx + pw + 12, 184, rx + pw + 20 + Math.min(100, k.width(c.oldPriceText, 28)), 184, { s: "danger", sw: 3.5, an: { draw: [0.28, 0.36] } }); } });
    k.g("Button", { rise: [0.17, 0.31, 24], breathe: [100, 103, 1.4] }, function () { k.button(c.ctaText, rx, 236, rw, 70, { f: "primary", c: "on", sz: 22, r: 14 }); });
    k.g("Claimed", { rise: [0.2, 0.34, 20] }, function () { k.text("83% claimed", m, 358, 18, { c: "muted", n: "Label" }); k.progress(m, 382, w - m * 2, 14, 83, { f: "primary", at: 0.26, len: 0.3 }); });
  });

  A({
    id: "cta-feature-grid", name: "Feature Grid", cat: "pricing-cta", tags: ["features", "benefits", "grid", "icons", "landing page"], move: "rise", ease: "out", style: "Launch", pop: true, dur: 2.6,
    desc: "Six tiles with an icon, a title and one line each pop up one after another under a section heading.",
    controls: [["sectionTitle", "Heading", "Everything in one place"], ["featuresList", "Features", "Fast setup, Team roles, Live reports, Smart alerts, Safe by default, Open API"], ["stagger", "Tile Stagger", 0.09, 0.02, 0.25, 0.01, "s"]]
  }, {
    w: 1160, h: 700, enter: 0.18,
    best: "The middle of a product video: what you get, at a glance.",
    tip: "Separate up to six features with commas; the grid rearranges itself for fewer. Swap the small lines in the precomp."
  }, function (k, c, w, h) {
    var m = 48, f = parts(c.featuresList, 6, []), icons = ["bolt", "users", "chart", "bell", "shield", "code"], notes = ["Ready in minutes", "Everyone sees the right things", "Numbers that update themselves", "Only when it matters", "Encrypted and backed up", "Connect what you already use"], cols = f.length > 4 ? 3 : (f.length > 2 ? 2 : Math.max(1, f.length)), rows = Math.ceil(f.length / cols), g = 20, tw = (w - m * 2 - g * (cols - 1)) / cols, th = Math.min(256, (h - 160 - m - g * (rows - 1)) / rows), st = lim(num(c.stagger, 0.09), 0, 0.4) / k.dur;
    k.g("Heading", { rise: [0.03, 0.2, 18] }, function () { k.title(c.sectionTitle, w / 2, 92, w - m * 2, 46, { al: "c", max: 1 }); });
    k.list(f, "Feature", { at: 0.16, step: st, len: 0.26, in: "pop", d: 80 }, function (s, i, a) {
      var x = m + (i % cols) * (tw + g), y = 160 + Math.floor(i / cols) * (th + g), col = ["primary", "secondary", "s3", "s4", "s5", "success"][i];
      k.box(x, y, tw, th, { f: "raised", s: "line", sw: 1.5, r: 18 });
      k.box(x + 26, y + 28, 64, 64, { f: col + "/20", r: 16 }); k.icon(icons[i], x + 58, y + 60, 34, { c: col, an: { pop: [a + 0.1, Math.min(1, a + 0.26), 40] } });
      k.text(s, x + 26, y + 134, 24, { w: 700, mw: tw - 52, n: "Title" });
      k.para(notes[i], x + 26, y + 174, tw - 52, 18, { c: "muted", max: 2, n: "Text" });
    });
  });

  A({
    id: "cta-faq-accordion", name: "FAQ Accordion", cat: "pricing-cta", tags: ["faq", "questions", "accordion", "help", "answer"], move: "rise", ease: "out", style: "Support", dur: 2.8,
    desc: "A list of questions; the pointer opens one, the rows below move down and the answer slides out.",
    controls: [["sectionTitle", "Heading", "Good to know"], ["questionText", "Open Question", "Can I cancel any time?"], ["answerText", "Answer", "Yes. Cancel in two clicks and keep access until the end of the month. We even remind you before your plan renews."], ["otherQuestions", "Other Questions", "Is there a free trial?, Do you offer refunds?, Can I invite my team?"]]
  }, {
    w: 960, h: 680, enter: 0.2,
    best: "Answering the one question that stops people from buying.",
    tip: "Put your most asked question in Open Question. The other rows are only context, so keep them short."
  }, function (k, c, w, h) {
    var m = 48, others = parts(c.otherQuestions, 3, []), rh = 82, y0 = 142, open = 0.42, aw = w - m * 2 - 130, ans = k.fit(c.answerText, aw * 0.96, 20, { max: 3 }), dh = 30 + ans.lines.length * 28, y1 = y0 + rh + 14, n = others.length;
    function row(y, q, opened) { k.box(m, y, w - m * 2, rh, { f: "raised", s: "line", sw: 1.5, r: 16 }); k.text(q, m + 30, y + rh / 2, 22, { w: 600, mw: w - m * 2 - 110, n: "Question" }); if (!opened) { k.icon("plus", w - m - 38, y + rh / 2, 24, { c: "muted" }); } }
    k.g("Heading", { rise: [0.03, 0.2, 16] }, function () { k.text(c.sectionTitle, m, 76, 38, { w: 700, mw: w - m * 2, n: "Heading" }); });
    if (n) { k.g("Row 1", { rise: [0.08, 0.26, 20] }, function () { row(y0, others[0]); }); }
    k.g("Open row", { rise: [0.12, 0.3, 20] }, function () { k.box(m, y1, w - m * 2, rh, { f: "raised", s: "line", sw: 1.5, r: 16 }); });
    k.layer("Answer panel", { clip: [[open, m - 6, y1 - 6, w - m * 2 + 12, rh + 12, E.INOUT], [open + 0.2, m - 6, y1 - 6, w - m * 2 + 12, rh + dh + 12]] });
    k.g("Answer panel", { fade: [open - 0.01, open + 0.02] }, function () { k.box(m, y1, w - m * 2, rh + dh, { f: "solid", r: 16 }); k.box(m, y1, w - m * 2, rh + dh, { f: "primary/12", s: "primary", sw: 2.5, r: 16 }); });
    k.g("Answer", { rise: [open + 0.06, open + 0.22, 18] }, function () { k.para(c.answerText, m + 30, y1 + rh + 10, aw, 20, { c: "muted", max: 3, lh: 1.4, n: "Answer" }); });
    k.layer("Questions");
    k.g("Open question", { rise: [0.12, 0.3, 20] }, function () { k.text(c.questionText, m + 30, y1 + rh / 2, 22, { w: 700, mw: w - m * 2 - 110, n: "Question" }); });
    k.g("Plus", { rise: [0.12, 0.3, 20], rot: [[open, 0, E.OUT], [open + 0.16, 45]] }, function () { k.icon("plus", w - m - 38, y1 + rh / 2, 26, { c: "primary", sw: 2.6 }); }, { pv: [w - m - 38, y1 + rh / 2] });
    others.slice(1).forEach(function (q, i) { k.g("Row " + (i + 3), { rise: [0.16 + i * 0.04, 0.34 + i * 0.04, 20], move: [[open, 0, 0, E.INOUT], [open + 0.2, 0, dh]] }, function () { row(y1 + (i + 1) * (rh + 14), q); }); });
    k.cursor([[0.18, w * 0.8, h + 40], [open - 0.02, w - m - 60, y1 + rh / 2 + 8], [open + 0.2, w - m - 60, y1 + rh / 2 + 8], [open + 0.4, w + 20, y1 + 190]], { click: open, style: "pointer" });
  });

  A({
    id: "cta-us-vs-them", name: "Us vs Them", cat: "pricing-cta", tags: ["comparison", "versus", "before after", "competitor", "table"], move: "rise", ease: "out", style: "Launch", pop: true, dur: 2.8,
    desc: "Two columns side by side: crosses for the old way, ticks for yours, checked off one line at a time.",
    controls: [["leftTitle", "Left Title", "The old way"], ["rightTitle", "Right Title", "With Acme"], ["leftList", "Left Points", "Five separate tools, Setup takes weeks, Price per seat, No one to call"], ["rightList", "Right Points", "One workspace, Ready in ten minutes, One flat price, Support within the hour"]]
  }, {
    w: 1100, h: 640, enter: 0.18,
    best: "Showing why people should switch, without naming a competitor.",
    tip: "Write the points in pairs, separated by commas, so each line answers the one next to it. Four pairs fit best."
  }, function (k, c, w, h) {
    var m = 44, l = parts(c.leftList, 5, []), r = parts(c.rightList, 5, []), n = Math.max(l.length, r.length, 1), cw = (w - m * 2 - 28) / 2, rx = m + cw + 28, y0 = 190, rh = Math.min(96, (h - y0 - m - 12) / n);
    k.g("Left column", { rise: [0.03, 0.22, 26] }, function () { k.box(m, m + 14, cw, h - m * 2 - 14, { f: "raised", s: "line", sw: 1.5, r: 22 }); k.text(c.leftTitle, m + 36, 118, 29, { w: 700, c: "muted", mw: cw - 72, n: "Title" }); });
    k.g("Right column", { rise: [0.1, 0.32, 60] }, function () { k.box(rx, m - 6, cw, h - m * 2 + 12, { f: "solid", r: 22 }); k.box(rx, m - 6, cw, h - m * 2 + 12, { f: "primary/16", s: "primary", sw: 3, r: 22 }); k.text(c.rightTitle, rx + 36, 118, 29, { w: 700, mw: cw - 190, n: "Title" }); k.pill("Better", rx + cw - 30, 116, 17, { al: "r", f: "primary", c: "on", w: 700 }); });
    k.list(l, "Old point", { at: 0.24, step: 0.08, len: 0.16, in: "left", d: 24 }, function (s, i, a) { var y = y0 + i * rh + rh / 2; k.dot(m + 54, y, 18, { f: "danger/18" }); k.icon("x", m + 54, y, 20, { c: "danger", sw: 2.8 }); k.text(s, m + 90, y, 21, { c: "muted", mw: cw - 116, n: "Text" }); });
    k.list(r, "New point", { at: 0.32, step: 0.08, len: 0.16, in: "left", d: 24 }, function (s, i, a) { var y = y0 + i * rh + rh / 2; k.dot(rx + 54, y, 18, { f: "success" }); k.poly([[rx + 46, y + 1], [rx + 52, y + 7], [rx + 63, y - 6]], { s: "white", sw: 3.6, an: { draw: [a + 0.06, Math.min(1, a + 0.18)] } }); k.text(s, rx + 90, y, 21, { w: 600, mw: cw - 116, n: "Text" }); });
  });

  A({
    id: "cta-stats-proof", name: "Results in Numbers", cat: "pricing-cta", tags: ["stats", "numbers", "proof", "metrics", "counter"], move: "fade", ease: "out", style: "Launch", pop: true, dur: 2.4,
    desc: "Three headline numbers count up side by side, each with a label and a line that draws itself underneath.",
    controls: [["statOne", "Number 1", "12,000+"], ["labelOne", "Label 1", "teams on board"], ["statTwo", "Number 2", "4.9/5"], ["labelTwo", "Label 2", "average rating"], ["statThree", "Number 3", "99.99%"], ["labelThree", "Label 3", "uptime last year"]]
  }, {
    w: 1500, h: 420, card: null, enter: 0.12,
    best: "One confident moment of proof between two product shots.",
    tip: "Write the numbers exactly as they should end up, signs and commas included; they count up to that."
  }, function (k, c, w, h) {
    var cw = w / 3, cols = ["primary", "secondary", "success"];
    [[c.statOne, c.labelOne], [c.statTwo, c.labelTwo], [c.statThree, c.labelThree]].forEach(function (s, i) {
      var cx = cw * i + cw / 2, a = 0.05 + i * 0.1;
      if (i) { k.g("Divider " + i, null, function () { k.line(cw * i, 110, cw * i, h - 110, { s: "edge", sw: 2.5, an: { draw: [a, a + 0.24] } }); }); }
      k.g("Number " + (i + 1), { rise: [a, a + 0.24, 50] }, function () { k.text(s[0], cx, 176, 104, { w: 800, al: "c", mw: cw - 70, fx: { do: "count", at: [a, Math.min(1, a + 0.55)] }, n: "Number" }); });
      k.g("Label " + (i + 1), { rise: [a + 0.08, a + 0.3, 24] }, function () { k.text(s[1], cx, 272, 29, { al: "c", c: "muted", mw: cw - 70, n: "Label" }); });
      k.g("Underline " + (i + 1), null, function () { k.line(cx - 46, 326, cx + 46, 326, { s: cols[i], sw: 8, an: { draw: [a + 0.2, Math.min(1, a + 0.46)] } }); });
    });
  });

  A({
    id: "cta-webinar-invite", name: "Webinar Invite", cat: "pricing-cta", tags: ["webinar", "event", "invite", "live", "speakers"], move: "pop", ease: "out", style: "Event", dur: 2.8,
    desc: "An event card with a date block, the topic, the speakers and a button that is pressed to save a seat.",
    controls: [["eventTitle", "Title", "How we cut onboarding time in half"], ["dayText", "Day", "24"], ["monthText", "Month", "Sep"], ["timeText", "Time", "5 pm, live and free"], ["ctaText", "Button", "Save my seat"], ["guestsText", "Guests", "+214 going"]]
  }, {
    w: 1080, h: 540, enter: 0.22,
    best: "Webinars, launch events, workshops and meetups.",
    tip: "Swap the three portraits for your speakers in the precomp. A title of up to eight words stays on two lines."
  }, function (k, c, w, h) {
    var m = 48, bx = m, tx = m + 230, at = 0.68, by = h - m - 72, bw = Math.max(250, k.width(c.ctaText, 22, { w: 700 }) + 90);
    k.g("Date block", { drop: [0.05, 0.26, 40] }, function () { k.box(bx, m, 180, 200, { f: "raised", s: "line", sw: 1.5, r: 20 }); k.box(bx, m, 180, 58, { f: "primary", r: [20, 20, 0, 0] }); k.text(c.monthText, bx + 90, m + 30, 23, { w: 700, al: "c", c: "on", mw: 150, n: "Month" }); k.text(c.dayText, bx + 90, m + 130, 88, { w: 800, al: "c", mw: 150, n: "Day" }); });
    k.g("Live tag", { pop: [0.16, 0.32, 60] }, function () { k.pill("Live webinar", tx, m + 22, 18, { f: "danger/18", c: "danger", dot: "danger", w: 700 }); });
    k.g("Title", null, function () { k.title(c.eventTitle, tx, m + 118, w - m - tx, 50, { max: 2, fx: { do: "in", by: "w", at: [0.16, 0.46], dy: 22 } }); });
    k.g("Time", { rise: [0.32, 0.48, 16] }, function () { k.icon("clock", tx + 14, m + 218, 25, { c: "primary" }); k.text(c.timeText, tx + 38, m + 218, 22, { c: "muted", mw: 460, n: "Text" }); });
    k.line(m, 306, w - m, 306, { cap: 1 });
    k.list([1, 2, 3], "Speaker", { at: 0.38, step: 0.05, len: 0.18, in: "pop", d: 40 }, function (p, i) { k.avatar(m + 38 + i * 58, 366, 36, p, { ring: "solid", rw: 5 }); });
    k.g("Speaker names", { left: [0.5, 0.66, 18] }, function () { k.text("Maya, Devon and Priya", m + 210, 354, 21, { w: 600, n: "Names" }); k.text(c.guestsText, m + 210, 383, 18, { c: "muted", mw: 300, fx: { do: "count", at: [0.52, 0.84] }, n: "Guests" }); });
    k.g("Reminder", { rise: [0.46, 0.62, 16] }, function () { k.icon("bell", m + 14, by + 36, 24, { c: "muted" }); k.text("We send a reminder and the recording", m + 40, by + 36, 18, { c: "muted", mw: 420, n: "Text" }); });
    k.g("Button", { rise: [0.42, 0.58, 20], press: at }, function () { k.box(w - m - bw, by, bw, 72, { f: "primary", r: 16 }); });
    k.g("Button label", { fade: [0.5, 0.58], out: [at + 0.05, at + 0.09] }, function () { k.text(c.ctaText, w - m - bw / 2, by + 36, 22, { w: 700, al: "c", c: "on", mw: bw - 40, n: "Text" }); });
    k.g("Seat saved", { fade: [at + 0.08, at + 0.13] }, function () { k.box(w - m - bw, by, bw, 72, { f: "success", r: 16 }); });
    k.g("Seat saved label", { pop: [at + 0.1, at + 0.22, 60] }, function () { k.icon("check", w - m - bw / 2 - 62, by + 36, 26, { c: "white", sw: 3 }); k.text("Seat saved", w - m - bw / 2 - 40, by + 36, 21, { w: 700, c: "white", n: "Text" }); });
    k.cursor([[0.46, w * 0.7, h + 60], [at - 0.02, w - m - bw * 0.4, by + 46], [at + 0.2, w - m - bw * 0.4, by + 46], [0.98, w + 10, by - 30]], { click: at, style: "pointer" });
  });

  A({
    id: "cta-download-app", name: "Download the App", cat: "pricing-cta", tags: ["app", "download", "mobile", "qr", "install"], move: "rise", ease: "out", style: "Mobile", dur: 2.6,
    desc: "Your promise on the left with buttons for iPhone and Android, a phone rising on the right and a code to scan.",
    controls: [["headline", "Headline", "Your projects, in your pocket"], ["subtext", "Line", "All your projects, on your phone, also offline."], ["scanText", "Scan Label", "Scan to install"], ["ratingText", "Rating", "4.9 from 18,000 reviews"]]
  }, {
    w: 1240, h: 640, enter: 0.18,
    best: "App launches and the last seconds of a mobile video.",
    tip: "Replace the QR code and the phone screen with your own in the precomp. The code shown is a drawing, not a real link."
  }, function (k, c, w, h) {
    var m = 60, lw = 600, px = w - m - 330, s;
    k.g("Glow", { fade: [0.04, 0.3] }, function () { k.oval(px + 150, h * 0.62, 460, 460, { f: "primary/28" }); }, { blur: 90 });
    k.layer("Words");
    k.g("Headline", null, function () { k.title(c.headline, m, 128, lw, 68, { max: 2, fx: { do: "in", by: "w", at: [0.08, 0.36], dy: 30 } }); });
    k.g("Line", { rise: [0.24, 0.42, 18] }, function () { k.para(c.subtext, m, 268, lw, 25, { c: "muted", max: 2, n: "Text" }); });
    k.list([["phone", "Get it for", "iPhone"], ["download", "Get it for", "Android"]], "Store button", { at: 0.32, step: 0.07, len: 0.2, in: "pop", d: 70 }, function (b, i) { var x = m + i * 236; k.box(x, 366, 218, 78, { f: i ? "raised2" : "text", r: 16 }); k.icon(b[0], x + 42, 405, 36, { c: i ? "text" : "bg" }); k.text(b[1], x + 74, 390, 15.5, { c: i ? "muted" : "bg/70", n: "Small line" }); k.text(b[2], x + 74, 417, 23, { w: 700, c: i ? "text" : "bg", n: "Name" }); });
    k.g("Rating", { rise: [0.44, 0.62, 16] }, function () { k.stars(m, 498, 26, 5, 0.5); k.text(c.ratingText, m + 158, 499, 19, { c: "muted", mw: 380, n: "Text" }); });
    k.layer("Phone", { shadow: 1, clip: [[0, px - 60, -200, 460, h + 200]] });
    k.g("Phone", { slide: [0.12, 0.46, 0, 420, E.OUT] }, function () {
      s = k.phone(px, 74, 300, 640, { f: "solid" });
      k.box(s.x + 18, s.y + 76, s.w - 36, 116, { f: "primary", r: 18 }); k.text("Today", s.x + 36, s.y + 108, 16.5, { c: "on/80", n: "Label" }); k.text("7 of 9 done", s.x + 36, s.y + 150, 28, { w: 700, c: "on", mw: s.w - 72, n: "Number" });
      ["Review the draft", "Call with Devon", "Ship the update", "Plan next week"].forEach(function (t, i) { var y = s.y + 224 + i * 66; k.box(s.x + 18, y, s.w - 36, 54, { f: "raised", r: 14 }); k.checkbox(s.x + 32, y + 15, 24, 0.5 + i * 0.07); k.text(t, s.x + 68, y + 27, 16.5, { mw: s.w - 100, n: "Task " + (i + 1) }); });
    });
    k.layer("Code", { shadow: 1 });
    k.g("QR code", { pop: [0.5, 0.7, 40] }, function () { k.box(px - 156, 392, 176, 208, { f: "white", r: 20 }); k.qr(px - 140, 408, 144, { c: "ink" }); k.text(c.scanText, px - 68, 578, 16, { al: "c", w: 700, c: "ink", mw: 156, n: "Text" }); });
  });

  A({
    id: "cta-roi-calculator", name: "Savings Calculator", cat: "pricing-cta", tags: ["roi", "calculator", "savings", "slider", "business case"], move: "pop", ease: "out", style: "Launch", dur: 3,
    desc: "Two sliders are dragged to a team's numbers while the yearly saving next to them counts up.",
    controls: [["cardTitle", "Title", "What could you save?"], ["teamSize", "People", 24, 1, 200, 1], ["hoursSaved", "Hours Saved a Week", 3, 1, 20, 1], ["hourPrice", "Cost per Hour", 45, 10, 200, 5, "$"], ["currency", "Currency", "$"]]
  }, {
    w: 1080, h: 540, enter: 0.2,
    best: "Business tools: turning a feature into money saved.",
    tip: "The result is people \u00d7 hours \u00d7 cost \u00d7 48 working weeks. Set the three numbers and it works itself out."
  }, function (k, c, w, h) {
    var m = 48, lw = 540, rx = m + lw + 52, rw = w - rx, people = Math.round(lim(num(c.teamSize, 24), 1, 9999)), hours = lim(num(c.hoursSaved, 3), 0, 60), cost = Math.max(0, num(c.hourPrice, 45)), total = people * hours * cost * 48, a1 = [0.24, 0.48], a2 = [0.56, 0.76], bar = lw - 20;
    function slider(name, y, label, value, unit, share, at) {
      var x = m, end = 18 + (bar - 36) * lim(share, 0.04, 1);
      k.g(name, { rise: [0.06, 0.24, 16] }, function () { k.text(label, x, y, 20, { mw: 340, n: "Label" }); k.text(value + unit, x + bar, y, 26, { w: 700, al: "r", fx: { do: "count", at: at, from: 1 }, n: "Value" }); k.box(x, y + 40, bar, 12, { f: "raised2", r: "pill" }); });
      k.g(name + " fill", null, function () { k.box(x, y + 40, end, 12, { f: "primary", r: "pill", an: { growX: [at[0], at[1], "l"] } }); });
      k.g(name + " knob", { fade: [0.1, 0.24], move: [[at[0], 18 - end, 0, E.OUT], [at[1], 0, 0]] }, function () { k.dot(x + end, y + 46, 18, { f: "primary" }); k.dot(x + end, y + 46, 8, { f: "on" }); });
      return end;
    }
    var e1, e2;
    k.g("Result panel", null, function () { k._corners(rx, 0, rw, h, [0, k.cr, k.cr, 0], { f: "primary" }); });
    k.g("Title", { rise: [0.03, 0.2, 16] }, function () { k.text(c.cardTitle, m, 72, 33, { w: 700, mw: lw, n: "Title" }); });
    e1 = slider("Team size", 164, "People on your team", people, "", people / 60, a1);
    e2 = slider("Hours", 288, "Hours saved per person a week", hours, " h", hours / 8, a2);
    k.g("Cost line", { rise: [0.14, 0.32, 16] }, function () { k.icon("info", m + 13, h - 74, 23, { c: "muted" }); k.text("Based on " + c.currency + cost + " per hour, 48 weeks", m + 36, h - 74, 18, { c: "muted", mw: lw - 50, n: "Text" }); });
    k.g("Result label", { rise: [0.1, 0.28, 16] }, function () { k.text("You save every year", rx + rw / 2, 152, 21, { al: "c", c: "on/85", mw: rw - 50, n: "Label" }); });
    k.g("Result", { rise: [0.14, 0.32, 20], scale: [[a2[1], 100, E.OUT], [a2[1] + 0.05, 106, E.INOUT], [a2[1] + 0.13, 100]] }, function () { k.text(c.currency + P.comma(total), rx + rw / 2, 232, 74, { w: 800, al: "c", c: "on", mw: rw - 56, fx: { do: "count", at: [a1[0], a2[1]] }, n: "Number" }); });
    k.g("Hours back", { rise: [0.8, 0.96, 18] }, function () { k.pill("That is " + P.comma(people * hours * 48) + " hours back", rx + rw / 2, 330, 17.5, { al: "c", f: "white/20", c: "on", icon: "clock" }); });
    k.cursor([[0.1, m + 160, h + 40], [a1[0] - 0.02, m + 22, 218], [a1[0], m + 22, 218, E.OUT], [a1[1], m + e1 + 4, 218], [a2[0] - 0.02, m + 22, 342], [a2[0], m + 22, 342, E.OUT], [a2[1], m + e2 + 4, 342], [0.94, m + e2 + 120, h + 40]], { style: "pointer", ring: 0, out: 0.86 });
  });
});
