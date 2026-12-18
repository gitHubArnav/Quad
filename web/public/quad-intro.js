/*! Quad logo intro (3D). Drop-in, zero dependencies. Plays on every page load.
 *  Options (on the <script> tag):  data-theme="dark|light|auto" (default dark)
 *                                  data-once="session|daily" -> limited playback
 *                                  data-manual          -> don't auto-play; call QuadIntro.play()
 */
(function () {
  "use strict";
  if (window.QuadIntro) return;
  var tag = document.currentScript;
  var ds = (tag && tag.dataset) || {};
  var T = { total: 5200, fade: 550, reduced: 900 };

  var CSS = `
html.qi-lock{overflow:hidden}
#quad-intro{position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(20px,5vmin,44px);background:var(--qi-bg);color:var(--qi-fg);overflow:hidden;cursor:pointer;opacity:1;visibility:visible;transition:opacity .55s ease,visibility 0s linear .55s}
#quad-intro.qi-dark{--qi-bg:#141b2c;--qi-fg:#f2f0ea}
#quad-intro.qi-light{--qi-bg:#f2f0ea;--qi-fg:#141b2c}
#quad-intro.qi-out{opacity:0;visibility:hidden;pointer-events:none}
#quad-intro .qi-lockup{--s:min(50vmin,340px);--d:calc(var(--s) / 110);position:relative;width:var(--s);height:var(--s)}
#quad-intro .qi-view{position:absolute;left:50%;top:50%;width:var(--s);height:var(--s);perspective:1400px;transform:translate(-50%,-50%);animation:qi-bump .45s ease-out 1.3s both,qi-shake .3s linear 1.35s both,qi-logo-shift .65s cubic-bezier(.2,.8,.2,1) 3.8s both}
#quad-intro .qi-tilt,#quad-intro .qi-rig,#quad-intro .qi-tailgrp,#quad-intro .qi-eyegrp{position:absolute;inset:0;transform-style:preserve-3d}
#quad-intro .qi-tilt{transform:rotateX(var(--tx,0deg)) rotateY(var(--ty,0deg));transition:transform .25s ease-out}
#quad-intro .qi-rig{animation:qi-rig 3.8s cubic-bezier(.45,0,.25,1) both}
#quad-intro .qi-tailgrp{transform:translateZ(.5px);animation:qi-fly .8s cubic-bezier(.16,1,.3,1) .65s both}
#quad-intro .qi-eyegrp{transform:translateZ(calc(var(--s) * .07))}
#quad-intro .qi-layer{position:absolute;inset:0;transform:translateZ(calc(var(--i,0) * var(--d) * -1))}
#quad-intro .qi-layer svg{display:block;width:100%;height:100%;overflow:visible}
#quad-intro .qi-frame{stroke-dasharray:1 1;animation:qi-draw .9s cubic-bezier(.65,0,.35,1) both}
#quad-intro .qi-eye{transform-box:fill-box;transform-origin:center;animation:qi-eye 2.1s ease-in-out 1.5s both}
#quad-intro .qi-blink{transform-box:fill-box;transform-origin:center;animation:qi-blink 2.1s linear 1.5s both}
#quad-intro .qi-pupil{opacity:0;animation:qi-pupil 2.1s ease-in-out 1.5s both}
#quad-intro .qi-eyeshadow{opacity:0;filter:blur(calc(var(--s) * .018));animation:qi-sh 2.1s ease-in-out 1.5s both}
#quad-intro .qi-word{position:absolute;left:51.6%;top:50%;display:flex;gap:0;transform:translateY(-50%);perspective:700px;color:var(--qi-fg);font:700 clamp(22px,5.2vmin,42px)/1 var(--ui-font,Arial,Helvetica,sans-serif);letter-spacing:-.045em;text-transform:lowercase;white-space:nowrap}
#quad-intro .qi-word span{display:inline-block;transform-origin:50% 100%;animation:qi-letter .8s cubic-bezier(.2,.8,.2,1) both}
#quad-intro .qi-word span:nth-child(1){animation-delay:4s}
#quad-intro .qi-word span:nth-child(2){animation-delay:4.1s}
#quad-intro .qi-word span:nth-child(3){animation-delay:4.2s}
#quad-intro .qi-skip{position:absolute;bottom:max(24px,4vmin);font:500 12px/1 system-ui,sans-serif;letter-spacing:.14em;opacity:0;animation:qi-hint .6s ease 1.2s both}
#quad-intro.qi-reduced *{animation:none!important}
#quad-intro.qi-reduced .qi-view{transform:translate(-65.6%,-50%) scale(.28)}
@keyframes qi-rig{
 0%{transform:rotateX(58deg) rotateY(-42deg) rotateZ(8deg) scale(.55)}
 26%{transform:rotateX(16deg) rotateY(-24deg) rotateZ(0deg) scale(1)}
 45%{transform:rotateX(10deg) rotateY(22deg) rotateZ(0deg) scale(1)}
 62%{transform:rotateX(-8deg) rotateY(-16deg) rotateZ(0deg) scale(1)}
 78%{transform:rotateX(6deg) rotateY(10deg) rotateZ(0deg) scale(1)}
 92%,100%{transform:rotateX(0deg) rotateY(0deg) rotateZ(0deg) scale(1)}}
@keyframes qi-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes qi-fly{from{transform:translate3d(110vmax,110vmax,800px)}to{transform:translate3d(0,0,.5px)}}
@keyframes qi-bump{0%,100%{scale:1}40%{scale:1.04}}
@keyframes qi-shake{0%,100%{translate:0 0}25%{translate:-3px 2px}50%{translate:3px -2px}75%{translate:-2px -1px}}
@keyframes qi-logo-shift{to{transform:translate(-65.6%,-50%) scale(.28)}}
@keyframes qi-eye{
 0%{transform:translate(0,0) scale(0)}
 12%{transform:translate(0,0) scale(1.6)}
 22%{transform:translate(0,0) scale(1.2)}
 38%{transform:translate(150px,40px) scale(1.2)}
 54%{transform:translate(-20px,190px) scale(1.2)}
 70%{transform:translate(90px,100px) scale(1.2)}
 86%{transform:translate(0,0) scale(1.2)}
 100%{transform:translate(0,0) scale(1)}}
@keyframes qi-blink{0%,60%,68%,100%{transform:scaleY(1)}64%{transform:scaleY(.1)}}
@keyframes qi-pupil{
 0%,20%{opacity:0;transform:translate(0,0)}
 26%{opacity:1;transform:translate(0,0)}
 38%{opacity:1;transform:translate(26px,0)}
 54%{opacity:1;transform:translate(-10px,28px)}
 70%{opacity:1;transform:translate(14px,14px)}
 84%{opacity:1;transform:translate(0,0)}
 92%,100%{opacity:0;transform:translate(0,0)}}
@keyframes qi-sh{0%,12%{opacity:0}30%,84%{opacity:.55}100%{opacity:0}}
@keyframes qi-letter{from{opacity:0;transform:rotateX(-95deg) translateZ(-20px)}to{opacity:1;transform:none}}
@keyframes qi-hint{to{opacity:.45}}`;

  var VB = 'viewBox="150 150 800 800"';
  var FRAME = '<rect class="qi-frame" x="219.5" y="219.5" width="585" height="585" rx="100" pathLength="1" fill="none" stroke="currentColor" stroke-width="73"/>';
  var TAIL = '<line x1="658" y1="658" x2="892" y2="892" stroke="currentColor" stroke-width="73" stroke-linecap="round"/>';

  function layer(i, inner, style, cls) {
    return '<div class="qi-layer' + (cls ? " " + cls : "") + '" style="--i:' + i + ";" + (style || "") + '"><svg ' + VB + ">" + inner + "</svg></div>";
  }
  function eye(top, fill) {
    return '<g class="qi-eye"><g class="qi-blink"><rect x="336" y="336" width="162" height="162" rx="24" style="fill:' + fill + '"/>' +
      (top ? '<circle class="qi-pupil" cx="417" cy="417" r="30" fill="#141b2c"/>' : "") + "</g></g>";
  }
  function build() {
    var N = 9, M = 4, fr = "", tl = "", ey = "", i, c;
    for (i = 0; i <= N; i++) {
      c = "color:color-mix(in srgb,var(--qi-fg) " + (i === 0 ? 100 : Math.round(62 - i * (50 / N))) + "%,var(--qi-bg))";
      fr += layer(i, FRAME, c);
      tl += layer(i, TAIL, c);
    }
    for (i = 0; i <= M; i++) {
      ey += layer(i, eye(i === 0, "color-mix(in srgb,#e5af2b " + (i === 0 ? 100 : Math.round(80 - i * 12)) + "%,#000)"));
    }
    return '<div class="qi-lockup"><div class="qi-view"><div class="qi-tilt"><div class="qi-rig">' +
      layer(-0.25, '<g transform="translate(16 20)">' + eye(false, "#000") + "</g>", "", "qi-eyeshadow") +
      fr + '<div class="qi-tailgrp">' + tl + '</div><div class="qi-eyegrp">' + ey + "</div></div></div></div>" +
      '<div class="qi-word" aria-hidden="true"><span>u</span><span>a</span><span>d</span></div></div>' +
      '<div class="qi-skip" aria-hidden="true">CLICK TO SKIP</div>';
  }

  function play(opts) {
    opts = opts || {};
    if (document.getElementById("quad-intro")) return;
    var once = opts.once || ds.once || (document.documentElement.dataset.authenticated === "true" ? "daily" : "always");
    try {
      if (once === "session") {
        if (sessionStorage.getItem("quad-intro")) return;
        sessionStorage.setItem("quad-intro", "1");
      } else if (once === "daily") {
        var day = new Date().toLocaleDateString();
        if (localStorage.getItem("quad-intro-day") === day) return;
        localStorage.setItem("quad-intro-day", day);
      }
    } catch (e) {}
    var theme = opts.theme || ds.theme || "dark";
    if (theme === "auto") theme = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!document.getElementById("quad-intro-css")) {
      var s = document.createElement("style");
      s.id = "quad-intro-css";
      s.textContent = CSS;
      (document.head || document.documentElement).appendChild(s);
    }
    var el = document.createElement("div");
    el.id = "quad-intro";
    el.className = "qi-" + theme + (reduced ? " qi-reduced" : "");
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", "Quad");
    el.innerHTML = build();
    document.documentElement.appendChild(el);
    document.documentElement.classList.add("qi-lock");

    var tilt = el.querySelector(".qi-tilt"), done = false, timer;
    function onMove(e) {
      tilt.style.setProperty("--ty", ((e.clientX / innerWidth - 0.5) * 18).toFixed(1) + "deg");
      tilt.style.setProperty("--tx", (-(e.clientY / innerHeight - 0.5) * 14).toFixed(1) + "deg");
    }
    function finish() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      removeEventListener("keydown", onKey);
      removeEventListener("pointermove", onMove);
      el.classList.add("qi-out");
      document.documentElement.classList.remove("qi-lock");
      setTimeout(function () { el.remove(); }, T.fade + 50);
    }
    function onKey(e) { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") finish(); }
    el.addEventListener("click", finish);
    addEventListener("keydown", onKey);
    if (!reduced) addEventListener("pointermove", onMove);
    timer = setTimeout(finish, reduced ? T.reduced : T.total);
  }

  window.QuadIntro = { play: play };
  if (ds.manual === undefined) play();
})();
