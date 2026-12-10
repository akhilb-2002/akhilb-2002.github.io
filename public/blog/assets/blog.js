/* Akhil's blogs: click-to-zoom for post images. */
(function () {
  // image lightbox, like Ghost's: click a picture in a post to see it full size
  var box = null;
  var lastFocus = null;

  function close() {
    if (!box) return;
    box.classList.remove("is-open");
    var b = box;
    box = null;
    setTimeout(function () { b.remove(); }, 200);
    document.removeEventListener("keydown", onKey);
    if (lastFocus) lastFocus.focus();
  }

  function onKey(e) {
    if (e.key === "Escape") close();
  }

  function open(img) {
    lastFocus = document.activeElement;
    box = document.createElement("div");
    box.className = "gh-lightbox";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Image");
    var big = document.createElement("img");
    big.src = img.currentSrc || img.src;
    big.alt = img.alt || "";
    var x = document.createElement("button");
    x.type = "button";
    x.setAttribute("aria-label", "Close");
    x.textContent = "×";
    box.appendChild(big);
    box.appendChild(x);
    box.addEventListener("click", close);
    document.body.appendChild(box);
    document.addEventListener("keydown", onKey);
    requestAnimationFrame(function () { box && box.classList.add("is-open"); });
    x.focus();
  }

  document.querySelectorAll(".gh-content .kg-image, .gh-content .kg-gallery-image img").forEach(function (img) {
    img.addEventListener("click", function () { open(img); });
  });
})();
