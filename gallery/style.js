// Gallery stylesheet: a stage at night. Plum boards, a crimson curtain, footlight gold.
export const CSS = `
:root{--stage:#211832;--stage2:#2b2040;--board:#3a2a24;--curtain:#8e2440;--gold:#f2c14e;--paper:#efe6d6;--dim:#b7a9c4;--line:#3d2f55;--ink:#140c18}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
body{margin:0;background:var(--stage);color:var(--paper);font:17px/1.55 "Atkinson Hyperlegible",system-ui,sans-serif}
a{color:var(--gold)}
a:hover{color:#ffe08a}
:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
[hidden]{display:none!important}
canvas{image-rendering:pixelated;display:block;width:100%;height:auto}
.bar{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 20px;border-bottom:1px solid var(--line);background:var(--stage)}
.brand{font:700 24px "Pixelify Sans",sans-serif;color:var(--gold);text-decoration:none;letter-spacing:.5px}
.bar nav{display:flex;gap:18px}
.bar nav a{color:var(--paper);text-decoration:none}
.bar nav a:hover{color:var(--gold)}
.btn{display:inline-block;font:inherit;font-size:15px;padding:8px 14px;border:2px solid var(--line);background:var(--stage2);color:var(--paper);text-decoration:none;cursor:pointer;border-radius:2px}
.btn:hover{border-color:var(--gold);color:var(--paper)}
.btn.primary{background:var(--gold);border-color:var(--gold);color:var(--ink);font-weight:700}
.btn.primary:hover{background:#ffe08a}
.btn.small{font-size:14px;padding:4px 10px}
select,input[type=search]{font:inherit;font-size:15px;background:var(--stage2);color:var(--paper);border:2px solid var(--line);padding:6px 10px;border-radius:2px}
/* hero: the curtain call */
.hero{position:relative;border-bottom:6px solid var(--board);background:linear-gradient(var(--curtain),var(--curtain)) top/100% 14px no-repeat,var(--ink)}
.hero::before,.hero::after{content:"";position:absolute;top:0;bottom:0;width:6%;background:repeating-linear-gradient(90deg,#6e1830 0 10px,var(--curtain) 10px 22px);z-index:1;pointer-events:none}
.hero::before{left:0}.hero::after{right:0}
.hero canvas{max-width:1400px;margin:0 auto}
.hero-copy{max-width:760px;margin:0 auto;padding:22px 20px 34px;text-align:center}
.hero h1{font:700 clamp(44px,8vw,84px)/1 "Pixelify Sans",sans-serif;color:var(--gold);margin:8px 0 10px;text-shadow:4px 4px 0 var(--ink)}
.lede{font-size:20px;margin:0 auto 18px;max-width:34em}
.install code{display:inline-block;max-width:100%;overflow-x:auto;white-space:nowrap;background:var(--stage2);border:2px solid var(--line);padding:8px 12px;font-size:14px}
.hero-links{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin:18px 0 10px}
.pals{display:flex;gap:6px;justify-content:center}
.pals button,.group button,.tabs button,.cats button{font:inherit;font-size:14px;padding:4px 10px;border:2px solid var(--line);background:var(--stage2);color:var(--paper);cursor:pointer;border-radius:2px}
/* grid */
.pieces{max-width:1320px;margin:0 auto;padding:28px 20px}
.filters{position:sticky;top:0;z-index:5;background:var(--stage);padding:10px 0 12px;border-bottom:1px solid var(--line);margin-bottom:18px}
.cats{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.cats span{opacity:.7;margin-left:2px}
.cats button[aria-pressed=true] span{opacity:1}
.tools{display:flex;flex-wrap:wrap;gap:12px;align-items:center}
.tools .search{flex:1 1 260px}.tools .search input{width:100%}
.grid{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}
.tile{background:var(--stage2);border:2px solid var(--line);display:flex;flex-direction:column}
.tile:hover{border-color:#5a4878}
.thumb{display:block;background:var(--ink);aspect-ratio:3/2;overflow:hidden}
.thumb canvas{width:100%!important;height:100%;aspect-ratio:auto!important;object-fit:contain}
.meta{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:10px 12px 4px}
.meta a{color:var(--paper);text-decoration:none;font:500 18px "Pixelify Sans",sans-serif}
.meta span{color:var(--dim);font-size:14px;text-align:right}
.acts{display:flex;gap:6px;padding:6px 12px 12px}
.cast{max-width:1000px;margin:0 auto;padding:10px 20px 40px}
.cast h2,.piece h2{font:500 26px "Pixelify Sans",sans-serif;color:var(--gold);margin:28px 0 8px}
.cast-list{columns:2 320px;padding-left:18px;color:var(--dim)}
.cast-list b{color:var(--paper)}
.foot{border-top:1px solid var(--line);padding:20px;color:var(--dim);font-size:14px;text-align:center}
/* piece page */
.piece{max-width:1100px;margin:0 auto;padding:16px 20px 40px}
.crumbs{display:flex;flex-wrap:wrap;gap:6px;color:var(--dim);font-size:15px}
.pn{margin-left:auto;display:flex;gap:14px}
.piece-head h1{font:700 clamp(34px,5vw,52px)/1.05 "Pixelify Sans",sans-serif;color:var(--gold);margin:14px 0 6px}
.piece-head p{max-width:46em;margin:0 0 14px;color:var(--paper)}
.stage-wrap{border:6px solid var(--board);background:var(--ink)}
.stage-wrap canvas{max-height:72vh;object-fit:contain}
.stage[data-bg=none]{background:repeating-conic-gradient(#2b2040 0 25%,#241a36 0 50%) 0 0/16px 16px}
.controls{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)}
.controls label{display:flex;gap:6px;align-items:center;font-size:15px}
.group{display:inline-flex;gap:4px}
.avatars{display:flex;flex-wrap:wrap;gap:8px}
.avatar{display:flex;flex-direction:column;align-items:center;gap:2px;width:78px;padding:6px 4px;background:var(--stage2);border:2px solid var(--line);color:var(--paper);font:inherit;font-size:13px;cursor:pointer;border-radius:2px}
.avatar canvas{width:auto;height:64px}
.code{margin-top:18px}
.tabs{display:flex;gap:4px;flex-wrap:wrap}
.code pre{margin:8px 0;background:var(--ink);border:2px solid var(--line);padding:14px;white-space:pre-wrap;word-break:break-word;font-size:14px;color:#e8dcc4}
.code-acts{display:flex;gap:8px;flex-wrap:wrap}
.minis{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px}
.mini a{display:block;background:var(--stage2);border:2px solid var(--line);color:var(--paper);text-decoration:none}
.mini a:hover{border-color:var(--gold)}
.mini span{display:block;padding:6px 10px;font:500 16px "Pixelify Sans",sans-serif}
body button[aria-pressed=true],body button[aria-selected=true]{background:var(--gold);color:var(--ink);border-color:var(--gold)}
body .avatar[aria-pressed=true]{background:#3a2c18;color:var(--gold)}
@media (max-width:640px){.hero::before,.hero::after{display:none}.bar nav{gap:12px;font-size:15px}.meta{flex-direction:column}.meta span{text-align:left}}
`
