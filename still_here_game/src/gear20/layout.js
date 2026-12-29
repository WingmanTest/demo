export const layout = `<style>

*{box-sizing:border-box;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent} :host{line-height:normal;letter-spacing:normal;text-shadow:none;margin:0;background:#0b0a0e;display:grid;place-items:center;height:100dvh;color:#fdf1e0;font-family:Georgia,'Times New Roman',serif;overflow:hidden}button{appearance:none;color:inherit;font:inherit;border:0;background:transparent;padding:0;cursor:pointer;touch-action:manipulation}button:active{filter:brightness(1.26)} button:focus-visible{outline:2px solid #f3d297}
main{
 --gold:#d3b37a;--bone:#eee5d1;--dim:#bbb7ae;--cut:polygon(3.6% 0,96.4% 0,100% 20%,100% 80%,96.4% 100%,3.6% 100%,0 80%,0 20%);
 position:relative;container-type:size;isolation:isolate;width:min(100vw,55dvh);height:min(100dvh,225vw);overflow:hidden;color:var(--bone);background:#080a0f;box-shadow:0 0 50px #000
}
main:before,main:after{content:'';position:absolute;inset:0;pointer-events:none;z-index:-1}
main:before{background:url(./assets/gear20/bg.webp) center/100% 100%;filter:grayscale(.9) contrast(1.3) brightness(.68)}
main:after{background:
 linear-gradient(180deg,#07090efc 0%,#090c11f7 8%,#090d15ef 14%,#0a0f1a7d 21%,transparent 33%,transparent 55%,#090b11a1 63%,#080a0ffe 69%),
 radial-gradient(ellipse 51% 32% at 50% 39%,#44486530,#11162663 58%,#070911df 105%),
 linear-gradient(135deg,#15233280,#1e213765 43%,#10212e66)}
#coinCount{position:absolute;left:0;right:0;justify-content:center;top:8.6cqh;height:auto;display:flex;align-items:center;font-size:3.6cqw;color:#f0c46a;letter-spacing:.04em;white-space:nowrap;text-shadow:0 1px 3px #000}
header{position:absolute;inset:0 0 auto;height:15.2%;padding:2.75cqh 5cqw 0;z-index:3}
h1{font-size:7.25cqw;font-weight:400;letter-spacing:.125em;padding-left:.125em;text-transform:uppercase;margin:0;text-align:center;line-height:1.1;text-shadow:0 2px 5px black}
#level{position:absolute;left:7.5%;top:2.8cqh;width:8.5cqw;height:8.5cqw;transform:rotate(45deg);background:linear-gradient(140deg,#393139,#151721 51%,#0c0d13);border:1px solid var(--gold);outline:1px solid #8b7148;outline-offset:2px;box-shadow:inset 0 0 1cqw #000,0 0 3cqw #cba6751a;display:grid;place-items:center}
#level span{transform:rotate(-45deg);font-size:4.9cqw;color:#f2ddb1}
#closeGear{position:absolute;right:5cqw;top:2cqh;width:12cqw;height:12cqw;color:#bca780}#closeGear svg{width:6.1cqw}
nav{display:flex;justify-content:space-around;position:absolute;bottom:0;left:5%;right:5%;height:5.85cqh}
nav:before,nav:after{content:'';position:absolute;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,#93826799 22%,#d3b47b99 50%,#93826799 78%,transparent)}
nav:before{top:0;opacity:.48}nav:after{bottom:0}
nav button{position:relative;width:30%;height:100%;font:400 4.25cqw Georgia,serif;letter-spacing:.095em;text-transform:uppercase;color:var(--dim)}
nav .selected{color:#f2d39b;text-shadow:0 0 2.4cqw #eab66966;background:radial-gradient(ellipse at bottom,#ceb06a26,transparent 75%)}
nav .selected:before{content:'';position:absolute;inset:auto 0 0;height:2px;background:linear-gradient(90deg,transparent,#c9a363 20%,#fae7b9,#c9a363 80%,transparent)}
nav .selected:after{content:'';position:absolute;width:1.55cqw;height:1.55cqw;bottom:1px;left:50%;background:#ffe2a6;border:2px solid #372a1a;outline:1px solid #d3b37a;transform:translate(-50%,50%) rotate(45deg);z-index:1}
#stage{position:absolute;top:14.7%;height:51.5%;width:100%;touch-action:none;cursor:grab}
canvas{width:100%;height:100%;display:block;position:absolute;inset:0;touch-action:none}
#shadow{position:absolute;bottom:3.4%;left:22%;width:56%;height:7%;background:radial-gradient(ellipse,#050109ed 0%,#130c20a6 38%,transparent 70%)}
#slots{position:absolute;top:21%;height:39.5%;inset-inline:3%;display:grid;grid-template-columns:19% 19%;justify-content:space-between;align-content:space-between;pointer-events:none}
.slot{pointer-events:auto;display:flex;align-items:center;flex-direction:column;gap:0.5cqh;font:500 3.4cqw Georgia,serif;text-shadow:0 1px 3px #000,0 0 4px #08040b}
.slot span{background:linear-gradient(90deg,transparent,#0c0d12be 17%,#0c0d12be 85%,transparent);padding:.25cqh 3cqw;white-space:nowrap}
.tile{position:relative;display:block;width:15.4cqw;aspect-ratio:1;background:linear-gradient(125deg,#c1b193,#534d46 60%,#c4b398);clip-path:polygon(13% 0,88% 0,100% 12%,100% 89%,88% 100%,12% 100%,0 88%,0 12%);padding:.49cqw}
.icon{display:block;position:absolute;inset:.44cqw;background-color:#100d13;background-image:url(./assets/gear20/icons.webp);background-position:var(--x) var(--y);background-size:300% 300%;background-repeat:no-repeat;clip-path:inherit}.on .icon{inset:.62cqw}
.plate .icon{filter:grayscale(.85) brightness(1.32) hue-rotate(187deg)}
.slot.on,.item.on{filter:drop-shadow(0 0 5px #d7a95499)}
.on .tile{background:linear-gradient(135deg,#a77c41,#ffeabe 30%,#c2944d 63%,#ffedbc);padding:.8cqw}
.empty .icon{filter:grayscale(1) brightness(.54)}
#spinbar{position:absolute;bottom:31.3%;left:0;right:0;display:flex;align-items:center;justify-content:center;gap:1.8cqw;z-index:1}
#spinbar button{color:var(--gold);font-size:5.4cqw;width:11cqw;height:10cqw;display:grid;place-items:center}
#helmOption{display:flex;align-items:center;justify-content:center;gap:1.6cqw;min-height:44px;white-space:nowrap;color:var(--bone);font:3.55cqw Georgia,serif;cursor:pointer;touch-action:manipulation}
#helm{appearance:none;margin:0;display:grid;place-content:center;width:4.6cqw;height:4.6cqw;border:1px solid #b7945e;border-radius:2px;background:#0e0e15;cursor:pointer}
#helm:checked{background:#382b1e;border-color:#e2bd7a}
#helm:checked:after{content:'';width:2.3cqw;height:1.1cqw;border:solid #ffdc93;border-width:0 0 2px 2px;transform:translateY(-.3cqw) rotate(-45deg)}
#helm:focus-visible{outline:2px solid #f3d297;outline-offset:3px}
#spinbar button svg{width:6cqw}#spinbar em{font:italic 3.8cqw Georgia,serif;letter-spacing:.04em;color:#b6b5b8;text-shadow:0 1px 3px black}
footer{position:absolute;bottom:0;height:30.9%;width:100%;text-align:center;padding:1.45cqh 4cqw 1cqh;background:linear-gradient(180deg,#151720cc,#090a10 50%,#07080c)}
footer:before{content:'';position:absolute;top:0;left:4%;width:92%;height:1px;background:linear-gradient(90deg,transparent,#977f57 25%,#d8bd83 50%,#977f57 75%,transparent)}
#options{display:flex;gap:2.4cqw;justify-content:center;margin:.2cqh 0 1.35cqh}
.item{position:relative} .item .tile{width:12.2cqw}.check{position:absolute;right:-.6cqw;bottom:-.8cqw;border-radius:50%;border:1px solid #dbc6a9;background:#17131b;color:#f4dc9f;font:600 3cqw Arial;width:4.7cqw;line-height:4.5cqw}
#tag{font:600 2.65cqw Arial;letter-spacing:.15em;text-transform:uppercase;color:var(--gold)}
h2{font-size:6.1cqw;font-weight:400;letter-spacing:-.02em;margin:.75cqh 0 .8cqh}
#bonus{font:3.8cqw Georgia,serif;color:#cac8c2}#bonus b{color:#b9dcaa}#bonus span{color:#ffb599}
#action{position:absolute;bottom:2.15cqh;left:10%;width:80%;height:6.4cqh;display:grid;place-items:center;isolation:isolate;text-transform:uppercase;letter-spacing:.15em;padding-left:.15em;font:500 4.7cqw Georgia,serif;color:#f9e5bd;text-shadow:0 2px 3px #000;filter:drop-shadow(0 .65cqw 1.1cqw #000)}
#action:before,#action:after{content:'';position:absolute;inset:0;clip-path:var(--cut);z-index:-2;background:linear-gradient(105deg,#745731,#c09d5d 15%,#fae3af 48%,#ab834d 83%,#745731)}
#action:after{inset:1.5px;z-index:-1;background:linear-gradient(90deg,#080a1080,transparent 29%,transparent 71%,#080a1080),linear-gradient(180deg,#454049 0%,#292932 8%,#1a1b23 56%,#121219 93%,#37313a);box-shadow:inset 0 0 0 2px #090b11,inset 0 0 0 3px #96805e66}
#action i{position:absolute;left:9%;width:1.45cqw;aspect-ratio:1;transform:rotate(45deg);outline:1px solid var(--gold);background:#8d7147;box-shadow:inset 0 0 0 1.5px #201e21}#action i:last-child{left:auto;right:9%}
#action:active{filter:brightness(1.42);transform:translateY(1px)}
#action:disabled{opacity:.52}
#other{position:absolute;top:16.5%;bottom:31.5%;left:4%;width:92%;background:linear-gradient(135deg,#0c0f15fa,#14161efa);border:1px solid #bc9e8559;z-index:4;padding:5cqw;text-align:center;overflow:auto;box-shadow:0 4px 12px #0006}
#other h2{font-size:6cqw;margin-bottom:2cqh}.group{display:grid;grid-template-columns:repeat(3,1fr);gap:2cqw} .group button{font-size:3.4cqw;line-height:1.2}.group .tile{margin:0 auto 1cqw;width:19cqw}.stat{display:flex;justify-content:space-between;font-size:4.6cqw;line-height:2.3;border-bottom:1px solid #dac5af4d}
#note{position:absolute;top:86.7%;width:100%;text-align:center;color:#f8e6c7;font-size:3.65cqw;z-index:6;pointer-events:none}
#note span{color:#c0b394;font-style:italic}
main.focus #slots{visibility:hidden}main.focus #stage{background:#130d2011}
[hidden]{display:none!important}
@media(max-aspect-ratio: 4/9){main{height:100dvh}}

:host{height:100%;width:100%;overflow:hidden;touch-action:manipulation}
main{height:min(100%,225vw);width:min(100%,55dvh)}
#other{bottom:3%;background:#0c0f16f7;touch-action:pan-y;overscroll-behavior:contain}
#options{min-height:12.2cqw}
#closeGear{display:grid;place-items:center}
#notice{position:absolute;top:42%;width:58%;left:21%;text-align:center;font-size:4.2cqw;text-shadow:0 1px 6px black}
.line,.links{display:flex;gap:3cqw;align-items:center;justify-content:space-between;padding:2cqw 0;border-bottom:1px solid #b997573b}
.line{text-align:left;font-size:4.2cqw}
.line small{display:block;color:#bdb8ac;font-size:3.45cqw;margin-top:1cqw}
.links button,.line button{border:1px solid #9a804b;background:#1b1b22;padding:2.6cqw;color:#f1daae;font-size:3.9cqw;min-width:18cqw;min-height:10cqw}
.links button{flex:1}.links{margin-bottom:2cqh}
#other h2{margin-top:1cqh}
#other p{font-size:4cqw;color:#c9c1ae}
#note{top:60%;font-size:3.6cqw}
#note span{display:inline-block;background:#0a0c12eb;border:1px solid #8c724a;padding:1cqw 3cqw;color:#f1dcac}
#options{gap:1.5cqw;min-height:0;margin:0 0 1cqh}
.item .tile{width:min(11.5cqw,5.9cqh)}
footer{display:flex;flex-direction:column;align-items:center;padding-bottom:8.65cqh}
footer[hidden]{display:none}
footer>*{flex:none}
#bonus{flex:1 1 auto;min-height:0;overflow-y:auto;touch-action:pan-y;overscroll-behavior:contain;width:100%}
#action:disabled{opacity:.52}
#action{bottom:1.8cqh}
#title{font-size:min(6.1cqw,3.1cqh);white-space:nowrap}
#bonus{font-size:min(3.65cqw,1.8cqh);line-height:1.15}
#other.bag{padding:2cqw 2.1cqw 1cqw;background:linear-gradient(145deg,#1b1e24f2,#090c11fa 48%,#111218);border-color:#695b45}
.bagBar,.detailHead,.bagActions,.filters{display:flex;align-items:center;justify-content:space-between}
.bagBar{padding:.6cqw 1cqw 2cqw;font-size:5.3cqw;letter-spacing:.04em}
.bagBar small,.detailHead small{font:500 3.1cqw system-ui;color:#d3b37a;letter-spacing:.09em;text-transform:uppercase}
.filters{border-block:1px solid #84755d70;margin-bottom:2.5cqw}
.filters button{font:500 3.25cqw system-ui;color:#c3b9af;flex:auto;height:10.4cqw}
.filters [aria-pressed=true]{color:#ffe0a2;background:linear-gradient(transparent,#b484413d);box-shadow:inset 0 -2px #d6b372}
.bagLoad{margin:0 0 2cqw;padding:1.5cqw 2cqw;background:#302519;border-left:2px solid #c7a066;color:#ead2a4;font:500 3.2cqw system-ui}
.bagLoad.over{background:#361c18;border-color:#e28b63;color:#ffd0ad}
.bagGrid .cell.overflow{box-shadow:inset 0 0 0 2px #d56d48,inset 0 0 4cqw #9d412955}
.bagGrid{display:grid;grid-template-columns:repeat(6,1fr);gap:1.1cqw}
.cell{position:relative;aspect-ratio:1;display:grid;place-items:center;min-width:0;background:radial-gradient(ellipse at 50% 85%,#413934,#131217 90%);box-shadow:inset 0 0 0 1px #78644f}
.cell.vacant{background:linear-gradient(135deg,#090b10,#181920);box-shadow:inset 0 0 0 1px #36353b,inset 0 0 2cqw #0007}
.cell.vacant:after{content:'';width:1cqw;height:1cqw;transform:rotate(45deg);background:#2c2a2f}
.cell.quest{background:radial-gradient(#403419,#1d1813);box-shadow:inset 0 0 0 1px #b28d51}
.cell.consumable{background:radial-gradient(#294442,#101519);box-shadow:inset 0 0 0 1px #59736a}
.cell .tile,.cell.on .tile{width:100%;padding:0;clip-path:none;background:none}
.cell .icon,.cell.on .icon{inset:1px}
.cell svg{width:92%;filter:drop-shadow(0 1px 2px black)}
.cell b{position:absolute;right:1cqw;bottom:.3cqw;font:700 3.6cqw system-ui;color:white;text-shadow:0 1px 3px black,0 0 4px black}
.cell.on:after{content:'';position:absolute;inset:-.38cqw;box-shadow:inset 0 0 0 1.7px #ffdb88,inset 0 0 3cqw #feb14661,0 0 2cqw #dfa8516b;pointer-events:none}
.details{margin:3cqw 0 2cqw;text-align:left;padding:3cqw;border-block:1px solid #80684895;background:linear-gradient(100deg,#2b2522a6,#151821);min-height:29cqw}
.details strong{display:block;font:500 5.25cqw Georgia,serif;color:#f6e4c2;margin-top:1.1cqw}
#other .details p{margin:1.3cqw 0 0;font:italic 3.65cqw/1.22 Georgia,serif;color:#d2c9bb}
.details .bonus{margin-top:1.3cqw;color:#9dcfb2;font:500 3.35cqw system-ui}
.bagActions{gap:2.6cqw}
.bagActions button{flex:1;margin-top:2.4cqw;font-size:4.2cqw;min-height:10.6cqw;color:#edd3a0;border:1px solid #796249;background:#100f14}
.bagActions button:last-child{border-color:#bd965c;background:linear-gradient(#56402c,#2f221b);color:#ffedc9}
.bagActions button:disabled{filter:grayscale(1);opacity:.65}
.bag .links{padding:0;gap:2cqw;border:none;margin:0}
.bag .links button{color:#c6bcaf;font-size:3.65cqw;border-color:#514c43;background:#101217}
@media(max-aspect-ratio: 4/9){main{height:100%}}

#other:not(.bag){padding:3.6cqw;background:linear-gradient(145deg,#21232bf7,#0a0c13fa 40%,#13131cf7)}
.stats20{text-align:left;font:4cqw/1.3 Georgia,serif;font-variant-numeric:tabular-nums;color:#efdfc3}
.stats20 header{position:static;height:auto;padding:0}
.stats20 header,.stats20 .meter div{display:flex;align-items:baseline;justify-content:space-between}
.stats20 header strong{font-size:6.8cqw;font-weight:400}
.stats20 header span,.stats20 h3,.stats20 thead th{font:500 2.65cqw/1.45 system-ui,sans-serif;color:#dcbb80;text-transform:uppercase;letter-spacing:.09em}
.stats20 .meter{background:linear-gradient(transparent calc(100% - 1.25cqw),#2a2630 0);margin-top:2.5cqw}
.stats20 .meter b{font-weight:400;color:#ffebc5}
.stats20 .meter i{display:block;height:1.25cqw;margin-top:.9cqw;background:linear-gradient(90deg,#772027,#d46753)}
.stats20 .xp i{background:linear-gradient(90deg,#89623d,#e9c381)}
.stats20 table{width:100%;border-collapse:collapse;margin:5.5cqw 0 2cqw;text-align:right;font-size:3.75cqw}
.stats20 th,.stats20 td{padding:1.85cqw 0;border-bottom:1px solid #b39a632e;font-weight:400}
.stats20 th:first-child{text-align:left}
.stats20 td{color:#c4bbaf}
.stats20 td.added{color:#9bd0b8}
.stats20 td:last-child{color:#ffeac2;font-weight:600}
.stats20 h3{margin:5cqw 0 2cqw;display:flex;align-items:center;gap:3cqw}
.stats20 h3:after{content:'';height:1px;flex:1;background:linear-gradient(90deg,#947240,transparent)}
.stats20 article{margin-bottom:2cqw;border-left:2px solid #b88a52;padding:2cqw 3cqw;background:linear-gradient(90deg,#60413248,#30283218)}
.stats20 article b{font-weight:400;font-size:4.5cqw;color:#fada9e}
.stats20 article span{display:block;font:3cqw/1.5 system-ui,sans-serif;color:#bea487}
.stats20 small{display:block;color:#d1c7ba;font-size:3.6cqw;line-height:1.35;margin-top:.65cqw}
.stats20+.links{border:none;margin:3cqw 0 0}
.compare20{margin:2cqw 0;padding:2cqw 0;border-block:1px solid #85674766;font-size:3.7cqw}
.compare20 small,#bonus small{display:block;margin-bottom:.8cqw;color:#d9be8e;font:3cqw/1.3 system-ui,sans-serif}
.compare20 span,#bonus .difference{display:inline-block;white-space:nowrap;margin-right:2cqw}
.compare20 .gain{color:#abddb4}.compare20 .loss{color:#ffafa0}
/* The six worn slots flank the live model. Totals are calculated from the preview. */
#coinCount{top:6.7cqh;font-size:min(3.45cqw,1.75cqh);letter-spacing:.035em}
main>header{padding-top:1.65cqh;height:14.3cqh}
h1{font-size:min(6.7cqw,3.65cqh);letter-spacing:.17em}
nav{height:5.25cqh}
nav button{font-size:min(4cqw,2.25cqh)}
#totals{position:absolute;inset:14.35% 4% auto;height:5.85cqh;display:grid;grid-template-columns:repeat(4,1fr);align-items:center;background:linear-gradient(90deg,transparent,#10131bd4 18% 82%,transparent);border-bottom:1px solid #a88a5440}
#totals div{display:grid;text-align:center;gap:.15cqh}
#totals div+div{border-left:1px solid #97806259}
#totals small{font:500 min(2.6cqw,1.43cqh) system-ui;letter-spacing:.11em;text-transform:uppercase;color:#c3b8a5}
#totals b{font:400 min(4.65cqw,2.35cqh) Georgia;color:#fff0ce}
#totals .up{color:#99e3b5}#totals .down{color:#ff9b89}
#stage{top:19%;height:45.3%}
#slots{top:22.4%;height:35.4%;inset-inline:4%}
.slot{position:relative;gap:.35cqh}
.slot .tile{width:min(14.25cqw,7.1cqh)}
.slot .count{position:absolute;right:-.15cqw;top:-.45cqh;color:#eddcb6;background:#171d23;border:1px solid #98784c;border-radius:50%;font:600 2.95cqw/1.55 system-ui;min-width:5cqw}
#spinbar{bottom:34.1%;background:linear-gradient(transparent,#070a10a1)}
#spinbar em,#helmOption{font-size:min(3.45cqw,1.8cqh)}
footer{height:34%;padding-top:1.25cqh; background:radial-gradient(ellipse at 50% 0,#27252b,#11141c 40%,#090b11 84%)}
#options{width:100%;overflow-x:auto;justify-content:safe center;gap:2.1cqw;padding:.48cqh 1.5cqw 1cqh;margin:0;touch-action:pan-x;scrollbar-width:thin}
.item{flex:none}
#title{font-size:min(5.65cqw,2.85cqh);margin:.44cqh 0 .45cqh;color:#f4e7d0}
#technique{font:italic min(3.95cqw,1.99cqh) Georgia;color:#e8c98e;margin-bottom:.5cqh}
#tag{font-size:min(2.65cqw,1.4cqh)}
#bonus{line-height:1.35;font-size:min(3.6cqw,1.84cqh)}
#bonus small{margin:0;font-size:min(3.1cqw,1.54cqh)}
#revert{position:absolute;bottom:1.8cqh;left:6%;width:27%;height:6.4cqh;border-block:1px solid #87704d;color:#e1cba6;font-size:4.1cqw}
#revert:not([hidden])+#action{left:36%;width:58%}
#totals[hidden],#slots[hidden],#spinbar[hidden],#stage[hidden],#revert[hidden]{display:none}
#other{top:15.7%;bottom:1.7%}
.bagTools{display:flex;gap:2cqw;margin-bottom:1.6cqw}
.bagTools input,.bagTools select{border:1px solid #6c5b43;background:#0d1016;color:#eaddc8;font:16px Georgia;border-radius:3px;height:max(36px,4.7cqh);padding-inline:2.1cqw;min-width:0}
.bagTools input{width:66%;user-select:text;-webkit-user-select:text;touch-action:manipulation}
.bagTools select{flex:1;font-size:3.6cqw}
.bagTools input::placeholder{color:#aba497;font-size:3.6cqw}
.filters button{height:max(36px,4.65cqh)}
.filters button:last-child{color:#efca80;font-size:4.8cqw}
.bagGrid .cell{min-height:0;aspect-ratio:1;overflow:visible}
.gainBadge,.pin{position:absolute;left:1px;top:0;font:700 3.6cqw/1.15 system-ui;color:#97fac4;text-shadow:0 1px 2px #000,1px 0 1px black}
.pin{left:auto;right:1px;color:#ffd375}
.protect{font:500 3.4cqw system-ui;min-height:9cqw;padding:0 1cqw;color:#cbb892}
.protect[aria-pressed=true]{color:#fcd589}
.weaponName{color:#e6c68e;font-size:3.8cqw;margin-top:1cqw}
.details{padding:1.5cqw 2.5cqw 2.5cqw;margin-top:2.1cqw}
@media(max-height:670px){.bagGrid{max-height:30cqh;overflow:auto;align-content:start;padding:1cqw}.details{margin-top:1.4cqw}#slots{height:36.5%}.slot{font-size:3cqw}}
.tile.cairnbreaker_maul .icon{filter:brightness(1.2) sepia(.32) saturate(1.8)}
.tile.grist_iron_knife .icon{transform:scale(.8);filter:brightness(1.25) hue-rotate(135deg)}
.tile.sporehide_jerkin .icon,.tile.twinbound_grips .icon{filter:hue-rotate(75deg)}
.tile.rimeglass_boots .icon,.tile.ashmane_mantle .icon{filter:hue-rotate(195deg) brightness(1.3)}
#options .item .tile{width:min(10.5cqw,5.6cqh)}
#options{gap:2cqw}
#other .bagTools input{font-size:16px}
</style>
<main>
<header><div id="level"><span></span></div><h1>Inventory</h1><div id="coinCount"></div><button id="closeGear" aria-label="Close inventory"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 4l16 16M20 4L4 20"/></svg></button><nav><button>Bag</button><button class="selected">Gear</button><button>Stats</button></nav></header>
<div id="totals"></div><div id="stage"><div id="shadow"></div></div><div id="notice">Fitting armor…</div><div id="slots"></div>
<div id="spinbar"><label id="helmOption"><input id="helm" type="checkbox">Hide helmet</label><button id="left" aria-label="Turn left">‹</button><em>Drag to rotate</em><button id="right" aria-label="Turn right">›</button><button id="zoom" aria-label="Inspect selected slot"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" fill="none"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M6 10h8M10 6v8"/></svg></button></div>
<section id="other" hidden></section><div id="note" role="status"></div>
<footer><div id="options"></div><div id="tag"></div><h2 id="title"></h2><div id="technique"></div><div id="bonus"></div><button id="revert" hidden>Cancel</button><button id="action" ><i></i><span>Equip</span><i></i></button></footer></main>`;
