// The welcome picture on the dashboard: he blinks, his necklace gleams, the castle flags wave,
// and a tap on the knight, his necklace, the castle or the tree plays a little surprise.
// Everything is drawn over the picture in its own 1590 x 860 coordinates.
(() => {
const pic = document.querySelector(".welcome picture");
if (!pic) return;
const still = matchMedia("(prefers-reduced-motion:reduce)"), phone = matchMedia("(max-width:640px)");
const flag = (x, y, s, d) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="wf-flag" style="--d:${d}s" d="M0-13C12-19 20-7 36-12L30-1 36 9C20 13 12 3 0 9Z" fill="#e8564f" stroke="#9c3436" stroke-width="2.5" stroke-linejoin="round"/></g>`;
pic.insertAdjacentHTML("afterend", `<svg class="wf" aria-hidden="true"><defs>
<filter id="wf-glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="7"/></filter>
<clipPath id="wf-gem"><ellipse cx="522" cy="453" rx="17" ry="20"/></clipPath>
<filter id="wf-soft"><feGaussianBlur stdDeviation="16"/></filter>
<mask id="wf-behind" maskUnits="userSpaceOnUse" x="0" y="-40" width="1590" height="900"><rect y="-40" width="1590" height="900" fill="#fff"/><g fill="#000" filter="url(#wf-soft)"><rect x="475" y="40" width="730" height="320" rx="80"/><ellipse cx="430" cy="320" rx="170" ry="150"/></g></mask></defs>
<g>${flag(1268, 141, .95, 0)}${flag(1186, 225, .7, -.5)}${flag(1347, 211, .7, -.9)}${flag(792, 389, .75, -.3)}</g>
<g clip-path="url(#wf-gem)"><path class="wf-gleam" d="M512 420h16l-22 66h-16z" fill="#fff" opacity=".8"/></g>
<g class="wf-face"><g class="wf-lids" fill="#fbe1d6"><ellipse cx="466" cy="339" rx="14" ry="16"/><ellipse cx="529" cy="323" rx="13" ry="16"/><path class="wf-shut" fill="none" stroke="#3d2526" stroke-width="5" stroke-linecap="round" d="M455 342q11 7 22 0M519 326q10 7 20-1"/></g>
<g class="wf-joy"><path fill="none" stroke="#3d2526" stroke-width="6" stroke-linecap="round" d="M454 344q12-16 24 0M518 328q11-16 22-1"/><g fill="#ff8f8f" opacity=".6"><ellipse cx="437" cy="366" rx="22" ry="13"/><ellipse cx="548" cy="346" rx="16" ry="11"/></g></g></g>
<g class="wf-play"></g></svg>`);
const svg = pic.nextElementSibling, L = svg.querySelector(".wf-play"), face = svg.querySelector(".wf-face");
// The phone picture is the same painting, cropped
const frame = () => svg.setAttribute("viewBox", phone.matches ? "45 -15.5 1500 875" : "0 0 1590 860");
frame(); phone.addEventListener("change", frame);

const R = (a, b) => a + Math.random() * (b - a), G = "url(#wf-glow)";
const mk = (h, p) => { const g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.innerHTML = h; p.append(g); return g; };
const at = (h, x, y) => { const o = mk("", L); o.setAttribute("transform", `translate(${x} ${y})`); return mk(h, o); };
// Adds a piece, plays it once and takes it away
const run = (n, w, k, o) => { n.animate(k, { fill: "both", ...o }).onfinish = () => w.remove(); };
const fly = (h, x, y, k, o) => { const n = at(h, x, y); run(n, n.parentNode, k, o); };
const star = (s, c) => `<path d="M0-22C2-6 6-2 22 0 6 2 2 6 0 22-2 6-6 2-22 0-6-2-2-6 0-22Z" fill="${c}" transform="scale(${s})"/>`;
const sparks = (x, y, n, cols, r, s) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(-.2, .2), d = R(r * .5, r), X = Math.cos(a) * d, Y = Math.sin(a) * d;
  fly(star(R(s * .7, s * 1.3), cols[i % cols.length]), x, y, [{ transform: "translate(0,0) scale(.2)", opacity: 1 }, { transform: `translate(${X}px,${Y}px) scale(1)`, opacity: 1, offset: .6 }, { transform: `translate(${X * 1.1}px,${Y * 1.1 + 20}px) scale(.2) rotate(90deg)`, opacity: 0 }], { duration: R(700, 1100), easing: "cubic-bezier(.2,.8,.3,1)" }); } };
let busy;
const play = {
    // He smiles and blushes, with a few hearts
    knight(){clearTimeout(busy);face.classList.add('happy');busy=setTimeout(()=>face.classList.remove('happy'),2300);if(still.matches)return;
      for(let i=0;i<4;i++)fly('<path d="M0 12C-26-6-14-26 0-12 14-26 26-6 0 12Z" fill="#f0646c" stroke="#fff" stroke-width="3"/>',R(540,620),R(250,320),[{transform:'scale(0)',opacity:1},{transform:`translate(${R(-10,40)}px,-60px) scale(1.2)`,opacity:1,offset:.4},{transform:`translate(${R(-20,60)}px,-150px) scale(.8)`,opacity:0}],{duration:R(1300,1900),delay:i*170,easing:'ease-out'});},
    // The green gem pulses
    gem(){fly(`<circle r="60" fill="#5dffa0" filter="${G}"/>`,522,453,[{opacity:0,transform:'scale(.3)'},{opacity:.85,transform:'scale(1)',offset:.3},{opacity:0,transform:'scale(1.7)'}],{duration:1300});for(let i=0;i<3;i++)fly('<circle r="40" fill="none" stroke="#8dffbd" stroke-width="5"/>',522,453,[{transform:'scale(.3)',opacity:.9},{transform:'scale(4.2)',opacity:0}],{duration:1300,delay:i*220,easing:'ease-out'});sparks(522,453,16,['#c8ffdc','#7df5a8','#fff'],190,.8)},
    // Fireworks over the towers; lower on phones, clear of the search and calendar buttons
    castle(){const C=[['#ff8b8b','#ffd36e','#fff'],['#ffd36e','#fff1b8','#ff9d6e'],['#c79bff','#ffb3dc','#fff'],['#8fd6ff','#d8f1ff','#fff']];(phone.matches?[[1180,270,0],[1400,250,380],[1290,215,760],[1490,280,1050],[1090,330,1400],[1350,300,1750]]:[[1190,110,0],[1400,90,380],[1290,60,760],[1500,130,1050],[1150,60,1400],[1360,120,1750]]).forEach(([x,y,d],n)=>setTimeout(()=>{const col=C[n%4];fly(`<path d="M0 0v26" stroke="${col[0]}" stroke-width="6" stroke-linecap="round"/>`,x,y+140,[{transform:'translateY(60px)',opacity:0},{opacity:1,offset:.2},{transform:'translateY(-140px)',opacity:1}],{duration:480,easing:'ease-out'});setTimeout(()=>{fly(`<circle r="46" fill="${col[0]}" filter="${G}"/>`,x,y,[{opacity:.9,transform:'scale(.2)'},{opacity:0,transform:'scale(2.4)'}],{duration:700});for(let i=0;i<22;i++){const a=i/22*6.283,r=i%2?115:72;fly(`<circle r="${i%2?6:5}" fill="${col[i%3]}" stroke="rgba(90,50,90,.25)" stroke-width="1.5"/>`,x,y,[{transform:'translate(0,0)',opacity:1},{transform:`translate(${Math.cos(a)*r}px,${Math.sin(a)*r}px)`,opacity:1,offset:.55},{transform:`translate(${Math.cos(a)*r*1.08}px,${Math.sin(a)*r+46}px) scale(.3)`,opacity:0}],{duration:1300,easing:'cubic-bezier(.1,.8,.3,1)'})}},470)},d))},
    // Leaves shake loose and a startled little bird flies out, passing behind his head and the title
    tree(){for(let i=0;i<22;i++)fly('<path d="M0-14C14-8 14 10 0 16-14 10-14-8 0-14ZM0 16v8" fill="'+['#e2b84e','#c9a545','#f0cf72'][i%3]+'" stroke="#8a6a2c" stroke-width="2.5"/>',R(20,600),R(20,130),[{transform:'translate(0,0) rotate(0)',opacity:0},{opacity:1,offset:.08},{transform:`translate(${R(20,70)}px,240px) rotate(${R(-160,160)}deg)`,offset:.5},{opacity:1,offset:.85},{transform:`translate(${R(40,190)}px,${R(520,680)}px) rotate(${R(-360,360)}deg)`,opacity:0}],{duration:R(2400,3800),delay:R(0,500),easing:'ease-in-out'});
      const n=at('<g transform="scale(-1.5 1.5)"><ellipse rx="21" ry="17" fill="#8cc4f2" stroke="#47618f" stroke-width="3"/><path d="M-20-4-33-1-20 5Z" fill="#ffb24d" stroke="#8a5a2c" stroke-width="2.5" stroke-linejoin="round"/><path d="M19 2 37-7 33 9Z" fill="#6ba6dd" stroke="#47618f" stroke-width="3" stroke-linejoin="round"/><circle cx="-10" cy="-4" r="3" fill="#26304f"/><ellipse cx="-7" cy="9" rx="10" ry="6" fill="#eaf5ff"/><path class="wf-wing" d="M-4 0Q8-34 18-2Z" fill="#6ba6dd" stroke="#47618f" stroke-width="3" stroke-linejoin="round"/></g>',330,70);const w=mk("",L);w.setAttribute("mask",`url(#wf-behind)`);w.append(n.parentNode);run(n,w,[{transform:'translate(0,0) scale(.4)',opacity:0},{transform:'translate(40px,-14px) scale(1)',opacity:1,offset:.1},{transform:'translate(220px,300px)',offset:.45},{transform:'translate(700px,330px)',offset:.72},{transform:'translate(1330px,-60px)',opacity:1}],{duration:3600,easing:'ease-in-out'})}
};
const areas = [["gem", "M486 453a36 36 0 1 0 72 0a36 36 0 1 0-72 0Z", 700], ["knight", "M290 325a150 130 0 1 0 300 0a150 130 0 1 0-300 0ZM130 250 230 180 345 420H600L660 520 610 770H350V600L200 490Z", 900],
  ["castle", "M1180 130H1460V340L1590 380V520H765V410L1050 370Z", 2600], ["tree", "M0-16H470V175H0Z", 1800]].map(([k, d, wait]) => ({ k, wait, shape: new Path2D(d), next: 0 }));
const ink = document.createElement("canvas").getContext("2d");
// On phones the picture lies behind the page, so taps are read from the page and matched to the spot in the picture
let down;
const onPicture = t => t.closest && !t.closest("a,button,input,nav,.evpop") && !document.querySelector(".side.open,.evpop:not([hidden])") && (t.closest("main") ? t.closest(".welcome") : phone.matches);
addEventListener("pointerdown", e => { down = e.isPrimary && !e.button && onPicture(e.target) ? e : null; });
addEventListener("pointerup", e => {
  if (!down || e.pointerId !== down.pointerId || Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 10) return;
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const hit = areas.find(a => ink.isPointInPath(a.shape, p.x, p.y, "nonzero")), now = performance.now();
  if (!hit || now < hit.next || still.matches && hit.k !== "knight") return;
  hit.next = now + hit.wait; play[hit.k]();
});
})();
