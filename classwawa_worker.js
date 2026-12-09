/* 2026-10-30 IndexNow 중지 — 재개는 사용자 지시가 있을 때만(날짜로 자동 재개하지 않는다).
   이 모듈의 IndexNow 요청(api.indexnow.org·bing·yandex·seznam)은 직접 나가지 않고 allcarestudy 관문(/api/indexnow-gate)으로만 간다.
   관문이 사이트별 재개 여부·하루 200건·바뀐 페이지만을 정한다(재개 목록이 비어 있으면 전부 503). 네이버는 관문에도 보내지 않는다. */
const INDEXNOW_GATE = "https://allcarestudy.com/api/indexnow-gate";
const INDEXNOW_HOST_RE = /^https:\/\/(api\.indexnow\.org|(www\.)?bing\.com|yandex\.com|search\.seznam\.cz)\/indexnow/;
const INDEXNOW_NAVER_RE = /^https:\/\/searchadvisor\.naver\.com\/indexnow/;
let indexnowLast = null;   /* 폴백 체인이 같은 배치를 엔드포인트마다 다시 보내므로 직전 배치의 관문 응답을 다시 쓴다 */
const fetch = async (input, init) => {
  const u = typeof input === "string" ? input : (input && input.url) || "";
  if (INDEXNOW_NAVER_RE.test(u)) return new Response("naver IndexNow off", { status: 503 });
  if (!INDEXNOW_HOST_RE.test(u)) return globalThis.fetch(input, init);
  const body = init && typeof init.body === "string" ? init.body : "";
  if (indexnowLast && indexnowLast.body === body) return new Response(indexnowLast.text, { status: indexnowLast.status });
  let status = 503, text = "IndexNow paused";
  try {
    const r = await globalThis.fetch(INDEXNOW_GATE, { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, body });
    status = r.status; text = await r.text();
  } catch (e) {}
  indexnowLast = { body, status, text };
  return new Response(text, { status });
};

/* /img/<파일> — 자기 저장소 image/ 사진 자체 서빙(2026-10-16): jsDelivr 간헐 503 대비. 허용 목록 → Cache API(IMG_VER) → GitHub raw → jsDelivr 폴백 → 1년 immutable */
const IMG_ORIGIN="https://classwawa.com";
const IMG_VER="1";
const IMG_OK=/^([A-Za-z0-9._-]+\/)?[A-Za-z0-9._-]+\.(jpe?g|png|webp|gif|svg)$/;
async function imgProxy(request,ctx,p){
  if(!IMG_OK.test(p)) return new Response("not found",{status:404});
  let repo="classwawa", rest=p;
  if(p.indexOf("semo/")===0){ repo="semoacademy"; rest=p.slice(5); }
  const ext=p.split(".").pop().toLowerCase(); const ct=ext==="png"?"image/png":ext==="webp"?"image/webp":ext==="gif"?"image/gif":ext==="svg"?"image/svg+xml":"image/jpeg";
  const key=new Request(IMG_ORIGIN+"/img/"+p+"?v="+IMG_VER,{method:"GET"}); const cache=(typeof caches!=="undefined"&&caches.default)?caches.default:null;
  if(cache){ try{ const hit=await cache.match(key); if(hit) return hit; }catch(e){} }
  const srcs=["https://raw.githubusercontent.com/dandylsk80/"+repo+"/main/image/"+rest,"https://cdn.jsdelivr.net/gh/dandylsk80/"+repo+"@main/image/"+rest];
  for(let i=0;i<srcs.length;i++){ try{ const r=await fetch(srcs[i]); if(r.ok){ const body=await r.arrayBuffer(); const res=new Response(body,{headers:{"content-type":ct,"cache-control":"public, max-age=31536000, immutable","x-img-src":i?"jsd":"raw"}}); if(cache&&ctx&&ctx.waitUntil) ctx.waitUntil(cache.put(key,res.clone())); return res; } }catch(e){} }
  return new Response("image unavailable",{status:502});
}
/* ---------- 파비콘 (18개 공통 규격: ico 16·32·48 / favicon-32.png / apple-touch-icon 180) ----------
   ~/sites/powerlandschool/tools/gen.mjs 로 생성. 경로마다 제 형식의 바이트를 돌려준다. */
const ICON_ICO  = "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";
const ICON_P32  = "iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAADsOAAA7DgHMtqGDAAADqklEQVRYw8WXyU8UQRTG66wmgsw4w6zMQs++0YjSAy4HjRqNJG4XDTGKEXEF4xqEqImejDG4AK6EuPwLKiKLGy7xpo7e3C4IChdlwM+qGW1pu2YkUWcqeelOV3X9vup69TofIeOaVqudMjXPsGuqxngvV2sYyNWaMG06CzPydBbk6S3Q6K3Q5BdAy8Jgw3QWRjt0Rgd0Jgf0Jif0ZifyLYU0BBisAvKtwoCxQLhrsLrqdLrgZMJrORr9bAr/kKMxIlfL4t/AKRTGAhZumGweGG2e92abp1wFz9Hkf/3fcBZmuxcmu+8LvZaN/+wfMgU3O3ywJML/Thek28H2PONwpx9WFoK/liQTLgvwwgAKnIFeQrN9MCvwwiCLjyRrcCEImxD6RrIIh80VApko3O4KYKY0D+6AmBIeKCqFNGcBXH5xQnC7KwzyJ/iayio87HuMsbEx/GwvXsawe9/BxCotDi/2HmhELPZa7mdj+x49QeWG6rRwuztCBaSBN7deQLrW3d2L7p67ace0XricEu7wUAGp4PUNRxQT3X/Qh0ttV3DjZgfi8VEVKB6P48at22hrv4aHdPXjW8Pho1y4w1NEBXDgAu0cGh5OvDwyMoLK9ZsUez5/0TIMDAzKAHY/f3GFYs+rqrcnRLE2NDSMYHFUBXd6qQBewlVv2SlPfrLpLDfhbnZ0ymPYynkJd6blvDxmW+0eFdzpFakAzlE7fqJJfnHJslXco9bZ1SOP6bzTw8325avX/lrIqWYVvNBXDMI75woBFau451whgN7zsl0tQAlPCuAUmeqtv7ag6XQLt8j8vgW8o9Zy7tK4Ldirggv+GSC8CufyiTRxhuTsXr+xRgFfuHQFBgc/yZOz+0VLVyrgm7fWyUn4mc4VLilXwZMCUpTX+kblMWSFpa39KjpudyE+yjmG9Bnra79yHU+ePlP0NR4+xoW7AiUg6Wp7c+vFtEWmixah7t576QvR+csp4a7ATCrgDz+Wtes2qkrx8xcx7NnfAIc7TBMrjP31h/Ay9kruHx1NluJ1VTVp4e4gFTDRv5rbX4yyeQsRFKWUtT1SMgdzFyyBvyjKTbjf4e7QLCbg73+pvAo3EbgnVAqSTbgnXPqNJE1DVuDwhqR+whxLVuBhiV17CLNL2YB7IxJ8RdEdhHm1hF3KMNwbib4RRXFSwh0xr8bsUsZWHpG++MLlksIfMq/G7FIGVv7WJ5ZFuQ6ZeTVml5hjoQL6/2W2eyJSLxWwU/7sP9p3Q1HnwbKvbH4AAAAASUVORK5CYII=";
const ICON_P48  = "iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAAACXBIWXMAAFxGAABcRgEUlENBAAAF5ElEQVRogdWaa1MTZxTH9xNggIiyG3JP9pKETRAlF4tYwalFq6LUFq1TbattQcHai6+d1vFSUWv7AWp1vNQLDnfsOFPF2utIiO10RkJEBXxjQEATuczpPLtg2W6yu3E6DHtmzkyG7PPk99+cPec8nGBYEsvIIHQabXa1Rku0abRERKPFY+lzdZCepYOMrBze5+khE/l85AbQIs82cj4XOW7iPAs3QxbB+zydZdKtMD9nym2QrUdun/IYrrdHcIO9jTCS1YTVqsOUWlqaLiMtEz+q0WY/02gJ0MwlIJ3zmYHHDchJwI0kEEaKc9xIxXUm+ohe70qXhE9Pn+dMy8S7NVocZgs8YaJAZ6I5J0x0OMdCO5LDa/HHsxVeZ2Ygx8yAzsIMikRMhk33bIfPsTg415uZLkE4zcnEj6kG3uIAvdUJeqvj8PRs80xd8E7QW1xxnY0lsDlaYpfa4A1WFxhsLtDbnDsxjZa4okZ4A++t6Bu4q0Z4oy0XjPbcMDaTFfZ/hgejnY1hKoYHE8kCpmZ4ExKgZngT6Z4U8ILwRpsTAkXL4ZWVZbDIX8SByMEb7S7wFZZA6epyKCopBRuT98LwZgoJSBEe3eX3K2vgx2vtMDo2BtNtZOQJ1De2wJr1FSL4dRvegoamFhh58kSwZmxsDK63/wRV1R/zuT0FeDPlASwVeHSXg50hUGINjS1AOhcA5VoITc1titYEO2/DS0tXKIbnBSiEL1nxGkSjA5CKdYUjEA5HUlrzKDoAr64uVwRvoTkB8vAujxf6+h8m/MDBwUG423MPYrGYYsinT2PQc+8+PH48lPD9/v6HkO9fKgtvofMAU/LAnv3+ouhD2m/chJWry7k4Rw+sweqAre9VQrg7+R3vCnfD1m1VHBB6YA02F6x9fRP8/MtvomvPna+ThecFyMB7F78MExMT/9n8EuhMVMJsg2K+M3RbBNQRDAHNFiTMNmaKhYt19YLrx8cnYElxqSS8lVnAC5BKlXu/OCDY+N79B9zdlkqVO3d9JhKwo+YTyVRJuRZCb2+fYM2+A7WS8JwAuSLV3HpFsOn+Q7WyRepQ7VciAehvcnn+y6NfC9a0/XBVEt7qQAJkKmxHsFOwacXmd2Qr7HenzooEnDh5RrZIbdlWKQo7KXibI58XINUe3OoICjbduPld2fbgxKkzIgHfnjwtW6S2bq8SrLkVDEnCcwLkehtxCB2R7W0OHzmeIISOy1bY2mPfCNa0XrkqCW9zLgRMrjHb+/l+wab3H/SCicyVbMyqd+8RCdj50R5JeJotgL7+fsGafQdrJeHtUwKkukrv4mUwPj4u2PjCpcvcA5kI3uHxQuj2XyIBnaE/wZnnSwhvZRbA5fomcRotWSUJzwlQ0hKfOy8uZKj4rF2/kf9nk5kBM8nCtg+rIXK3B5JZJNID2ytrOAgEbqbcUF6xBX79/Q/Rtecu1MnC212LpgRI9/Pu/IDo652yoaEhri2Ix+Og1GKxOLdmaGg44fu9ff1QsLhEFp7kBSg7jKCe/1E0CqnYna5urn1IxaLRAVhV9qYieNJVAFgqJylfYTHc6hDWhWRW39gMjNsLTo8PGptbFa3pCIb+jXsF8GTucwHKj4Eo5j/YsRuuXb/BHUam2/DwMNQ3NMO6DZtF2aa84m1oaGqFkZERwZrR0VG43n4Tqmo+5WBTgad4AS9+hrU58qCouBRWlb0BviXLwUJ5ZA8jdmc+FC4rhTXlm6B4xRpweHyyqTIZPMV6AZvJA7hcY2ZNEX5SgHrhadbHC1ArPO3mBcTUCk+zvhiGG8huVcK7/eh1F8aPMtUHzyABbn8Lxs1hVQjPeJAHqjA0RJ6cw6oL3u2PkR4/zs3J0BBZVfCeAPKDz6eUaGTJDZFVAu9wB+6w7BKNYFaMhsf8EHl2wzMe/4DDU0gnnNbjJsqeY2H+nrXw7kAXzQYS/9RgejihITKaw84eeH+c8fgPicJGytAQGc1h0SgTTQPRQG0mKyzt9oVRnmc8/h0s6yWScf4D7WV+72h0MTgAAAAASUVORK5CYII=";
const ICON_P180 = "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";
function iconBin(b64){ const s=atob(b64), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return u; }
function iconResp(b64, ct){ return new Response(iconBin(b64), {headers:{"content-type":ct,"cache-control":"public, max-age=604800"}}); }
/* 단어들을 "과/와" 로 이을 때 앞 단어 받침에 맞춘다 */
function joinKo(arr){ return arr.reduce(function(acc,x){ return acc ? acc+josaFor(acc,"\uacfc")+" "+x : x; }, ""); }

function reEsc(x){ return x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"); }
/* 이름 뒤 조사를 받침에 맞게 고른다 (danmalgi 검증본을 13개 공통으로 사용) */
function josaFor(word,j){
  const ch=String(word).charCodeAt(String(word).length-1)-0xAC00;
  const hasJ=(ch>=0&&ch<=11171)?((ch%28)!==0):false;
  const isRieul=(ch>=0&&ch<=11171)?((ch%28)===8):false;
  switch(j){
    case "\uc740": case "\ub294": return hasJ?"\uc740":"\ub294";
    case "\uc774": case "\uac00": return hasJ?"\uc774":"\uac00";
    case "\uc744": case "\ub97c": return hasJ?"\uc744":"\ub97c";
    case "\uc640": case "\uacfc": return hasJ?"\uacfc":"\uc640";
    case "\uc73c\ub85c": case "\ub85c": return (!hasJ||isRieul)?"\ub85c":"\uc73c\ub85c";
    case "\uc774\ub098": case "\ub098": return hasJ?"\uc774\ub098":"\ub098";
    case "\uc774\ub77c": case "\ub77c": return hasJ?"\uc774\ub77c":"\ub77c";
    case "\uc774\uba70": case "\uba70": return hasJ?"\uc774\uba70":"\uba70";
    default: return j;
  }
}
/* 주어진 단어들 뒤에 붙은 조사만 골라 교정한다 (동사 어미는 건드리지 않음) */
function fixJosa(s,names){
  for(const nm of names){
    if(!nm) continue;
    s=s.replace(new RegExp(reEsc(String(nm))+"(\uc73c\ub85c|\uc774\ub098|\uc774\ub77c|\uc774\uba70|[\uc740\ub294\uc774\uac00\uc744\ub97c\uc640\uacfc\ub85c\ub098\ub77c\uba70])(?=[\\s.,!?)\u00b7\u2019\u201d]|$)","g"),
      function(m,j){ return nm+josaFor(nm,j); });
  }
  return s;
}

/* ===== 한국어 조사 자동 판별 (받침 유무) — 13개 사이트 공통 =====
   J("강남동","은","는") -> "강남동은"   J("제주시","은","는") -> "제주시는"
   J(x,"으로","로") 은 ㄹ 받침도 처리한다. 한글이 아니면 받침 없음으로 본다. */
function hasJong(w){ if(w==null) return false; w=String(w).trim(); if(!w) return false;
  const c=w.charCodeAt(w.length-1); return (c>=0xAC00&&c<=0xD7A3) ? (c-0xAC00)%28!==0 : false; }
function J(w,a,b){ w=String(w==null?"":w);
  const c=w.charCodeAt(w.length-1)-0xAC00, j=(c<0||c>11171)?-1:c%28;
  if(a==="\uc73c\ub85c"||b==="\ub85c") return w+((j<=0||j===8)?"\ub85c":"\uc73c\ub85c");
  return w+(j>0?a:b); }

/* ===== 방문 상세 메타: 기기 / 유입경로 / 검색 키워드 ===== */
function tkDevice(ua){
  ua = ua || "";
  if(/ipad|tablet|playbook|silk|kindle|android(?!.*mobile)/i.test(ua)) return "tablet";
  if(/mobile|iphone|ipod|android|blackberry|iemobile|opera mini|webos/i.test(ua)) return "mobile";
  return "pc";
}
/* ===== 생성형 AI 유입 판별 =====
   ref(리퍼러 호스트) 또는 utm_source/ref 쿼리값에 AI 서비스가 있으면
   source 를 'ai' 로, 세부 서비스명은 keyword 자리에 넣는다. */
const AI_SRC = [
  ["chatgpt", "ChatGPT"], ["openai", "ChatGPT"],
  ["perplexity", "Perplexity"], ["gemini", "Gemini"],
  ["claude.ai", "Claude"], ["claude", "Claude"],
  ["copilot", "Copilot"]
];
function aiName(v){
  if(!v) return "";
  v = String(v).toLowerCase();
  for(var i=0;i<AI_SRC.length;i++){ if(v.indexOf(AI_SRC[i][0]) >= 0) return AI_SRC[i][1]; }
  return "";
}
/* qs 는 랜딩 URL 의 쿼리스트링(location.search). 비콘이 함께 보낸다. */
function tkAi(ref, qs){
  if(qs){
    try{
      var p = new URLSearchParams(String(qs));
      var n = aiName(p.get("utm_source") || "") || aiName(p.get("ref") || "");
      if(n) return n;
    }catch(e){}
  }
  if(ref){
    try{ return aiName(new URL(ref).hostname); }catch(e){}
  }
  return "";
}
function tkSource(ref, selfHost, qs){
  if(tkAi(ref, qs)) return "ai";
  if(!ref) return "direct";
  var h = "";
  try{ h = new URL(ref).hostname.toLowerCase(); }catch(e){ return "etc"; }
  if(!h) return "etc";
  if(selfHost && (h === selfHost || h === "www." + selfHost)) return "direct"; /* 사이트 내부 이동 */
  if(h.indexOf("naver") >= 0) return "naver";
  if(h.indexOf("google") >= 0) return "google";
  if(h.indexOf("daum") >= 0 || h.indexOf("kakao") >= 0) return "daum";
  return "etc";
}
function tkKeyword(ref, qs){
  var __ai = tkAi(ref, qs);
  if(__ai) return __ai;
  if(!ref) return "";
  try{
    var p = new URL(ref).searchParams;
    var keys = ["query","q","keyword","wd","search_query","text"];
    for(var i=0;i<keys.length;i++){ var v = p.get(keys[i]); if(v) return v.trim().slice(0,100); }
  }catch(e){}
  return "";
}
/* INSERT 의 ua/device/source/keyword 4개 값을 순서대로 반환 */
/* ── 클라우드·데이터센터 IP 판별 (집계 제외용) ──────────────
   실측 로그에서 확인된 사업자 대역만 넣는다. 1옥텟 전체(예: 43/8)를 막으면
   한국 ISP 대역까지 걸리므로, 사업자가 실제로 보유한 구간으로 좁혔다.
   사이트 접속을 막는 것이 아니라 방문 집계에서만 빼는 용도다.
   IPv6 는 판정하지 않는다(관측된 IPv6 는 전부 국내 이동통신이었다). */
const CLOUD_CIDRS = [
  ["43.128.0.0",10],["82.156.0.0",14],["119.28.0.0",15],["120.53.0.0",16],
  ["129.28.0.0",16],["150.109.0.0",16],["162.14.0.0",16],["170.106.0.0",16],
  ["175.24.0.0",14],["182.254.0.0",16],["49.51.0.0",16],["106.52.0.0",14],
  ["111.230.0.0",15],
  ["116.179.32.0",20],["180.76.0.0",16],
  ["121.36.0.0",14],["119.3.0.0",16],["122.112.0.0",16],["139.9.0.0",16],["116.63.0.0",16],
  ["47.74.0.0",15],["47.88.0.0",14],["47.235.0.0",16],["8.208.0.0",13],
  /* OVH — 51/8·57/8 전체가 OVH 가 아니므로 보유 구간만 */
  ["51.68.0.0",14],["51.75.0.0",16],["51.77.0.0",16],["51.79.0.0",16],
  ["51.83.0.0",16],["51.89.0.0",16],["51.91.0.0",16],["51.161.0.0",16],
  ["51.178.0.0",16],["51.195.0.0",16],["51.222.0.0",16],["57.128.0.0",10],
  /* Google Cloud — 104/8 은 ARIN 대역 전체라 GCP 구간만 */
  ["34.64.0.0",10],["35.184.0.0",13],["35.192.0.0",14],
  ["104.154.0.0",15],["104.196.0.0",14],["104.199.0.0",16]
];
function ip2int(ip){
  const p = String(ip || "").split(".");
  if (p.length !== 4) return -1;
  let n = 0;
  for (let i = 0; i < 4; i++) {
    if (p[i] === "" || !/^[0-9]{1,3}$/.test(p[i])) return -1;
    const v = Number(p[i]);
    if (v > 255) return -1;
    n = n * 256 + v;
  }
  return n;
}
const CLOUD_RANGES = CLOUD_CIDRS.map(function(c){
  const base = ip2int(c[0]);
  const size = Math.pow(2, 32 - c[1]);
  return [base, base + size - 1];
});
function isCloudIp(ip){
  const n = ip2int(ip);
  if (n < 0) return false;
  for (let i = 0; i < CLOUD_RANGES.length; i++)
    if (n >= CLOUD_RANGES[i][0] && n <= CLOUD_RANGES[i][1]) return true;
  return false;
}
/* ── 데이터센터 ASN · 국가 판정 (view 집계 제외용) ──────────
   Cloudflare 가 채워주는 request.cf 로 판정한다. 기존 IP 목록(isCloudIp)은
   그대로 두고 그 위에 얹는다.
   request.cf 는 로컬 실행·테스트에서 undefined 이므로 "모르면 기록한다"를
   기본값으로 둔다(모를 때 제외하면 집계가 통째로 비어버린다).
   view 에만 적용하고 tel/sms/contact 는 어떤 경우에도 기록한다. */
const DC_ORG_RE = /amazon|aws\b|google|microsoft|azure|oracle|tencent|alibaba|aliyun|baidu|huawei|bytedance|volcengine|ucloud|kingsoft|digitalocean|linode|vultr|choopa|\bovh\b|hetzner|contabo|scaleway|leaseweb|m247|datacamp|zenlayer|hostwinds|ionos|colo|data\s?cent|hosting|cloud|\bvps\b|\bidc\b|dedicated server/i;
const DC_ASNS = [16509,14618,16550,8987,      /* Amazon */
  15169,396982,19527,                          /* Google */
  8075,8068,8069,                              /* Microsoft */
  31898,                                       /* Oracle */
  45090,132203,                                /* Tencent */
  45102,37963,45103,                           /* Alibaba */
  55990,136907,                                /* Huawei */
  55967,38365,                                 /* Baidu */
  14061,63949,20473,16276,24940,51167,12876,   /* DO·Linode·Vultr·OVH·Hetzner·Contabo·Scaleway */
  60068,9009,135377,49981,29802,               /* Datacamp·M247·UCloud·WorldStream·HIVELOCITY */
  200651,206092,62240,                         /* Flokinet·Ponynet·Clouvider */
  35916,53667,25820];                          /* MULTA·FranTech·IT7 */
function skipViewCf(request, ip){
  if (isCloudIp(ip)) return true;                 /* 기존 IP 목록 (유지) */
  const cf = request && request.cf;
  if (!cf) return false;                          /* 판정 불가 → 기록한다 */
  const org = String(cf.asOrganization || "");
  if (org && DC_ORG_RE.test(org)) return true;
  const asn = Number(cf.asn || 0);
  if (asn && DC_ASNS.indexOf(asn) >= 0) return true;
  const cc = String(cf.country || "");
  if (cc && cc !== "KR") return true;             /* 국내가 아니면 방문 집계 제외 */
  return false;
}
function tkMeta(ua, ref, selfHost, qs){
  return [ (ua||"").slice(0,250), tkDevice(ua), tkSource(ref, selfHost, qs), tkKeyword(ref, qs) ];
}

/* IndexNow 폴백: api.indexnow.org / www.bing.com 은 Cloudflare Workers 의 공용
   아웃바운드 IP 에 429(TooManyRequests)를 반환하는 경우가 많다. IndexNow 는 참여
   엔드포인트 한 곳만 성공하면 나머지 엔진으로 전파되므로 순차 폴백한다. */
const INDEXNOW_FALLBACK_EPS = ["https://api.indexnow.org/indexnow","https://yandex.com/indexnow","https://search.seznam.cz/indexnow"];
/* 네이버는 IndexNow 참여 엔드포인트지만 위 폴백 체인에 넣으면 안 된다 — 체인은 한 곳이
   200 을 주는 순간 멈추므로 yandex 가 먼저 성공하면 네이버로는 영영 안 간다.
   같은 본문을 체인 밖에서 따로 보내고 status 를 따로 남긴다.
   루트 URL 하나만 담긴 배치는 422 "Invalid urls" 지만 하위 경로가 섞이면 200 이다(2026-09-21 실측). */
const INDEXNOW_NAVER_EP = "https://searchadvisor.naver.com/indexnow";
async function indexnowNaver(body){
  /* 2026-10-30 네이버 IndexNow 중단(네이버 유입 급감 대응). 보내지 않고 "off" 를 남긴다.
     새 정보성 글만 allcarestudy 크론(publishDuePosts)이 하루 10건까지 네이버에 보낸다. */
  return "off";
}

async function indexnowFetch(opt){
  const naverP=indexnowNaver(opt&&opt.body);
  const r=await indexnowFetchChain(opt);
  try{ r.naver=await naverP; }catch(e){}
  return r;
}
async function indexnowFetchChain(opt){
  let last=null;
  for(const ep of INDEXNOW_FALLBACK_EPS){
    try{
      const r=await fetch(ep,opt);
      if(r.status>=200&&r.status<300) return r;
      last=r;
    }catch(e){}
  }
  return last||{status:0};
}

const CENTERS = [{"id":1,"dong":"덕풍동","sgg":"하남시","name":"하남풍산점와와학습코칭학원","office":"경기도광주하남교육지원청 제 하남314호","addr":"경기 하남시 덕풍동로 119  하남프라자 501호","e":["나룰초","하남풍산초"],"m":["덕풍중","신평중","동부중"],"h":["풍산고","남한고","신장고","감일고","미사고","애니고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"하남풍산점","dslug":"deokpung-dong","sido":"경기도","alias":"","areatype":"동"},{"id":2,"dong":"사동","sgg":"경산시","name":"사동점와와학습코칭학원","office":"경상북도경산교육지원청 제1276호","addr":"경북 경산시 백자로10길 1  402호","e":["사동초","삼성현초","평산초","동부초"],"m":["사동중","문명중","삼성현중","경산중","경산여중","장산중"],"h":["사동고","경산여고","경산고","문명고","경북체고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"사동점","dslug":"sa-dong","sido":"경북","alias":"","areatype":"동"},{"id":3,"dong":"하계동","sgg":"노원구","name":"하계점와와학습코칭학원","office":"서울북부교육청 등록 제 2016-12호","addr":"서울 노원구 노원로 257  401호","e":[],"m":["하계중","녹천중","상명중","태릉중","공릉중"],"h":["혜성여고","대진고","상명고","월계고"],"subj":{"국어":["중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"하계점","dslug":"hagye-dong","sido":"서울","alias":"","areatype":"동"},{"id":4,"dong":"풍덕천동","sgg":"용인시 수지구","name":"수지점와와학습코칭학원","office":"용인교육지원청 등록 제4774호","addr":"경기 용인시 수지구 문정로 13  중수프라자 503호","e":["풍천초","정평초","이현초"],"m":["이현중","수지중","정평중"],"h":["상현고","신봉고","홍천고","성복고","풍덕고","수지고","죽전고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토,일 둘다 가능","slug":"수지점","dslug":"pungdeokcheon-dong","sido":"경기도","alias":"","areatype":"동"},{"id":5,"dong":"이곡동","sgg":"달서구","name":"이곡점와와학습코칭학원","office":"대구남부교육지원청 등록 제2016-13호","addr":"대구광역시 달서구 이곡동 달구벌대로259길 33  제일빌딩 5층","e":["와룡초"],"m":["성산중"],"h":["성서고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"토요일 가능","slug":"이곡점","dslug":"igok-dong","sido":"대구","alias":"","areatype":"동"},{"id":6,"dong":"탄현동","sgg":"고양시 일산서구","name":"탄현점와와학습코칭학원","office":"고양교육지원청 등록 제5930호","addr":"경기 고양시 일산서구 산현로17번길 23  은행프라자 4","e":["상탄초"],"m":["일산동중","일산중","호곡중"],"h":["일산동고","덕이고","중산고","일산동고","중산고"],"subj":{"국어":["초등","중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"탄현점","dslug":"tanhyeon-dong","sido":"경기도","alias":"","areatype":"동"},{"id":7,"dong":"철산동","sgg":"광명시","name":"철산점와와학습코칭학원","office":"광명교육지원청 등록 제1781호","addr":"경기도 광명시 철산동 도덕공원로 27  삼우빌딩 2층","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 3시 30분 이후","wk":"주말불가","slug":"철산점","dslug":"cheolsan-dong","sido":"경기도","alias":"","areatype":"동"},{"id":8,"dong":"치평동","sgg":"서구","name":"와와학습코칭학원","office":"광주서부교육지원청 등록 제6027호","addr":"광주 서구 치평로 76  대한빌딩 403호","e":["운천초","계수초"],"m":["전남중","동명중"],"h":["전남고","상무고","광주여고","상일여고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일","slug":"치평점","dslug":"chipyeong-dong","sido":"광주","alias":"","areatype":"동"},{"id":9,"dong":"지족동","sgg":"유성구","name":"와와학습코칭학원","office":"대전서부교육지원청 등록 제 서4241호","addr":"대전 유성구 지족동  910-7번지 401","e":["상지초","지족초","노은초","수정초"],"m":["지족중","노은중"],"h":["반석고","지족고","노은고","유성여고"],"subj":{"국어":["초등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등"],"사회":["초등"]},"open":"평일 오후 3시 이후","wk":"토요일 3시-6시","slug":"지족점","dslug":"jijok-dong","sido":"대전","alias":"","areatype":"동"},{"id":10,"dong":"수완동","sgg":"광산구","name":"와와학습코칭수완학원","office":"광주서부교육지원청 등록 제6778호","addr":"광주 광산구 임방울대로 310  아이비타워 406","e":[],"m":["수완중","장덕중"],"h":["수완고","장덕고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일 가능","slug":"수완점","dslug":"suwan-dong","sido":"광주","alias":"","areatype":"동"},{"id":11,"dong":"권선구 금곡동","sgg":"수원시 권선구","name":"와와학습코칭센터호매실학원","office":"수원교육지원청 등록 제6830호","addr":"경기 수원시 권선구 금곡로 116  유동빌딩  602호","e":["중촌초"],"m":["칠보중","상촌중"],"h":["칠보고","호매실고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후2시 이후","wk":"토요일가능","slug":"호매실점","dslug":"geumgok-dong-gwonseon","sido":"경기도","alias":"","areatype":"동"},{"id":12,"dong":"신곡동","sgg":"의정부시","name":"와와학습코칭센터학원","office":"의정부교육지원청 등록 제2071호","addr":"경기도 의정부시 신곡동 장곡로 626  금오종합상가 A동 302,303호","e":[],"m":["천보중","효자중"],"h":["효자고","경민it고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"토요일11시~13시","slug":"신곡점","dslug":"singok-dong","sido":"경기도","alias":"","areatype":"동"},{"id":13,"dong":"행신동","sgg":"고양시 덕양구","name":"행신점와와학습코칭센터학원","office":"경기도고양교육지원청 등록 제6408호","addr":"경기 고양시 덕양구 중앙로 442  아성프라자 305호","e":["아람초","행신초","덕은초","서정초"],"m":["서정중","행신중","무원중","가람중","덕양중"],"h":["서정고","행신고","무원고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"주말불가","slug":"행신점","dslug":"haengsin-dong","sido":"경기도","alias":"","areatype":"동"},{"id":14,"dong":"서신동","sgg":"전주시 완산구","name":"와와학습코칭학원","office":"전주교육지원청 등록 제6457호","addr":"전북특별자치도 전주시 완산구 서신로 5  4층","e":["중산초"],"m":[],"h":["한일고","근영고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토일부가능","slug":"서신점","dslug":"seosin-dong","sido":"전북","alias":"","areatype":"동"},{"id":15,"dong":"풍산동","sgg":"하남시","name":"센트럴점와와학습코칭학원","office":"광주하남교육지원청 등록 제1894호","addr":"경기 하남시 미사강변대로 84  미사탑프라자 601호","e":["한홀초","청하초"],"m":["윤슬중","미사중"],"h":["미사강변고","미사고","신장고","남한고","풍산고","강일고","특성화고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일 국어,수학가능","slug":"센트럴점","dslug":"pungsan-dong","sido":"경기도","alias":"","areatype":"동"},{"id":16,"dong":"분당구 금곡동","sgg":"성남시 분당구","name":"금곡점와와학습코칭학원","office":"성남교육지원청 등록 제5313호","addr":"경기도 성남시 분당구 금곡동 돌마로 87  골드프라자 402호","e":["미금초","청솔초","늘푸른초"],"m":["불곡중","청솔중","늘푸른중"],"h":["불곡고","늘푸른고","분당중앙고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"주말불가","slug":"미금점","dslug":"geumgok-dong-bundang","sido":"경기도","alias":"","areatype":"동"},{"id":17,"dong":"여수동","sgg":"성남시 중원구","name":"야탑와와학습코칭학원","office":"성남교육지원청 등록 제6056호","addr":"경기 성남시 중원구 양현로 461  4층","e":["여수초","야탑초","중탑초"],"m":["야탑중"],"h":["아람고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 2시 30분 이후","wk":"일요일 가능","slug":"야탑점","dslug":"yeosu-dong","sido":"경기도","alias":"","areatype":"동"},{"id":18,"dong":"갈매동","sgg":"구리시","name":"갈매점와와학습코칭학원","office":"구리남양주교육지원청 등록 제4331호","addr":"경기 구리시 갈매중앙로 79  에스엠타워 602호","e":["갈매초","산마루초"],"m":["갈매중"],"h":["갈매고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"내신시험대비기간 1달전만 진행합니다.","slug":"갈매점","dslug":"galmae-dong","sido":"경기도","alias":"","areatype":"동"},{"id":19,"dong":"장항동","sgg":"고양시 일산동구","name":"마두점와와학습코칭센터학원","office":"고양교육지원청 등록 제6135호","addr":"경기 고양시 일산동구 중앙로 1191  굿모닝법조타운 1 604호","e":["백신초","호수초","낙민초"],"m":["백석중","백신중"],"h":["백신고","정발고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["중등","고등"]},"open":"평일 오후 2시반 이후","wk":"토요일가능","slug":"마두점","dslug":"janghang-dong","sido":"경기도","alias":"","areatype":"동"},{"id":20,"dong":"월계동","sgg":"광산구","name":"첨단점와와학습코칭센터학원","office":"광주서부교육지원청 등록 제7200호","addr":"광주 광산구 월계로 191  404호","e":["월봉초"],"m":["천곡중","월봉중"],"h":["장덕고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"주말불가","slug":"첨단점","dslug":"wolgye-dong","sido":"광주","alias":"","areatype":"동"},{"id":21,"dong":"송정동","sgg":"북구","name":"송정점와와학습코칭학원","office":"울산강북교육지원청 등록 제5652호","addr":"울산 북구 화산로 123  골드테라스 404호","e":["고헌초","송정초","화봉초"],"m":["고헌중","화봉중","연암중"],"h":["화봉고","매곡고","무룡고","울산공고","에너지고"],"subj":{"국어":["초등","중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등"]},"open":"평일 오후 3시 이후","wk":"토요일 가능","slug":"송정점","dslug":"songjeong-dong","sido":"울산","alias":"","areatype":"동"},{"id":22,"dong":"석동","sgg":"창원시 진해구","name":"석동점와와학습코칭학원","office":"창원교육지원청 등록 제1933호","addr":"경남 창원시 진해구 석동로 51  세븐코아 504호","e":[],"m":["석동중"],"h":[],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일 저녁","slug":"석동점","dslug":"seok-dong","sido":"경남","alias":"","areatype":"동"},{"id":23,"dong":"성남동","sgg":"성남시 중원구","name":"수진점와와학습코칭학원","office":"성남교육지원청 등록 제6533호","addr":"경기 성남시 중원구 원터로 95  2층","e":["성남중앙초"],"m":["성일중","성남중","동광중","풍생중"],"h":["성남여고","성남고","성일고","동광고","효성고","숭신여고","복정고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일 가능","slug":"수진점","dslug":"seongnam-dong","sido":"경기도","alias":"","areatype":"동"},{"id":24,"dong":"수성동2가","sgg":"수성구","name":"수성2가점와와학습코칭학원","office":"대구광역시동부교육지원청 제6704호","addr":"대구 수성구 명덕로 404  1동 404호","e":["동일초","동도초","동성초"],"m":["대구동중","신명여중","중앙중","황금중"],"h":["남산고","경북고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"토요일 수업 가능, 일요일 시험대비 자습반 운영 가능","slug":"수성2가점","dslug":"suseongdong2ga","sido":"대구","alias":"","areatype":"가"},{"id":25,"dong":"구갈동","sgg":"용인시 기흥구","name":"기흥구청점와와학습코칭학원","office":"경기도용인교육지원청 등록 제 5253호","addr":"경기 용인시 기흥구 구갈로60번길 15  경영빌딩 3층","e":["구갈초","산양초","관곡초"],"m":["구갈중","신갈중","신릉중"],"h":["기흥고","신갈고","성지고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"토요일 영어/ 일요일 수학","slug":"기흥구청점","dslug":"gugal-dong","sido":"경기도","alias":"","areatype":"동"},{"id":26,"dong":"국우동","sgg":"북구","name":"대구도남점와와학습코칭학원","office":"대구광역시서부교육지원청 제2023-4500호","addr":"대구 북구 도남중앙로7길 20-3  위너프라자 402호","e":["도남초","국우초"],"m":["학남중 강북중"],"h":["학남고","구암고","강북고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일가능, 일요일가능","slug":"대구도남점","dslug":"gugu-dong","sido":"대구","alias":"","areatype":"동"},{"id":27,"dong":"지족동","sgg":"유성구","name":"반석점와와학습코칭학원","office":"대전서부교육지원청 등록 제 서4638호","addr":"대전 유성구 지족로 282  코오롱타워2 303,304","e":["새미래초","반석초"],"m":["새미래중","외삼중","하기중"],"h":["반석고","노은고","지족고","유성고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"주말불가","slug":"반석점","dslug":"jijok-dong","sido":"대전","alias":"","areatype":"동"},{"id":28,"dong":"병점동","sgg":"화성시","name":"화성태안점와와학습코칭학원","office":"경기도화성오산교육지원청 제4750호","addr":"경기 화성시 병점중앙로 87  408호","e":["송화초","태안초","병점초"],"m":["병점중","안화중","안용중"],"h":["병점고","안화고"],"subj":{"국어":["초등"],"영어":["초등","중등","고등"],"수학":["초등","중등"]},"open":"평일 오후 1시 이후","wk":"주말불가","slug":"화성태안점","dslug":"byeongjeom-dong","sido":"경기도","alias":"","areatype":"동"},{"id":29,"dong":"봉담읍","sgg":"화성시","name":"봉담점와와학습코칭학원","office":"경기도화성오산교육지원청 제 5025호","addr":"경기 화성시 봉담읍 상리중심상가길 28-8  713호","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"주말불가","slug":"봉담점","dslug":"bongdameup","sido":"경기도","alias":"봉담","areatype":"읍면"},{"id":30,"dong":"미아동","sgg":"강북구","name":"삼각산점와와학습코칭학원","office":"성북강북교육지원청 등록 제2017-58호","addr":"서울 강북구 미아동  811-9 두산위브테라스파크 상가 402/403호","e":["길음초","송천초","미양초"],"m":["삼각산중","길음중","미양중"],"h":["삼각산고","미양고","영훈고","혜화여고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 4시 이후","wk":"토요일만 가능","slug":"삼각산점","dslug":"mia-dong","sido":"서울","alias":"","areatype":"동"},{"id":31,"dong":"당산동5가","sgg":"영등포구","name":"당산점와와학습코칭학원","office":"서울남부교육지원청 등록 제 5746호","addr":"서울 영등포구 당산로44길 3  삼성타운 504","e":["당서초","영동초","당중초"],"m":["당산중","당산서중","선유중"],"h":["선유고","여의도고","여의도여고","영등포여고","관악고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"당산점","dslug":"dangsandong5ga","sido":"서울","alias":"","areatype":"가"},{"id":32,"dong":"진관동","sgg":"은평구","name":"와와학습코칭학원","office":"서울서부교육지원청 등록 제02201700112호","addr":"서울특별시 은평구 진관동 진관2로 29-21  드림스퀘어 제 8층 804호 805호","e":["은진초","은빛초","진관초","신도초"],"m":["진관중","신도중","연천중"],"h":["진관고","신도고","대성고","선일여고"],"subj":{"영어":["초등","중등","고등"],"과학":["중등","고등"],"사회":["중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일11시~3시","slug":"은평점","dslug":"jingwan-dong","sido":"서울","alias":"","areatype":"동"},{"id":33,"dong":"화정동","sgg":"고양시 덕양구","name":"화정점와와학습코칭학원","office":"고양교육지원청 등록 제5768호","addr":"경기 고양시 덕양구 화신로 263  브릿지타워 213호, 214호","e":[],"m":["화정중","지도중","신능중"],"h":["화정고","화수고","백양고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일 가능","slug":"화정점","dslug":"hwajeong-dong","sido":"경기도","alias":"","areatype":"동"},{"id":34,"dong":"인창동","sgg":"구리시","name":"와와학습코칭센터학원","office":"구리남양주교육지원청 등록 제3467호","addr":"경기 구리시 건원대로 36  제 407호","e":["건원초","동구초","구지초"],"m":["인창중","동구중"],"h":["인창고","수택고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시이후","wk":"주말불가","slug":"인창점","dslug":"inchang-dong","sido":"경기도","alias":"","areatype":"동"},{"id":35,"dong":"염창동","sgg":"강서구","name":"와와코칭보습학원","office":"강서양천교육지원청 등록 제 5716호","addr":"서울 강서구 양천로67길 15  한희빌딩 2층 202호","e":["염경초","염동초","백석초"],"m":[],"h":[],"subj":{"국어":["초등","중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일만 가능","slug":"염창점","dslug":"yeomchang-dong","sido":"서울","alias":"","areatype":"동"},{"id":36,"dong":"인천 삼산동","sgg":"부평구","name":"인천삼산점와와학습코칭학원","office":"인천북부교육지원청 등록 제4641호","addr":"인천 부평구 체육관로 32  하이존빌딩 8층 802","e":["굴포초","진산초","영선초"],"m":["진산중","삼산중","구산중"],"h":["영선고","삼산고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"인천삼산점","dslug":"samsan-dong-incheon","sido":"인천","alias":"","areatype":"동"},{"id":37,"dong":"이매동","sgg":"성남시 분당구","name":"이매점와와학습코칭학원","office":"성남교육지원청 등록 제5320호","addr":"경기도 성남시 분당구 이매동 이매로 49  4층","e":["이매초","안말초"],"m":["매송중","이매중","송림중"],"h":["이매고","송림고","태원고","돌마고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일 가능","slug":"이매점","dslug":"imae-dong","sido":"경기도","alias":"","areatype":"동"},{"id":38,"dong":"침산동","sgg":"북구","name":"침산점와와학습코칭학원","office":"대구서부교육지원청 등록 제2019-4229호","addr":"대구 북구 침산남로 140  엠비프라자 901","e":["침산초","달산초"],"m":["침산중","대구일중","경명여중","산격중","대구북중"],"h":["경명여고","칠성고","청구고","사대부고","경상고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등"]},"open":"평일 오후 2시 30분 이후","wk":"토일 둘다 가능","slug":"침산점","dslug":"chimsan-dong","sido":"대구","alias":"","areatype":"동"},{"id":39,"dong":"오산동","sgg":"오산시","name":"와와학습코칭학원","office":"화성오산교육지원청 등록 제2840호","addr":"경기 오산시 성호대로 121  월드타워 505호","e":["운천초","성호초","운산초"],"m":["운암중","운천중","성호중"],"h":["운암고","운천고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"조율","slug":"오산점","dslug":"osan-dong","sido":"경기도","alias":"","areatype":"동"},{"id":40,"dong":"별내동","sgg":"남양주시","name":"별내점와와학습코칭학원","office":"구리남양주교육지원청 등록 제4170호","addr":"경기 남양주시 순화궁로 349  삼광프라자 501호","e":["샛별초","화접초","별가람초","한별초","덕송초"],"m":["별가람중","한별중","한삼중"],"h":["별가람고","별내고","한삼고","퇴계원고","청학고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["중등","고등"]},"open":"평일 오후 2시 30분 이후","wk":"주말불가","slug":"별내점","dslug":"byeolnae-dong","sido":"경기도","alias":"","areatype":"동"},{"id":41,"dong":"매탄동","sgg":"수원시 영통구","name":"영통구청점와와학습코칭학원","office":"수원교육지원청 등록 제6824-1호","addr":"경기 수원시 영통구 매탄로108번길 10  모닝프라자 602호","e":["매탄초","매현초"],"m":["매탄중","매현중"],"h":["매탄고","효원고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"토요일가능","slug":"영통구청점","dslug":"maetan-dong","sido":"경기도","alias":"","areatype":"동"},{"id":42,"dong":"부평동","sgg":"부평구","name":"와와학습코칭센터부평학원","office":"인천북부교육지원청 등록 제4371호","addr":"인천광역시 부평구 부평동 부흥로 264  5층","e":["부평서초","부평동초"],"m":["부원중","부원여중"],"h":["부평고","부평여고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 20분 이후","wk":"주말불가","slug":"부평점","dslug":"bupyeong-dong","sido":"인천","alias":"","areatype":"동"},{"id":43,"dong":"풍동","sgg":"고양시 일산동구","name":"풍동와와학습코칭학원","office":"고양교육지원청 등록 제5785호","addr":"경기 고양시 일산동구 숲속마을로 44  미래타워 6","e":["풍산초","다솜초","은행초"],"m":["풍동중","풍산중","양일중"],"h":["풍동고","세원고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["중등"],"사회":["중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"풍동점","dslug":"pung-dong","sido":"경기도","alias":"","areatype":"동"},{"id":44,"dong":"송천동1가","sgg":"전주시 덕진구","name":"와와학습코칭송천점학원","office":"전주교육지원청 등록 제6679호","addr":"전북특별자치도 전주시 덕진구 솔내로 129  송천열방빌딩 501호","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"]},"open":"평일 오후 3시 30분 이후","wk":"토요일 가능","slug":"송천점","dslug":"songcheondong1ga","sido":"전북","alias":"","areatype":"가"},{"id":45,"dong":"태평동","sgg":"중구","name":"태평와와학습코칭학원","office":"대전동부교육지원청등록 제 2동3247호","addr":"대전 중구 태평로 15  버드내마을아파트 상가 308","e":["버드내초"],"m":["버드내중","태평중"],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일만 가능","slug":"태평점","dslug":"taepyeong-dong","sido":"대전","alias":"","areatype":"동"},{"id":46,"dong":"조남동","sgg":"시흥시","name":"목감점모두오름학습코칭학원","office":"시흥교육지원청 등록 제 시1311호","addr":"경기 시흥시 수풀안길 14-23  4층 402호","e":["조남초","목감초"],"m":["조남중"],"h":["목감고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"주말불가","slug":"목감점(모두)","dslug":"jonam-dong","sido":"경기도","alias":"","areatype":"동"},{"id":47,"dong":"송촌동","sgg":"대덕구","name":"송촌와와학습코칭학원","office":"대전동부교육지원청등록 제 2동3248호","addr":"대전 대덕구 동춘당로94번길 11-7  4층 402","e":["송촌초"],"m":["매봉중","법동중","송촌중"],"h":["송촌고","명석고","우송고","대전여고","동대전고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"주말불가","slug":"송촌점","dslug":"songchon-dong","sido":"대전","alias":"","areatype":"동"},{"id":48,"dong":"원미구 중동","sgg":"부천시 원미구","name":"와와학습코칭보습학원","office":"부천교육지원청 등록 제5918호","addr":"경기 부천시 원미구 길주로 191  금영프라자 제 4층 401호","e":["부흥초","중흥초"],"m":["중흥중","부명중"],"h":["증흥고","중원고","경기예고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"]},"open":"평일 오후 2시 30분 이후","wk":"토요일 가능","slug":"중동점","dslug":"jung-dong-wonmi","sido":"경기도","alias":"","areatype":"동"},{"id":49,"dong":"원미구 중동","sgg":"부천시 원미구","name":"중동점더블유플러스보습학원","office":"부천교육지원청 등록 제6516호","addr":"경기 부천시 원미구 길주로 219  드림빌딩 401호","e":["부흥초","중흥초"],"m":["중흥중","부명중"],"h":["증흥고","중원고","경기예고"],"subj":{"수학":["초등","중등","고등"],"과학":["중등","고등"]},"open":"평일 오후 2시 30분 이후","wk":"주말불가","slug":"중동점(W+)","dslug":"jung-dong-wonmi","sido":"경기도","alias":"","areatype":"동"},{"id":50,"dong":"원미구 중동","sgg":"부천시 원미구","name":"와와학습코칭신중동보습학원","office":"부천교육지원청 등록 제6330호","addr":"경기 부천시 원미구 조마루로291번길 25  센터프라자 405호, 406호","e":["부곡초","계남초","심원초"],"m":["심원중","계남중","부곡중"],"h":["계남고","심원고","원미고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["중등","고등"]},"open":"평일 오후 3시 30분 이후","wk":"주말불가","slug":"신중동점","dslug":"jung-dong-wonmi","sido":"경기도","alias":"","areatype":"동"},{"id":51,"dong":"화정동","sgg":"고양시 덕양구","name":"화정점더블유플러스학원","office":"고양교육지원청 등록 제6077호","addr":"경기 고양시 덕양구 화중로 32-31  효원빌딩 401호 일부","e":["지도초"],"m":["화정중","신능중"],"h":["화정고","서정고","백양고"],"subj":{"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"토요일 2시~5시10분만\n가능","slug":"화정점(W+)","dslug":"hwajeong-dong","sido":"경기도","alias":"","areatype":"동"},{"id":52,"dong":"양덕동","sgg":"포항시 북구","name":"양덕점와와학습코칭학원","office":"포항교육지원청 등록 제2584호","addr":"경북 포항시 북구 천마로 66  환호빌딩 402호","e":["양덕초 양서초 장흥초"],"m":["양덕중 장흥중 대도중 환호여중"],"h":["장성고 포고 포여고 유성여고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일가능","slug":"양덕점","dslug":"yangdeok-dong","sido":"경북","alias":"","areatype":"동"},{"id":53,"dong":"옥정동","sgg":"양주시","name":"옥정점와와학습코칭학원","office":"경기도동두천양주교육지원청 제1331호","addr":"경기 양주시 옥정로 218  신운정튼튼프라자 305호","e":[],"m":[],"h":[],"subj":{"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"옥정점","dslug":"okjeong-dong","sido":"경기도","alias":"","areatype":"동"},{"id":54,"dong":"진관동","sgg":"은평구","name":"은평점글로리드학습코칭학원","office":"서울특별시 서부교육지원청 제 02202300049호","addr":"서울 은평구 진관2로 29-21  드림스퀘어 609호","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"은평점(글로리드)","dslug":"jingwan-dong","sido":"서울","alias":"","areatype":"동"},{"id":55,"dong":"다산동","sgg":"남양주시","name":"다산점더블유플러스학원","office":"경기도구리남양주교육지원청 제4711호","addr":"경기 남양주시 다산순환로 350  KB골든타워 310호 더블유플러스학원","e":[],"m":[],"h":[],"subj":{"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"다산점(W+)","dslug":"dasan-dong","sido":"경기도","alias":"","areatype":"동"},{"id":56,"dong":"옥길동","sgg":"부천시 소사구","name":"옥길스타점와와학습코칭보습학원","office":"경기도부천교육지원청 등록 제6775호","addr":"경기 부천시 소사구 범안로 231-15  옥길중앙타워 제2층 201호","e":[],"m":[],"h":[],"subj":{"국어":["초등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"옥길스타점","dslug":"okgil-dong","sido":"경기도","alias":"","areatype":"동"},{"id":57,"dong":"구의동","sgg":"광진구","name":"와와학습코칭학원","office":"성동광진교육지원청 등록 제 2316호","addr":"서울 광진구 광나루로 584  동서울빌딩 5","e":[],"m":["양진중","광장중"],"h":["광남고","단대부고","건대부고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"]},"open":"평일 오후 2시 30분 이후","wk":"주말불가","slug":"광장점","dslug":"guui-dong","sido":"서울","alias":"","areatype":"동"},{"id":58,"dong":"봉산동","sgg":"중구","name":"반월당점와와학습코칭학원","office":"대구광역시동부교육지원청 제6834호","addr":"대구 중구 대봉로 253  3층","e":["대구초","사대부초"],"m":["대구제일중","사대부중"],"h":["사대부고","경북여고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오전 11시 이후","wk":"토요일 정규수업진행중","slug":"반월당점","dslug":"bongsan-dong","sido":"대구","alias":"","areatype":"동"},{"id":59,"dong":"배곧동","sgg":"시흥시","name":"배곧점와와학습코칭학원","office":"경기도시흥교육지원청 제 시1653 호","addr":"경기 시흥시 배곧4로 22  배곧타운2 217호","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"배곧점","dslug":"baegot-dong","sido":"경기도","alias":"","areatype":"동"},{"id":60,"dong":"역북동","sgg":"용인시 처인구","name":"명지대역점와와학습코칭학원","office":"경기도용인교육지원청 제 5578 호","addr":"경기 용인시 처인구 명지로40번길 4  링크 153 502호","e":["함박초","서룡초"],"m":["용신중","용인중"],"h":[],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"명지대역점","dslug":"yeokbuk-dong","sido":"경기도","alias":"","areatype":"동"},{"id":61,"dong":"칠금동","sgg":"충주시","name":"칠금점와와학습코칭학원","office":"충주교육지원청 등록 제1469호","addr":"충청북도 충주시 칠금동 계명대로 29  3층","e":["탄금초","칠금초"],"m":["탄금중","칠금중","중앙중","미덕중","여중","북여중","충주중"],"h":["국원고","예성여고","충주여고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"주말불가","slug":"칠금점","dslug":"chilgeum-dong","sido":"충북","alias":"","areatype":"동"},{"id":62,"dong":"금암동","sgg":"오산시","name":"세교점와와학습코칭학원","office":"화성오산교육지원청 등록 제4098호","addr":"경기 오산시 수청로 193  P&P세교프라자 402호","e":[],"m":["문시중","세마중"],"h":["세교고"],"subj":{"국어":["초등","중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"세교점","dslug":"geumam-dong","sido":"경기도","alias":"","areatype":"동"},{"id":63,"dong":"풍덕천동","sgg":"용인시 수지구","name":"수지점글로리드학습코칭학원","office":"경기도용인교육지원청 제5340호","addr":"경기 용인시 수지구 풍덕천로 114  3층 글로리드","e":["풍천초","정평초","이현초"],"m":["이현중","수지중","정평중"],"h":["상현고","신봉고","홍천고","성복고","풍덕고","수지고","죽전고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"수지점(글로리드)","dslug":"pungdeokcheon-dong","sido":"경기도","alias":"","areatype":"동"},{"id":64,"dong":"용강동","sgg":"마포구","name":"마포2호점와와학습코칭학원","office":"서울특별시 서부교육지원청 제02202300102호","addr":"서울 마포구 토정로 252  승지빌딩 3층","e":["신석초","염리초","용강초","서강초","우이초"],"m":["서울여중","동도중","신수중"],"h":["서울여고","숭문고","광성고","한성고","배문고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"사회":["초등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"마포2호점","dslug":"yonggang-dong","sido":"서울","alias":"","areatype":"동"},{"id":65,"dong":"다산동","sgg":"남양주시","name":"다산도농점와와학습코칭학원","office":"경기도구리남양주교육지원청 제4749호","addr":"경기 남양주시 도농로 29  604호","e":["도농초","금교초","미금초"],"m":["동화중","도농중","가운중"],"h":["도농고","가운고","다산고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"다산도농점","dslug":"dasan-dong","sido":"경기도","alias":"","areatype":"동"},{"id":66,"dong":"별내동","sgg":"남양주시","name":"별가람점와와학습코칭학원","office":"경기도구리남양주교육지원청 제4785호","addr":"경기 남양주시 덕송1로55번길 20  503호","e":["덕송초","샛별초"],"m":["별가람중","화접중","한별중"],"h":["별내고","별가람고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"가능","slug":"별가람점","dslug":"byeolnae-dong","sido":"경기도","alias":"","areatype":"동"},{"id":67,"dong":"목동","sgg":"화성시","name":"동탄목동점와와학습코칭학원","office":"경기도화성오산교육지원청 제4752호","addr":"경기 화성시 동탄신리천로 408  M메디칼 212호","e":["동탄목동초","한율초"],"m":["동탄목동중","세정중"],"h":["창의고","정현고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"토요일 가능","slug":"동탄목동점","dslug":"mok-dong","sido":"경기도","alias":"","areatype":"동"},{"id":68,"dong":"두호동","sgg":"포항시 북구","name":"와와학습코칭센터학원","office":"포항교육지원청 등록 제2124호","addr":"경상북도 포항시 북구 용두산길 32  3층","e":[],"m":["환호여중","대도중"],"h":["두호고","포여고","장성고","포고","중앙고","중앙여고","대동고"],"subj":{"국어":["초등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등"],"사회":["초등"]},"open":"평일 오후 3시30분이후","wk":"토요일가능","slug":"두호점","dslug":"duho-dong","sido":"경북","alias":"","areatype":"동"},{"id":69,"dong":"선암동","sgg":"광산구","name":"선운점와와학습코칭학원","office":"광주광역시서부교육지원청 제7446호","addr":"광주 광산구 선운로20번길 55-1  402호","e":["선운초","본량초"],"m":["선운중"],"h":["정광고","보문고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일","slug":"선운점","dslug":"seonam-dong","sido":"광주","alias":"","areatype":"동"},{"id":70,"dong":"동패동","sgg":"파주시","name":"교하점와와학습코칭학원","office":"경기도파주교육지원청 제1975호","addr":"경기 파주시 청석로 272  센타프라자1 제8층 제803","e":["청석초","석곶초","두일초"],"m":["교하중","두일중","심학중"],"h":["교하고","심학고"],"subj":{"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 4시 이후","wk":"주말불가","slug":"교하점","dslug":"dongpae-dong","sido":"경기도","alias":"","areatype":"동"},{"id":71,"dong":"장지동","sgg":"송파구","name":"송파위례점와와학습코칭학원","office":"서울특별시강동송파교육지원청 제8296호","addr":"서울 송파구 위례광장로 188  아이온스퀘어 8층 816호","e":["송례초","위례별초"],"m":["위례중","송례중"],"h":["영어 현재 덕수고만 가능합니다. 예체능 및 특성화는 상담후 가능여부 결정."],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일가능","slug":"송파위례점","dslug":"jangji-dong","sido":"서울","alias":"","areatype":"동"},{"id":72,"dong":"산본동","sgg":"군포시","name":"산본점와와학습코칭학원","office":"경기도군포의왕교육지원청 제2444호","addr":"경기 군포시 산본로 394  대림프라자 제 6층 제602호","e":["광정초"],"m":["산본중","궁내중","수리중","도장중","금정중"],"h":["흥진고","산본고","군포고"],"subj":{"국어":["중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["중등"]},"open":"평일 오후 2시 30분 이후","wk":"일요일가능","slug":"산본점","dslug":"sanbon-dong","sido":"경기도","alias":"","areatype":"동"},{"id":73,"dong":"구월동","sgg":"남동구","name":"구월점와와학습코칭학원","office":"인천광역시동부교육지원청 제4031호","addr":"인천 남동구 선수촌공원로23번길 6-29  다복타워 401호","e":["성리초"],"m":["성리중"],"h":[],"subj":{"국어":["초등","중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"","slug":"구월점","dslug":"guwol-dong","sido":"인천","alias":"","areatype":"동"},{"id":74,"dong":"고잔동","sgg":"안산시 단원구","name":"와와학습코칭센터안산학원","office":"안산교육지원청 등록 제4176호","addr":"경기 안산시 단원구 광덕대로 130  폴리타운 B동 513호","e":[],"m":[],"h":[],"subj":{},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"고잔점","dslug":"gojan-dong","sido":"경기도","alias":"","areatype":"동"},{"id":75,"dong":"남가좌동","sgg":"서대문구","name":"가좌점와와학습코칭학원","office":"서울서부교육지원청 등록 제02202000014호","addr":"서울 서대문구 가재울로 52  승우빌딩 301호","e":["가재울초","연가초"],"m":[],"h":["가재울고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"가좌점","dslug":"namgajwa-dong","sido":"서울","alias":"","areatype":"동"},{"id":76,"dong":"호평동","sgg":"남양주시","name":"호평점와와학습코칭학원","office":"구리남양주교육지원청 등록 제4177호","addr":"경기 남양주시 늘을3로 65-6  테마프라자 205호","e":["구룡초","호평초","판곡초"],"m":["판곡중","호평중"],"h":["판곡고","호평고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일 오전~오후","slug":"호평점","dslug":"hopyeong-dong","sido":"경기도","alias":"","areatype":"동"},{"id":77,"dong":"평내동","sgg":"남양주시","name":"평내점와와학습코칭학원","office":"구리남양주교육지원청 등록 제3712호","addr":"경기 남양주시 경춘로 1256번길 9  501호","e":["장내초","호평초"],"m":["장내중","호평중"],"h":["호평고","금곡고","판곡고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"평내점","dslug":"pyeongnae-dong","sido":"경기도","alias":"","areatype":"동"},{"id":78,"dong":"부발읍","sgg":"이천시","name":"와와학습코칭부발학원","office":"이천교육지원청 등록 제1222호","addr":"경기 이천시 부발읍 경충대로2092번길 39-19  이천하이클래스 207,208","e":["아미초","신하초"],"m":["효양중","사동중","대월중"],"h":["효양고","제일고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"부발점","dslug":"bubaleup","sido":"경기도","alias":"","areatype":"읍면"},{"id":79,"dong":"율하동","sgg":"동구","name":"율하점와와학습코칭학원","office":"대구동부교육지원청 등록 제6183호","addr":"대구 동구 율하동로 32  4층","e":["숙천초","율원초","율금초","안일초"],"m":["율원중","강동중","안심중","새론중","신기중","동원중"],"h":["동부고","강동고","정동고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일 가능","slug":"율하점","dslug":"yulha-dong","sido":"대구","alias":"","areatype":"동"},{"id":80,"dong":"비전동","sgg":"평택시","name":"와와학습코칭센터학원","office":"평택교육지원청 등록 제 2126호","addr":"경기도 평택시 비전동 평남로 937  폴리프라자 602호, 603호","e":["이화초 가내초 자란초"],"m":["비전중 한광중 한광여중 평택여중 소사벌중"],"h":["비전고 한광고 한광여고 평택여고"],"subj":{"국어":["중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["중등"]},"open":"평일 오전 11시이후","wk":"토요일가능","slug":"비전점","dslug":"bijeon-dong","sido":"경기도","alias":"","areatype":"동"},{"id":81,"dong":"옥길동","sgg":"부천시 소사구","name":"옥길점와와학습코칭보습학원","office":"부천교육지원청 등록 제6454호","addr":"경기 부천시 소사구 옥길로 116  퀸즈파크 A동 7층 718호~719","e":["버들초"],"m":["옥길중"],"h":["범박고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"사회":["고등"]},"open":"평일 오후 2시 30분 이후","wk":"토요일만 가능","slug":"옥길점","dslug":"okgil-dong","sido":"경기도","alias":"","areatype":"동"},{"id":82,"dong":"일산동","sgg":"고양시 일산서구","name":"후곡점와와학습코칭학원","office":"고양교육지원청 등록 제5985호","addr":"경기 고양시 일산서구 일산로 511  태성상가 2층 201,202","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말수업가능","slug":"후곡점","dslug":"ilsan-dong","sido":"경기도","alias":"","areatype":"동"},{"id":83,"dong":"단구동","sgg":"원주시","name":"와와학습코칭학원","office":"원주교육지원청 등록 제2412호","addr":"강원특별자치도 원주시 서원대로 406  리더스빌딩 402","e":["구곡초등학교","서원주초등학교"],"m":["남원주중학교","단구중학교"],"h":["치악고등학교","원주고등학교"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 1시 30분 이후","wk":"주말불가","slug":"단구점","dslug":"dangu-dong","sido":"강원","alias":"","areatype":"동"},{"id":84,"dong":"복대동","sgg":"청주시 흥덕구","name":"복대점와와학습코칭학원","office":"청주교육지원청 등록 제5298호","addr":"충북 청주시 흥덕구 진재로 37  3","e":["증안초","진흥초"],"m":["복대중","서원중","솔밭중"],"h":["흥덕고","세광고","사대부고","청주고","중앙여고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일 오전10시~오후 3시반 수업가능","slug":"복대점","dslug":"bokdae-dong","sido":"충북","alias":"","areatype":"동"},{"id":85,"dong":"단대동","sgg":"성남시 수정구","name":"단대점와와학습코칭학원","office":"성남교육지원청 등록 제6183호","addr":"경기 성남시 수정구 산성대로 423  5층","e":["단대초"],"m":["서중","은행중"],"h":["성남고","성일고","숭신여고","동광고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토  영어","slug":"단대점","dslug":"dandae-dong","sido":"경기도","alias":"","areatype":"동"},{"id":86,"dong":"진관동","sgg":"은평구","name":"은평점더블유플러스수학보습학원","office":"서울서부교육지원청 등록 제02202100037호","addr":"서울 은평구 진관2로 19  휴먼프라자 312호","e":["진관초","신도초","은진초"],"m":["진관중","신도중","연천중"],"h":["진관고","신도고","대성고","선일여고","동명여고"],"subj":{"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"은평점(W+)","dslug":"jingwan-dong","sido":"서울","alias":"","areatype":"동"},{"id":87,"dong":"목동동","sgg":"파주시","name":"산내점와와학습코칭학원","office":"파주교육지원청 등록 제1713호","addr":"경기 파주시 청암로17번길 21  월드타워5차 405호","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"주말불가","slug":"산내점","dslug":"mokdong-dong","sido":"경기도","alias":"","areatype":"동"},{"id":88,"dong":"동춘동","sgg":"연수구","name":"동춘점와와학습코칭학원","office":"인천동부교육지원청 등록 제3723호","addr":"인천 연수구 앵고개로264번길 40  남지빌딩 4층","e":[],"m":[],"h":["대건고","연수여고","연수고"],"subj":{"국어":["중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"동춘점","dslug":"dongchun-dong","sido":"인천","alias":"","areatype":"동"},{"id":89,"dong":"일산동","sgg":"고양시 일산서구","name":"후곡점더블유플러스학원","office":"경기도고양교육지원청 등록 제6354호","addr":"경기 고양시 일산서구 일산로 524  202호 더블유플러스학원","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"후곡점(W+)","dslug":"ilsan-dong","sido":"경기도","alias":"","areatype":"동"},{"id":90,"dong":"시지동","sgg":"수성구","name":"알파시티점와와학습코칭학원","office":"대구광역시동부교육지원청 제6562호","addr":"대구 수성구 알파시티2로 19  알파N시티 2층 201호","e":["노변초","고산초"],"m":["노변중","고산중"],"h":["시지고","덕원고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일 국어 수학","slug":"알파시티점","dslug":"siji-dong","sido":"대구","alias":"","areatype":"동"},{"id":91,"dong":"월성동","sgg":"달서구","name":"신월성와와학습코칭학원","office":"대구남부교육지원청 등록 제2017-120호","addr":"대구 달서구 월성동  1848번지 그루타워 702호","e":["조암초","신월초","월암초","월성초"],"m":["조암중","월암중","월서중","효성중","영남중","대건중","학산중"],"h":["영남고","상원고","효성여고","송현여고","상인고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일","slug":"신월성점","dslug":"wolseong-dong","sido":"대구","alias":"","areatype":"동"},{"id":92,"dong":"수창동","sgg":"중구","name":"대구역점와와학습코칭학원","office":"대구광역시동부교육지원청 제6571호","addr":"대구 중구 서성로 99  대구역센트럴자이 상가 302호","e":["수창초","달성초","종로초"],"m":["계성중","성명여중","사대부중"],"h":["사대부고","경북여고","신명고","대구고","경북예고","칠성고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"주말불가","slug":"대구역점","dslug":"suchang-dong","sido":"대구","alias":"","areatype":"동"},{"id":93,"dong":"마곡동","sgg":"강서구","name":"신방화점와와학습코칭학원","office":"강서양천교육지원청 등록 제 5879호","addr":"서울 강서구 방화대로 294  마곡더블유타워 505","e":["송화초","공항초"],"m":["공항중","송정중"],"h":["한서고","공항고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"주말불가","slug":"신방화점","dslug":"magok-dong","sido":"서울","alias":"","areatype":"동"},{"id":94,"dong":"청라동","sgg":"서구","name":"와와학습코칭청라학원","office":"인천서부교육지원청 등록 서부 제1903호","addr":"인천 서구 중봉대로 588  청라센트럴프라자 609","e":[],"m":["청라중","해원중"],"h":["청라고","해원고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일은\n수학과학만\n12시부터","slug":"청라점","dslug":"cheongra-dong","sido":"인천","alias":"","areatype":"동"},{"id":95,"dong":"소하동","sgg":"광명시","name":"소하점와와학습코칭학원","office":"광명교육지원청 등록 제1965호","addr":"경기 광명시 오리로 346  행운드림프라자 4층 405호","e":["충현초","서면초"],"m":["충현중","빛가온중"],"h":["충현고","광휘고","소하고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"소하점","dslug":"soha-dong","sido":"경기도","alias":"","areatype":"동"},{"id":96,"dong":"복산동","sgg":"중구","name":"복산점와와학습코칭학원","office":"울산강북교육지원청 등록 제5462호","addr":"울산 중구 번영로 461  B2동 7","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"복산점","dslug":"boksan-dong","sido":"울산","alias":"","areatype":"동"},{"id":97,"dong":"산척동","sgg":"화성시","name":"동탄호수와와학습코칭학원","office":"화성오산교육지원청 등록 제3775호","addr":"경기 화성시 동탄순환대로 127-19  에스비타운 907호","e":["방교초","서연초"],"m":["청림중","서연중","방교중"],"h":["정현고","서연고","창의고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"조율","slug":"동탄호수점","dslug":"sancheok-dong","sido":"경기도","alias":"","areatype":"동"},{"id":98,"dong":"기흥구 중동","sgg":"용인시 기흥구","name":"동백점와와학습코칭학원","office":"용인교육지원청 등록 제3918호","addr":"경기도 용인시 기흥구 중동 동백3로11번길 3  2층 201호","e":["석성초","초당초"],"m":["초당중","백현중","동백중","성지중","어정중","용인중"],"h":["초당고","백현고","동백고","성지고","용인고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일- 과학 정규수업","slug":"동백점","dslug":"jung-dong-giheung","sido":"경기도","alias":"","areatype":"동"},{"id":99,"dong":"노형동","sgg":"제주시","name":"와와학습코칭학원","office":"제주시교육지원청 등록 제2163호","addr":"제주특별자치도 제주시 노형동 727-3 대안빌딩  3층","e":["노형초"],"m":["서중","중앙중"],"h":["지역내 모든 고등학교 가능"],"subj":{"국어":["초등","중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등"]},"open":"평일 오후 3시 이후","wk":"주말불가","slug":"노형점","dslug":"nohyeong-dong","sido":"제주","alias":"","areatype":"동"},{"id":100,"dong":"경기도 장기동","sgg":"김포시","name":"와와학습코칭센터김포학원","office":"김포교육지원청 등록 제1237호","addr":"경기도 김포시 장기동 김포한강4로 162  한강메트로 503호, 504호","e":["푸른솔초","운유초"],"m":["장기중","푸른솔중","고창중"],"h":["솔터고","제일고","운양고","통진고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"사회":["초등","중등"]},"open":"평일 오후 3시 이후","wk":"토요일 2시~8시","slug":"장기점","dslug":"janggi-dong-gyeonggi","sido":"경기도","alias":"","areatype":"동"},{"id":101,"dong":"좌동","sgg":"해운대구","name":"와와학습코칭센터학원","office":"해운대교육지원청 등록 제3142호","addr":"부산광역시 해운대구 좌동 좌동로 88  울트라타워 5층 508호","e":["동백초","부흥초","신도초"],"m":["신도중","부흥중","신곡중","해운대중","해강중"],"h":["신도고","양운고","부흥고","해운대여고","해강고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"주말불가","slug":"좌동점","dslug":"jwa-dong","sido":"부산","alias":"","areatype":"동"},{"id":102,"dong":"신방동","sgg":"천안시 동남구","name":"와와학습코칭학원","office":"천안교육지원청 등록 제3413호","addr":"충청남도 천안시 동남구 신방동 886 학산프라자  A동 3층 304호,305호","e":["신용초"],"m":["용곡중","신방중"],"h":["청수고","쌍용고","천안여고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 12시 이후","wk":"토요일가능","slug":"신방점","dslug":"sinbang-dong","sido":"충남","alias":"","areatype":"동"},{"id":103,"dong":"쌍용동","sgg":"천안시 서북구","name":"와와학습코칭쌍용점학원","office":"천안교육지원청 등록 제3502호","addr":"충청남도 천안시 서북구 쌍용동 불당대로 260  319호 318호(1/2)","e":["쌍용초.미라초."],"m":["쌍용중.계광중.월봉중"],"h":["쌍용고.월봉고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시이후","wk":"토요일 제한적 가능","slug":"쌍용점","dslug":"ssangyong-dong","sido":"충남","alias":"","areatype":"동"},{"id":104,"dong":"진안동","sgg":"화성시","name":"병점점와와학습코칭학원","office":"화성오산교육지원청 등록 제4050호","addr":"경기 화성시 병점1로 221  화인메디컬프라자 2층 203호","e":["안화초","진안초","태안초","병점초"],"m":["안화중","진안중","병점중","반월중"],"h":["안화고","병점고","반월고","능동고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"토요일가능","slug":"병점점","dslug":"jinan-dong","sido":"경기도","alias":"","areatype":"동"},{"id":105,"dong":"불당동","sgg":"천안시 서북구","name":"불당점와와학습코칭학원","office":"천안교육지원청 등록 제4191호","addr":"충남 천안시 서북구 불당33길 22  고은타워 805호","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시이후","wk":"토요일가능","slug":"불당점","dslug":"buldang-dong","sido":"충남","alias":"","areatype":"동"},{"id":106,"dong":"송도동","sgg":"연수구","name":"웰카운티점와와학습코칭학원","office":"인천광역시동부교육지원청 등록 제3877호","addr":"인천 연수구 인천타워대로54번길 15-5  북일프라자 2층","e":["해송초등학교"],"m":["해송중학교","능허대중학교","박문중학교"],"h":["해송고등학교","연송고등학교","대건고등학교"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후1시이후","wk":"토요일가능","slug":"웰카운티점","dslug":"songdo-dong","sido":"인천","alias":"","areatype":"동"},{"id":107,"dong":"중산동","sgg":"고양시 일산동구","name":"중산점와와학습코칭학원","office":"경기도고양교육지원청 제 6727호","addr":"경기 고양시 일산동구 중산로 103  거풍프라자 202호","e":["모당초","안곡초","중산초"],"m":["안곡중","중산중","일산중"],"h":["안곡고","중산고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"가능","slug":"중산점","dslug":"jungsan-dong","sido":"경기도","alias":"","areatype":"동"},{"id":108,"dong":"가경동","sgg":"청주시 흥덕구","name":"가경점와와학습코칭학원","office":"충청북도청주교육지원청 제 5888호","addr":"충북 청주시 흥덕구 서현북로 18  2층","e":["서현초","서경초"],"m":["서현중","경덕중","서현중"],"h":["사대부고","서원고","청주외고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"가경점","dslug":"gagyeong-dong","sido":"충북","alias":"","areatype":"동"},{"id":109,"dong":"탕정면","sgg":"아산시","name":"탕정점모두오름학습코칭학원","office":"충청남도아산교육지원청 제 1560호","addr":"충남 아산시 탕정면 한들물빛5로 5  605호 모두오름","e":["한들물빛초","연화초"],"m":["한들물빛중","아산갈산중","설화중","탕정중","배방중","세교중"],"h":["설화고","이순신고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"탕정점(모두)","dslug":"tangjeongmyeon","sido":"충남","alias":"아산탕정지구","areatype":"읍면"},{"id":110,"dong":"봉무동","sgg":"동구","name":"이시아폴리스점\n와와학습코칭학원","office":"대구동부교육지원청 제 6935호","addr":"대구 동구 팔공로51길 33  A-503호","e":["봉무초","영신초"],"m":["영신중","팔공중","복현중","성광중","성화중","동촌중"],"h":["영신고","경상고","영진고","성광고","성화여고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"토요일 국어 수학 가능","slug":"이시아폴리스점","dslug":"bongmu-dong","sido":"대구","alias":"","areatype":"동"},{"id":111,"dong":"신봉동","sgg":"용인시 수지구","name":"신봉점와와학습코칭학원","office":"경기도용인교육지원청 제 5625호","addr":"경기 용인시 수지구 신봉2로 60  웰스톤시티엔웰스톤에비뉴 1동 103호","e":["신봉초","신일초","홍천초","신리초","성복초"],"m":["신봉중","성복중","홍천중"],"h":["신봉고","용인홍천고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등"]},"open":"평일 오후 2시 30분 이후","wk":"토요일 특강수업가능","slug":"신봉점","dslug":"sinbong-dong","sido":"경기도","alias":"","areatype":"동"},{"id":112,"dong":"퇴계원읍","sgg":"남양주시","name":"퇴계원점와와학습코칭학원","office":"경기도구리남양주교육지원청 제4787호","addr":"경기 남양주시 퇴계원읍 퇴계원로 29  202호","e":["퇴계원초등학교","도제원초등학교"],"m":["퇴계원중학교","진건중학교"],"h":["퇴계원고등학교","진건고등학교"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시이후","wk":"주말불가","slug":"퇴계원점","dslug":"toegyewoneup","sido":"경기도","alias":"","areatype":"읍면"},{"id":113,"dong":"염리동","sgg":"마포구","name":"마포점와와학습코칭학원","office":"서울서부교육지원청 등록 제02201800007호","addr":"서울특별시 마포구 염리동 독막로42길 7  173-3 2층","e":["염리초"],"m":["서울여중","동도중","신수중","숭문중"],"h":["서울여고","숭문고","광성고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토/일 가능","slug":"마포점","dslug":"yeomri-dong","sido":"서울","alias":"","areatype":"동"},{"id":114,"dong":"동백동","sgg":"용인시 기흥구","name":"용인백현점\n모두오름학습코칭학원","office":"경기도용인교육지원청 제5632호","addr":"경기 용인시 기흥구 동백7로 83  백현마을중앙프라자 제 2층 제 208호","e":["동막초","동백초","용인백현초"],"m":["동백중","용인백현중"],"h":["동백고","용인백현고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"가능","slug":"용인백현점(모두)","dslug":"dongbaek-dong","sido":"경기도","alias":"","areatype":"동"},{"id":115,"dong":"수창동","sgg":"중구","name":"대구역점2호관\n와와학습코칭학원","office":"대구동부교육지원청 제 6950 호","addr":"대구 중구 서성로 99  대구역센트럴자이 상가 203호","e":["수창초","종로초"],"m":["계성중","성명여중","대구제일중","사대부중"],"h":["사대부고","경북여고","신명고","칠성고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"토요일 가능","slug":"대구역점2호관","dslug":"suchang-dong","sido":"대구","alias":"","areatype":"동"},{"id":116,"dong":"동패동","sgg":"파주시","name":"운정중앙점\n와와학습코칭학원","office":"파주교육지원청 제2139호","addr":"경기도 파주시 양지로 131, 운정SB타워 509호,510호 (동패동)","e":["초롱초"],"m":["심학중"],"h":["심학고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"주말불가","slug":"운정중앙점","dslug":"dongpae-dong","sido":"경기도","alias":"","areatype":"동"},{"id":117,"dong":"호암동","sgg":"충주시","name":"충주용산점\n와와학습코칭학원","office":"충주교육지원청 제 1693호","addr":"충북 충주시 형설로 54-10,2층 (용산동)","e":["남산초","용산초"],"m":["예성여중","미덕중"],"h":["충주여고","예성여고","충주고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"가능함","slug":"충주용산점","dslug":"hoam-dong","sido":"충북","alias":"","areatype":"동"},{"id":118,"dong":"유천동","sgg":"달서구","name":"진천점 모두오름학습코칭학원","office":"대구남부교육지원청 제 2025-53호","addr":"대구광역시 달서구 조암남로 158,301호(유천동)","e":["한솔초","한샘초"],"m":["월서중","조암중","월암중"],"h":["영남고","상원고","대진고","효성여고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일가능","slug":"진천점(모두)","dslug":"yucheon-dong","sido":"대구","alias":"","areatype":"동"},{"id":119,"dong":"별내동","sgg":"남양주시","name":"별내중앙점 \n모두오름학습코칭학원","office":"경기도구리남양주교육지원청 제 5006 호","addr":"경기도 남양주시 별내3로 66,401호","e":["한별초"],"m":["화접중","한별중"],"h":["별내고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"시험기간 주말독서실, 주말특강시","slug":"별내중앙점(모두)","dslug":"byeolnae-dong","sido":"경기도","alias":"","areatype":"동"},{"id":120,"dong":"신정동","sgg":"양천구","name":"와와학습코칭학원","office":"강서양천교육지원청 등록 제 5353호","addr":"서울 양천구 목동동로8길 23  메리트윈 3층 305","e":["신목초","서정초"],"m":["목일중","신목중","양강중","금옥중"],"h":["양천고","신목고","한광고","서울영상고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"일요일만 가능","slug":"목동점","dslug":"sinjeong-dong","sido":"서울","alias":"","areatype":"동"},{"id":121,"dong":"신도림동","sgg":"구로구","name":"와와학습코칭신도림학원","office":"서울남부교육지원청 등록 제 5525호","addr":"서울특별시 구로구 신도림동 신도림로 20  397-2 해동빌딩 402호","e":["신미림초"],"m":["신도림중"],"h":["신도림고","구현고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일 과학수업만가능.일요일불가능","slug":"신도림점","dslug":"sindorim-dong","sido":"서울","alias":"","areatype":"동"},{"id":122,"dong":"용두동","sgg":"동대문구","name":"제기와와학습코칭학원","office":"서울동부교육지원청 등록 제 3066호","addr":"서울 동대문구 왕산로 61  302호","e":["용두초","종암초","기타사립초"],"m":["대광중","성일중"],"h":["대광고","청량리고","경희고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 4시 이후","wk":"토요일가능","slug":"제기점","dslug":"yongdu-dong","sido":"서울","alias":"","areatype":"동"},{"id":123,"dong":"종암동","sgg":"성북구","name":"종암와와학습코칭학원","office":"성북강북교육지원청 등록 제2019-56호","addr":"서울 성북구 종암로27길 13  도원프라자 501","e":[],"m":["종암중","사대부중","개운중"],"h":["사대부고","용문고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"]},"open":"평일 오후 3시 이후","wk":"토요일","slug":"종암점","dslug":"jongam-dong","sido":"서울","alias":"","areatype":"동"},{"id":124,"dong":"명일동","sgg":"강동구","name":"명일점와와학습코칭학원","office":"서울강동교육지원청 등록 제 7641호","addr":"서울 강동구 양재대로 1606  3층","e":[],"m":["천호중","배재중","명일중"],"h":["명일여고","강동고","광문고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"명일점","dslug":"myeongil-dong","sido":"서울","alias":"","areatype":"동"},{"id":125,"dong":"역촌동","sgg":"은평구","name":"구산점와와학습코칭학원","office":"서울서부교육지원청 등록 제02201700143호","addr":"서울특별시 은평구 역촌동 연서로 130  4층","e":[],"m":["구산중","은평중"],"h":["예일여중고","선일여중고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 5시 이후","wk":"주말불가","slug":"구산점","dslug":"yeokchon-dong","sido":"서울","alias":"","areatype":"동"},{"id":126,"dong":"마곡동","sgg":"강서구","name":"내발산점와와학습코칭학원","office":"강서양천교육지원청 등록 제 5444호","addr":"서울 강서구 마곡중앙4로 74  이웰메디파크 제4층 401,402호","e":["공진초등학교","가곡초등학교"],"m":["등명중학교","마곡하늬중"],"h":["수명고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오전 11시 이후","wk":"토요일가능","slug":"내발산점","dslug":"magok-dong","sido":"서울","alias":"","areatype":"동"},{"id":127,"dong":"시흥동","sgg":"금천구","name":"금천점와와학습코칭학원","office":"서울남부교육지원청 등록 제 5726호","addr":"서울 금천구 금하로 763  벽산아파트 제중심상가동 3층 306-2,307,308","e":["탑동초"],"m":["동일중","세일중"],"h":["매그넷고","동일여고","금천고","문일고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등"]},"open":"평일 오후 2시 30분 이후","wk":"주말불가","slug":"금천점","dslug":"siheung-dong","sido":"서울","alias":"","areatype":"동"},{"id":128,"dong":"창곡동","sgg":"성남시 수정구","name":"위례와와학습코칭학원","office":"성남교육지원청 등록 제6054호","addr":"경기 성남시 수정구 위례광장로 300 중앙타워 11층 1101-1호","e":["고운초","위례중앙초","송례초"],"m":["위례한빛중","위례중앙중","송례중"],"h":["위례한빛고","복정고","문현고"],"subj":{"국어":["초등","중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["중등"]},"open":"평일 오후 2시 이후","wk":"토요일가능","slug":"위례점","dslug":"changgok-dong","sido":"경기도","alias":"","areatype":"동"},{"id":129,"dong":"상현동","sgg":"용인시 수지구","name":"상현점와와학습코칭학원","office":"용인교육지원청 등록 제4241-1호","addr":"경기도 용인시 수지구 상현동 만현로 120  4층 410호","e":["솔개초","상현초","이현초"],"m":["서원중","소현중","이현중","성복중"],"h":["상현고","서원고","풍덕고","이의고","홍천고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일 가능","slug":"상현점","dslug":"sanghyeon-dong","sido":"경기도","alias":"","areatype":"동"},{"id":130,"dong":"북변동","sgg":"김포시","name":"사우점와와학습코칭학원","office":"김포교육지원청 등록 제1769호","addr":"경기 김포시 사우중로 77  삼정사이버프라자 304","e":["금파초","향산초"],"m":["금파중","김포중"],"h":["사우고","풍무고","고촌고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"일요일만 가능","slug":"사우점","dslug":"bukbyeon-dong","sido":"경기도","alias":"","areatype":"동"},{"id":131,"dong":"풍덕천동","sgg":"용인시 수지구","name":"수지점더블유플러스학원","office":"용인교육지원청 등록 제5126호","addr":"경기 용인시 수지구 진산로 106  훼미리빌딩 512호,513호,514호","e":[],"m":["이현중","수지중","정평중"],"h":["성복고","풍덕고","수지고","죽전고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토,일 둘다 가능","slug":"수지점(W+)","dslug":"pungdeokcheon-dong","sido":"경기도","alias":"","areatype":"동"},{"id":132,"dong":"새롬동","sgg":"","name":"새롬와와학습코칭학원","office":"세종특별자치시교육청 등록 제1211호","addr":"세종특별자치시 새롬중앙로 62-15  해피라움W 305호","e":["새뜸초","새롬초"],"m":["새뜸중","새롬중"],"h":["새롬고","다정고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 50분 이후","wk":"주말불가","slug":"새롬점","dslug":"saerom-dong","sido":"세종","alias":"","areatype":"동"},{"id":133,"dong":"울산 삼산동","sgg":"남구","name":"삼산점와와학습코칭학원","office":"울산강남교육지원청 등록 제6001호","addr":"울산광역시 남구 삼산동 돋질로 300  4층","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"주말불가","slug":"삼산점","dslug":"samsan-dong-ulsan","sido":"울산","alias":"","areatype":"동"},{"id":134,"dong":"상남동","sgg":"창원시 성산구","name":"상남점와와학습코칭학원","office":"창원교육지원청 등록 제1020호","addr":"경남 창원시 성산구 마디미동로 25  비전빌딩 302호","e":["외동초"],"m":["상남중","토월중","웅남중"],"h":["창원중앙여고","남고","신월고","토월고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"상남점","dslug":"sangnam-dong","sido":"경남","alias":"","areatype":"동"},{"id":135,"dong":"향남읍","sgg":"화성시","name":"향남점와와학습코칭학원","office":"화성오산교육지원청 등록 제3567호","addr":"경기 화성시 향남읍 발안로 103-6  J&H빌딩 402호","e":["한울초","도이초"],"m":["발안중","향남중","하길중","화성중"],"h":["향남고","향일고","하길고","발안바이오고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"주말불가","slug":"향남점","dslug":"hyangnameup","sido":"경기도","alias":"향남신도시","areatype":"읍면"},{"id":136,"dong":"온천동","sgg":"동래구","name":"동래점와와학습코칭학원","office":"동래교육지원청 등록 제4888호","addr":"부산광역시 동래구 온천동 충렬대로 129-1  한야빌딩 3","e":["내산초"],"m":["내성중","유락여중","동래중","동해중"],"h":["내성고","중앙여고","동래고","부산전자고"],"subj":{"국어":["중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일가능, 일요일가능","slug":"동래점","dslug":"oncheon-dong","sido":"부산","alias":"","areatype":"동"},{"id":137,"dong":"장곡동","sgg":"시흥시","name":"와와학습코칭학원","office":"시흥교육지원청 등록 제 시871호","addr":"경기 시흥시 진말로 7  중앙프라자 3층 305호, 306호","e":["장곡초","진말초"],"m":["응곡중","장곡중","가온중"],"h":["장곡고","능곡고","시흥고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"]},"open":"평일 오후 4시 30분 이후","wk":"토.일 둘다불가","slug":"장곡점","dslug":"janggok-dong","sido":"경기도","alias":"","areatype":"동"},{"id":138,"dong":"갈산동","sgg":"이천시","name":"와와학습코칭갈산학원","office":"이천교육지원청 등록 제1127호","addr":"경기도 이천시 갈산동 영창로 314  629-2외 2필지 주공프라자 504호","e":["안흥초","설봉초"],"m":["이천중","설봉중","증포중"],"h":["제일고","이현고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"갈산점","dslug":"galsan-dong","sido":"경기도","alias":"","areatype":"동"},{"id":139,"dong":"금촌동","sgg":"파주시","name":"와와학습코칭학원(금릉점)","office":"파주교육지원청 등록 제1594호","addr":"경기 파주시 금빛로 24-27  제일메디컬 502","e":["금릉초","금화초","새금초","금촌초"],"m":["금릉중","금촌중","문산중"],"h":["금촌고","문산제일고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["고등"],"사회":["중등","고등"]},"open":"평일오후1시이후","wk":"토요일가능","slug":"금릉점","dslug":"geumchon-dong","sido":"경기도","alias":"","areatype":"동"},{"id":140,"dong":"상동","sgg":"부천시 원미구","name":"반달점와와학습코칭보습학원","office":"부천교육지원청 등록 제6730호","addr":"경기 부천시 원미구 상일로 69  반달마을 제상가동 제 3층 제 304호","e":["부인초","상도초"],"m":["부인중","상동중"],"h":["상원고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"반달점","dslug":"sang-dong","sido":"경기도","alias":"","areatype":"동"},{"id":141,"dong":"관평동","sgg":"유성구","name":"관평점와와학습코칭학원","office":"대전서부교육지원청 등록 제 서4761호","addr":"대전 유성구 관평2로 46  밸리타운 501","e":["동화초","관평초"],"m":["동화중","관평중"],"h":["중일고","용산고"],"subj":{"국어":["초등","중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"관평점","dslug":"gwanpyeong-dong","sido":"대전","alias":"","areatype":"동"},{"id":142,"dong":"개신동","sgg":"청주시 서원구","name":"와와학습코칭센터학원","office":"청주교육지원청 등록 제4620호","addr":"충청북도 청주시 서원구 개신동 경신로 31-1  402호","e":["개신초","서경초","가경초","죽림초","서원초"],"m":["가경중","서경중","경덕중","사대부중","성화중","서원중"],"h":["서원고","사대부고","청주고","중앙여고","운호고","봉명고","흥덕고","세광고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토,일 가능","slug":"개신점","dslug":"gaesin-dong","sido":"충북","alias":"","areatype":"동"},{"id":143,"dong":"상동","sgg":"부천시 원미구","name":"와와학습코칭상동보습학원","office":"부천교육지원청 등록 제5950호","addr":"경기 부천시 원미구 송내대로265번길 67  월드컵타운 305호","e":["석천초  상인초"],"m":["석천중 상동중 상일중 부인중"],"h":["상동고 상일고 상원고 중흥고 중원고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후2시반 이후","wk":"토요일가능","slug":"상동점","dslug":"sang-dong","sido":"경기도","alias":"","areatype":"동"},{"id":144,"dong":"논현동","sgg":"남동구","name":"와와학습코칭인천논현학원","office":"인천동부교육지원청 등록 제3283호","addr":"인천 남동구 청능대로 559  2","e":["동방초","원동초"],"m":["고잔중"],"h":["고잔고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일 가능","slug":"논현점","dslug":"nonhyeon-dong","sido":"인천","alias":"","areatype":"동"},{"id":145,"dong":"광명동","sgg":"광명시","name":"광명점와와학습코칭학원","office":"광명교육지원청 등록 제1964호","addr":"경기 광명시 광명로 823  광명현대타운 7층 701호","e":[],"m":["광남중","광문중"],"h":["광문고"],"subj":{"국어":["초등","중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 4시 이후","wk":"주말불가","slug":"광명점","dslug":"gwangmyeong-dong","sido":"경기도","alias":"","areatype":"동"},{"id":146,"dong":"정평동","sgg":"경산시","name":"와와학습코칭학원","office":"경산교육지원청 등록 제941호","addr":"경북 경산시 대학로 23  월드스퀘어 302","e":["사월초"],"m":["경산중","사동중","경산여중"],"h":["경산고","사동고","경산여고","문경고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일 가능","slug":"정평점","dslug":"jeongpyeong-dong","sido":"경북","alias":"","areatype":"동"},{"id":147,"dong":"영천동","sgg":"화성시","name":"영천점와와학습코칭학원","office":"화성오산교육지원청 등록 제2851호","addr":"경기 화성시 동탄순환대로 704  성산에이타워 제4층 제 403호","e":["한백초","다원초"],"m":["한백중","다원중"],"h":["한백고","이산고","창의고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일가능","slug":"영천점","dslug":"yeongcheon-dong","sido":"경기도","alias":"","areatype":"동"},{"id":148,"dong":"송도동","sgg":"연수구","name":"WAWA와와학습코칭인천송도점학원","office":"인천동부교육지원청 등록 제3284호","addr":"인천 연수구 해돋이로 165  차오름프라자 302","e":["신정초"],"m":["신정중"],"h":["연송고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일 가능","slug":"송도점","dslug":"songdo-dong","sido":"인천","alias":"","areatype":"동"},{"id":149,"dong":"둔산동","sgg":"서구","name":"와와학습코칭센터학원","office":"대전서부교육지원청 등록 제 서4002호","addr":"대전광역시 서구 둔산동 둔산로 142  신화빌딩 401호","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"토요일 수업 가능","slug":"둔산점","dslug":"dunsan-dong","sido":"대전","alias":"","areatype":"동"},{"id":150,"dong":"관저동","sgg":"서구","name":"관저점와와학습코칭학원","office":"대전서부교육지원청 등록 제 서4277호","addr":"대전 서구 구봉로 133  1542번지 205호","e":[],"m":[],"h":["서일고","서일여고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등"]},"open":"평일 오후 1시 이후","wk":"토요일 가능","slug":"관저점","dslug":"gwanjeo-dong","sido":"대전","alias":"","areatype":"동"},{"id":151,"dong":"이서면","sgg":"완주군","name":"전주혁신점와와학습코칭학원","office":"완주교육지원청 제 454호","addr":"전북특별자치도 완주군 이서면 출판로 42  제 4층 제 402호","e":[],"m":["양현중","삼우중","만성중"],"h":["양현고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"전주혁신점","dslug":"iseomyeon","sido":"전북","alias":"전주완주혁신도시","areatype":"읍면"},{"id":152,"dong":"주엽동","sgg":"고양시 일산서구","name":"주엽점와와학습코칭학원","office":"고양교육지원청 등록 제5403호","addr":"경기도 고양시 일산서구 주엽동 주화로 88  502호","e":["강선초"],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 30분 이후","wk":"수학 과학 / 토요일","slug":"주엽점","dslug":"juyeop-dong","sido":"경기도","alias":"","areatype":"동"},{"id":153,"dong":"주엽동","sgg":"고양시 일산서구","name":"주엽2호와와학습코칭학원","office":"고양교육지원청 등록 제5826호","addr":"경기 고양시 일산서구 중앙로 1413  동영빌딩 10층 1003","e":["강선초"],"m":[],"h":[],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 2시 30분 이후","wk":"영어 국어 / 토요일","slug":"주엽2호점","dslug":"juyeop-dong","sido":"경기도","alias":"","areatype":"동"},{"id":154,"dong":"다산동","sgg":"남양주시","name":"다산점와와학습코칭학원","office":"구리남양주교육지원청 등록 제4125호","addr":"경기 남양주시 다산중앙로146번길 12-14  다산메트로타워 604호","e":["다산초"],"m":["다산중"],"h":["다산고","도농고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"주말불가","slug":"다산점","dslug":"dasan-dong","sido":"경기도","alias":"","areatype":"동"},{"id":155,"dong":"비산동","sgg":"안양시 동안구","name":"와와학습코칭비산센터학원","office":"안양과천교육지원청 등록 제 2017-063호","addr":"경기 안양시 동안구 관악대로 91  대림타워 1102호","e":["중앙초"],"m":["비산중","부흥중","부림중","신성중"],"h":["양명여고","양명고","관양고","성문고","동안고"],"subj":{"국어":["초등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 4시 이후","wk":"주말불가","slug":"비산점","dslug":"bisan-dong","sido":"경기도","alias":"","areatype":"동"},{"id":156,"dong":"두정동","sgg":"천안시 서북구","name":"와와학습코칭두정점학원","office":"천안교육지원청 등록 제3444호","addr":"충청남도 천안시 서북구 두정동 봉정로 382  성광빌딩 3층","e":["두정초","신대초"],"m":["두정중","성성중","성정중"],"h":["오성고","두정고","신당고","업성고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"두정점","dslug":"dujeong-dong","sido":"충남","alias":"","areatype":"동"},{"id":157,"dong":"무실동","sgg":"원주시","name":"와와학습코칭학원원주시청점","office":"원주교육지원청 등록 제2605호","addr":"강원특별자치도 원주시 시청로 22  2층 201","e":["만대초","무실초"],"m":["대성중","평원중","원주여중","남원주중"],"h":["대성고","육민관고","북원여고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 2시 30분 이후","wk":"주말불가","slug":"원주시청점","dslug":"musil-dong","sido":"강원","alias":"","areatype":"동"},{"id":158,"dong":"수청동","sgg":"오산시","name":"오산대역점와와학습코칭학원","office":"화성오산교육지원청 등록 제3851호","addr":"경기 오산시 내삼미로 85  우정프라자 2","e":["세미초","화성초","수청초"],"m":["매홀중","세마중","문시중","대호중"],"h":["매홀고","세교고","오산고","운천고","운암고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"주말협의","slug":"오산대역점","dslug":"sucheong-dong","sido":"경기도","alias":"","areatype":"동"},{"id":159,"dong":"신창동","sgg":"광산구","name":"와와학습코칭신창학원","office":"광주서부교육지원청 등록 제6884호","addr":"광주 광산구 신창로 129  상민빌딩 302","e":["신창초","수문초"],"m":["진흥중","신창중","진흥중"],"h":["숭덕고","성덕고","운남고","장덕고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"]},"open":"평일 오후 4시 이후","wk":"토요일 수업","slug":"신창점","dslug":"sinchang-dong","sido":"광주","alias":"","areatype":"동"},{"id":160,"dong":"동천동","sgg":"북구","name":"칠곡점와와학습코칭학원","office":"대구서부교육지원청 등록 제2020-4298호","addr":"대구 북구 구암로 149  6층","e":["관음초"],"m":["구암중","관천중","운암중"],"h":["구암고","함지고","영송여고"],"subj":{"국어":["초등","중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일 가능","slug":"칠곡점","dslug":"dongcheon-dong","sido":"대구","alias":"","areatype":"동"},{"id":161,"dong":"동패동","sgg":"파주시","name":"운정점와와학습코칭학원","office":"파주교육지원청 등록 제1424호","addr":"경기 파주시 동패동  1758-1 삼융프라자2 302호","e":["한가람초"],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"토요일 영어만 가능","slug":"운정점","dslug":"dongpae-dong","sido":"경기도","alias":"","areatype":"동"},{"id":162,"dong":"다산동","sgg":"남양주시","name":"다산지금점와와학습코칭학원","office":"구리남양주교육지원청 등록 제4349-1호","addr":"경기 남양주시 다산지금로 139  3층 308호, 309호","e":["다산한강초"],"m":["다산한강중"],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 4시 이후","wk":"주말불가","slug":"다산지금점","dslug":"dasan-dong","sido":"경기도","alias":"","areatype":"동"},{"id":163,"dong":"만촌동","sgg":"수성구","name":"수성만촌점와와학습코칭학원","office":"대구동부교육지원청 등록 제6028호","addr":"대구 수성구 화랑로8길 11-11  7층","e":[],"m":["동중"],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"주말불가","slug":"수성만촌점","dslug":"manchon-dong","sido":"대구","alias":"","areatype":"동"},{"id":164,"dong":"천천동","sgg":"수원시 장안구","name":"천천와와학습코칭학원","office":"수원교육지원청 등록 제6090-1호","addr":"경기 수원시 장안구 덕영대로535번길 34  천천그린프라자 제5층 제 502호","e":["천천초"],"m":["천천중","대평중"],"h":["천천고","영생고","대평고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일가능","slug":"천천점","dslug":"cheoncheon-dong","sido":"경기도","alias":"","areatype":"동"},{"id":165,"dong":"산남동","sgg":"청주시 서원구","name":"산남점와와학습코칭학원","office":"청주교육지원청 등록 제4696호","addr":"충청북도 청주시 서원구 산남동 산남로 18  이화빌딩 5층","e":["샛별초"],"m":["수곡중 산남중"],"h":["충북고 운호고 충북여고 산남고"],"subj":{"국어":["초등","중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"토요일가능, 일요일가능","slug":"산남점","dslug":"sannam-dong","sido":"충북","alias":"","areatype":"동"},{"id":166,"dong":"석사동","sgg":"춘천시","name":"석사2호점와와학습코칭학원","office":"춘천교육지원청 등록 제1593호","addr":"강원특별자치도 춘천시 지석로 85  703호","e":["성림초","성원초","봄내초"],"m":["대룡중","우석중","남춘천중","남춘천여중","춘천중","강원중"],"h":["강원고","사대부고","춘고","춘여고","봉의고","성수여고","유봉여고"],"subj":{},"open":"평일 오후 3시 30분 이후","wk":"토요일 일부 가능","slug":"석사점","dslug":"seoksa-dong","sido":"강원","alias":"","areatype":"동"},{"id":167,"dong":"후평동","sgg":"춘천시","name":"후평점와와학습코칭학원","office":"춘천교육지원청 등록 제1741호","addr":"강원특별자치도 춘천시 춘천로 316  춘천더샵아파트상가2동 304.305","e":[],"m":["후평중","봉의중","강원중"],"h":["강원고","춘천여고","봉의고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 1시 이후","wk":"일요일 일부 가능","slug":"후평점","dslug":"hupyeong-dong","sido":"강원","alias":"","areatype":"동"},{"id":168,"dong":"옥계동","sgg":"구미시","name":"옥계점와와학습코칭학원","office":"구미교육지원청 등록 제2536호","addr":"경북 구미시 산호대로31길 16  2","e":["동부초"],"m":["해마루중","옥계중"],"h":["산동고","오상고","금오여고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일가능","slug":"옥계점","dslug":"okgye-dong","sido":"경북","alias":"","areatype":"동"},{"id":169,"dong":"읍내동","sgg":"당진시","name":"당진중앙와와학습코칭학원","office":"당진교육지원청 등록 제617호","addr":"충남 당진시 당진중앙2로 211-5  효명프라자 404호","e":["탑동초"],"m":["호서중","당진중"],"h":["호서고","당진고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"당진중앙점","dslug":"eupnae-dong","sido":"충남","alias":"","areatype":"동"},{"id":170,"dong":"망월동","sgg":"하남시","name":"미사점와와학습코칭학원","office":"광주하남교육지원청 등록 제1913호","addr":"경기 하남시 미사강변대로 212  미사센트럴프라자 309","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"미사점","dslug":"mangwol-dong","sido":"경기도","alias":"","areatype":"동"},{"id":171,"dong":"영통동","sgg":"수원시 영통구","name":"와와학습코칭학원","office":"수원교육지원청 등록 제6117호","addr":"경기도 수원시 영통구 영통동 봉영로 1623  드림피아빌딩 301호, 302호 1/2","e":["영덕초"],"m":["흥덕중","서천중"],"h":["영덕고","청명고","태장고","흥덕고","서천고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 30분 이후","wk":"토요일가능","slug":"영통점","dslug":"yeongtong-dong","sido":"경기도","alias":"","areatype":"동"},{"id":172,"dong":"망포동","sgg":"수원시 영통구","name":"망포와와학습코칭학원","office":"수원교육지원청 등록 제6338호","addr":"경기도 수원시 영통구 망포동 영통로 127  센터프라자 401호","e":["잠원초","망포초","대선초"],"m":["영동중","잠원중","망포중","동학중"],"h":["태장고","망포고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"주말불가","slug":"망포점","dslug":"mangpo-dong","sido":"경기도","alias":"","areatype":"동"},{"id":173,"dong":"교동","sgg":"강릉시","name":"와와학습코칭학원","office":"강릉교육지원청 등록 제1386호","addr":"강원특별자치도 강릉시 정원로 44  202호","e":["율곡초","경포초"],"m":["관동중","율곡중","해람중","솔올중","경포중"],"h":["강여고","강일여고","명륜고","제일고","강릉고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"주말불가","slug":"강릉교동점","dslug":"gyo-dong","sido":"강원","alias":"","areatype":"동"},{"id":174,"dong":"호매실동","sgg":"수원시 권선구","name":"서수원와와학습코칭학원","office":"수원교육지원청 등록 제6949호","addr":"경기 수원시 권선구 호매실로104번길 90  JD타워 205호","e":["능실초","금호초"],"m":["오현초호매실중","능실중","영신중","고색중"],"h":["호매실고","영신여고","고색고","율천고","동우여고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등"]},"open":"평일 오후 1시 이후","wk":"보강수업","slug":"서수원점","dslug":"homaesil-dong","sido":"경기도","alias":"","areatype":"동"},{"id":175,"dong":"성사동","sgg":"고양시 덕양구","name":"원당점와와학습코칭학원","office":"고양교육지원청 등록 제5951호","addr":"경기 고양시 덕양구 고양대로1384번길 7-5  서강프라자 502호","e":["성라초 성사초"],"m":["화수중 성사중 원당중"],"h":["성사고 화수고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등","고등"]},"open":"평일오후3시이후","wk":"토요일가능","slug":"원당점","dslug":"seongsa-dong","sido":"경기도","alias":"","areatype":"동"},{"id":176,"dong":"송도동","sgg":"연수구","name":"송도점더블유플러스학원","office":"인천동부교육지원청 등록 제3518호","addr":"인천 연수구 해돋이로 160-6  꿈에계단 702호 일부(송도동)","e":["신정초"],"m":["신정중"],"h":["연송고"],"subj":{"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"가능","slug":"송도점(W+)","dslug":"songdo-dong","sido":"인천","alias":"","areatype":"동"},{"id":177,"dong":"운양동","sgg":"김포시","name":"운양점와와학습코칭학원","office":"김포교육지원청 등록 제1913호","addr":"경기 김포시 김포한강11로 288-37  헤리움리버테라스 205호","e":["하늘빛초","청수초"],"m":["하늘빛중","운양중","푸른솔중"],"h":["제일고","운양고","운유고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일만 가능","slug":"운양점","dslug":"unyang-dong","sido":"경기도","alias":"","areatype":"동"},{"id":178,"dong":"도안동","sgg":"서구","name":"도안점와와학습코칭학원","office":"대전서부교육지원청 등록 제 서4790호","addr":"대전 서구 동서대로 692  에프엠프라임 1차 501","e":["흥도초"],"m":["유성중","봉명중","도안중"],"h":["유성고","도안고","서대전여고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 4시 이후","wk":"토요일 진행","slug":"도안점","dslug":"doan-dong","sido":"대전","alias":"","areatype":"동"},{"id":179,"dong":"대야동","sgg":"시흥시","name":"시흥대야점와와학습코칭학원","office":"시흥교육지원청 등록 제 시1277호","addr":"경기 시흥시 은행로167번길 7  크리스탈 빌딩 503호,504호","e":["은계초","은행초"],"m":["은행중","은계중"],"h":["은행고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"일요일 영어만 가능","slug":"시흥대야점","dslug":"daeya-dong","sido":"경기도","alias":"","areatype":"동"},{"id":180,"dong":"둔산동","sgg":"서구","name":"둔산점더블유플러스학원","office":"대전서부교육지원청 등록 제 서4833호","addr":"대전 서구 둔산로 130  803호","e":[],"m":[],"h":[],"subj":{"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 2시 30분 이후","wk":"토요일 가능","slug":"둔산점(W+)","dslug":"dunsan-dong","sido":"대전","alias":"","areatype":"동"},{"id":181,"dong":"반여동","sgg":"해운대구","name":"반여점와와학습코칭학원","office":"해운대교육지원청 등록 제3955호","addr":"부산 해운대구 반여로 102  경성빌딩 501호","e":["인지초","장산초","무정초"],"m":["장산중","인지중"],"h":["반여고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["중등"]},"open":"평일 오후 2시 이후","wk":"주말불가","slug":"반여점","dslug":"banyeo-dong","sido":"부산","alias":"","areatype":"동"},{"id":182,"dong":"화명동","sgg":"북구","name":"화명점와와학습코칭학원","office":"부산북부교육지원청 등록 제2830호","addr":"부산 북구 금곡대로285번길 19  리버사이드빌딩 504","e":["와석초","학사초","용수초"],"m":["명진중","화명중","용수중","화신중"],"h":["화명고","성동고","낙동고","금명여고","금곡고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["중등"]},"open":"평일 오후 3시 이후","wk":"주말불가","slug":"화명점","dslug":"hwamyeong-dong","sido":"부산","alias":"","areatype":"동"},{"id":183,"dong":"보라동","sgg":"용인시 기흥구","name":"보라점와와학습코칭학원","office":"용인교육지원청 등록 제4991호","addr":"경기 용인시 기흥구 사은로126번길 6  신원프라자 303호","e":["나곡초"],"m":["나곡중","보라중","상갈중"],"h":["보라고","신갈고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일가능","slug":"보라점","dslug":"bora-dong","sido":"경기도","alias":"","areatype":"동"},{"id":184,"dong":"대구 장기동","sgg":"달서구","name":"대구장기점와와학습코칭학원","office":"대구남부교육지원청 등록 제2020-80호","addr":"대구 달서구 장기로 252  장기협성휴포레 2층 209,210","e":["장동초","장기초","성당초"],"m":["원화중"],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["중등"],"사회":["중등"]},"open":"평일 오후 12시 이후","wk":"토요일 가능","slug":"대구장기점","dslug":"janggi-dong-daegu","sido":"대구","alias":"","areatype":"동"},{"id":185,"dong":"소사본동","sgg":"부천시 소사구","name":"범박점와와학습코칭보습학원","office":"부천교육지원청 등록 제6495호","addr":"경기 부천시 소사구 은성로 132  5층","e":["창영초","소안초","소사초","복사초"],"m":["일신중","소사중","부일중"],"h":["시온고","소사고","범박고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"가능","slug":"범박점","dslug":"sosabon-dong","sido":"경기도","alias":"","areatype":"동"},{"id":186,"dong":"창곡동","sgg":"성남시 수정구","name":"위례창곡점와와학습코칭학원","office":"성남교육지원청 등록 제6458호","addr":"경기 성남시 수정구 위례동로 141  우성메디피아 401호","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일 가능(시간협의)","slug":"위례창곡점","dslug":"changgok-dong","sido":"경기도","alias":"","areatype":"동"},{"id":187,"dong":"반곡동","sgg":"원주시","name":"혁신점와와학습코칭학원","office":"원주교육지원청 등록 제2762호","addr":"강원특별자치도 원주시 입춘로 110  파라다이스프라자 305호","e":["버들초","반고초"],"m":["버들중","반곡중"],"h":[],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"주말불가","slug":"혁신점","dslug":"bangok-dong","sido":"강원","alias":"","areatype":"동"},{"id":188,"dong":"원흥동","sgg":"고양시 덕양구","name":"원흥점와와학습코칭학원","office":"고양교육지원청 등록 제6096호","addr":"경기 고양시 덕양구 권율대로 672  원흥역봄오피스텔 217호","e":["원흥초","삼송초"],"m":["원흥중","고양중"],"h":["신원고","서정고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일 가능","slug":"원흥점","dslug":"wonheung-dong","sido":"경기도","alias":"","areatype":"동"},{"id":189,"dong":"수월동","sgg":"거제시","name":"거제수월점와와학습코칭학원","office":"거제교육지원청 등록 제1558호","addr":"경남 거제시 수양로 462  3층","e":["수월초","제산초"],"m":["수월중","거제중앙중"],"h":["거제중앙고","연초고","상문고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 12시 이후","wk":"토요일만 가능","slug":"거제수월점","dslug":"suwol-dong","sido":"경남","alias":"","areatype":"동"},{"id":190,"dong":"덕이동","sgg":"고양시 일산서구","name":"덕이점와와학습코칭학원","office":"고양교육지원청 등록 제6169호","addr":"경기 고양시 일산서구 하이파크2로 40  금문프라자 804호","e":["한산초","덕이초","백송초"],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"토요일 : 고등모의고사 상시 특강(구문독해 실력향상>내신도 자연상승! 수능연습!)","slug":"덕이점","dslug":"deogi-dong","sido":"경기도","alias":"","areatype":"동"},{"id":191,"dong":"신원동","sgg":"고양시 덕양구","name":"삼송점와와학습코칭학원","office":"고양교육지원청 등록 제6173호","addr":"경기 고양시 덕양구 신원로 36  명승세도나3 701호","e":["신원초"],"m":["신원중"],"h":["신원고"],"subj":{"국어":["초등","중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등"]},"open":"평일 오후 2시 이후","wk":"주말  수학 ,과학가능","slug":"삼송점","dslug":"sinwon-dong","sido":"경기도","alias":"","areatype":"동"},{"id":192,"dong":"진월동","sgg":"남구","name":"진월점와와학습코칭센터학원","office":"광주서부교육지원청 등록 제7193호","addr":"광주 남구 광복마을길 47  4층","e":["진월초","주월초"],"m":["동성여중","주월중"],"h":["대광여고","동성고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일가능","slug":"진월점","dslug":"jinwol-dong","sido":"광주","alias":"","areatype":"동"},{"id":193,"dong":"이충동","sgg":"평택시","name":"이충점와와학습코칭학원","office":"평택교육지원청 등록 제 2599호","addr":"경기 평택시 이충로 49-31  삼원프라자 201호","e":[],"m":["효명중","이충중","은혜중"],"h":["이충고","은혜고","효명고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 12시 이후","wk":"일요일가능","slug":"이충점","dslug":"ichung-dong","sido":"경기도","alias":"","areatype":"동"},{"id":194,"dong":"신현동","sgg":"서구","name":"루원시티점와와학습코칭학원","office":"인천서부교육지원청 등록 서부 제2212호","addr":"인천 서구 새오개로111번안길 23  대릉빌딩 302호","e":["가현초"],"m":["신형중","신현여중","가현중"],"h":["신현고"],"subj":{"국어":["고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"주말불가","slug":"루원시티점","dslug":"sinhyeon-dong","sido":"인천","alias":"","areatype":"동"},{"id":195,"dong":"복현동","sgg":"북구","name":"복현점와와학습코칭학원","office":"대구광역시서부교육지원청 제2024-4559호","addr":"대구 북구 동북로 247  이편한세상복현 상가동 305호","e":["복현초"],"m":["북중","성광중","산격중"],"h":["경상고","성광고","영진고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"주말불가","slug":"복현점","dslug":"bokhyeon-dong","sido":"대구","alias":"","areatype":"동"},{"id":196,"dong":"진접읍","sgg":"남양주시","name":"진접점와와학습코칭학원","office":"경기도구리남양주교육지원청등록 제4552호","addr":"경기 남양주시 진접읍 해밀예당1로 171  제일프라자 203호","e":["해밀초 화봉초"],"m":["풍양중 주곡중"],"h":["진접고 오남고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후3시 이후","wk":"주말불가","slug":"진접점","dslug":"jinjeobeup","sido":"경기도","alias":"진접지구","areatype":"읍면"},{"id":197,"dong":"사직동","sgg":"동래구","name":"사직점와와학습코칭학원","office":"동래교육지원청 등록 제5468호","addr":"부산 동래구 사직로 80  222동 311호 (사직쌍용예가아파트 상가)","e":["예원초","사직초"],"m":["사직중","사직여중"],"h":["사직고","사직여고","동인고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 1시 30분 이후","wk":"토요일가능","slug":"사직점","dslug":"sajik-dong","sido":"부산","alias":"","areatype":"동"},{"id":198,"dong":"와동동","sgg":"파주시","name":"운정호수점와와학습코칭센터학원","office":"경기도파주교육지원청 등록 제1878호","addr":"경기 파주시 경의로1240번길 37-1  명품프라자3차 605호","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"토요일만 가능","slug":"운정호수점","dslug":"wadong-dong","sido":"경기도","alias":"","areatype":"동"},{"id":199,"dong":"탄벌동","sgg":"광주시","name":"탄벌점와와학습코칭학원","office":"광주하남교육지원청 등록 제2007호","addr":"경기 광주시 벌원길 61  2층","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"]},"open":"평일 오후 3시 이후","wk":"주말불가","slug":"탄벌점","dslug":"tanbeol-dong","sido":"경기도","alias":"","areatype":"동"},{"id":200,"dong":"남외동","sgg":"중구","name":"남외점와와학습코칭학원","office":"울산강북교육지원청 등록 제5626호","addr":"울산 중구 남외3길 15  남외프라자 401호","e":["남외초"],"m":["남외중","울산중"],"h":["울산고","가온고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후2시 이후","wk":"주말불가","slug":"남외점","dslug":"namoe-dong","sido":"울산","alias":"","areatype":"동"},{"id":201,"dong":"영덕동","sgg":"용인시 기흥구","name":"흥덕점와와학습코칭학원","office":"용인교육지원청 등록 제4989호","addr":"경기 용인시 기흥구 흥덕2로 85  우연프라자 201호","e":["샘말초","석현초","흥덕초","매원초"],"m":["흥덕중","다산중","광교호수중","상현중"],"h":["흥덕고","기흥고","신갈고","상현고","매원고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등","고등"],"사회":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토요일만 가능","slug":"흥덕점","dslug":"yeongdeok-dong","sido":"경기도","alias":"","areatype":"동"},{"id":202,"dong":"반송동","sgg":"화성시","name":"반송점와와학습코칭학원","office":"화성오산교육지원청 등록 제3130호","addr":"경기도 화성시 반송동 동탄원천로 163  503호","e":[],"m":[],"h":[],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"],"과학":["초등","중등"],"사회":["초등","중등","고등"]},"open":"평일 오후 2시 이후","wk":"국,과 / 토요일","slug":"반송점","dslug":"bansong-dong","sido":"경기도","alias":"","areatype":"동"},{"id":203,"dong":"돈암동","sgg":"성북구","name":"돈암점와와학습코칭학원","office":"성북강북교육지원청 등록 제2017-43호","addr":"서울특별시 성북구 돈암동 동소문로 190  중앙빌딩 201호","e":["개운초"],"m":["개운중","성신여중","고명중"],"h":["용문고","사대부고","성신여고","고대부고"],"subj":{"국어":["초등","중등","고등"],"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 3시 이후","wk":"토.일 조율가능","slug":"돈암점","dslug":"donam-dong","sido":"서울","alias":"","areatype":"동"},{"id":204,"dong":"동소문동7가","sgg":"성북구","name":"동소문점와와학습코칭학원","office":"성북강북교육지원청 등록 제2017-39호","addr":"서울 성북구 아리랑로7길 5  4층","e":["정덕초","우촌초","정수초"],"m":["성신여중","동구여중","삼선중","고명중"],"h":["성신여고","홍대부고","고대부고","한성여고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후 2시 30분 이후","wk":"주말불가","slug":"동소문점","dslug":"dongsomundong7ga","sido":"서울","alias":"","areatype":"가"},{"id":205,"dong":"상암동","sgg":"마포구","name":"와와학습코칭센터학원","office":"서울서부교육지원청 등록 제022015001127호","addr":"서울특별시 마포구 상암동 상암산로1길 73  202호","e":["중동초","상지초","상암초"],"m":["상암중","중암중","성산중","성사중","덕은한강중"],"h":["상암고","예일여고","대성고","숭실고","가재울고"],"subj":{"영어":["초등","중등","고등"],"수학":["초등","중등","고등"]},"open":"평일 오후3시 이후","wk":"주말불가","slug":"상암점","dslug":"sangam-dong","sido":"서울","alias":"","areatype":"동"}];
const DONG_SLUG = {"권선구 금곡동": "geumgok-dong-gwonseon", "분당구 금곡동": "geumgok-dong-bundang", "인천 삼산동": "samsan-dong-incheon", "원미구 중동": "jung-dong-wonmi", "기흥구 중동": "jung-dong-giheung", "경기도 장기동": "janggi-dong-gyeonggi", "울산 삼산동": "samsan-dong-ulsan", "대구 장기동": "janggi-dong-daegu", "가경동": "gagyeong-dong", "갈매동": "galmae-dong", "갈산동": "galsan-dong", "개신동": "gaesin-dong", "거의동": "geoui-dong", "고잔동": "gojan-dong", "관저동": "gwanjeo-dong", "관평동": "gwanpyeong-dong", "광명동": "gwangmyeong-dong", "교동": "gyo-dong", "구갈동": "gugal-dong", "구월동": "guwol-dong", "구의동": "guui-dong", "국우동": "gugu-dong", "금곡동": "geumgok-dong", "금암동": "geumam-dong", "금촌동": "geumchon-dong", "남가좌동": "namgajwa-dong", "남외동": "namoe-dong", "노형동": "nohyeong-dong", "논현동": "nonhyeon-dong", "다산동": "dasan-dong", "단구동": "dangu-dong", "단대동": "dandae-dong", "당산동5가": "dangsandong5ga", "대야동": "daeya-dong", "덕이동": "deogi-dong", "덕풍동": "deokpung-dong", "도안동": "doan-dong", "돈암동": "donam-dong", "동백동": "dongbaek-dong", "동소문동7가": "dongsomundong7ga", "동천동": "dongcheon-dong", "동춘동": "dongchun-dong", "동패동": "dongpae-dong", "두정동": "dujeong-dong", "두호동": "duho-dong", "둔산동": "dunsan-dong", "마곡동": "magok-dong", "만촌동": "manchon-dong", "망월동": "mangwol-dong", "망포동": "mangpo-dong", "매탄동": "maetan-dong", "명일동": "myeongil-dong", "목동": "mok-dong", "목동동": "mokdong-dong", "무실동": "musil-dong", "미아동": "mia-dong", "반곡동": "bangok-dong", "반송동": "bansong-dong", "반여동": "banyeo-dong", "배곧동": "baegot-dong", "별내동": "byeolnae-dong", "병점동": "byeongjeom-dong", "보라동": "bora-dong", "복대동": "bokdae-dong", "복산동": "boksan-dong", "복현동": "bokhyeon-dong", "봉담읍": "bongdameup", "봉무동": "bongmu-dong", "봉산동": "bongsan-dong", "부발읍": "bubaleup", "부평동": "bupyeong-dong", "북변동": "bukbyeon-dong", "불당동": "buldang-dong", "비산동": "bisan-dong", "비전동": "bijeon-dong", "사동": "sa-dong", "사직동": "sajik-dong", "산남동": "sannam-dong", "산본동": "sanbon-dong", "산척동": "sancheok-dong", "삼산동": "samsan-dong", "상남동": "sangnam-dong", "상동": "sang-dong", "상암동": "sangam-dong", "상현동": "sanghyeon-dong", "새롬동": "saerom-dong", "서신동": "seosin-dong", "석동": "seok-dong", "석사동": "seoksa-dong", "선암동": "seonam-dong", "성남동": "seongnam-dong", "성사동": "seongsa-dong", "소사본동": "sosabon-dong", "소하동": "soha-dong", "송도동": "songdo-dong", "송정동": "songjeong-dong", "송천동1가": "songcheondong1ga", "송촌동": "songchon-dong", "수성동2가": "suseongdong2ga", "수완동": "suwan-dong", "수월동": "suwol-dong", "수창동": "suchang-dong", "수청동": "sucheong-dong", "시지동": "siji-dong", "시흥동": "siheung-dong", "신곡동": "singok-dong", "신길동": "singil-dong", "신도림동": "sindorim-dong", "신방동": "sinbang-dong", "신봉동": "sinbong-dong", "신정동": "sinjeong-dong", "신창동": "sinchang-dong", "신현동": "sinhyeon-dong", "쌍용동": "ssangyong-dong", "양덕동": "yangdeok-dong", "양지읍": "yangjieup", "여수동": "yeosu-dong", "역북동": "yeokbuk-dong", "역촌동": "yeokchon-dong", "염리동": "yeomri-dong", "염창동": "yeomchang-dong", "영덕동": "yeongdeok-dong", "영천동": "yeongcheon-dong", "영통동": "yeongtong-dong", "오산동": "osan-dong", "옥계동": "okgye-dong", "옥길동": "okgil-dong", "옥정동": "okjeong-dong", "온천동": "oncheon-dong", "와동동": "wadong-dong", "용강동": "yonggang-dong", "용두동": "yongdu-dong", "용산동": "yongsan-dong", "운양동": "unyang-dong", "원흥동": "wonheung-dong", "월계동": "wolgye-dong", "월성동": "wolseong-dong", "유천동": "yucheon-dong", "율하동": "yulha-dong", "읍내동": "eupnae-dong", "이곡동": "igok-dong", "이매동": "imae-dong", "이서면": "iseomyeon", "이충동": "ichung-dong", "인창동": "inchang-dong", "일산동": "ilsan-dong", "장곡동": "janggok-dong", "장기동": "janggi-dong", "장지동": "jangji-dong", "장항동": "janghang-dong", "조남동": "jonam-dong", "종암동": "jongam-dong", "좌동": "jwa-dong", "주엽동": "juyeop-dong", "중동": "jung-dong", "중산동": "jungsan-dong", "지족동": "jijok-dong", "진관동": "jingwan-dong", "진안동": "jinan-dong", "진월동": "jinwol-dong", "진접읍": "jinjeobeup", "창곡동": "changgok-dong", "천천동": "cheoncheon-dong", "철산동": "cheolsan-dong", "청라동": "cheongra-dong", "치평동": "chipyeong-dong", "칠금동": "chilgeum-dong", "침산동": "chimsan-dong", "탄벌동": "tanbeol-dong", "탄현동": "tanhyeon-dong", "탕정면": "tangjeongmyeon", "태평동": "taepyeong-dong", "퇴계원읍": "toegyewoneup", "평내동": "pyeongnae-dong", "풍덕천동": "pungdeokcheon-dong", "풍동": "pung-dong", "풍산동": "pungsan-dong", "하계동": "hagye-dong", "행신동": "haengsin-dong", "향남읍": "hyangnameup", "호매실동": "homaesil-dong", "호평동": "hopyeong-dong", "화명동": "hwamyeong-dong", "화정동": "hwajeong-dong", "후평동": "hupyeong-dong", "호암동": "hoam-dong", "정평동": "jeongpyeong-dong", "신원동": "sinwon-dong"};// ===== semoacademy.com Worker v2 =====
const SITE = "https://classwawa.com";        // 정식 URL (기준값)
const SITE_HOST = new URL(SITE).host;   // 호스트명 — IndexNow host, 표기용
const SITE_URL = SITE;                  // 하위 호환 별칭
const SITE_NAME = "우리동네 와와 학원";
const PHONE = "010-6834-8080";
const PHONE_TEL = "01068348080";
// 문의 저장용 Apps Script 웹앱 주소 (배포 후 여기에 붙여넣기)
const INQUIRY_ENDPOINT = "https://script.google.com/macros/s/AKfycbzRx0w-UickNet_qFT1ig5aRaVTfzRuS1fsVHzLIlqNDv7zTv9xvu8nz-Nu-P9FU6XA/exec";
const INDEXNOW_KEY = "06428c67121444d98950184927cd1324"; // IndexNow 키 (Bing 발급, 파일: /06428c67121444d98950184927cd1324.txt)

// 슬러그 역매핑
let _slug2dong = null;
function slug2dong(){ if(_slug2dong) return _slug2dong; _slug2dong={}; for(const d in DONG_SLUG){ _slug2dong[DONG_SLUG[d]]=d; } return _slug2dong; }

// 과목/대상 영문 매핑
const SUBJ_EN = {"국어":"korean","영어":"english","수학":"math","과학":"science","사회":"social"};
const EN_SUBJ = {"korean":"국어","english":"영어","math":"수학","science":"과학","social":"사회"};
const LV_EN = {"초등":"elem","중등":"middle","고등":"high"};
const EN_LV = {"elem":"초등","middle":"중등","high":"고등"};
const SIDO_SLUG = {"서울":"seoul","경기도":"gyeonggi","인천":"incheon","대구":"daegu","대전":"daejeon","광주":"gwangju","부산":"busan","울산":"ulsan","세종":"sejong","강원":"gangwon","충북":"chungbuk","충남":"chungnam","전북":"jeonbuk","전남":"jeonnam","경북":"gyeongbuk","경남":"gyeongnam","제주":"jeju"};
let _slug2sido=null;
function slug2sido(){ if(_slug2sido) return _slug2sido; _slug2sido={}; for(const s in SIDO_SLUG){ _slug2sido[SIDO_SLUG[s]]=s; } return _slug2sido; }

// 한글 조사

const SUBJECTS = ["국어","영어","수학","과학","사회"];
const LEVELS = ["초등","중등","고등"];
const LG = {"초등":"초등학생","중등":"중학생","고등":"고등학생"};
const LGS = {"초등":"초등 저학년부터 고학년까지","중등":"중학교 1학년부터 3학년까지","고등":"고등학교 1학년부터 3학년까지"};
const LGL = {"초등":["초등 3·4학년","초등 5·6학년"],"중등":["중학교 1학년","중학교 2~3학년"],"고등":["고등학교 1학년","고등학교 2~3학년"]};
const SUBJ_ICON = {"국어":"📖","영어":"🔤","수학":"📐","과학":"🔬","사회":"🌏"};
const LV_ICON = {"초등":"🧒","중등":"🧑‍🎓","고등":"📚"};
const CORE = {"영어":["어휘와 문법의 기초","독해력","내신 서술형 대비","듣기와 말하기"],"수학":["개념의 정확한 이해","연산 능력","응용·심화 문제 해결","오답 관리"],"국어":["문학과 비문학 독해","어휘력","내신 서술형 대비","글쓰기"],"과학":["핵심 개념 원리","실험·탐구 이해","단원별 정리","문제 적용력"],"사회":["개념 정리","흐름과 맥락 이해","자료 해석","사고력 확장"]};
const TIP = {"영어":["매일 일정 분량의 어휘를 익히는 습관","지문을 정확히 해석하는 정독 훈련","교과서 본문을 활용한 서술형 대비"],"수학":["개념을 스스로 설명해 보는 학습","틀린 문제를 다시 푸는 오답 노트 관리","단원별 난이도를 높여 가는 단계 학습"],"국어":["다양한 글을 읽고 요약하는 훈련","어휘와 배경지식 확장","교과서 지문 중심의 내신 대비"],"과학":["개념을 도표로 정리하는 학습","실험 과정과 결과를 연결해 이해","단원 평가 문제로 적용력 점검"],"사회":["핵심 개념을 흐름으로 정리","자료와 그래프 해석 연습","생활 사례와 연결한 이해"]};
const DEEP = {"영어":"고학년으로 갈수록 독해 지문이 길어지고 어휘 수준이 높아지므로, 꾸준한 어휘 학습과 문장 구조 분석이 뒷받침되어야 합니다.","수학":"학년이 올라갈수록 단원 간 연계가 많아지므로, 앞 단원의 개념이 부족하면 다음 단원에서 어려움을 겪기 쉽습니다.","국어":"독해력은 단기간에 오르지 않으므로 꾸준한 독서와 지문 분석이 필요하며, 어휘력과 배경지식이 함께 쌓일 때 성적으로 이어집니다.","과학":"개념을 단순히 외우기보다 원리를 이해하고 실생활 현상과 연결할 때 오래 기억되고 응용 문제에도 대응할 수 있습니다.","사회":"단순 암기보다 사건과 개념의 흐름을 이해하는 것이 중요하며, 자료 해석 능력이 함께 길러질 때 좋은 결과로 이어집니다."};

function seedRng(str){ let h=2166136261; for(let i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619);} return function(){ h+=0x6D2B79F5; let t=h; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }
function pick(rng,arr){ return arr[Math.floor(rng()*arr.length)]; }

// ---------- 썸네일 ----------
// 나중에 image/ 폴더에 넣을 이미지 파일명 30장. 비어있으면 placeholder 표시.
const THUMBS = [
  "pexels-amnahmohammad-7935224.jpg",
  "pexels-ann-h-45017-38291753.jpg",
  "pexels-asia-culture-center-3116378-13916997.jpg",
  "pexels-chipi1189-33964549.jpg",
  "pexels-delot-18471480.jpg",
  "pexels-ron-lach-9871139.jpg",
  "pexels-enginakyurt-2946974.jpg",
  "pexels-hujason-29461083.jpg",
  "pexels-joshsorenson-990432.jpg",
  "pexels-jueonkim-35855544.jpg",
  "pexels-karola-g-4218588.jpg",
  "pexels-katerina-holmes-5905443.jpg",
  "pexels-marineorga-28396906.jpg",
  "pexels-martabranco-32046500.jpg",
  "pexels-miniperde-33872172.jpg",
  "pexels-nguyendesigner-38094564.jpg",
  "pexels-nui-malama-169330637-19582451.jpg",
  "pexels-pixabay-159577.jpg",
  "pexels-pixabay-159581.jpg",
  "pexels-pixabay-220316.jpg",
  "pexels-pixabay-278888.jpg",
  "pexels-pramodtiwari-13288524.jpg",
  "pexels-ron-lach-9871139.jpg",
  "pexels-ronaldo-guiraldelli-2110705-13042101.jpg",
  "pexels-samarmourya-12365550.jpg",
  "pexels-soc-nang-d-ng-2150345854-34438590.jpg",
  "pexels-tirachard-kumtanom-112571-574283.jpg",
  "pexels-ugurlu-photographer-108972-336407.jpg",
  "pexels-veronika-andrews-2153322013-34260873.jpg",
  "pexels-voltfather-18243125.jpg",
  "pexels-yaroslav-shuraev-9489804.jpg",
];
const THUMB_DIR = IMG_ORIGIN+"/img/semo";
// og:image — 같은 사진을 1200×630 으로 크롭한 JPG (이 저장소 image/og/, 파일명 동일). 사진 없는 페이지는 로고 카드 PNG
const OG_DIR = IMG_ORIGIN+"/img/og";
const OG_DEFAULT = OG_DIR + "/og-home.png";
function ogFor(key){ const t = thumbFor(key); return t ? OG_DIR + t.slice(THUMB_DIR.length) : OG_DEFAULT; }
function thumbFor(key){
  if(!THUMBS.length) return null;
  const rng = seedRng(key+"thumb");
  return `${THUMB_DIR}/${THUMBS[Math.floor(rng()*THUMBS.length)]}`;
}

// ---------- 발행일/수정일 ----------
function fmtDate(d){ return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function fmtKor(d){ return `${d.getFullYear()}년 ${d.getMonth()+1}월 ${d.getDate()}일`; }
function pageDates(key){
  const rng = seedRng(key+"date");
  const now = new Date();
  const mod = new Date(now); mod.setDate(now.getDate()-Math.floor(rng()*14));
  const pub = new Date(mod); pub.setDate(mod.getDate()-(30+Math.floor(rng()*150)));
  return {published:pub, modified:mod, publishedStr:fmtDate(pub), modifiedStr:fmtDate(mod), publishedKor:fmtKor(pub), modifiedKor:fmtKor(mod)};
}
function schoolsFor(c,lv){ return lv==="초등"?c.e:(lv==="중등"?c.m:c.h); }
function esc(s){ return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }

// 동/읍/면 표기 + 별칭 헬퍼
function centerAlias(chere){ for(const c of chere){ if(c.alias) return c.alias; } return ""; }
function centerAreatype(chere){ for(const c of chere){ if(c.areatype) return c.areatype; } return "동"; }
// 읍/면이면 "시군구 읍/면", 동이면 "동"
function dongFull(dong, sgg, areatype){ return areatype==="읍면" ? `${sgg} ${dong}` : dong; }

// URL 헬퍼
function urlDong(dong){ return `/${DONG_SLUG[dong]||encodeURIComponent(dong)}`; }
function urlPage(dong,subj,lv){ return `/${DONG_SLUG[dong]}/${LV_EN[lv]}-${SUBJ_EN[subj]}`; }
function urlRegion(sido){ return `/region/${SIDO_SLUG[sido]||encodeURIComponent(sido)}`; }
function urlCenter(id){ return `/center/${id}`; }

// ---------- 본문 엔진 v4 (유사도 최소화) ----------
// 유사도 낮추며 글자수 늘리는 엔진 v3

function shuffle(r,a){ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function some(r,a,n){ return shuffle(r,a).slice(0,n); }
function sf(c,lv){ return lv==="초등"?c.e:(lv==="중등"?c.m:c.h); }
const LGL2={"초등":["초등 3학년","초등 4학년","초등 5학년","초등 6학년"],"중등":["중학교 1학년","중학교 2학년","중학교 3학년"],"고등":["고등학교 1학년","고등학교 2학년","고등학교 3학년"]};

const SUBJ = {
 "영어":{core:["어휘","문법","독해","듣기","말하기","쓰기","서술형","구문","어법"],
   focus:["기초 어휘와 문장 감각을 함께 잡아 주는","지문을 차근차근 정확히 읽어 가는","교과서 본문으로 서술형까지 챙기는","듣기·말하기를 편하게 익혀 가는","문법을 하나씩 짚어 정리해 주는"],
   verb:["어휘를 차곡차곡 늘려 가고","독해를 천천히 익혀 가고","문법을 차근차근 다지고","서술형 쓰기를 연습하고","본문을 꼼꼼히 살펴보고"],
   tip:["매일 조금씩 단어를 익히고 다시 짚는 습관","지문을 끊어 읽으며 뜻을 새기는 연습","교과서 본문을 문장마다 살펴보는 학습","약한 부분을 어휘·문법·독해로 나눠 채우는 방법"]},
 "수학":{core:["개념","연산","응용","심화","오답","서술형","단원 평가","사고력"],
   focus:["개념을 차근차근 이해하고 연산을 다지는","응용·심화로 한 걸음씩 나아가는","틀린 문제를 함께 살펴 약점을 채우는","단원마다 조금씩 수준을 높이는","풀이 과정을 함께 되짚는"],
   verb:["개념을 스스로 설명해 보고","틀린 문제를 다시 풀어 보고","연산을 꼼꼼히 다지고","조금 어려운 문제에 도전하고","단원마다 부족한 곳을 채우고"],
   tip:["틀린 문제를 모아 다시 풀어 보는 오답 정리","개념을 말로 설명하며 이해를 확인하는 학습","쉬운 문제부터 한 단계씩 올라가는 방법","풀이 과정을 적어 논리를 점검하는 연습"]},
 "국어":{core:["문학","비문학","어휘","문법","서술형","글쓰기","독해","화법"],
   focus:["문학·비문학을 골고루 읽어 가는","어휘·배경지식을 차곡차곡 쌓는","교과서 지문으로 내신을 챙기는","글 짜임을 함께 살펴보는","서술형 답안을 연습하는"],
   verb:["여러 글을 읽고 간추려 보고","어휘를 정리하고","지문 짜임을 살펴보고","서술형 답을 다듬고","배경지식을 넓히고"],
   tip:["여러 글을 읽고 핵심을 간추리는 훈련","어휘·배경지식을 함께 챙기는 학습","교과서 지문으로 내신을 준비하는 방법","문단마다 중심 내용을 짚어 보는 연습"]},
 "과학":{core:["개념","원리","실험","탐구","단원 정리","적용","그래프"],
   focus:["핵심 개념·원리를 편하게 이해하는","실험·탐구 과정을 익혀 가는","단원마다 내용을 정리해 주는","개념을 생활과 이어 보는","문제에 개념을 적용해 보는"],
   verb:["개념을 도표로 정리하고","실험 과정을 이해하고","원리를 생활과 이어 보고","단원 정리로 확인하고","응용 문제를 풀어 보고"],
   tip:["개념을 그림·표로 정리하는 학습","실험 과정과 결과를 이어 이해하는 방법","단원 정리 문제로 적용력을 확인하는 연습","원리를 생활 사례와 이어 보는 학습"]},
 "사회":{core:["개념","흐름","맥락","자료","사고력","시사","연표"],
   focus:["개념과 흐름을 함께 이해하는","자료·그래프를 함께 읽는","사건 앞뒤를 짚어 보는","생활 사례와 이어 보는","연표로 흐름을 잡는"],
   verb:["핵심 개념을 흐름으로 정리하고","자료 읽기를 연습하고","사건 배경을 짚고","시사 사례와 이어 보고","개념 관계를 잡고"],
   tip:["핵심 개념을 흐름·연표로 정리하는 학습","자료·그래프를 함께 읽는 연습","생활 사례와 개념을 이어 보는 방법","사건 배경과 결과를 함께 짚는 학습"]},
};

// 2문장짜리 섹션 생성기 (앞문장 + 뒷문장 각각 풀에서)
function secCriteria(rng,ctx){
  const {dong,subj,g,kws}=ctx; const sj=SUBJ[subj]; const c2=joinKo(some(rng,sj.core,2));
  const titles=[`${kws}, 어떤 곳이 좋을까요?`,`${dong} ${subj}학원 고를 때`,`${subj}학원 선택, 이런 점을 보세요`,`${g} ${subj}학원 살펴보기`];
  const a=[`${g} 시기의 ${J(subj,"은","는")} ${J(c2,"을","를")} 골고루 다지는 것이 중요합니다.`,`${dong}에서 ${subj}학원을 고를 때는 ${pick(rng,sj.focus)} 관리가 이뤄지는지 살펴보세요.`,`${J(subj,"은","는")} ${J(c2,"이","가")} 바탕이 됩니다.`];
  const b=[`아이마다 시작점이 다르므로, 현재 수준을 살펴 약점을 채워 주는 곳인지 먼저 보시면 좋습니다.`,`${g}의 학습 습관까지 함께 챙겨 주는 곳일수록 편하게 다닐 수 있습니다.`,`상담에서 학습 계획을 어떻게 세우는지 확인하면 도움이 됩니다.`];
  const checks=[`현재 수준을 살펴 약점을 채워 주는가`,`${pick(rng,sj.focus)} 관리가 이뤄지는가`,`학교별 진도와 시험 대비를 어떻게 하는가`,`수업 뒤 복습과 점검까지 이어지는가`,`${g}의 학습 습관을 함께 챙기는가`];
  return {h:pick(rng,titles), type:"check", p:pick(rng,a)+" "+pick(rng,b), items:some(rng,checks,4)};
}
function secGrade(rng,ctx){
  const {subj,lv,kw}=ctx; const sj=SUBJ[subj]; const gl=LGL2[lv];
  const g1=pick(rng,gl), g2=pick(rng,gl.filter(x=>x!==g1))||gl[gl.length-1];
  const titles=[`학년에 맞는 ${subj} 학습`,`${LG[lv]} ${subj}, 시기마다 다르게`,`${subj} 단계별 안내`];
  const a=[`${g1} 즈음에는 ${pick(rng,sj.verb)} 기초를 쌓는 시기입니다.`,`${J(subj,"은","는")} 학년이 올라갈수록 ${pick(rng,sj.core)}의 비중이 커집니다.`,`${J(g1,"과","와")} ${J(g2,"은","는")} 학습 목표가 다릅니다.`];
  const b=[`${J(g2,"으로","로")} 가면 ${pick(rng,sj.focus)} 학습에 무게가 실립니다.`,`앞 단계에서 ${pick(rng,sj.verb)} 바탕을 만들어 두면 다음 단계가 편합니다.`,`${kw}에서는 학년과 수준에 맞춰 목표와 과제를 다르게 잡습니다.`];
  const steps=[{t:`${g1} 단계`,d:`${pick(rng,sj.verb)} 기초를 쌓습니다.`},{t:`${g2} 단계`,d:`${pick(rng,sj.focus)} 학습으로 넓혀 갑니다.`},{t:`심화·정리`,d:`${J(pick(rng,sj.tip),"으로","로")} 빈틈을 채웁니다.`}];
  return {h:pick(rng,titles), type:"step", p:[pick(rng,a),pick(rng,b)].join(" "), steps};
}
function secSchool(rng,ctx){
  const {dong,subj,g,kws,schools}=ctx; if(!schools.length) return null;
  const sc=shuffle(rng,schools).slice(0,8).join("·");
  const titles=[`${dong} 인근 학교 시험 준비`,`${dong} 학교별 ${subj} 챙기기`,`${dong} 주변 학교 내신 안내`];
  const a=[`${J(kws,"은","는")} ${sc} 등의 ${J(g,"을","를")} 대상으로 학교별 시험 범위에 맞춰 지도합니다.`,`${sc} 같은 가까운 학교는 ${subj} 시험 유형이 서로 다릅니다.`,`${dong} 일대 ${sc} 등의 학사 일정에 맞춰 ${subj} 진도를 맞춥니다.`];
  const b=[`학교마다 출제 경향이 달라 지역을 잘 아는 곳이 내신 관리에 유리합니다.`,`시험 기간에는 학교별 기출을 살펴 집중적으로 대비합니다.`,`평소에는 학교 진도에 맞춰 예습과 복습을 함께 합니다.`];
  const c=[`내신 성적은 학교 시험에 얼마나 맞춰 준비하느냐에 달려 있습니다.`,`${dong} 학교들의 출제 패턴을 알고 대비하면 좋은 결과로 이어집니다.`,`서술형 비중이 높아지는 만큼 답안 작성 연습도 함께 합니다.`];
  return {h:pick(rng,titles), p:pick(rng,a)+" "+pick(rng,b)+" "+pick(rng,c)};
}
function secManage(rng,ctx){
  const {subj,g,kw}=ctx; const sj=SUBJ[subj];
  const titles=[`${g} ${subj} 학습 관리`,`${subj} 실력을 쌓아 가는 법`,`${kw}의 관리 방식`];
  const a=[`${J(subj,"은","는")} ${pick(rng,sj.verb)} 꾸준함이 쌓일 때 실력으로 이어집니다.`,`${kw}에서는 ${pick(rng,sj.focus)} 데 마음을 씁니다.`,`성적은 하루아침에 오르지 않습니다.`];
  const b=[`플래너로 하루하루를 챙기고, ${J(pick(rng,sj.tip),"으로","로")} 부족한 부분을 보완합니다.`,`아이 수준에 맞게 과제를 조절하고 학습량을 천천히 늘려 갑니다.`,`${J(pick(rng,sj.tip),"을","를")} 반복하며 약한 곳을 채워 갑니다.`];
  const c=[`작은 성취가 쌓이면 ${g}의 학습 자신감으로 이어집니다.`,`꾸준한 점검이 ${subj} 성적의 바탕이 되어 줍니다.`,`진도를 서두르기보다 이해를 먼저 챙기는 편이 오래갑니다.`];
  return {h:pick(rng,titles), p:[pick(rng,a),pick(rng,b),pick(rng,c)].join(" ")};
}
function secSelf(rng,ctx){
  const {dong,subj,g}=ctx;
  const titles=[`스스로 공부하는 습관`,`아이 주도 학습 코칭`,`${dong}에서의 학습 코칭`];
  const a=[`좋은 학원은 답을 먼저 주기보다 ${J(g,"이","가")} 스스로 계획하고 실천하도록 도와줍니다.`,`${subj} 성적의 바탕에는 스스로 하는 공부가 있습니다.`,`수업 시간만으로는 채우기 어렵습니다.`];
  const b=[`플래너를 쓰고 점검하는 일을 반복하며 ${subj} 공부 습관을 잡아 갑니다.`,`매일 할 일을 정하고 확인받으며 ${J(g,"은","는")} 스스로 공부하는 힘을 기릅니다.`,`${J(g,"이","가")} 집에서도 ${J(subj,"을","를")} 이어 갈 수 있도록 습관과 동기를 함께 살핍니다.`];
  const c=[`스스로 공부하는 힘이 생기면 어느 과목이든 든든해집니다.`,`스스로 하는 습관은 ${g} 시기에 만들어 두면 평생 도움이 됩니다.`,`학원의 몫은 아이가 혼자서도 해내도록 곁에서 돕는 것입니다.`];
  return {h:pick(rng,titles), p:[pick(rng,a),pick(rng,b),pick(rng,c)].join(" ")};
}
function secEnv(rng,ctx){
  const {dong,subj}=ctx;
  const titles=[`상담으로 편하게 시작하기`,`${dong} 학원 상담 안내`,`학원 분위기와 관리`];
  const a=[`${dong}에서 ${subj} 학원을 정할 때는 분위기와 관리 체계도 함께 보시는 게 좋습니다.`,`처음이시라면 방문상담으로 수준을 살펴보고 방향을 함께 정해 보세요.`,`상담으로 아이의 지금 위치와 목표를 짚어 본 뒤 시작하면 시행착오가 줄어듭니다.`];
  const b=[`조용한 환경과 꾸준한 상담이 있는 곳일수록 편하게 다닐 수 있습니다.`,`가정과 학원이 손발을 맞출 때 학습 효과가 좋아집니다.`,`학습 상황을 자주 공유받을 수 있는지 살펴보세요.`];
  const c=[`상담만 받아 보셔도 자녀에게 맞는 방향을 가늠할 수 있습니다.`,`부담 없이 문의하셔서 학습 계획을 들어 보시길 권해 드립니다.`,`첫 상담에서 현재 수준과 목표를 정리하면 다음이 편해집니다.`];
  return {h:pick(rng,titles), p:[pick(rng,a),pick(rng,b),pick(rng,c)].join(" ")};
}
function secArea(rng,ctx){
  const {dong,subj,g,sgg}=ctx;
  const titles=[`${dong} 통학과 학부모 안내`,`${sgg} ${dong} 학습 환경`,`학부모님께 드리는 이야기`];
  const a=[`${dong}에서 학원을 정할 때는 통학 거리와 안전도 함께 챙기게 됩니다.`,`${g}의 ${J(subj,"은","는")} 학원과 가정이 함께 관리할 때 효과가 큽니다.`,`${sgg} ${J(dong,"은","는")} ${J(g,"을","를")} 둔 가정이 많아 학원 선택의 폭이 넓은 편입니다.`];
  const b=[`가까운 곳에서 꾸준히 다닐 수 있을수록 학습의 연속성이 지켜집니다.`,`통학 거리와 관리 방식, 상담 체계를 함께 보고 자녀에게 맞는 곳을 정해 보세요.`,`정기 상담으로 학습 상황을 공유받으면서 집에서의 습관 관리를 함께 하면 좋습니다.`];
  return {h:pick(rng,titles), p:pick(rng,a)+" "+pick(rng,b)};
}

function secIntro(rng,ctx){
  const {dong,subj,g,kw,sgg,schools}=ctx; const s3=schools.slice(0,3).join("·");
  const a=[`${J(kw,"을","를")} 찾고 계신가요?`,`${sgg} ${dong}에 계신 ${g} 학부모님을 위한 안내입니다.`,`${dong}에서 ${g}의 ${J(subj,"을","를")} 어떻게 시작할지 고민이시라면 살펴보세요.`,`${g}의 ${J(subj,"은","는")} 꾸준함이 가장 중요합니다.`];
  const b=[`${sgg} ${dong}에서 ${J(subj,"을","를")} 챙길 수 있는 학원 정보를 모아 두었습니다.`,`이 동네에서 ${g} ${J(subj,"을","를")} 시작하려는 분께 도움이 됩니다.`,`${dong} ${subj} 학원을 고르실 때 필요한 내용만 담았습니다.`];
  const c=[s3?`${dong} 주변에는 ${s3} 등이 있어 아이가 다니기 좋습니다.`:"",s3?`${s3} 학생들이 자주 찾는 곳입니다.`:"",`거리와 내신 관리를 함께 살펴보는 지역입니다.`].filter(Boolean);
  return [pick(rng,a),pick(rng,b),pick(rng,c)].join(" ");
}


function secGradeDetail(rng,ctx){
  const {dong,subj,lv,chere}=ctx;
  let grades=[]; chere.forEach(c=>{ if(c.subj[subj]) grades=grades.concat(c.subj[subj]); });
  grades=[...new Set(grades)];
  const map={"초등":"초등","중등":"중학","고등":"고교"};
  const gtxt=grades.map(x=>map[x]).join("·");
  const titles=[`${dong} ${subj} 수업 안내`,`${dong}에서 들을 수 있는 ${subj}`,`${subj} 지도 가능 학년`];
  const a=[`${dong} 지역 학원에서는 ${gtxt} 과정의 ${subj} 수업이 가능합니다.`,`현재 ${dong}에서는 ${gtxt} 단계의 ${J(subj,"을","를")} 지도하고 있습니다.`,`${dong} 학원의 ${subj} 수업은 ${gtxt} 과정을 대상으로 합니다.`];
  const b=[`학년과 수준에 따라 반과 진도가 나뉘므로, 자녀 단계에 맞는 수업을 상담받으실 수 있습니다.`,`같은 ${subj}라도 학년별로 내용이 달라 단계에 맞춘 선택이 중요합니다.`,`자녀의 현재 학년과 상태에 맞춰 수업을 안내받으시면 됩니다.`];
  return {h:pick(rng,titles), type:"info", p:pick(rng,a)+" "+pick(rng,b)};
}
function secCombo(rng,ctx){
  const {dong,subj,chere}=ctx;
  let allsubj=new Set(); chere.forEach(c=>{ Object.keys(c.subj).forEach(s=>allsubj.add(s)); });
  const others=[...allsubj].filter(s=>s!==subj);
  if(!others.length) return null;
  const otxt=others.join("·");
  const titles=[`${dong}에서 함께 챙기는 과목`,`${subj} 말고도 가능한 과목`,`여러 과목 같이 관리`];
  const a=[`${dong} 지역 학원에서는 ${subj} 외에 ${otxt} 과목도 함께 관리하는 경우가 있습니다.`,`${J(subj,"과","와")} 함께 ${otxt}까지 한 곳에서 관리받고 싶다면 ${dong} 학원을 살펴보세요.`,`${dong}에서는 ${J(subj,"을","를")} 포함해 ${otxt} 등 여러 과목을 함께 볼 수 있습니다.`];
  const b=[`여러 과목을 한 곳에서 관리하면 학습 일정을 묶어 효율적으로 운영할 수 있습니다.`,`과목별 지도 가능 여부는 학원마다 다르므로 상담 시 확인하시면 됩니다.`,`주력 과목과 보조 과목을 함께 설계하면 전체 성적 관리에 도움이 됩니다.`];
  return {h:pick(rng,titles), type:"info", p:pick(rng,a)+" "+pick(rng,b)};
}


function secFaq(rng,ctx){
  const {dong,subj,g,kws}=ctx; const sj=SUBJ[subj];
  const q1a=[`${dong}에서 ${g} ${J(subj,"을","를")} 처음 시작해도 괜찮을까요?`,`${J(subj,"을","를")} 늦게 시작해도 따라갈 수 있을까요?`,`기초가 부족한데 ${subj} 수업을 들어도 될까요?`];
  const q1b=[`현재 수준을 진단한 뒤 맞는 단계부터 시작하므로 기초가 부족해도 자신의 속도로 학습할 수 있습니다.`,`출발점을 정확히 파악해 시작하기 때문에 늦은 시작도 충분히 따라갈 수 있습니다.`,`기초 단계부터 차근차근 다지면 부족한 부분을 메우며 실력을 쌓을 수 있습니다.`];
  const q2a=[`${dong} ${subj}학원은 어떻게 수업이 진행되나요?`,`수업은 어떤 방식으로 운영되나요?`,`${subj} 수업 방식이 궁금합니다.`];
  const q2b=[`${pick(rng,sj.focus)} 방식으로 진행되며, 학생 수준에 따라 진도와 과제가 조절됩니다.`,`수준별로 ${pick(rng,sj.verb)} 매일 학습을 점검하는 방식으로 운영됩니다.`,`${J(pick(rng,sj.tip),"을","를")} 중심으로 단계적으로 진행됩니다.`];
  const q3a=[`수업 시간과 교습비는 어떻게 되나요?`,`비용과 시간이 궁금합니다.`];
  const q3b=[`지역과 과목, 학습 상황에 따라 다르므로 방문상담을 통해 안내받으실 수 있습니다.`,`수업 시간과 교습비는 학원·과목별로 상이하니 상담 시 확인하시면 됩니다.`];
  return {h:`자주 묻는 질문`, p:`Q. ${pick(rng,q1a)}\n${pick(rng,q1b)}\nQ. ${pick(rng,q2a)}\n${pick(rng,q2b)}\nQ. ${pick(rng,q3a)}\n${pick(rng,q3b)}`};
}


function secTip(rng,ctx){
  const {subj,g,dong}=ctx; const sj=SUBJ[subj];
  const ts=some(rng,sj.tip,2);
  const titles=[`${g} ${subj} 공부법`,`집에서 할 수 있는 ${subj} 학습`,`${subj} 실력 올리는 습관`];
  const a=[
    `${J(subj,"은","는")} 학원 수업과 함께 평소 습관이 중요합니다.`,
    `꾸준한 ${subj} 실력은 작은 습관에서 시작됩니다.`,
    `${J(g,"이","가")} ${subj}에서 성과를 내려면 일상의 학습 루틴이 받쳐 줘야 합니다.`,
  ];
  return {h:pick(rng,titles), type:"box", p:pick(rng,a), items:[ts[0], ts[1], pick(rng,sj.tip)]};
}

function genBody(dong,subj,lv,chere){
  const rng=seedRng(dong+subj+lv+"waw3");
  const g=LG[lv], kw=`${dong} ${lv}${subj}학원`, kws=`${dong} ${subj}학원`;
  const sgg=chere[0].sgg;
  let schools=[]; chere.forEach(c=>{ schools=schools.concat(sf(c,lv)||[]); }); schools=[...new Set(schools)];
  const ctx={dong,subj,lv,g,kw,kws,sgg,schools,chere};
  const lead=secIntro(rng,ctx);
  let pool=[secCriteria,secGrade,secGradeDetail,secSchool,secManage,secCombo,secSelf,secTip,secEnv,secArea].map(f=>f(rng,ctx)).filter(Boolean);
  pool=shuffle(rng,pool);
  const faq=secFaq(rng,ctx);
  const closeA=[`${sgg} ${dong}에서 ${g} ${subj} 학원을 찾고 계시다면 위 안내가 도움이 되길 바랍니다.`,`${dong}에서 ${subj} 학원을 살펴보고 계신다면 참고가 되었으면 합니다.`,`${dong} ${subj} 학원을 정하실 때 위 이야기가 보탬이 되길 바랍니다.`];
  const closeB=[`수업 시간과 교습비는 지역과 과목마다 다를 수 있으므로 각 학원에 방문상담으로 확인해 보시길 권합니다.`,`자세한 운영 방식과 비용은 방문상담으로 편하게 안내받으실 수 있습니다.`];
  const close={h:`${dong} ${subj}학원 안내를 마치며`, p:pick(rng,closeA)+" "+pick(rng,closeB)};
  return {lead, secs:[...pool,faq,close], schools, kw, kws, g, sgg};
}

// ---------- 인덱스 ----------
let _idx=null;
function buildIndex(){
  if(_idx) return _idx;
  const byDong={}, pages={}, dongInfo={}, bySido={};
  CENTERS.forEach(c=>{
    if(!c.dong) return;
    (byDong[c.dong]=byDong[c.dong]||[]).push(c);
    dongInfo[c.dong]={dong:c.dong,sgg:c.sgg,sido:c.sido,slug:c.dslug,alias:c.alias||"",areatype:c.areatype||"동"};
    (bySido[c.sido]=bySido[c.sido]||{});
    (bySido[c.sido][c.sgg]=bySido[c.sido][c.sgg]||new Set()).add(c.dong);
    Object.keys(c.subj||{}).forEach(subj=>{ (c.subj[subj]||[]).forEach(lv=>{ const k=`${c.dong}|${subj}|${lv}`; (pages[k]=pages[k]||[]).push(c); }); });
  });
  _idx={byDong,pages,dongInfo,bySido};
  return _idx;
}

// ---------- 레이아웃 ----------

/* 모든 페이지 <title> 을 "설명 | 사이트명" 하나로 정규화 (2026-10-08 사이트명 통일) */
function siteTitle(t){
  const N=SITE_NAME; const esc=N.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"); const SEP="(?:\\s*[-|·—–:]\\s*)";
  let s=String(t||"").trim();
  s=s.replace(new RegExp("^"+esc+SEP),"").replace(new RegExp(SEP+esc+"$"),"");
  s=s.replace(/\s*\|\s*/g," — ").trim();
  return (s?s+" | ":"")+N;
}
function layout({title,desc,canonical,jsonld,body,crumb,image,source}){
  const T = siteTitle(title);
  const siteLd = canonical===SITE_URL+"/" ? JSON.stringify({"@context":"https://schema.org","@type":"WebSite","name":SITE_NAME,"url":SITE_URL+"/","inLanguage":"ko-KR"}) : "";
  const bc = crumb? `<nav class="bc">${crumb.map((c,i)=> c.url?`<a href="${c.url}">${esc(c.name)}</a>`:`<span>${esc(c.name)}</span>`).join(' <i>›</i> ')}</nav>`:"";
  // 브레드크럼 JSON-LD
  let bcLd = "";
  if(crumb && crumb.length){
    bcLd = JSON.stringify({"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":crumb.map((c,i)=>({"@type":"ListItem","position":i+1,"name":c.name,...(c.url?{"item":SITE_URL+c.url}:{})}))});
  }
  // 조직 + 로고 JSON-LD (구글·네이버 로고 노출용)
  const orgLd = JSON.stringify({"@context":"https://schema.org","@type":"Organization","name":SITE_NAME,"url":SITE_URL,"logo":SITE_URL+"/logo.png","telephone":"+82-10-6834-8080"});
  const ldBlocks = [jsonld, bcLd, orgLd, siteLd].filter(Boolean).map(j=>`<script type="application/ld+json">${j}</script>`).join("");
  return `<!DOCTYPE html><html lang="ko"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(T)}</title><meta name="description" content="${esc(desc)}">
<meta name="wa-source" content="${esc(source||(title||'').split(' | ')[0])}">

<link rel="canonical" href="${esc(canonical)}">
<meta name="google-site-verification" content="REPLACE_GOOGLE_VERIFICATION" />
<meta name="naver-site-verification" content="d115c36a973b4dd8f53b5614b1b79da31b6a7655" />
<meta name="msvalidate.01" content="3f8f40c67cfd4546a9c958030357f5ec" />
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png"><link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(T)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(canonical)}"><meta property="og:site_name" content="${SITE_NAME}"><meta property="og:image" content="${image||OG_DEFAULT}">
${ldBlocks}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Jua&display=swap" rel="stylesheet">
<style>${CSS}</style></head><body>
<header class="hd"><div class="wrap"><a href="/" class="logo">${LOGO_SVG}<span class="logotxt">우리동네 <span class="wname">와와</span> 학원</span></a><nav class="gnav"><a href="/regions">지역별</a><a href="tel:${PHONE_TEL}" class="gnav-call">📞 ${PHONE}</a><span class="telt gnav-telt">📞 ${PHONE}</span></nav></div></header>
<main class="wrap">${bc}${body}</main>
<footer class="ft"><div class="wrap">
<p class="ftname">${LOGO_SVG_SM} <span class="ftbrand">우리동네 <span class="wname">와와</span> 학원</span></p>
<p class="ftlinks"><a href="/">홈</a> · <a href="/post/">학원 정보</a> · <a href="/regions">전체 지역</a> · <a href="/list">전체 목록</a> · <a href="tel:${PHONE_TEL}">전화문의 ${PHONE}</a><span class="telt">전화문의 ${PHONE}</span></p>
<p class="ftnote">전국 학원 정보를 지역·과목별로 안내하는 정보 제공 사이트입니다. 정확한 수업 시간 및 교습비는 지역별·과목별로 상이할 수 있으므로 각 학원에 방문상담을 통해 확인하시기 바랍니다.</p>
<p class="ftcopy">© ${SITE_HOST}</p></div></footer>
${FLOATING}
${INQUIRY_MODAL}
<script src="https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js"></script>
<script>${INQUIRY_JS}</script>
<script>(function(){var el=document.getElementById("bandSlider");if(!el)return;var tr=el.querySelector(".btrack"),dots=el.querySelectorAll(".bdot"),n=el.querySelectorAll(".bslide").length,i=0,t;function go(k){i=(k+n)%n;tr.style.transform="translateX(-"+(i*100)+"%)";dots.forEach(function(d,j){d.classList.toggle("on",j===i);});}function nx(){go(i+1);}function auto(){t=setInterval(nx,6500);}function stop(){clearInterval(t);}el.querySelector(".bnext").onclick=function(){stop();nx();auto();};el.querySelector(".bprev").onclick=function(){stop();go(i-1);auto();};dots.forEach(function(d){d.onclick=function(){stop();go(+d.dataset.i);auto();};});el.onmouseenter=stop;el.onmouseleave=auto;auto();})();document.querySelectorAll(".pslider").forEach(function(el){var tr=el.querySelector(".ptrack"),dots=el.querySelectorAll(".pdot"),n=el.querySelectorAll(".pslide").length,i=0,t;function go(k){i=(k+n)%n;tr.style.transform="translateX(-"+(i*100)+"%)";dots.forEach(function(d,j){d.classList.toggle("on",j===i);});}function nx(){go(i+1);}function auto(){t=setInterval(nx,6500);}function stop(){clearInterval(t);}el.querySelector(".pnext").onclick=function(){stop();nx();auto();};el.querySelector(".pprev").onclick=function(){stop();go(i-1);auto();};dots.forEach(function(d){d.onclick=function(){stop();go(+d.dataset.i);auto();};});el.onmouseenter=stop;el.onmouseleave=auto;auto();});</script><script type="text/javascript" src="//wcs.pstatic.net/wcslog.js"></script>
<script type="text/javascript">if(!window.wcs_add)var wcs_add={};wcs_add["wa"]="REPLACE_NAVER_ANALYTICS_WA";if(window.wcs){wcs_do();}</script>
<script>(function(){var U="/api/track",S={},W=30000;function K(ty){return "tk_"+ty+"_"+location.pathname;}function seen(ty){var k=K(ty),n=Date.now();if(S[k]&&n-S[k]<W)return 1;try{var v=sessionStorage.getItem(k);if(v&&n-(+v)<W)return 1;}catch(e){}return 0;}function mark(ty){var k=K(ty),n=Date.now();S[k]=n;try{sessionStorage.setItem(k,""+n);}catch(e){}}function t(ty,b){try{var d=JSON.stringify({type:ty,page:location.pathname,ref:document.referrer,q:location.search,b:b||""}),ok=false;if(navigator.sendBeacon){try{ok=navigator.sendBeacon(U,new Blob([d],{type:"application/json"}));}catch(e){}}if(!ok){try{fetch(U,{method:"POST",headers:{"Content-Type":"application/json"},body:d,keepalive:true}).catch(function(){});}catch(e){}}}catch(e){}}function c(ty,b){if(seen(ty))return;mark(ty);t(ty,b);}function L(a){try{var s=(a.getAttribute&&a.getAttribute("aria-label"))||a.textContent||"";var o="",sp=0,i,ch;for(i=0;i<s.length;i++){ch=s.charCodeAt(i);if(ch===32||ch===9||ch===10||ch===13){if(!sp){o+=" ";sp=1;}}else{o+=s.charAt(i);sp=0;}}return o.trim().slice(0,40);}catch(e){return "";}}function WV(v){try{if(navigator.userAgent.indexOf("; wv)")<0)return;var i=v.indexOf(":");if(i<0)return;var sch=v.slice(0,i),num="",j,ch;if(sch!=="tel"&&sch!=="sms")return;for(j=i+1;j<v.length;j++){ch=v.charCodeAt(j);if(ch>=48&&ch<=57)num+=v.charAt(j);}if(!num)return;var sc=sch==="tel"?"tel":"smsto",ac=sch==="tel"?"DIAL":"SENDTO",done=0;var f=function(){done=1;};document.addEventListener("visibilitychange",f,{once:true});window.addEventListener("pagehide",f,{once:true});setTimeout(function(){if(done||document.visibilityState!=="visible")return;location.href="intent://"+num+"#Intent;scheme="+sc+";action=android.intent.action."+ac+";end";},800);}catch(e){}}function h(e,early){var a=e.target&&e.target.closest&&e.target.closest("a,button,[data-tk]");if(!a)return;var k=(a.getAttribute&&a.getAttribute("data-tk"))||"",v=(a.getAttribute&&a.getAttribute("href"))||"";if(!k&&!v&&a.closest){var p=a.closest("a[href]");if(p){a=p;v=p.getAttribute("href")||"";}}if(k==="tel"||v.indexOf("tel:")===0){c("tel",L(a));if(!early)WV(v);}else if(k==="sms"||v.indexOf("sms:")===0){c("sms",L(a));if(!early)WV(v);}else if(!early&&k==="contact")c("contact",L(a));}document.addEventListener("pointerdown",function(e){h(e,1);},true);document.addEventListener("click",function(e){h(e,0);},true);if(location.pathname.indexOf("/api/")!==0)t("view");})();</script>
</body></html>`;
}

// 로고 SVG (둥근 사각 + 흰 세모)
const LOGO_SVG = `<svg class="logoimg" width="32" height="32" viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0d1117"/><stop offset="1" stop-color="#2d343e"/></linearGradient></defs><rect width="40" height="40" rx="11" fill="url(#lg)"/><circle cx="14.5" cy="20" r="6" fill="none" stroke="#fff" stroke-width="3.4"/><circle cx="25.5" cy="20" r="6" fill="none" stroke="#fff" stroke-width="3.4"/></svg>`;
const LOGO_SVG_SM = `<svg width="20" height="20" viewBox="0 0 40 40" style="vertical-align:-4px"><rect width="40" height="40" rx="11" fill="#6b7280"/><polygon points="20,10 32,30 8,30" fill="#fff"/></svg>`;

// 플로팅 버튼 (전화/문자/문의)
const FLOATING = `<div class="floating">
<a href="tel:${PHONE_TEL}" class="fbtn fcall" aria-label="전화"><span class="fic">📞</span><span class="flbl">전화</span></a><span class="telt fbtn-telt">${PHONE}</span>
<a href="sms:${PHONE_TEL}" class="fbtn fsms" aria-label="문자"><span class="fic">💬</span><span class="flbl">문자</span></a>
<button class="fbtn finq" onclick="openInq()" aria-label="문의"><span class="fic">✉️</span><span class="flbl">문의</span></button>
</div>`;

// 문의 모달
const INQUIRY_MODAL = `<div class="inqback" id="inqBack" onclick="if(event.target===this)closeInq()">
<div class="inqbox">
<button class="inqx" onclick="closeInq()" aria-label="닫기">×</button>
<div id="iqForm"><h3>문의 남기기</h3>
<p class="inqdesc">아래 내용을 남겨 주시면 빠르게 안내해 드립니다. (문의내용 외 모두 필수)</p>
<div class="inqfield"><label>학생 이름 <em>*</em></label><input id="iqName" type="text" placeholder="학생 성함"></div>
<div class="inqfield"><label>연락처 <em>*</em></label><input id="iqPhone" type="tel" placeholder="010-0000-0000"></div>
<div class="inqfield"><label>주소 (도로명) <em>*</em></label><input id="iqAddr" type="text" placeholder="클릭하여 주소 검색" readonly onclick="searchAddr()" style="cursor:pointer;background:#fff"><input id="iqAddrDetail" type="text" placeholder="상세주소 (동·호수 등)" style="margin-top:8px"></div>
<div class="inqrow">
<div class="inqfield"><label>학년 <em>*</em></label><select id="iqGrade">
<option value="">선택</option>
<option>초1</option><option>초2</option><option>초3</option><option>초4</option><option>초5</option><option>초6</option>
<option>중1</option><option>중2</option><option>중3</option>
<option>고1</option><option>고2</option><option>고3</option>
</select></div>
<div class="inqfield"><label>과목 <em>*</em></label><select id="iqSubject">
<option value="">선택</option>
<option>국어</option><option>영어</option><option>수학</option><option>과학</option><option>사회</option>
</select></div>
</div>
<div class="inqfield"><label>문의 내용</label><textarea id="iqMsg" rows="3" placeholder="궁금하신 점을 적어 주세요 (선택)"></textarea></div>
<button class="inqsubmit" onclick="submitInq()">문의 보내기</button>
<a href="tel:${PHONE_TEL}" class="inqcall">📞 바로 전화하기 ${PHONE}</a><span class="telt inq-telt">전화 ${PHONE}</span>
<p class="inqnote" id="iqNote"></p></div>
<div id="iqThanks" class="inqthanks" style="display:none"><div class="thmark">✓</div><h3>감사합니다!</h3><p>문의가 정상적으로 접수되었습니다.<br>확인 후 빠르게 연락드리겠습니다.</p><button class="inqdone" onclick="closeInq()">확인</button></div>
</div></div>`;

// 문의 JS
const INQUIRY_JS = `
function openInq(){var f=document.getElementById('iqForm'),t=document.getElementById('iqThanks'),n=document.getElementById('iqNote');if(f)f.style.display='';if(t)t.style.display='none';if(n)n.textContent='';document.getElementById('inqBack').style.display='flex';}
function closeInq(){document.getElementById('inqBack').style.display='none';}
function searchAddr(){
  if(typeof daum==='undefined'||!daum.Postcode){ alert('주소 검색을 불러오는 중입니다. 잠시 후 다시 시도해 주세요.'); return; }
  new daum.Postcode({
    oncomplete:function(data){
      var addr = data.roadAddress || data.jibunAddress;
      if(data.buildingName) addr += ' ('+data.buildingName+')';
      document.getElementById('iqAddr').value = addr;
      document.getElementById('iqAddrDetail').focus();
    }
  }).open();
}
async function submitInq(){
  var name=document.getElementById('iqName').value.trim();
  var phone=document.getElementById('iqPhone').value.trim();
  var addr=document.getElementById('iqAddr').value.trim();
  var addrDetail=document.getElementById('iqAddrDetail').value.trim();
  var grade=document.getElementById('iqGrade').value;
  var subject=document.getElementById('iqSubject').value;
  var msg=document.getElementById('iqMsg').value.trim();
  var note=document.getElementById('iqNote');
  if(!name||!phone||!addr||!grade||!subject){note.style.color='#c0392b';note.textContent='문의내용을 제외한 모든 항목을 입력해 주세요.';return;}
  var fullAddr = addr + (addrDetail ? ' '+addrDetail : '');
  note.style.color='#5b636e';note.textContent='전송 중...';
  var endpoint=${JSON.stringify(INQUIRY_ENDPOINT)};
  var srcMeta=document.querySelector('meta[name="wa-source"]');
  var source=(srcMeta&&srcMeta.content)?srcMeta.content:(document.title||'').replace(/ \| .*$/,'').trim();
  var payload={name:name,phone:phone,address:fullAddr,grade:grade,subject:subject,message:msg,source:source,page:location.href,time:new Date().toLocaleString('ko-KR')};
  if(!endpoint){note.style.color='#c0392b';note.textContent='문의 접수 준비 중입니다. 전화로 문의해 주세요.';return;}
  try{
    await fetch(endpoint,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload)});
    document.getElementById('iqForm').style.display='none';document.getElementById('iqThanks').style.display='block';try{navigator.sendBeacon('/api/track',new Blob([JSON.stringify({type:'contact',page:location.pathname,ref:document.referrer,q:location.search,b:'상담 신청 접수'})],{type:'application/json'}));}catch(e){}
    ['iqName','iqPhone','iqAddr','iqAddrDetail','iqMsg'].forEach(function(id){document.getElementById(id).value='';});
    document.getElementById('iqGrade').value='';document.getElementById('iqSubject').value='';
  }catch(e){ note.style.color='#c0392b';note.textContent='전송에 실패했습니다. 전화로 문의해 주세요.'; }
}`;

const CSS = `
:root{--bg:#ffffff;--ink:#1c1f24;--sub:#6b7280;--line:#e5e7eb;--accent:#1f2937;--accent-d:#111827;--soft:#f3f4f6;--card:#fff;--warn-bg:#f9fafb;--warn-bd:#e5e7eb;--warn-ink:#4b5563}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Pretendard','Apple SD Gothic Neo','Malgun Gothic',sans-serif;background:#f4f1ea;color:var(--ink);line-height:1.7;-webkit-text-size-adjust:100%;word-break:keep-all;overflow-wrap:anywhere}
.wrap{max-width:880px;margin:0 auto;padding:0 20px}
.hd{background:#fff;border-bottom:1px solid var(--line);position:sticky;top:0;z-index:20;box-shadow:0 2px 12px rgba(0,0,0,.04)}
.hd .wrap{display:flex;align-items:center;justify-content:space-between;height:58px}
.logo{font-size:20px;font-weight:800;color:var(--accent);text-decoration:none;letter-spacing:-.5px;display:flex;align-items:center;gap:8px}
.logo .logoimg{flex-shrink:0}
.logo .logotxt{color:var(--ink);font-weight:800}
.gnav{display:flex;align-items:center;gap:16px}
.gnav a{color:var(--sub);text-decoration:none;font-size:14.5px;font-weight:600}
.gnav a:hover{color:var(--accent)}
.gnav-call{color:var(--accent)!important;font-weight:700!important}
/* PC(769px~)는 전화를 걸 수 없으니 tel: 버튼을 숨기고 번호를 일반 텍스트로 보인다. 모바일은 그대로 */
.telt{display:none}
@media(min-width:769px){a[href^="tel:"]{display:none!important}.telt{display:inline-flex;align-items:center}
.gnav-telt{color:var(--accent);font-weight:700;white-space:nowrap}
.herobtns .hcall-telt{color:var(--ink);font-weight:800;font-size:16px;padding:15px 6px;white-space:nowrap}
.floating{align-items:flex-end}.fbtn-telt{background:#1f2937;color:#fff;font-weight:800;font-size:13px;padding:8px 13px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,.18);white-space:nowrap}
.cphone-telt{color:#fff;font-weight:800;font-size:14px;padding:12px 6px;white-space:nowrap}
.inq-telt{width:100%;justify-content:center;margin-top:10px;font-weight:800;font-size:14px;color:var(--sub)}}
@media(max-width:600px){.gnav-call{display:none}}
/* 플로팅 버튼 */
.floating{position:fixed;right:16px;bottom:20px;display:flex;flex-direction:column;gap:10px;z-index:50}
/* 모바일: 하단 우측은 브라우저 툴바·홈 인디케이터·스크롤 동선과 겹쳐 오터치가 난다 → 화면 세로 중앙 우측으로 */
@media(max-width:768px){.floating{top:50%;bottom:auto;transform:translateY(-50%);gap:12px}}
.fbtn{width:58px;height:58px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-decoration:none;border:none;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.18);transition:transform .12s}
.fbtn:hover{transform:scale(1.06)}
.fbtn .fic{font-size:20px;line-height:1}
.fbtn .flbl{font-size:10px;font-weight:700;margin-top:2px}
.fcall{background:#1f2937;color:#fff}
.fsms{background:#6b7280;color:#fff}
.finq{background:#374151;color:#fff}
@media(max-width:600px){.fbtn{width:52px;height:52px}.fbtn .fic{font-size:18px}}
/* 문의 모달 */
.inqback{display:none;position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:60;align-items:center;justify-content:center;padding:20px}
.inqbox{background:#fff;border-radius:16px;padding:26px 24px;max-width:400px;width:100%;position:relative;max-height:90vh;overflow-y:auto}
.inqx{position:absolute;top:14px;right:16px;background:none;border:none;font-size:24px;color:#aaa;cursor:pointer;line-height:1}
.inqbox h3{font-size:19px;font-weight:800;margin-bottom:5px}
.inqdesc{font-size:13.5px;color:var(--sub);margin-bottom:16px}
.inqfield{margin-bottom:12px}
.inqfield label{display:block;font-size:13px;font-weight:600;color:#4a525c;margin-bottom:5px}
.inqfield label em{color:#1f2937;font-style:normal;margin-left:2px}
.inqfield input,.inqfield textarea,.inqfield select{width:100%;border:1px solid var(--line);border-radius:9px;padding:10px 12px;font-size:14.5px;font-family:inherit;background:var(--bg)}
.inqfield input:focus,.inqfield textarea:focus,.inqfield select:focus{outline:none;border-color:var(--accent)}
.inqrow{display:flex;gap:10px}
.inqrow .inqfield{flex:1}
.inqsubmit{width:100%;background:#1f2937;color:#fff;border:none;border-radius:10px;padding:13px;font-size:15px;font-weight:700;cursor:pointer;margin-top:4px}
.inqsubmit:hover{background:#d4552e}
.inqdone{width:100%;background:#1f2937;color:#fff;border:none;border-radius:10px;padding:13px;font-size:15px;font-weight:700;cursor:pointer;margin-top:4px}
.inqdone:hover{background:#d4552e}
.inqcall{display:block;text-align:center;margin-top:10px;padding:11px;border:1px solid var(--accent);border-radius:10px;color:var(--accent);text-decoration:none;font-size:14.5px;font-weight:700}
.inqnote{font-size:13px;text-align:center;margin-top:10px;min-height:18px}
/* 페이지 내 문의 CTA 박스 */
.cta{background:linear-gradient(135deg,#374151,#6b7280);border-radius:14px;padding:22px 24px;margin:26px 0;color:#fff;text-align:center}
.cta h2{color:#fff;font-size:18px;font-weight:800;margin-bottom:6px;border:none;padding:0}
.cta h2::before{display:none}
.cta p{color:#d6ebe6;font-size:14px;margin-bottom:14px}
.cta .ctabtns{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
.cta a,.cta button{padding:12px 22px;border-radius:10px;font-size:15px;font-weight:700;text-decoration:none;border:none;cursor:pointer}
.cta .cphone{background:#fff;color:var(--accent)}
.cta .cinq{background:#1f2937;color:#fff}
main{padding:64px 20px 56px}
.bc{font-size:13px;color:var(--sub);margin-bottom:16px;display:flex;flex-wrap:wrap;gap:5px;align-items:center}
.bc a{color:var(--sub);text-decoration:none}.bc a:hover{color:var(--accent)}.bc i{color:#c3bdb2;font-style:normal}.bc span{color:var(--ink);font-weight:600}
h1{font-size:26px;font-weight:800;letter-spacing:-.6px;line-height:1.28;margin-bottom:14px}
/* 썸네일 */
.thumb{position:relative;width:100%;aspect-ratio:18/9;border-radius:14px;overflow:hidden;margin-bottom:18px;background:linear-gradient(135deg,#374151,#6b7280)}
.thumb img{width:100%;height:100%;object-fit:cover;display:block}
.thumb .ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:repeating-linear-gradient(135deg,#374151,#374151 22px,#2f7468 22px,#2f7468 44px)}
.thumb .ph span{color:rgba(255,255,255,.35);font-size:14px;font-weight:600}
.thumb .overlay{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:flex-end;padding:18px 22px;background:linear-gradient(to top,rgba(0,0,0,.55),rgba(0,0,0,.05) 60%,transparent)}
.thumb .ttl{color:#fff;font-size:22px;font-weight:800;letter-spacing:-.6px;line-height:1.25;text-shadow:0 2px 8px rgba(0,0,0,.3)}
.thumb .sub{color:rgba(255,255,255,.9);font-size:14px;font-weight:600;margin-top:5px;text-shadow:0 1px 5px rgba(0,0,0,.3)}
/* 발행/수정일 */
.dates{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:12.5px;color:var(--sub);margin:-4px 0 18px}
.dates span{display:inline-flex;align-items:center;gap:5px}
.dates b{font-weight:600;color:#4a525c}
/* 생활권 별칭 안내바 */
.aliasbar{background:#eef4f2;border:1px solid #d4e5e0;border-radius:10px;padding:11px 16px;font-size:13.5px;color:#3a5550;margin:-2px 0 18px}
.aliasbar b{color:var(--accent);font-weight:700}
.aliasbar span{color:var(--accent-d);font-weight:600}
/* 상단 요약 카드 */
.summary{background:#fff;border:1px solid #e3dccb;border-radius:14px;padding:18px 20px;margin-bottom:22px}
.summary .row{display:flex;flex-wrap:wrap;gap:10px 22px;margin-bottom:8px}
.summary .item{font-size:14px;color:var(--sub)}
.summary .item b{color:var(--ink);font-weight:700;margin-left:5px}
.summary .lead{font-size:15px;color:var(--sub);margin-top:10px;padding-top:12px;border-top:1px solid var(--line);line-height:1.7}
.badges{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.badge{display:inline-flex;align-items:center;gap:4px;background:var(--soft);color:var(--accent-d);font-size:12.5px;font-weight:600;padding:4px 10px;border-radius:20px}
/* 목차 */
.toc{background:var(--soft);border-radius:12px;padding:14px 18px;margin-bottom:24px}
.toc h2{font-size:13px;font-weight:700;color:var(--accent-d);margin-bottom:8px;letter-spacing:.3px}
.toc ul{list-style:none;display:flex;flex-wrap:wrap;gap:6px 14px}
.toc a{font-size:13.5px;color:var(--sub);text-decoration:none}
.toc a:hover{color:var(--accent);text-decoration:underline}
/* 섹션 */
.sec{margin:0 0 26px;scroll-margin-top:70px}
.sec h2{font-size:18.5px;font-weight:700;color:var(--ink);margin-bottom:10px;letter-spacing:-.3px;display:flex;align-items:center;gap:7px}
.sec h2 .sicon{font-size:17px}
.sec p{font-size:15px;color:#3a4149;margin-bottom:8px}
/* 체크리스트 */
.checklist{list-style:none;margin:10px 0 2px;display:grid;gap:8px}
.checklist li{position:relative;padding:10px 14px 10px 38px;background:#fff;border:1px solid var(--line);border-radius:10px;font-size:14.5px;color:#3a4149}
.checklist li::before{content:"✓";position:absolute;left:13px;top:50%;transform:translateY(-50%);width:18px;height:18px;background:var(--accent);color:#fff;border-radius:50%;font-size:11px;display:flex;align-items:center;justify-content:center;font-weight:700}
/* 스텝 */
.steps{display:grid;gap:10px;margin:12px 0 2px}
.step{display:flex;gap:13px;align-items:flex-start;background:#fff;border:1px solid var(--line);border-radius:11px;padding:13px 16px}
.stepnum{flex-shrink:0;width:26px;height:26px;background:var(--soft);color:var(--accent-d);border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px}
.stepbody{display:flex;flex-direction:column;gap:2px}
.stepbody b{font-size:14.5px;color:var(--ink)}
.stepbody span{font-size:14px;color:var(--sub)}
/* 포인트 박스 */
.pointbox{background:var(--soft);border-radius:12px;padding:15px 18px;margin:10px 0 2px}
.pbtitle{font-size:12.5px;font-weight:700;color:var(--accent-d);margin-bottom:8px;letter-spacing:.3px}
.pointbox ul{list-style:none;display:grid;gap:6px}
.pointbox li{position:relative;padding-left:20px;font-size:14.5px;color:#3a4149}
.pointbox li::before{content:"›";position:absolute;left:6px;color:var(--accent);font-weight:700}
.dlead{font-size:16px;color:var(--ink);font-weight:500;margin:6px 0 14px;line-height:1.75}
.dsubgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;margin:14px 0 6px}
.dsubcard{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px 16px}
.dsubcard .dsh{display:flex;align-items:center;gap:7px;font-weight:700;font-size:15px;color:var(--ink);margin-bottom:6px}
.dsubcard .dsh .dsi{font-size:16px}
.dsubcard p{font-size:13.7px;color:var(--sub);line-height:1.62;margin:0}
.callout{background:var(--soft);border-left:3px solid var(--accent);border-radius:0 10px 10px 0;padding:14px 18px;margin:12px 0 4px}
.callout p{margin:0 0 8px;color:#3a4149;font-size:14.5px;line-height:1.65}
.callout p:last-child{margin:0}
.infobox{background:var(--soft);border-radius:12px;padding:15px 18px;margin:12px 0 4px}
.infobox p{margin:0 0 8px;color:#3a4149;font-size:14.5px;line-height:1.65}
.infobox p:last-child{margin:0}
/* 인포 섹션 (배경 강조) */
.infosec{background:#fff;border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:10px;padding:16px 20px}
.infosec h2{margin-bottom:6px}
.infosec h2::before{display:none}
/* 학교 표 */
.schooltbl{width:100%;border-collapse:collapse;margin:14px 0;font-size:14px;background:#fff;border:1px solid var(--line);border-radius:10px;overflow:hidden}
.schooltbl th{background:var(--soft);color:var(--accent-d);text-align:left;padding:9px 14px;font-weight:700;width:90px;white-space:nowrap;vertical-align:top}
.schooltbl td{padding:9px 14px;border-top:1px solid var(--line);color:#3a4149}
.schooltbl tr:first-child td{border-top:none}
/* FAQ */
.faq{background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden}
.faq details{border-top:1px solid var(--line)}
.faq details:first-child{border-top:none}
.faq summary{padding:14px 18px;font-weight:600;font-size:14.5px;cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:10px}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"+";color:var(--accent);font-size:18px;font-weight:400}
.faq details[open] summary::after{content:"−"}
.faq summary .q{color:var(--accent-d)}
.faq .a{padding:0 18px 16px;font-size:14px;color:var(--sub);line-height:1.7}
/* 학원 카드 */
.acards{display:grid;gap:14px;margin:8px 0 4px}
.acard{background:#fff;border:1px solid #e3dccb;border-radius:13px;padding:18px 20px;transition:border-color .15s}
.acard:hover{border-color:var(--accent)}
.acard h3{font-size:16.5px;font-weight:700;margin-bottom:10px}
.acard h3 a{color:inherit;text-decoration:none}
.acard .line{font-size:13.5px;color:var(--sub);margin:5px 0;display:flex;gap:7px;align-items:flex-start}
.acard .line .ic{flex-shrink:0}
.acard .tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:10px}
.acard .tag{background:var(--soft);color:var(--accent-d);font-size:12px;font-weight:600;padding:3px 9px;border-radius:6px}
.acard .reg{font-size:11.5px;color:#9aa1ab;margin-top:11px;padding-top:10px;border-top:1px dashed var(--line);line-height:1.5}
/* chips */
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0}
.chip{display:inline-block;background:#fff;border:1px solid var(--line);border-radius:8px;padding:8px 13px;text-decoration:none;color:var(--ink);font-size:13.5px;font-weight:600}
.chip:hover{border-color:var(--accent);color:var(--accent)}
/* 그리드 */
.lgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin:6px 0}
.lgrid a{background:#fff;border:1px solid var(--line);border-radius:10px;padding:13px 15px;text-decoration:none;color:var(--ink);font-size:14.5px;font-weight:600;transition:border-color .15s}
.lgrid a:hover{border-color:var(--accent);color:var(--accent)}
.lgrid a small{display:block;color:var(--sub);font-weight:400;font-size:12px;margin-top:3px}
/* hero */
.hero{position:relative;background:#fffef9;border:1px solid #e8e0d0;color:var(--ink);border-radius:14px;padding:54px 40px 54px 72px;margin-top:40px;margin-bottom:36px;overflow:hidden;text-align:center;box-shadow:0 2px 10px rgba(44,110,99,.06)}
.hero::before{content:"";position:absolute;inset:0;background-image:repeating-linear-gradient(-9deg,transparent,transparent 36px,#d6e6e0 36px,#d6e6e0 37px);pointer-events:none;opacity:.8}
.hero .springbar{position:absolute;top:0;bottom:0;left:0;width:46px;background:linear-gradient(90deg,#f4efe3,#ece5d3);border-right:2px solid #f3c9c0;z-index:1}
.hero .springbar span{position:absolute;left:15px;width:17px;height:17px;border-radius:50%;background:#fff;border:2px solid #cbb89a;box-shadow:inset 0 1px 2px rgba(0,0,0,.18)}
.hero .deco{position:absolute;font-size:28px;opacity:.15;pointer-events:none;user-select:none;z-index:0}
.hero .d1{top:28px;right:42px;transform:rotate(12deg);font-size:30px}
.hero .d2{bottom:38px;right:50px;transform:rotate(-10deg);font-size:30px}
.hero .d3{bottom:50px;left:92px;transform:rotate(8deg)}
.hero .herobadge{display:inline-flex;align-items:center;gap:7px;background:#fff;color:#9a6312;font-size:13px;font-weight:700;padding:8px 18px;border-radius:30px;margin-bottom:24px;position:relative;border:1px solid #f5e2bf;box-shadow:0 2px 8px rgba(0,0,0,.04);z-index:2}
.hero h1{position:relative;color:var(--ink);font-size:46px;font-weight:900;line-height:1.18;margin-bottom:20px;letter-spacing:-1.6px;z-index:2}
.hero h1 .accent{position:relative;display:inline-block;color:var(--accent);z-index:1}
.hero h1 .accent::after{content:"";position:absolute;left:-4px;right:-4px;bottom:4px;height:14px;background:linear-gradient(90deg,#ffe082,#ffd166);z-index:-1;border-radius:3px;transform:rotate(-1deg)}
.hero h1 .sub2{display:block;font-size:26px;font-weight:800;color:var(--ink);margin-top:14px;letter-spacing:-.8px}
.hero h1 .pencil{display:inline-block;margin-left:6px;font-size:34px;vertical-align:-2px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.12))}
.hero p{position:relative;color:var(--sub);font-size:16.5px;max-width:540px;margin:0 auto;line-height:1.75;z-index:2}
.hero .stat{position:relative;display:flex;gap:16px;margin:32px auto 0;flex-wrap:wrap;justify-content:center;z-index:2}
.hero .stat div{background:#fff;border:1px solid #e3dccb;border-radius:16px;padding:18px 30px;font-size:13px;color:var(--sub);text-align:center;min-width:112px}
.hero .stat b{display:block;font-size:30px;color:var(--accent);font-weight:900;margin-bottom:3px;letter-spacing:-.8px}
.herobtns{position:relative;display:flex;gap:12px;margin-top:32px;flex-wrap:wrap;justify-content:center;z-index:2}
.herobtns a,.herobtns button{padding:15px 30px;border-radius:12px;font-size:16px;font-weight:700;text-decoration:none;border:none;cursor:pointer;transition:transform .12s}
.herobtns a:hover,.herobtns button:hover{transform:translateY(-2px)}
.herobtns .hcall{background:var(--accent);color:#fff;box-shadow:0 6px 18px rgba(44,110,99,.28)}
.herobtns .hinq{background:#1f2937;color:#fff;box-shadow:0 6px 18px rgba(31,41,55,.32)}
/* 과목 카드 - 교과서/노트 탭 느낌 */
.subjgrid{display:flex;flex-wrap:wrap;gap:14px;margin:6px 0;justify-content:center}
.subjcard{position:relative;background:#fff;border:1px solid #e3dccb;border-radius:14px;padding:24px 16px 20px;text-align:center;transition:transform .12s;flex:1 1 150px;max-width:200px}
.subjcard::before{content:"";position:absolute;top:0;left:18px;right:18px;height:4px;border-radius:0 0 4px 4px}
.subjcard:nth-child(1)::before{background:#1f2937}
.subjcard:nth-child(2)::before{background:#374151}
.subjcard:nth-child(3)::before{background:#3b82c4}
.subjcard:nth-child(4)::before{background:#7c5cc4}
.subjcard:nth-child(5)::before{background:#d4a017}
.subjcard:hover{border-color:var(--accent)}
.subjicon{font-size:36px;margin-bottom:10px}
.subjname{font-size:17px;font-weight:800;color:var(--ink)}
.subjdesc{font-size:12.5px;color:var(--sub);margin-top:5px}
/* 이용방법 3단계 - 노트 체크리스트 느낌 */
.howto{margin:34px 0;background:#fbf9f4;border:1px solid #e3dccb;border-radius:18px;padding:28px 26px}
.howto h2{font-size:20px;font-weight:800;color:var(--ink);margin-bottom:18px;text-align:center}
.howto h2::before{content:"📝 ";font-size:18px}
.steps3{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.s3{position:relative;background:#fdfbf5;border:1px dashed #d8cfb8;border-radius:14px;padding:24px 18px;text-align:center}
.s3n{width:42px;height:42px;margin:0 auto 12px;background:var(--accent);color:#fff;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:19px;font-weight:900;box-shadow:0 3px 8px rgba(44,110,99,.25)}
.s3t{font-size:16px;font-weight:800;color:var(--ink);margin-bottom:6px}
.s3d{font-size:13px;color:var(--sub);line-height:1.55}
@media(max-width:600px){.steps3{grid-template-columns:1fr}}
/* 인기 지역 - 포스트잇 느낌 */
.popgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:12px}
.popchip{background:#fff;border:1px solid #e3dccb;border-radius:11px;padding:14px 16px;text-decoration:none;transition:transform .12s;position:relative}
.popchip::before{content:"📍";position:absolute;top:10px;right:11px;font-size:12px;opacity:.5}
.popchip:hover{border-color:var(--accent)}
.popchip b{display:block;font-size:15.5px;color:var(--ink);font-weight:800}
.popchip span{font-size:12px;color:var(--sub)}
/* 특징 - 노트 카드 */
.why{margin:34px 0}
.why h2{font-size:20px;font-weight:800;color:var(--ink);margin-bottom:16px;text-align:center}
.why h2::before{content:"✨ "}
.whygrid{display:grid;grid-template-columns:repeat(2,1fr);gap:14px}
.whyitem{background:#fff;border:1px solid #e3dccb;border-radius:14px;padding:20px 22px}

.whyic{font-size:30px;display:block;margin-bottom:10px}
.whyitem b{font-size:16px;color:var(--ink);font-weight:800;display:block;margin-bottom:5px}
.whyitem p{font-size:13.5px;color:var(--sub);line-height:1.55}
@media(max-width:600px){.whygrid{grid-template-columns:1fr}}
/* note */
.note{background:var(--warn-bg);border:1px solid var(--warn-bd);color:var(--warn-ink);border-radius:11px;padding:13px 17px;font-size:13.5px;margin:22px 0 0;line-height:1.6}
.subt{font-size:13px;color:var(--sub);margin:-6px 0 18px}
.sectitle{font-size:15px;font-weight:700;color:var(--ink);margin:26px 0 12px}
/* footer */
.ft{background:#262a30;color:#aeb4bd;margin-top:46px;padding:30px 0}
.ftname{color:#fff;font-weight:700;font-size:15px;margin-bottom:9px}
.ftlinks{font-size:13px;margin-bottom:11px}
.ftlinks a{color:#cfd4db;text-decoration:none}
.ftlinks a:hover{color:#fff;text-decoration:underline}
.ftnote{font-size:12.5px;line-height:1.75;margin-bottom:10px;max-width:620px}
.ftcopy{font-size:12px;color:#7d848e}
@media(max-width:600px){
h1{font-size:22px}
main{padding:24px 14px 44px}
.hero{padding:38px 18px 38px 50px;margin-top:20px;border-radius:12px}
.hero .springbar{width:34px}
.hero .springbar span{left:9px;width:14px;height:14px}
.hero::before{background-image:repeating-linear-gradient(180deg,transparent,transparent 33px,#d6e6e0 33px,#d6e6e0 34px)}
.hero h1{font-size:28px;letter-spacing:-1px}
.hero h1 .sub2{font-size:18px;margin-top:10px}
.hero h1 .pencil{display:none}
.hero p{font-size:15px}
.hero .stat{gap:9px;margin-top:24px}
.hero .stat div{min-width:0;flex:1;padding:14px 8px}
.hero .stat b{font-size:25px}
.herobtns{margin-top:24px;flex-direction:column}
.herobtns a,.herobtns button{width:100%;justify-content:center;text-align:center;padding:14px 20px}
.hero .deco{display:none}
.summary .row{gap:8px 16px}
.subjgrid{grid-template-columns:repeat(2,1fr);gap:10px}
.howto{padding:22px 16px}
.whygrid{grid-template-columns:1fr}
.steps3{grid-template-columns:1fr}
.popgrid{grid-template-columns:repeat(2,1fr)}
}

/* ===== 와와학원 — 화이트 미니멀 ===== */
body{background:#fff;font-family:'Pretendard','Apple SD Gothic Neo','Malgun Gothic',sans-serif}
.wrap{max-width:1000px}
.hd{background:#fff;border-bottom:1px solid var(--line)}
.hd .logotxt{font-weight:800;letter-spacing:-.02em}
.gnav-call{background:var(--soft);color:var(--ink);padding:7px 14px;border-radius:8px;font-weight:700}
.hero{background:#fff;border:1px solid var(--line);color:var(--ink);padding:60px 34px;border-radius:18px;text-align:center;box-shadow:none}
.hero::before,.hero .springbar,.hero .deco{display:none}
.hero .herobadge{background:var(--soft);color:var(--sub);border:none;box-shadow:none;border-radius:8px;font-weight:600}
.hero h1{color:var(--ink)}
.hero h1 .accent{color:var(--ink)}
.hero h1 .accent::after{background:var(--soft);height:12px}
.hero h1 .pencil{display:none}
.hero h1 .sub2{color:var(--sub);font-weight:500}
.hero p{color:var(--sub)}
.hero .stat{justify-content:center}
.hero .stat div{background:#fff;border:1px solid var(--line);border-radius:12px;color:var(--sub)}
.hero .stat b{color:var(--ink)}
.herobtns{justify-content:center}
.herobtns .hcall{background:var(--ink);color:#fff;border-radius:10px;box-shadow:none}
.herobtns .hinq{background:#fff;color:var(--ink);border:1px solid var(--ink);border-radius:10px;box-shadow:none}
.sec h2{color:var(--ink)}
.subjcard{border:1px solid var(--line);border-radius:14px;text-align:center;background:#fff;box-shadow:none}
/* 과목 카드 배경 사진 (11~15) */
.subjcard{color:#fff!important;overflow:hidden;border:none!important;position:relative;min-height:150px;display:flex;flex-direction:column;justify-content:center}
.subjcard::before{display:none}
.subjname{color:#fff!important;text-shadow:0 1px 4px rgba(0,0,0,.5)}
.subjdesc{color:rgba(255,255,255,.92)!important;text-shadow:0 1px 4px rgba(0,0,0,.5)}
.subjicon{filter:none!important;text-shadow:0 1px 6px rgba(0,0,0,.5)}
.subjcard:hover{transform:translateY(-3px);border:none}
.subjcard:nth-child(1){background:linear-gradient(rgba(0,0,0,.34),rgba(0,0,0,.5)),url('/img/11.jpg') center/cover no-repeat}
.subjcard:nth-child(2){background:linear-gradient(rgba(0,0,0,.34),rgba(0,0,0,.5)),url('/img/12.jpg') center/cover no-repeat}
.subjcard:nth-child(3){background:linear-gradient(rgba(0,0,0,.34),rgba(0,0,0,.5)),url('/img/13.jpg') center/cover no-repeat}
.subjcard:nth-child(4){background:linear-gradient(rgba(0,0,0,.34),rgba(0,0,0,.5)),url('/img/14.jpg') center/cover no-repeat}
.subjcard:nth-child(5){background:linear-gradient(rgba(0,0,0,.34),rgba(0,0,0,.5)),url('/img/92.jpg') center/cover no-repeat}
.subjcard::before{display:none}
.subjcard:hover{border-color:var(--ink);transition:.15s}
.howto{background:var(--soft);border:none;border-radius:16px}
.s3{background:#fff;border:1px solid var(--line)}
.s3n{background:var(--ink);color:#fff;border-radius:8px}
.popchip{border-radius:10px;border:1px solid var(--line);box-shadow:none}
.acard,.card{border-radius:14px;box-shadow:none;border:1px solid var(--line)}
.thumb{border-radius:16px}
.whyitem{border:1px solid var(--line);box-shadow:none}
.cta{background:var(--soft);border:none}
.cta .cphone{background:var(--ink)}
/* 히어로 배경 이미지 */
.hero{position:relative;overflow:hidden;background:#fff;border:none;width:100vw;margin-left:calc(50% - 50vw);margin-right:calc(50% - 50vw);padding:200px max(24px,calc(50vw - 490px));min-height:560px;display:flex;flex-direction:column;justify-content:center;box-sizing:border-box}
.hero::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(15,20,28,.72) 0%,rgba(15,20,28,.42) 55%,rgba(15,20,28,.18) 100%),url('/img/111.jpg') center 25%/cover no-repeat;z-index:0}
.hero>*{position:relative;z-index:1}
.hero h1{font-size:2.5rem;line-height:1.4;letter-spacing:-.03em;text-align:left;margin:0 0 16px;font-weight:900;color:#fff}
.hero h1 .accent{color:#fff}
.hero h1 .accent::after{background:rgba(255,255,255,.28);height:14px}
.hero p{text-align:left;color:rgba(255,255,255,.92);font-size:1.06rem;line-height:1.7;margin:0}
.herofind{margin-top:30px;text-align:left}
.hfindbtn{display:inline-flex;align-items:center;gap:8px;background:#fff;color:#0d1117;font-weight:800;padding:14px 26px;border-radius:10px;text-decoration:none;box-shadow:0 8px 22px rgba(0,0,0,.25);transition:.15s}
.hfindbtn:hover{transform:translateY(-2px)}
.hero .stat,.hero .herobtns,.hero .springbar,.hero .deco{display:none!important}
/* 로고 상하 정렬 + 입체 */
.hd .wrap{align-items:center}
.logo{align-items:center;line-height:1}
.logo .logoimg,.logo svg{width:34px;height:34px;display:block;filter:drop-shadow(0 2px 3px rgba(0,0,0,.4)) drop-shadow(0 1px 0 rgba(255,255,255,.15))}
.logotxt{color:#0d1117!important;font-weight:900;letter-spacing:-.03em}
.logo .logotxt{display:flex;align-items:center;line-height:1}
/* 사진 자리 */
.ph{display:flex;align-items:center;justify-content:center;border:1px dashed #d1d5db;border-radius:14px;background:var(--soft);color:#9ca3af;font-size:14px;font-weight:600;min-height:220px}
.ph.small{min-height:150px}
/* 스탯 밴드 — 연회색 */
.band{margin:34px 0;border-radius:18px;background:var(--soft);padding:26px 22px}
.band .bandph{border-color:#d1d5db;color:#9ca3af;background:#fff;min-height:120px;margin-bottom:18px}
/* 밴드 슬라이더 */
.bandslider{position:relative;overflow:hidden;border-radius:16px;margin-bottom:18px;background:#e5e7eb}
.bandslider::after{content:"";position:absolute;inset:0;z-index:1;pointer-events:none;border-radius:16px;box-shadow:inset 0 0 30px 16px rgba(255,255,255,.9)}
.btrack{display:flex;transition:transform .9s cubic-bezier(.4,0,.2,1)}
.bslide{min-width:100%;aspect-ratio:16/6}
.bslide img{width:100%;height:100%;object-fit:cover;display:block}
.bnav{position:absolute;top:50%;transform:translateY(-50%);width:40px;height:40px;border:none;border-radius:50%;background:rgba(0,0,0,.4);color:#fff;font-size:22px;line-height:1;cursor:pointer;z-index:2;display:flex;align-items:center;justify-content:center}
.bnav:hover{background:rgba(0,0,0,.6)}
.bprev{left:12px} .bnext{right:12px}
.bdots{position:absolute;bottom:12px;left:0;right:0;display:flex;gap:7px;justify-content:center;z-index:2}
.bdot{width:9px;height:9px;border-radius:50%;border:none;background:rgba(255,255,255,.55);cursor:pointer;padding:0}
.bdot.on{background:#fff;width:22px;border-radius:5px}
@media(max-width:600px){.bslide{aspect-ratio:16/9}.bnav{width:34px;height:34px;font-size:18px}}
/* 패널 사진 슬라이더 */
.pslider{position:relative;overflow:hidden;border-radius:16px;background:transparent;width:100%;max-width:100%}
.pslider::after{content:"";position:absolute;inset:0;z-index:1;pointer-events:none;border-radius:16px;box-shadow:inset 0 0 26px 14px rgba(255,255,255,.92)}
.ptrack{display:flex;transition:transform .9s cubic-bezier(.4,0,.2,1)}
.pslide{min-width:100%;aspect-ratio:4/3;background:#fff}
.pslide img{width:100%;height:100%;object-fit:cover;display:block}
.pnav{position:absolute;top:50%;transform:translateY(-50%);width:34px;height:34px;border:none;border-radius:50%;background:rgba(0,0,0,.4);color:#fff;font-size:19px;cursor:pointer;z-index:2;display:flex;align-items:center;justify-content:center}
.pnav:hover{background:rgba(0,0,0,.6)}
.pprev{left:10px} .pnext{right:10px}
.pdots{position:absolute;bottom:10px;left:0;right:0;display:flex;gap:6px;justify-content:center;z-index:2}
.pdot{width:8px;height:8px;border-radius:50%;border:none;background:rgba(255,255,255,.55);cursor:pointer;padding:0}
.pdot.on{background:#fff;width:18px;border-radius:4px}
.featpanel .ph,.mgmt .ph{display:none}
.bandtiles{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.bandtile{background:#fff;color:var(--ink);border:1px solid var(--line);border-radius:12px;padding:22px 16px;text-align:center}
.bandtile small{display:block;color:var(--sub);font-size:.85rem;margin-bottom:6px}
.bandtile b{font-size:1.5rem;letter-spacing:-.02em}
/* 패널 — 화이트/연회색 교차 */
.featpanel{display:grid;grid-template-columns:1fr 1fr;gap:22px;align-items:center;border-radius:18px;padding:40px 32px;margin:26px 0;color:var(--ink)}
.featpanel.orange{background:#fff;border:1px solid var(--line)}
.featpanel.green{background:var(--soft)}
.featpanel h3{font-size:1.35rem;margin:0 0 14px}
.featpanel p{margin:0 0 10px;line-height:1.75;color:var(--sub)}
.featpanel .hl{box-shadow:inset 0 -8px #e5e7eb;font-weight:700;color:var(--ink)}
.featpanel .ph{background:#fff}
.featpanel.green .ph{background:#fff}
/* 프로세스 4카드 */
.proc4{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin:64px 0 40px;position:relative}
.procsec{padding:56px 0 64px;margin:24px 0}
.procsec>h2{margin-bottom:6px}
.faqsec{padding:64px 0 72px;margin:24px 0}
.faqsec>h2{margin-bottom:18px}
.proc4 .pc{background:#fff;border:1px solid #e5e7eb;border-radius:18px;padding:42px 18px 26px;text-align:center;position:relative;box-shadow:0 10px 26px rgba(0,0,0,.07);transition:transform .15s}
.proc4 .pc:hover{transform:translateY(-4px);box-shadow:0 16px 34px rgba(0,0,0,.12)}
.proc4 .pc .pcnum{position:absolute;top:-18px;left:50%;transform:translateX(-50%);width:44px;height:44px;border-radius:50%;background:#2563eb;color:#fff;font-weight:900;font-size:1.05rem;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(0,0,0,.3);border:3px solid #fff}
.proc4 .pc .pcic{width:72px;height:72px;margin:8px auto 14px;border-radius:20px;background:linear-gradient(135deg,#334155,#0d1117);display:flex;align-items:center;justify-content:center;font-size:1.9rem;box-shadow:0 8px 18px rgba(0,0,0,.22)}
.proc4 .pc::after{content:"›";position:absolute;top:50%;right:-14px;transform:translateY(-50%);color:#9ca3af;font-size:1.8rem;font-weight:700;z-index:2}
.proc4 .pc:last-child::after{display:none}
.proc4 .pc b{display:block;margin:6px 0 6px;font-size:1.12rem;font-weight:800;color:#0d1117}
.proc4 .pc p{color:var(--sub);font-size:.9rem;margin:0;line-height:1.55}
/* 비교표 */
.cmpwrap{overflow-x:auto;margin-top:14px}
.cmp{width:100%;border-collapse:separate;border-spacing:0;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 12px 30px rgba(0,0,0,.12),0 2px 6px rgba(0,0,0,.06);border:1px solid #e5e7eb}
.cmp th,.cmp td{padding:15px 12px;font-size:.94rem;border-bottom:1px solid var(--line);text-align:center}
.cmp thead th{background:linear-gradient(#1f2937,#0d1117);color:#fff;font-size:1rem;padding:16px 12px;text-shadow:0 1px 2px rgba(0,0,0,.3)}
.cmp tbody tr{transition:background .15s}
.cmp tbody tr:hover{background:#f9fafb}
.cmp td.right{box-shadow:inset 3px 0 0 #0d1117}
.cmp td.mid{background:var(--soft);font-weight:700;width:84px}
.cmp td.right{color:var(--ink);font-weight:600}
.cmp td:first-child{color:var(--sub)}
.cmp tr:last-child td{border-bottom:none}
/* 관리 3종 */
.mgmt{display:grid;grid-template-columns:1fr 1fr;gap:22px;align-items:center;background:#fff;border:1px solid var(--line);border-radius:18px;padding:30px 26px;margin:20px 0}
.mgmt .tag{display:inline-block;background:var(--soft);color:var(--ink);border-radius:6px;padding:5px 12px;font-size:.82rem;font-weight:700;margin-bottom:8px}
.mgmt h3{font-size:1.35rem;margin:0 0 12px}
.mgmt p{color:var(--sub);line-height:1.75;margin:0 0 8px}
.mgmt p b{color:var(--ink)}
.mgmt.rev .ph{order:-1}
/* 특장점 */
.plus{background:var(--soft);border-radius:18px;padding:36px 24px;text-align:center;margin:30px 0}
.plus h2{margin:0 0 18px}
.plus ul{list-style:none;padding:0;margin:0;display:inline-block;text-align:left}
.plus li{padding:7px 0;font-size:1rem;color:var(--sub)}
.plus li b{color:var(--ink)}
.plus li::before{content:"✓";color:var(--ink);font-weight:700;margin-right:10px}
/* 인용 밴드 — 연회색 */
.quoteband{margin:34px 0;padding:96px 26px;border-radius:0;background:#fff;color:#0d1117;text-align:center}
.quoteband h2{font-size:2.6rem;line-height:1.5;margin:0;font-weight:900;letter-spacing:-.04em;font-family:'Pretendard','Apple SD Gothic Neo',sans-serif}
.quoteband .uline{color:#c81e1e;box-shadow:inset 0 -16px rgba(200,30,30,.14);padding:0 2px}
@media(max-width:700px){.quoteband h2{font-size:1.6rem}}
@media(max-width:700px){.featpanel,.mgmt{grid-template-columns:1fr}.mgmt.rev .ph{order:0}.proc4{grid-template-columns:repeat(2,1fr)}.bandtiles{grid-template-columns:1fr}.quoteband h2{font-size:1.15rem}}
/* 이모지 모노톤 */
.subjicon,.whyic,.herobadge,.s3t,.popchip,.note,.aliasbar{filter:grayscale(1)}
.ph img,.pslide img,.bslide img{filter:none}
/* CTA — 배경 사진(222) 풀와이드 + 흰 글씨 */
.cta{position:relative;overflow:hidden;border:none!important;background:#374151!important}
.cta::before{content:"";position:absolute;inset:0;background:linear-gradient(rgba(15,20,28,.22),rgba(15,20,28,.34)),url('/img/222.jpg') center/cover no-repeat;z-index:0}
.cta>*{position:relative;z-index:1}
.cta h2{color:#fff!important;text-shadow:0 1px 6px rgba(0,0,0,.4)}
.cta p{color:rgba(255,255,255,.92)!important;text-shadow:0 1px 6px rgba(0,0,0,.4)}
.cta .cphone{background:#fff!important;color:var(--ink)!important}
.cta .cinq{background:rgba(255,255,255,.16)!important;color:#fff!important;border:1px solid rgba(255,255,255,.6)}
/* 플로팅 버튼 (진한 차콜, 확실히 보이게) */
.fbtn{box-shadow:0 6px 18px rgba(0,0,0,.22)}
.fcall{background:#111827!important;color:#fff}
.fsms{background:#2563eb!important;color:#fff}
.finq{background:#f5b301!important;color:#1a1a1a}
.fbtn .fic,.fbtn .flbl{color:#fff!important;filter:none!important}
/* 회색 섹션 화면 끝까지 와이드 (풀블리드) */
html,body{overflow-x:clip;max-width:100%}
.band,.featpanel,.mgmt,.plus,.quoteband,.cta{width:100vw;margin-left:calc(50% - 50vw);margin-right:calc(50% - 50vw);border-radius:0;box-sizing:border-box;padding-left:max(24px,calc(50vw - 490px));padding-right:max(24px,calc(50vw - 490px))}
.featpanel,.mgmt{padding-top:44px;padding-bottom:44px}
.band{padding-top:30px;padding-bottom:30px}
.plus,.quoteband{padding-top:52px;padding-bottom:52px}
.cta{padding-top:120px;padding-bottom:120px;min-height:300px}
/* 플로팅 버튼 모노톤 */
.hero h1 .pencil{display:none}
/* 지역 아코디언 */
.sec.regionsec{width:100vw;margin-left:calc(50% - 50vw);margin-right:calc(50% - 50vw);padding:80px max(24px,calc(50vw - 490px));box-sizing:border-box;background:#f9fafb}
.raccwrap{display:flex;flex-direction:column;gap:8px;margin-top:18px}
.racc{background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.04)}
.racc>summary{list-style:none;cursor:pointer;padding:17px 22px;display:flex;justify-content:space-between;align-items:center;font-weight:800;font-size:1.08rem;color:#0d1117}
.racc>summary::-webkit-details-marker{display:none}
.racc>summary::after{content:"+";font-size:1.4rem;color:#9ca3af;font-weight:400;line-height:1}
.racc[open]>summary::after{content:"−"}
.racc[open]>summary{border-bottom:1px solid var(--line)}
.racc-cnt{font-weight:600;color:var(--sub);font-size:.9rem;margin-left:auto;margin-right:14px}
.racc-body{padding:14px 22px 18px}
.racc-sgg{display:flex;gap:12px;padding:9px 0;border-bottom:1px dashed #eee;flex-wrap:wrap}
.racc-sgg:last-child{border-bottom:none}
.racc-sggn{font-weight:700;color:#374151;min-width:92px;font-size:.92rem}
.racc-dongs{display:flex;flex-wrap:wrap;gap:6px}
.racc-dongs a{background:var(--soft);color:#374151;padding:4px 11px;border-radius:6px;font-size:.86rem;text-decoration:none;transition:.12s}
.racc-dongs a:hover{background:#0d1117;color:#fff}
@media(max-width:600px){.hero{padding:38px 16px}.racc-sgg{flex-direction:column;gap:5px}.racc-cnt{margin-right:8px}}
/* ===== 브랜드명: 우리동네 와와 학원 ===== */
.logo .logotxt{font-family:'Jua',system-ui,sans-serif;display:flex;align-items:baseline;gap:.24em;color:var(--ink);font-weight:400;font-size:19px;letter-spacing:-.01em;white-space:nowrap}
.wname{font-family:'Black Han Sans','Jua',sans-serif;font-weight:400;font-size:1.36em;line-height:1;background:linear-gradient(120deg,#2563eb,#7c3aed,#06b6d4,#2563eb);background-size:220% auto;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;filter:drop-shadow(0 2px 5px rgba(37,99,235,.35));transform:rotate(-2.5deg);display:inline-block;padding:0 .04em;animation:wshine 5s linear infinite}
@keyframes wshine{to{background-position:220% center}}
.ftbrand{font-family:'Jua',system-ui,sans-serif;display:inline-flex;align-items:baseline;gap:.22em}
.ftbrand .wname{filter:drop-shadow(0 1px 4px rgba(6,182,212,.55))}
@media(max-width:600px){.logo .logotxt{font-size:17px}}
/* ===== 처리 카드: 이미지 풀 배경 + 글씨 오버레이 ===== */
.proc4 .pc{background:#0d1117;border:none;overflow:visible;min-height:232px;padding:46px 16px 22px;display:flex;flex-direction:column;justify-content:flex-end;text-align:center}
.proc4 .pc .pcbg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:18px;z-index:0;transition:transform .3s}
.proc4 .pc::before{content:"";position:absolute;inset:0;border-radius:18px;background:linear-gradient(180deg,rgba(0,0,0,.16),rgba(0,0,0,.34) 48%,rgba(0,0,0,.78));z-index:1}
.proc4 .pc b,.proc4 .pc p{position:relative;z-index:2}
.proc4 .pc b{color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.55)}
.proc4 .pc p{color:rgba(255,255,255,.93);text-shadow:0 1px 4px rgba(0,0,0,.5)}
.proc4 .pc .pcnum{z-index:3}
.proc4 .pc:hover .pcbg{transform:scale(1.05)}
.hero h1 .wname{font-size:1.02em;transform:rotate(-1.5deg);filter:drop-shadow(0 2px 7px rgba(0,0,0,.5))}
.inqthanks{text-align:center;padding:22px 6px 10px}
.inqthanks .thmark{width:62px;height:62px;border-radius:50%;background:#2563eb;color:#fff;font-size:32px;line-height:62px;margin:0 auto 16px;font-weight:800}
.inqthanks h3{margin-bottom:10px;font-size:1.25rem}
.inqthanks p{color:var(--sub);margin-bottom:18px;line-height:1.65}
`;

// ---------- 페이지: 동+과목+대상 ----------
function pageSubject(dong, subj, lv, chere){
  const gen = genBody(dong, subj, lv, chere);
  const lead = gen.lead, schools = gen.schools, kw = gen.kw, kws = gen.kws, g = gen.g, sgg = gen.sgg;
  const alias = centerAlias(chere);
  const areatype = centerAreatype(chere);
  const dongDisp = dongFull(dong, sgg, areatype); // 읍면이면 "시군구 읍면"
  const key = `${dong}|${subj}|${lv}`;
  const dates = pageDates(key);
  const thumbSub = alias ? `${sgg} ${dong} · ${alias}` : `${sgg} ${dong}`;
  const thumb = thumbBlock(key, kw, thumbSub);
  const dateBar = `<div class="dates"><span>📅 발행일 <b>${dates.publishedKor}</b></span><span>🔄 수정일 <b>${dates.modifiedKor}</b></span></div>`;
  const aliasBadge = alias ? `<div class="aliasbar">📌 이 지역은 <b>${esc(alias)}</b> 생활권입니다. <span>${esc(alias)} ${esc(subj)}학원</span>을 찾으신다면 아래 정보를 참고하세요.</div>` : "";
  const summary = `<div class="summary">
<div class="row">
<span class="item">📍 지역<b>${esc(sgg)} ${esc(dong)}</b></span>
<span class="item">${SUBJ_ICON[subj]} 과목<b>${esc(subj)}</b></span>
<span class="item">${LV_ICON[lv]} 대상<b>${esc(g)}</b></span>
<span class="item">🏫 학원<b>${chere.length}곳</b></span>
</div>
<div class="badges">${schools.slice(0,6).map(s=>`<span class="badge">🏫 ${esc(s)}</span>`).join("")}</div>
<p class="lead">${esc(lead)}</p></div>`;
  // FAQ 섹션 분리 (아코디언으로), 나머지는 일반 섹션
  const faqSec = gen.secs.find(s=>s.h==="자주 묻는 질문");
  const textSecs = gen.secs.filter(s=>s.h!=="자주 묻는 질문");
  const toc = `<div class="toc"><h2>이 페이지에서 다루는 내용</h2><ul>${textSecs.map((s,i)=>`<li><a href="#s${i}">${esc(s.h)}</a></li>`).join("")}<li><a href="#schools">인근 학교</a></li><li><a href="#list">학원 안내</a></li><li><a href="#faq">자주 묻는 질문</a></li></ul></div>`;
  const secs = textSecs.map((s,i)=>renderSec(s,i)).join("");
  // 학교 표
  let schoolTbl = "";
  if(schools.length){
    const byType = {"초등학교":[],"중학교":[],"고등학교":[]};
    chere.forEach(c=>{ (c.e||[]).forEach(s=>byType["초등학교"].push(s)); (c.m||[]).forEach(s=>byType["중학교"].push(s)); (c.h||[]).forEach(s=>byType["고등학교"].push(s)); });
    const rows = Object.keys(byType).map(t=>{ const u=[...new Set(byType[t])]; return u.length?`<tr><th>${t}</th><td>${u.map(esc).join(", ")}</td></tr>`:""; }).join("");
    schoolTbl = `<section class="sec" id="schools"><h2>${esc(dong)} 인근 학교</h2><p class="subt">${esc(dong)} 지역 학원이 관리하는 인근 학교 목록입니다.</p><table class="schooltbl">${rows}</table></section>`;
  }
  const cards = `<section class="sec" id="list"><h2>${esc(dong)} ${esc(subj)} 학원 안내</h2><div class="acards">${chere.map(c=>centerCard(c,lv)).join("")}</div></section>`;
  // FAQ 파싱 (Q./답 줄 형식 → 배열)
  const faqs = parseFaq(faqSec ? faqSec.p : "");
  const faqHtml = faqs.length ? `<section class="sec" id="faq"><h2>자주 묻는 질문</h2><div class="faq">${faqs.map(f=>`<details><summary><span class="q">Q. ${esc(f[0])}</span></summary><div class="a">${esc(f[1])}</div></details>`).join("")}</div></section>` : "";
  const related = relatedChips(dong, subj, lv);
  const cta = `<div class="cta"><h2>${esc(dong)} ${esc(subj)} 학원, 더 알아보고 싶으신가요?</h2><p>전화 또는 문의 남기기로 ${esc(g)} ${esc(subj)} 학습 상담을 받아보세요.</p><div class="ctabtns"><a class="cphone" href="tel:${PHONE_TEL}">📞 ${PHONE}</a><span class="telt cphone-telt">전화 ${PHONE}</span><button class="cinq" onclick="openInq()">✉️ 문의 남기기</button></div></div>`;
  const canonical = SITE_URL+urlPage(dong,subj,lv);
  const desc = alias
    ? `${sgg} ${dong}(${alias}) ${g} ${subj} 학원 정보. ${alias} ${subj}학원, 인근 학교 내신 대비와 ${subj} 학습 관리 안내.`
    : `${sgg} ${dong} ${g} ${subj} 학원 정보. 인근 학교 내신 대비와 ${subj} 학습 관리 안내. 자세한 사항은 방문상담으로 확인하세요.`;
  const faqLd = faqs.length ? "</script><script type=\"application/ld+json\">"+JSON.stringify({"@context":"https://schema.org","@type":"FAQPage","mainEntity":faqs.map(f=>({"@type":"Question","name":f[0],"acceptedAnswer":{"@type":"Answer","text":f[1]}}))}) : "";
  const jsonld = JSON.stringify({"@context":"https://schema.org","@type":"Article","headline":kw,"image":thumbFor(key),"datePublished":dates.publishedStr,"dateModified":dates.modifiedStr,"author":{"@type":"Organization","name":SITE_NAME},"publisher":{"@type":"Organization","name":SITE_NAME},"mainEntityOfPage":canonical}) + faqLd;
  const body = `${thumb}<h1>${esc(kw)}</h1>${dateBar}${aliasBadge}${summary}${toc}${secs}${schoolTbl}${cards}${cta}${related}${faqHtml}<div class="note">정확한 수업 시간 및 교습비는 지역별·과목별로 상이할 수 있습니다. 자세한 사항은 각 학원에 방문상담을 통해 확인하시기 바랍니다.</div>`;
  const crumb=[{name:"홈",url:"/"},{name:sgg,url:urlDong(dong)},{name:kw}];
  const ttl = alias ? `${kw} (${alias}) | ${sgg} ${subj} 학원` : `${kw} | ${sgg} ${subj} 학원 정보`;
  return layout({title:ttl, desc, canonical, jsonld, body, crumb, image:ogFor(key), source:centerSource(chere)});
}

function parseFaq(text){
  // "Q. 질문\n답\nQ. 질문2\n답2" → [[q,a],...]
  const out=[]; const lines=text.split("\n"); let q=null;
  for(const ln of lines){ if(ln.startsWith("Q.")){ if(q)out.push([q.q,q.a]); q={q:ln.slice(2).trim(),a:""}; } else if(q){ q.a += (q.a?" ":"")+ln.trim(); } }
  if(q)out.push([q.q,q.a]);
  return out;
}

// 섹션 타입별 렌더링
const SEC_ICON = {check:"✅",step:"📈",box:"💡",info:"📋",plain:"📝"};
function renderSec(s,i){
  const icon = SEC_ICON[s.type]||"";
  const head = `<h2><span class="sicon">${icon}</span>${esc(s.h)}</h2>`;
  let inner = `<p>${esc(s.p)}</p>`;
  if(s.type==="check" && s.items){
    inner += `<ul class="checklist">${s.items.map(it=>`<li>${esc(it)}</li>`).join("")}</ul>`;
  } else if(s.type==="step" && s.steps){
    inner += `<div class="steps">${s.steps.map((st,n)=>`<div class="step"><div class="stepnum">${n+1}</div><div class="stepbody"><b>${esc(st.t)}</b><span>${esc(st.d)}</span></div></div>`).join("")}</div>`;
  } else if(s.type==="box" && s.items){
    inner += `<div class="pointbox"><div class="pbtitle">학습 포인트</div><ul>${s.items.map(it=>`<li>${esc(it)}</li>`).join("")}</ul></div>`;
  } else if(s.type==="info"){
    return `<section class="sec infosec" id="s${i}">${head}<p>${esc(s.p)}</p></section>`;
  }
  return `<section class="sec" id="s${i}">${head}${inner}</section>`;
}

function thumbBlock(key, title, sub){
  const src = thumbFor(key); globalThis.__lastThumb = src;
  const inner = src
    ? `<img src="${esc(src)}" alt="${esc(title)}" loading="eager">`
    : `<div class="ph"><span>이미지 준비 중</span></div>`;
  return `<div class="thumb">${inner}<div class="overlay"><div class="ttl">${esc(title)}</div>${sub?`<div class="sub">${esc(sub)}</div>`:""}</div></div>`;
}

const CENTER_FEE = {"1":"https://drive.google.com/file/d/1rVzQJ7C4ujVAuK9vOT0-HI-qWByuRwH4/view?usp=sharing","2":"https://drive.google.com/file/d/1oSbm78M7Vhjb_X-arFSSJnQqtcefL4lg/view?usp=sharing","3":"https://drive.google.com/file/d/1sWl9oLeetEfm6y0hwn_SCCIVk5bo70vq/view?usp=sharing","4":"https://drive.google.com/file/d/1KMumO8Hy1oX8WhtfREY6o7NK3-043ETT/view?usp=sharing","5":"https://drive.google.com/file/d/1OQzmquEbFdYkG0_wxcydeYMcZNdT7pdC/view?usp=sharing","6":"https://drive.google.com/file/d/1TgSRlhKawlPPI3tfHwCFL2B7xdvPc2S0/view?usp=sharing","7":"https://drive.google.com/file/d/1oUzlN7R1bEqBFNr8Aq0e2U2ZFkBykfjp/view?usp=sharing","8":"https://drive.google.com/file/d/1LtA9KOrbDrrEUUYRfe9URM-jzy9XJWW0/view?usp=sharing","9":"https://drive.google.com/file/d/1QHtqS4wEhMihbWOe_MueyM7NLi8ftNSw/view?usp=sharing","10":"https://drive.google.com/file/d/1rVNvy0fWplWhfDbL7RRVGbHHwJVJiZ94/view?usp=sharing","11":"https://drive.google.com/file/d/1uE2uyom_t72GYFJiF0NDssMa1dV-BYiB/view?usp=sharing","12":"https://drive.google.com/file/d/14cQ_66aRmC9R_CUFHQzhqKyJXylgXZO4/view?usp=sharing","13":"https://drive.google.com/file/d/1JHOvxPmsSQO6lVR9ABk798tB-YwNXI60/view?usp=sharing","14":"https://drive.google.com/file/d/19kgaLTGR_i34mXOMCWYgvgGqb1RtS57k/view?usp=sharing","15":"https://drive.google.com/file/d/1Au8HH1TwbnyScIBtgcWTG1iELXv_OK_G/view?usp=sharing","16":"https://drive.google.com/file/d/16S5c5FSWL2ZuSEGBEMNC8Ht-aUYHpxaB/view?usp=sharing","17":"https://drive.google.com/file/d/1893Z9VQpdNcRidWbmyHtBzBCPdQOexgL/view?usp=sharing","18":"https://drive.google.com/file/d/1yZ7WnTXeQ-ZtgI5kYRMwuZu47OR74p82/view?usp=sharing","19":"https://drive.google.com/file/d/1np8WIbKE9lXZUvjC7lnV0vS9O1KaPYlp/view?usp=sharing","20":"https://drive.google.com/file/d/1w35vhr-sPjDTDJZlJ7dqgtmXARUtpbxi/view?usp=sharing","21":"https://drive.google.com/file/d/1BWPi4adr8jNxO8TUc10_exbC01Oj9t1z/view?usp=sharing","22":"https://drive.google.com/file/d/1R0vPkxVr45fITcOw8jMe6AS5xfYc9DRW/view?usp=sharing","23":"https://drive.google.com/file/d/1y1_uXuKb_wpW2oVkeHbOvLepKh1jTk5N/view?usp=sharing","24":"https://drive.google.com/file/d/1DK8auZgRzF4cxI0GzS-HHbf4SK14WlCk/view?usp=sharing","25":"https://drive.google.com/file/d/1Y0lqapkUK3plt0oWnROh7ZKFIW-OqiEI/view?usp=sharing","26":"https://drive.google.com/file/d/1iODYdQQ-SbUENxuLHqxgZy_SmWOTCKO3/view?usp=sharing","27":"https://drive.google.com/file/d/1T_nzCZ6uMwLTT9qoxJNF-RNip70twtbG/view?usp=sharing","28":"https://drive.google.com/file/d/1f6_KbJcJ4QXstOyDArm0yISD-QhnYgXs/view?usp=sharing","29":"https://drive.google.com/file/d/1A8Jnx307EKm4_xpI9PnDVRfNSctjYBYk/view?usp=sharing","30":"https://drive.google.com/file/d/10rF-MU_IKnRE1eu4Ly9seaboig8x4U4T/view?usp=sharing","31":"https://drive.google.com/file/d/1HBcFVVL0Zglpscx_9GHZoqKtRUG--zer/view?usp=sharing","32":"https://drive.google.com/file/d/1E4m4PRwW168cKfBfDB8VIw3Rn44ozdaT/view?usp=sharing","33":"https://drive.google.com/file/d/1UW7Oo12FCgk4yf5TYMg2tVTKiuG-hbhg/view?usp=sharing","34":"https://drive.google.com/file/d/1L5yFKGjY9l5vjItOyY6DaqRxErIgisZd/view?usp=sharing","35":"https://drive.google.com/file/d/19aIv6p6u2BTvNeNna_S_pexB0pxEIiGw/view?usp=sharing","36":"https://drive.google.com/file/d/1GznySQN0OFs4CynyMeDflvetuYhl-PIB/view?usp=sharing","37":"https://drive.google.com/file/d/1rGgKrQ7u_tF5AdWF19xob7ektq6NJiGr/view?usp=sharing","38":"https://drive.google.com/file/d/1CBjkutpOaVwsGGvY-pg8HIx2i86oBTos/view?usp=sharing","39":"https://drive.google.com/file/d/1YCxKIA8zZYo0rcLNNNdX_I5CvkZKL6Vs/view?usp=sharing","40":"https://drive.google.com/file/d/1bBebCi11f2P2N2dyI1lJW8qowVpA8CNR/view?usp=sharing","41":"https://drive.google.com/file/d/1XEPHp6tlFj74KCS1zhiY9XUIvkX9TpuM/view?usp=sharing","42":"https://drive.google.com/file/d/1oJO0Ih8uOx_txj7fbp2CS91AoJQSLK65/view?usp=sharing","43":"https://drive.google.com/file/d/1-r0h-F-EINVJgYsrlEvIh-xq-A18iYuK/view?usp=sharing","44":"https://drive.google.com/file/d/1E7YYGwuu-RsPqLmSaDLC2wixVUGgqLTX/view?usp=sharing","45":"https://drive.google.com/file/d/1_vf_w2_7js-C1SIMDF2LLz_NssyujvO1/view?usp=sharing","46":"https://drive.google.com/file/d/166AO1w0NNyh0ONVPZvyLfdY4G7U3mlvQ/view?usp=drive_link","47":"https://drive.google.com/file/d/1LbuVOcG6WfrwEi-aaTaOuuN5_0LH4p4f/view?usp=sharing","48":"https://drive.google.com/file/d/1S629AeKOy38neMow4WxDALYCEQNUOE3-/view?usp=drive_link","49":"https://drive.google.com/file/d/1dT2JWW0JivNCDm7E6NmRAgf2dDBhsgcq/view?usp=drive_link","50":"https://drive.google.com/file/d/1JhcUFxtq7XXPWYiTUXrJkuyUUBOt6Mfq/view?usp=sharing","51":"https://drive.google.com/file/d/1R2RfSjDUMkn3udsW-Hn3Hm-KT1yu2y4z/view?usp=sharing","52":"https://drive.google.com/file/d/1sZ61z3e3AhD_n2iCxyam34QwnDo6gh1L/view?usp=sharing","53":"https://drive.google.com/file/d/1FzF4qEZhdYbpg-szHvhEiXIHSpYY4Ivw/view?usp=sharing","54":"https://drive.google.com/file/d/1gXHjSbsI8ii6mK958H3tMtmpE3U2m3eB/view?usp=sharing","55":"https://drive.google.com/file/d/1BK827lNn5X5LTYbwAav1f5gL1bCJSEs1/view?usp=sharing","56":"https://drive.google.com/file/d/1r5K-ii3QY36_Gmlyg3eLw0X06N43m_Ut/view?usp=sharing","57":"https://drive.google.com/file/d/1JB_0Yvmj1RlSQk06pIHW86F_gLEBh8ZY/view?usp=sharing","58":"https://drive.google.com/file/d/1GhY7mMSV5iqF3qFp3VsqdfFrB38r1pXa/view?usp=sharing","59":"https://drive.google.com/file/d/1RxIlEp-RZXhMWHEHiF_rqXxUkOPuJqxY/view?usp=sharing","60":"https://drive.google.com/file/d/1TcSJFWunhCG4Bgnr5KACT5xL8D1XZzQ-/view?usp=sharing","61":"https://drive.google.com/file/d/1EQl1vVG7si2Pvw08DdGffOM9pebt270B/view?usp=sharing","62":"https://drive.google.com/file/d/1H5Pc5UI6DQEL3xy_TjsKokzA8LPysVW3/view?usp=sharing","63":"https://drive.google.com/file/d/19NIQXFBiQ_KtGtj0S1oQ3iG4rRpay3A3/view?usp=sharing","64":"https://drive.google.com/file/d/1Bj32uK2GRguE6GkcqRBKEW3GvPEEqKd6/view?usp=sharing","65":"https://drive.google.com/file/d/1lHpYzhSlIFx0s5bGr3OP6LBnmEZE5qhf/view?usp=sharing","66":"https://drive.google.com/file/d/1efAXs3iaYice36iEq2e8OXBrB4xPQpVC/view?usp=sharing","67":"https://drive.google.com/file/d/1EivkZoaX1zyNqM-DWe0BSUaM1tYN3MOL/view?usp=sharing","68":"https://drive.google.com/file/d/1E8_BXUI1HRi14NzBNb90Uauq8wJnRm8H/view?usp=sharing","69":"https://drive.google.com/file/d/16W6SDSlwye2slqKBROWADHSrApZG2zoe/view?usp=sharing","70":"https://drive.google.com/file/d/1Z43mPQvXPFFpYrXwPcSe6PHxkK0lfduB/view?usp=sharing","71":"https://drive.google.com/file/d/1kmcbQeUAaA9R4FvxMPmv0lkYHDNt0aR-/view?usp=sharing","72":"https://drive.google.com/file/d/1PeCy7L6Xt5rObCAZ-udsSZLnGabOuzog/view?usp=sharing","73":"https://drive.google.com/file/d/1_9-kk50IgswGc1rdWcTuuxVB38wxLCHL/view?usp=sharing","74":"https://drive.google.com/file/d/1_MwTOAyVIeWO53F97U-nezZEF7jjNVaY/view?usp=sharing","75":"https://drive.google.com/file/d/1j0ih4SRdImd7ObaZ51sX70Wa_dblKO0L/view?usp=sharing","76":"https://drive.google.com/file/d/1y3HqS6ngj6gqG4Df7OEYetULTeYjSRuF/view?usp=sharing","77":"https://drive.google.com/file/d/1bNlicT0F0UXH9pUNpDxFA81GGkfb3CAY/view?usp=sharing","78":"https://drive.google.com/file/d/1k_OG34gCErHK7bKWRo2vgIREJFFv_qNf/view?usp=sharing","79":"https://drive.google.com/file/d/1VsinCaHKPHAeKH7Ap5VRrhsW8WXs3BEA/view?usp=sharing","80":"https://drive.google.com/file/d/1qXICwYaoUapjxPoUggu7pBDrX0SPu0yi/view?usp=sharing","81":"https://drive.google.com/file/d/1FwPpDBhpqmU_-uRlD7EvHSqQqq6nD79S/view?usp=sharing","82":"https://drive.google.com/file/d/1k5ujReBvrwI7fN2HteQ2GEXEU9fdCYwo/view?usp=sharing","83":"https://drive.google.com/file/d/1WuZUqX9l2nko8ghWFt6zOnetwjm4cr8V/view?usp=sharing","84":"https://drive.google.com/file/d/1gsbeanPgY5J0WNV1vPie68gZyNGFGqQu/view?usp=sharing","85":"https://drive.google.com/file/d/1FLwv1sMKb_AhjxibGXEYOJ-Cd2w_q1tU/view?usp=sharing","86":"https://drive.google.com/file/d/1CZ409m2DDq9ZKDXUNDqCqhznB1LIA1d_/view?usp=sharing","87":"https://drive.google.com/file/d/11eEXxQ_DM6nTWLyk3rXiuduTcuWbgOSu/view?usp=sharing","88":"https://drive.google.com/file/d/1HdcgFGd7HUl157RDlwUzw3cNT29ajyEr/view?usp=sharing","89":"https://drive.google.com/file/d/1KXikoHPmemf0eNx330zpOqoyAY48LThS/view?usp=sharing","90":"https://drive.google.com/file/d/1IcuDV4GLDPP4al4w0mmJ7w1FaTNnCFgG/view?usp=sharing","91":"https://drive.google.com/file/d/1Z0F217J4a_ov6t-DwOSxGSrLS1eR4m_k/view?usp=sharing","92":"https://drive.google.com/file/d/1fWUfZKnyj6R-rLpvZ1uqhjzpSWtN7oz1/view?usp=sharing","93":"https://drive.google.com/file/d/1ZQGHf_JiGE50Qks_3e4jTCpL2f_r-PvP/view?usp=sharing","94":"https://drive.google.com/file/d/1OXA3FyvfSKwzuGlWKMHeC11z4vCGqgv8/view?usp=sharing","95":"https://drive.google.com/file/d/1MD9CG9Ym96WblML8no8o8ul2p5cZBN1O/view?usp=sharing","96":"https://drive.google.com/file/d/1h5Z4YhRsG2VLo1JzIxGwjxZzvPN7p18R/view?usp=sharing","97":"https://drive.google.com/file/d/11NIf55TKqVyZGpigbeyKCqdrBHQP9D_K/view?usp=sharing","98":"https://drive.google.com/file/d/1wJ4WEFAYH8rUwMykhk6AF_K90JisMNMc/view?usp=sharing","99":"https://drive.google.com/file/d/1MeZkzMvXXa1Pe1Pi-U8_CtXgbKphECL1/view?usp=sharing","100":"https://drive.google.com/file/d/14RZ-_GzInuf6K-UAtbt03T0QRM85Mzs8/view?usp=sharing","101":"https://drive.google.com/file/d/1AKWAJpy3XqkpymVaVe0IKiW7HBoE3beT/view?usp=sharing","102":"https://drive.google.com/file/d/1L3WXzkkfOJlnXUWA4b7xaGDplwEUeLa6/view?usp=sharing","103":"https://drive.google.com/file/d/1FFkM84SzLFaZNUC4sfVNgKzYhHshsZLr/view?usp=sharing","104":"https://drive.google.com/file/d/1ThxQ15gBDQNP7pGwXu0Yy9gLco1FszrL/view?usp=sharing","105":"https://drive.google.com/file/d/16ouA2EsB4rcOuGEPQhdKcQGe5opIkFQX/view?usp=sharing","106":"https://drive.google.com/file/d/1J9xBYPPo1lbiwQR1oNMWkwsqeX_PlNN_/view?usp=sharing","107":"https://drive.google.com/file/d/1Vhw4XfIDdmspo4uOZ0s7do-DEAMOV4DI/view?usp=sharing","108":"https://drive.google.com/file/d/14YxyjjwDqpBlUKpv0b1C3pA8hS0tlJGe/view?usp=sharing","109":"https://drive.google.com/file/d/1aK_GKQglPBG58FkSdmgHMlrQo9VMbEd4/view?usp=sharing","110":"https://drive.google.com/file/d/1Kpce6Y6h3NJkhL12nmStCdEbNU5X6nA7/view?usp=sharing","111":"https://drive.google.com/file/d/1oXVuiOw4Y6nD2ZPD3AoWoJcg8iCXEoul/view?usp=sharing","112":"https://drive.google.com/file/d/1ViaSyWubybddoc7JPh_7m34uYzKzxHRT/view?usp=sharing","113":"https://drive.google.com/file/d/1-MeRe5AhIICToS02b7nDuFBxuxwVLNuZ/view?usp=sharing","114":"https://drive.google.com/file/d/1im4kR9bea4hQmtzxMa6eZLj8tgYcQFWf/view?usp=sharing","115":"https://drive.google.com/file/d/1HT-qGAgWeAYM1GSbx5_N1f0hrmp4jVhX/view?usp=sharing","116":"https://drive.google.com/file/d/1AtBLLrKkXz-AN4j7LRdkbVM1N3gmfCIF/view?usp=sharing","117":"https://drive.google.com/file/d/19UjPos_pxzqw1pEcZr_N964_m6krnqL1/view?usp=sharing","118":"https://drive.google.com/file/d/1aCWrjKIWzN-qW-CzUE3iW9urK61MZRHq/view?usp=sharing","119":"https://drive.google.com/file/d/1JZisOfim91nslPuskHK3-9pTzLrqqJbM/view?usp=drive_link","120":"https://drive.google.com/file/d/10mbexM9fWTyZMaKKfMkY_WMxifGqU9e5/view?usp=sharing","121":"https://drive.google.com/file/d/1dZBHFRmqVEisH8cm9pG8PRlTr-Vq1XWI/view?usp=sharing","122":"https://drive.google.com/file/d/1HMDq2VEK8bG03OKmK1A3iDGqshrc34_F/view?usp=sharing","123":"https://drive.google.com/file/d/1hXGwfNYWz180dBAXHRz7_p759Jyx4kEw/view?usp=sharing","124":"https://drive.google.com/file/d/17LIOCcTnopkxqE5ajPljl8rcJ9TYdh7e/view?usp=sharing","125":"https://drive.google.com/file/d/1wc5qShKhPV-e6axdSQKMCbZmKYYu8STv/view?usp=sharing","126":"https://drive.google.com/file/d/11YzP9rk79EIe6Vi8gsQaz05Yz73kROaA/view?usp=sharing","127":"https://drive.google.com/file/d/1RgAnTVGG63p-yk_GdwnuTeatJ8G0OC21/view?usp=sharing","128":"https://drive.google.com/file/d/1d5hTE_E0f8cYI5jdazykn-9dh_UYywem/view?usp=sharing","129":"https://drive.google.com/file/d/14fpxBjAPEv4i9Dakd33Z0v2Lc53nCASL/view?usp=sharing","130":"https://drive.google.com/file/d/1e0JWX0ObaRPkKNnlzYbn8rUxRbhct_4s/view?usp=sharing","131":"https://drive.google.com/file/d/1XiezIsmncUCdWY5VcyaWRX4LcHmZtXre/view?usp=sharing","132":"https://drive.google.com/file/d/15uih_-mugF_kuATSxhdepxIySi3ox38A/view?usp=sharing","133":"https://drive.google.com/file/d/1Y_kugdTxKTubbnufJZ_TYJM-ERwuFvTl/view?usp=sharing","134":"https://drive.google.com/file/d/1WKiwdEFe7GNb4eKQPqW6RXJKtfEZxeKG/view?usp=sharing","135":"https://drive.google.com/file/d/1hhGu4GEHqs2Sugms-FqDiOVOEp6RC0Ho/view?usp=sharing","136":"https://drive.google.com/file/d/1TT_pJdP2DN-wqsJTkMWiIEZfGKw3ARUt/view?usp=sharing","137":"https://drive.google.com/file/d/1GgCNj0VVJN62qRrxnGJ6hlgK8zGokw2a/view?usp=sharing","138":"https://drive.google.com/file/d/16hEy3kG8bEnX1pHqsD2ggUJE81yu57Sn/view?usp=sharing","139":"https://drive.google.com/file/d/1mmS9KTKXVAiDrZJr6298KcBmtR764Ptd/view?usp=sharing","140":"https://drive.google.com/file/d/1xQiE1pOWaG1w2Xf0REQTXDaMuoiIe8OI/view?usp=sharing","141":"https://drive.google.com/file/d/1fvVDqj5_BZi5J64JfpXKnJHy_nnBSM4f/view?usp=sharing","142":"https://drive.google.com/file/d/13otvKBXXGInUYRaKvgOPM7F_Vn8PhI6m/view?usp=sharing","143":"https://drive.google.com/file/d/1yst4sIxuIJJrqJRlxcIsu52h8D3xsPIC/view?usp=drive_link","144":"https://drive.google.com/file/d/1f4Hr_Nuc_yHVZ4X_7G6CUSnYvUWhJTHQ/view?usp=sharing","145":"https://drive.google.com/file/d/1Pt3inny9xAm_cD5VbQdxgSFBoA3sIibW/view?usp=sharing","146":"https://drive.google.com/file/d/1AXdTDlLvJAXHUbKsAVtFxa5MMNyPAbI3/view?usp=sharing","147":"https://drive.google.com/file/d/1rEe-9XZCy7ztZobpYoj4Qf8QhP-73STn/view?usp=sharing","148":"https://drive.google.com/file/d/1A1PmbOmnKxlWXzQcRFxlVz006RaqdK74/view?usp=sharing","149":"https://drive.google.com/file/d/1QBYKIlUiIIxD9Ma1x91qYK-nWjoDvNGr/view?usp=sharing","150":"https://drive.google.com/file/d/1I5xpmGOOdJyDwM-EZYLNVIGEAtY5E5vH/view?usp=sharing","151":"https://drive.google.com/file/d/1VKDN_aiMtGhLccY57m6YCX2PA1gDFXYN/view?usp=sharing","152":"https://drive.google.com/file/d/1NBpsrDmN0k4HjHXt5MqATOuOwLU2qSw7/view?usp=sharing","153":"https://drive.google.com/file/d/1srXpiEnvSnylkpX91253i3Doo8I1eXL5/view?usp=sharing","154":"https://drive.google.com/file/d/10xM29ypf-xXYhgmuLZR5Et09xStDzsI5/view?usp=sharing","155":"https://drive.google.com/file/d/1DAF3k6vG07h2oZb3E6Z7sjNZpjkJ6yqF/view?usp=sharing","156":"https://drive.google.com/file/d/1U7WEv3UiYOsh55RMKRcMwCe45m0Vg8Hw/view?usp=sharing","157":"https://drive.google.com/file/d/1tocte5DcDNDQrLxrwPQPRq9c4V4Q421_/view?usp=drive_link","158":"https://drive.google.com/file/d/11d81v4WhwKLCT5R8bkQCsTEnvxyuOmUL/view?usp=sharing","159":"https://drive.google.com/file/d/1N4z51JB5iUmfH6Gl9fC7RW4CAZrGjRYT/view?usp=sharing","160":"https://drive.google.com/file/d/15k5KqDbCmEFxzT8qZts-XWrw7p76ALT8/view?usp=sharing","161":"https://drive.google.com/file/d/1aWJGZLX3ncNSj1wHMmCxdDtCQjbc18Er/view?usp=sharing","162":"https://drive.google.com/file/d/1ekgP0fZRPrGFiAeNjncmewEShHTUC_g8/view?usp=sharing","163":"https://drive.google.com/file/d/1WiIk2UXzb_ufTQxdsXXrKQvw1NkdH1S_/view?usp=sharing","164":"https://drive.google.com/file/d/1O5JaqhA1ztrkctZAWRBOJ9U7ObM21oQy/view?usp=sharing","165":"https://drive.google.com/file/d/15MU6oyqrxbAJ5B9XISYQOPYI0IlEV00D/view?usp=drive_link","166":"https://drive.google.com/file/d/1tooh_xe_hU1K9Ae_nQYwHSjVsYwymbdI/view?usp=sharing","167":"https://drive.google.com/file/d/1xkfhXMjunXflkjZ042uRb7Vg54EMI0HO/view?usp=sharing","168":"https://drive.google.com/file/d/1lOqtLHzwGLXGqTFI6mdV8Apc6Ygrq3uh/view?usp=sharing","169":"https://drive.google.com/file/d/1bl7roUWmdKUy8HZWNzpecHfyfYXBcvSr/view?usp=sharing","170":"https://drive.google.com/file/d/1ayc6EpsbY0xxvhSRFpmNqi-g8huoIdGr/view?usp=sharing","171":"https://drive.google.com/file/d/1SFEtVXmoNSgMTAJLFxjFDCfgYkKfsesx/view?usp=sharing","172":"https://drive.google.com/file/d/1-d4V1oGK8gAP5fRukdKomWUWUrdRn2yg/view?usp=sharing","173":"https://drive.google.com/file/d/1grckTuhEevfCOF41lRTaYSjDua8nCSxY/view?usp=sharing","174":"https://drive.google.com/file/d/1MsZDo-afnJ9KuWs_XPSoxqseN-Z6lcnn/view?usp=sharing","175":"https://drive.google.com/file/d/1Hc3P16SbBQdtyDuT-HNbAKMUmOrkkNjN/view?usp=sharing","176":"https://drive.google.com/file/d/1YoGajhAjNJoVv89fstozJAZiFls5xs4a/view?usp=sharing","177":"https://drive.google.com/file/d/17Ds4hHMgM8WCVt6Uj-uSJb4P-rwC7Fgv/view?usp=sharing","178":"https://drive.google.com/file/d/1NQzPqwkdIs8wEGSQzGEELthBmuBO9-r0/view?usp=sharing","179":"https://drive.google.com/file/d/1Qwn4xZbeKNpm0XJ-1OFMxfZiEZ2o7GVF/view?usp=sharing","180":"https://drive.google.com/file/d/19iSsiWVMf4pvTjDiF0odNT3lRBiySdij/view?usp=sharing","181":"https://drive.google.com/file/d/1Qq0cdryWq69yn7iByiBV5POm1PuhFE7I/view?usp=sharing","182":"https://drive.google.com/file/d/1hqcd55tCPtmilhUMKXfSAI4-QeSvvcyQ/view?usp=sharing","183":"https://drive.google.com/file/d/14wEgQGPyf5mkDMGhnqppmxlg0_QtKkHK/view?usp=sharing","184":"https://drive.google.com/file/d/1BD61hG-XiO7LvWeP2um1bgNKOGuvoqJL/view?usp=sharing","185":"https://drive.google.com/file/d/187gK8EhRvJSdsevZZdCEqLoLCCzlz433/view?usp=sharing","186":"https://drive.google.com/file/d/1ILLc1mkd9i-OS17T42-VCSh-QXRhYXNw/view?usp=sharing","187":"https://drive.google.com/file/d/171mN1t-t5V_EDQ73myoHfOC8IgS92PVc/view?usp=sharing","188":"https://drive.google.com/file/d/1Cb_lwqG3BjjYUfPCpI0b7j6miCLJTHS_/view?usp=sharing","189":"https://drive.google.com/file/d/1bEw8cjhfKaOgvMEZ9xCyxr6CLti6KCfJ/view?usp=sharing","190":"https://drive.google.com/file/d/1B71TuZ5WzWzFaKGiW03udtKvvs-LDVJB/view?usp=sharing","191":"https://drive.google.com/file/d/1XZ5EnjKni8OtLm-2ArNLnfa00ybiSFYr/view?usp=sharing","192":"https://drive.google.com/file/d/1RDcQTYeDwO1m1sSQS8ycGq662srBw7C_/view?usp=sharing","193":"https://drive.google.com/file/d/1l-bmkd295T_mfUw6tkU2uxVKl-sRsrsv/view?usp=sharing","194":"https://drive.google.com/file/d/1vnp1MJv5LeEZDGL3JIddYzbNv80M1hjx/view?usp=sharing","195":"https://drive.google.com/file/d/13VHDs0XygRHYYPUNq-s9WVn51xUnHJwx/view?usp=sharing","196":"https://drive.google.com/file/d/1913WW2VPl4JjE4gJJkzDXVUYR2rFjTaA/view?usp=sharing","197":"https://drive.google.com/file/d/1VtNAwOPvqNpQOijmq_TwZPyPcwRJlBHO/view?usp=sharing","198":"https://drive.google.com/file/d/19SIHrQyXkZSkCZnHk9SlSeG5GM_Hlu0X/view?usp=sharing","199":"https://drive.google.com/file/d/17P4PvLMsf0dpRtoZzfena-RCp-UOjJVV/view?usp=sharing","200":"https://drive.google.com/file/d/1Ubd6ec3Q0JtFI0iJyjRHePAnMtt6_p2f/view?usp=sharing","201":"https://drive.google.com/file/d/1EbvDRonAykNGa6Dr9E8TFNu66ia8HYRN/view?usp=sharing","202":"https://drive.google.com/file/d/1Cz3k5i45CV_emSktIVKWEQAor29BZPyQ/view?usp=sharing","203":"https://drive.google.com/file/d/1MjRhJZfnei5B10J8KZlngdmbyHduEze-/view?usp=sharing","204":"https://drive.google.com/file/d/1WxeSdNjDEnda3WQJeWYKuA8ux_9sF3vx/view?usp=sharing","205":"https://drive.google.com/file/d/1XT6jmbFrUjOh3keKGT4kd71MaQllT5CU/view?usp=sharing"};
function centerCard(c, lv){
  const sj = Object.keys(c.subj||{}).map(s=>`<span class="tag">${SUBJ_ICON[s]||""} ${esc(s)}</span>`).join("");
  const sch = (schoolsFor(c,lv)||[]).slice(0,6).join(", ");
  return `<div class="acard">
<h3><a href="${urlCenter(c.id)}">${esc(c.name)}</a></h3>
<div class="line"><span class="ic">📍</span><span>${esc(c.addr)}</span></div>
${sch?`<div class="line"><span class="ic">🏫</span><span>인근 학교: ${esc(sch)}</span></div>`:""}
${c.open?`<div class="line"><span class="ic">🕒</span><span>${esc(c.open)}</span></div>`:""}
<div class="tags">${sj}</div>
<div class="reg">${esc(c.office)}</div>${CENTER_FEE[c.id]?`<a href="${CENTER_FEE[c.id]}" target="_blank" rel="noopener" style="display:inline-block;margin-top:8px;color:#2563eb;font-weight:700;font-size:13px;text-decoration:none">💰 센터 교습비 보기 →</a>`:""}</div>`;
}

function relatedChips(dong, subj, lv){
  const idx=buildIndex(); const chips=[];
  SUBJECTS.forEach(s=>{ if(s!==subj){ const k=`${dong}|${s}|${lv}`; if(idx.pages[k]) chips.push(`<a class="chip" href="${urlPage(dong,s,lv)}">${SUBJ_ICON[s]} ${esc(dong)} ${esc(LG[lv])} ${esc(s)}</a>`); }});
  LEVELS.forEach(l=>{ if(l!==lv){ const k=`${dong}|${subj}|${l}`; if(idx.pages[k]) chips.push(`<a class="chip" href="${urlPage(dong,subj,l)}">${LV_ICON[l]} ${esc(dong)} ${esc(LG[l])} ${esc(subj)}</a>`); }});
  if(!chips.length) return "";
  return `<section class="sec"><h2>이런 정보도 함께 보세요</h2><div class="chips">${chips.join("")}</div></section>`;
}

// ---------- 페이지: 동 ----------
function LG_INTRO(rng){ return pick(rng,["초·중·고 전","다양한","초등·중학·고교","초등부터 고등까지"]); }
function P2(rng,pool){ const a=shuffle(rng,pool); return (a[0]||"")+" "+(a[1]||""); }
function centerSource(arr){ if(!arr||!arr.length) return ""; const names=arr.map(c=>{ const nm=c.name||""; if(!nm) return ""; return /점/.test(nm) ? nm : ((c.dong?c.dong+" ":"")+nm); }).filter(Boolean); if(!names.length) return ""; return names.length<=3?names.join(", "):names.slice(0,3).join(", ")+" 외 "+(names.length-3)+"곳"; }
function dongIcon(h){
  if(h.includes("이렇게 찾")) return "🔎";
  if(h.includes("배울 수 있는 과목")) return "📚";
  if(h.includes("학년별")) return "🎓";
  if(h.includes("인근 학교")) return "🏫";
  if(h.includes("학습 관리")) return "🧭";
  if(h.includes("상담 시작")) return "💬";
  if(h.includes("환경과 통학")) return "🚸";
  if(h.includes("학부모")) return "👪";
  if(h.includes("살펴볼 점")) return "✅";
  if(h.includes("자주 묻는")) return "❓";
  return "📝";
}
function dongProse(dong,sgg,sido,alias,chere){
  const rng=seedRng(dong+"dpC1"+"waw3dp"); const n=chere.length;
  const area=alias?dong+"("+alias+")":dong;
  const subjSet=new Set(); const lvSet=new Set();
  chere.forEach(c=>{ Object.keys(c.subj||{}).forEach(sj=>{ subjSet.add(sj); (c.subj[sj]||[]).forEach(l=>lvSet.add(l)); }); });
  const subjs=[...subjSet]; const subjTxt=subjs.length?subjs.join("·"):"국어·영어·수학";
  const lvMap={"초등":"초등","중등":"중학","고등":"고교"}; const lvs=[...lvSet].map(x=>lvMap[x]||x);
  const lvTxt=lvs.length?lvs.join("·"):"초·중·고";
  const schoolsArr=[...new Set([].concat(...chere.map(c=>c.schools||[])))];
  const sc=shuffle(rng,schoolsArr).slice(0,6).join("·");
  const P=[];

  P.push({h:`${area} 학원, 이렇게 찾으세요`, type:"intro", t:[
    P2(rng,[`${sgg} ${dong}에는 현재 ${n}곳의 학원 정보가 등록되어 있습니다.`,`${sgg} ${dong} 일대의 학원을 지역·과목·학년별로 한곳에 모았습니다.`,`${dong}에서 아이에게 맞는 학원을 찾고 있다면 이 페이지가 출발점이 됩니다.`,`${sido} ${sgg} ${dong}의 학원을 한눈에 비교할 수 있도록 정리했습니다.`,`${dong} 주변 학원을 과목과 학년 기준으로 살펴볼 수 있습니다.`,`${dong}에 어떤 학원이 있는지 궁금하다면 아래 정보를 참고해 보세요.`,`${sgg} ${dong}의 학원 선택을 돕기 위해 필요한 내용만 추렸습니다.`]),
    P2(rng,[`${J(dong,"은","는")} ${LG_INTRO(rng)} 학년과 과목에 맞춰 학습을 이어 가기 좋은 지역입니다.`,`${dong}처럼 가까운 거리에서 꾸준히 다닐 수 있는 곳을 고르면 학습이 끊기지 않습니다.`,`${dong} 주변은 학교와 학원이 가까워 이동 부담이 적은 편입니다.`,`${alias?alias+" 생활권을 포함한 ":""}${dong} 일대는 ${lvTxt} 학생이 함께 다니기 좋습니다.`,`${dong}에서는 아이의 동선 안에서 다닐 수 있는 곳이 오래가기 좋습니다.`,`${sgg} ${J(dong,"은","는")} 통학이 편해 학습 습관을 유지하기에 유리합니다.`,`${dong} 안에서도 학원마다 분위기와 관리가 달라 비교가 필요합니다.`]),
    P2(rng,[`${dong}에서 학원을 처음 알아본다면 아이의 현재 수준과 목표를 먼저 정리해 두면 좋습니다.`,`무엇을 보완하고 싶은지 분명히 해 두면 ${dong} 학원 상담에서 방향을 잡기 쉽습니다.`,`아이가 어떤 과목에서 어려움을 느끼는지 ${dong}에서 미리 살펴보면 도움이 됩니다.`,`아래 ${dong} 과목·학년별 안내에서 세부 정보를 확인할 수 있습니다.`,`이 페이지는 ${subjTxt} 과목을 중심으로 ${dong}의 학습 방향을 안내합니다.`,`${dong} 학원 각 과목의 상세 페이지에서 더 구체적인 방법을 볼 수 있습니다.`,`${dong}에서 시작 시기를 고민 중이라면 지금 상황을 점검해 보세요.`])
  ]});

  const subjCards = subjs.slice(0,5).map(sj=>{
    const info=SUBJ[sj]; const f=info?pick(rng,info.focus):"기초부터 다지는"; const tp=info?pick(rng,info.tip):"꾸준한 반복 학습"; const vb=info?pick(rng,info.verb):"기본기를 다지고";
    return {name:sj, icon:(typeof SUBJ_ICON!=="undefined"?SUBJ_ICON[sj]:"")||"", text:`${dong}에서 ${J(sj,"은","는")} ${f} 학습이 필요하며, ${J(tp,"을","를")} 통해 실력을 쌓아 갈 수 있습니다. ${vb} 과정을 반복하면 ${sj} 실력이 자리 잡습니다.`};
  });
  P.push({h:`${area}에서 배울 수 있는 과목`, type:"subj",
    intro:P2(rng,[`${dong} 지역 학원에서는 ${subjTxt} 등 다양한 과목을 다루고 있습니다.`,`현재 ${dong}에서는 ${subjTxt} 과목을 중심으로 수업이 이루어집니다.`,`${dong} 학원들은 ${J(subjTxt,"을","를")} ${lvTxt} 과정에 맞춰 지도합니다.`,`${dong}에서 배울 수 있는 과목은 ${J(subjTxt,"으로","로")}, 학년에 따라 반이 나뉩니다.`,`${sgg} ${dong}의 학원은 ${J(subjTxt,"을","를")} 폭넓게 다룹니다.`,`${dong}에서는 주요 과목을 ${lvTxt} 단계별로 안내합니다.`,`${dong} 학원의 ${subjTxt} 수업은 학년별 목표에 맞춰 운영됩니다.`],
          [`같은 과목이라도 학년에 따라 내용과 난이도가 달라, ${dong}에서는 단계에 맞는 반을 고르는 것이 중요합니다.`,`${dong} 학원에서도 학년이 오를수록 개념의 폭과 깊이가 넓어집니다.`,`저학년은 기초와 습관을, 고학년은 응용과 내신·수능 대비로 방향이 나뉩니다.`,`${dong}에서는 아이의 단계에 맞춰 진도와 교재를 조절합니다.`,`다음 학년 진도를 서두르기보다 지금 학년의 이해를 정확히 하는 편이 오래 남습니다.`,`${dong} 학원마다 반 편성 기준이 달라 상담으로 확인하는 것이 좋습니다.`]),
    cards:subjCards,
    close:P2(rng,[`${dong}에서 여러 과목을 한 곳에서 관리하면 학습 일정을 묶어 효율적으로 운영할 수 있습니다.`,`주력 과목과 보조 과목을 함께 설계하면 ${dong}에서의 전체 성적 관리에 도움이 됩니다.`,`${dong} 학원마다 과목별 지도 여부와 반 편성이 다르므로 상담으로 확인하는 것이 좋습니다.`,`아이가 특히 어려워하는 과목이 있다면 ${dong}에서 그 과목의 기초부터 다시 점검하는 것을 권합니다.`,`${dong}에서 한 과목에 자신감이 붙으면 다른 과목으로도 학습 태도가 이어집니다.`,`과목별로 목표를 나눠 두면 ${dong} 학습의 우선순위를 정하기 쉬워집니다.`])});

  P.push({h:`${dong} 학년별 학습 방향`, type:"steps", stepLabels:["초등","중학","고교"], t:[
    P2(rng,[`${dong}의 초등 단계에서는 학습 습관을 만들고 기초 개념을 탄탄히 다지는 것이 중요합니다.`,`${dong} 초등 시기에는 공부에 대한 흥미를 잃지 않도록 성취 경험을 쌓아 주는 것이 좋습니다.`,`초등 과정은 ${dong}에서 기본기와 바른 학습 태도를 함께 잡아 가는 시기입니다.`,`이때 만들어진 스스로 공부하는 습관은 이후 중·고등 학습의 바탕이 됩니다.`,`${dong}에서 기초가 단단하면 학년이 올라가도 흔들리지 않고 따라갈 수 있습니다.`,`초등 단계에서는 다음 학년 진도를 서두르기보다 이해 중심으로 배우는 편이 오래 남습니다.`]),
    P2(rng,[`${dong} 중학 단계에서는 내신 시험과 서술형 대비가 본격적으로 시작됩니다.`,`중학 과정은 ${dong} 학교 시험 범위에 맞춘 준비와 개념의 응용이 함께 필요한 시기입니다.`,`${dong} 중학 시기에는 과목별로 부족한 부분을 찾아 보완하는 관리가 중요합니다.`,`${dong} 인근 학교의 출제 경향에 맞춰 준비하면 내신 관리에 도움이 됩니다.`,`시험 기간에는 기출 분석과 오답 정리를 병행하는 것이 효과적입니다.`,`중학 성적은 ${dong} 아이의 고등 학습 방향을 정하는 기준이 되기도 합니다.`]),
    P2(rng,[`${dong} 고교 단계에서는 내신과 수능을 함께 고려한 전략적인 학습이 필요합니다.`,`고등 과정은 ${dong}에서 시간 관리와 취약 단원 보완이 성적을 좌우하는 시기입니다.`,`고교 시기에는 목표 대학과 전형에 맞춘 과목별 우선순위 설정이 중요합니다.`,`한정된 시간 안에서 효율적으로 공부하려면 계획과 점검이 뒷받침되어야 합니다.`,`약한 개념을 집중 보완하면서 실전 감각을 함께 길러 가는 것이 좋습니다.`,`꾸준한 자기주도 학습이 결국 ${dong} 고등 성적의 바탕이 됩니다.`])
  ]});

  if(sc){ P.push({h:`${dong} 인근 학교 내신 대비`, type:"info", t:[
    P2(rng,[`${dong} 주변에는 ${sc} 등의 학교가 있어, 학교별 시험 범위와 출제 경향에 맞춘 준비가 필요합니다.`,`${sc} 같은 인근 학교는 과목별 출제 유형이 서로 달라 지역을 잘 아는 곳이 유리합니다.`,`${dong} 일대 ${sc} 등의 학사 일정에 맞춰 진도와 시험 대비를 조절하는 것이 좋습니다.`,`학교마다 진도와 난이도가 달라, ${dong}에서는 다니는 학교에 맞춘 관리가 성적으로 이어집니다.`,`${dong} 학교 시험 일정을 미리 반영해 계획을 세우면 여유 있게 준비할 수 있습니다.`,`같은 ${dong}이라도 학교별 특성을 아는 곳일수록 시험 대비가 촘촘합니다.`]),
    P2(rng,[`시험 기간에는 ${dong} 학교별 기출을 살펴 집중적으로 대비하는 것이 효과적입니다.`,`평소에는 학교 진도에 맞춰 예습과 복습을 병행하는 흐름이 도움이 됩니다.`,`내신은 결국 ${dong} 학교 시험에 얼마나 맞춰 준비하느냐에 따라 결과가 달라집니다.`,`서술형 비중이 높아지는 만큼 답안 작성 연습도 함께 해 두면 좋습니다.`,`${dong} 학교들의 출제 패턴을 파악해 두면 시험이 다가와도 흔들리지 않습니다.`,`중간·기말 전에는 취약 단원을 먼저 점검하는 것이 시간을 아끼는 방법입니다.`])
  ]}); }

  P.push({h:`${dong} 학원의 학습 관리`, type:"points", pointTitle:"학습 관리 핵심", t:[
    P2(rng,[`${dong}의 좋은 학원은 답을 먼저 알려 주기보다 학생이 스스로 계획하고 실천하도록 이끌어 줍니다.`,`성적의 바탕에는 스스로 공부하는 습관이 있고, ${dong}에서는 꾸준한 관리 속에서 이 습관이 자랍니다.`,`수업 시간만으로는 충분하지 않아, ${dong} 학원의 복습과 점검까지 이어지는 관리가 중요합니다.`,`${dong}에서 실력이 오르는 아이들은 대체로 스스로 공부하는 힘이 길러진 경우가 많습니다.`,`관리가 촘촘한 ${dong} 학원일수록 아이가 놓친 부분을 빠르게 찾아 채워 줍니다.`,`${dong} 학원을 고를 때 관리 방식을 먼저 확인하면 실패가 줄어듭니다.`]),
    P2(rng,[`${dong} 학원에서는 학습 플래너로 매일의 진행을 확인하고, 틀린 문제를 다시 짚으며 약점을 채워 갑니다.`,`수준에 맞춰 과제를 나누고 학습량을 조금씩 늘려 가면 부담 없이 실력을 쌓을 수 있습니다.`,`오답 정리와 개념 확인을 반복하며 빈틈을 메우는 과정이 ${dong}에서 성적으로 이어집니다.`,`${dong}에서 계획을 세우고 실행하는 경험이 쌓이면서 아이는 스스로 공부하는 힘을 기릅니다.`,`작은 성취가 모이면 학습 자신감으로 이어지고, 이는 다른 과목으로도 번져 갑니다.`,`진도를 서두르기보다 정확한 이해를 먼저 챙기는 편이 오래 남습니다.`]),
    P2(rng,[`가정과 ${dong} 학원이 함께 챙길 때 학습 효과가 커지므로 진행 상황을 정기적으로 공유받는 것이 좋습니다.`,`아이의 하루와 학습 리듬을 함께 살피는 관리가 결국 꾸준함을 만듭니다.`,`정기 상담을 통해 방향을 점검하면 ${dong}에서의 시행착오를 줄일 수 있습니다.`,`학부모와의 소통이 원활한 ${dong} 학원일수록 아이의 변화를 빠르게 확인할 수 있습니다.`,`집에서의 학습 습관과 ${dong} 학원의 관리가 맞물릴 때 성과가 뚜렷해집니다.`,`아이의 감정과 컨디션까지 살피는 관리가 꾸준한 학습으로 이어집니다.`])
  ]});

  P.push({h:`${dong}에서 학원 상담 시작하기`, t:[
    P2(rng,[`${dong}에서 학원을 고를 때는 수업 내용뿐 아니라 분위기와 관리 체계도 함께 살펴보는 것이 좋습니다.`,`처음이라면 ${dong} 방문상담으로 아이의 현재 수준을 확인하고 학습 방향을 함께 잡아 보세요.`,`상담을 통해 지금 위치와 목표를 정리한 뒤 시작하면 헤매는 시간을 줄일 수 있습니다.`,`${dong} 학원 상담에서는 아이의 강점과 약점을 함께 짚어 보는 것이 좋습니다.`,`처음 ${dong}에서 학원을 알아본다면 두세 곳을 비교 상담해 보길 권합니다.`,`상담 때 ${dong} 학교 일정과 아이의 목표를 함께 이야기하면 방향이 분명해집니다.`]),
    P2(rng,[`통학 거리, 관리 방식, 상담 체계를 함께 비교해 ${dong}에서 아이에게 맞는 곳을 정하면 오래 다닐 수 있습니다.`,`조용한 환경과 꾸준한 상담이 있는 ${dong} 학원일수록 학습이 안정적으로 이어집니다.`,`학습 진행 상황을 정기적으로 공유받을 수 있는지 미리 확인해 두면 좋습니다.`,`아래 ${dong} 학원 목록에서 가까운 곳을 골라 상담을 신청해 볼 수 있습니다.`,`정확한 수업 시간과 교습비는 지역·과목·학년에 따라 다를 수 있으므로 각 학원에 방문상담으로 확인하시기 바랍니다.`,`여러 곳을 비교해 본 뒤 아이가 편안해하는 ${dong} 학원을 선택하는 것이 좋습니다.`])
  ]});

  P.push({h:`${dong} 학습 환경과 통학`, t:[
    P2(rng,[`${dong}에서 학원을 정할 때는 통학 거리와 안전도 함께 고려하게 됩니다.`,`가까운 거리에서 꾸준히 다닐 수 있는 ${dong} 학원일수록 학습 흐름이 끊기지 않습니다.`,`아이가 스스로 오갈 수 있는 동선 안에 있는 곳이 오래 다니기에 좋습니다.`,`${sgg} ${J(dong,"은","는")} ${lvTxt} 학생을 둔 가정이 많아 학원 선택의 폭이 넓은 편입니다.`,`${dong} 주변에 학교와 편의시설이 가까워 학습과 생활을 함께 챙기기 좋습니다.`,`${alias?alias+" 생활권을 중심으로 ":""}${dong}에 학원이 모여 있어 비교와 선택이 수월합니다.`]),
    P2(rng,[`조용하고 집중할 수 있는 환경인지, 학습 공간이 잘 갖춰져 있는지 ${dong}에서 살펴보는 것이 좋습니다.`,`자습 공간과 질문할 수 있는 분위기가 마련된 ${dong} 학원일수록 학습 효율이 높습니다.`,`아이가 편안하게 머물 수 있는 환경이 결국 꾸준한 등원으로 이어집니다.`,`등·하원 시간과 수업 요일도 아이의 생활 리듬에 맞는지 미리 확인해 두면 좋습니다.`,`무리한 일정보다 꾸준히 지킬 수 있는 ${dong} 시간표가 학습에 도움이 됩니다.`,`통학 부담이 적을수록 아이도 학부모도 오래 유지하기 수월합니다.`])
  ]});

  P.push({h:`${dong} 학부모님께 드리는 안내`, type:"callout", t:[
    P2(rng,[`아이마다 학습 속도와 성향이 다르므로, ${dong}에서도 남과 비교하기보다 우리 아이의 어제와 오늘을 비교하는 것이 좋습니다.`,`성적은 한 번에 오르지 않으며, ${dong} 학원의 꾸준한 관리가 쌓여 결과로 이어집니다.`,`조급함보다 아이의 속도를 존중하는 태도가 오래가는 학습을 만듭니다.`,`가정에서의 작은 관심과 격려가 ${dong} 아이의 학습 동기에 큰 영향을 줍니다.`,`${dong} 학원과 가정이 같은 방향을 바라볼 때 아이의 변화가 뚜렷해집니다.`,`아이가 스스로 해내는 경험을 쌓도록 기다려 주는 것도 중요합니다.`]),
    P2(rng,[`정기 상담을 통해 ${dong} 아이의 학습 상황을 공유받고, 궁금한 점은 편하게 문의해 보세요.`,`학습 계획이나 진도 고민이 있다면 ${dong} 학원 상담에서 함께 방향을 잡을 수 있습니다.`,`아이의 변화가 느껴질 때 그 부분을 함께 나누는 것도 큰 힘이 됩니다.`,`${dong}에서 아이에게 맞는 학원을 찾는 과정이 스스로 공부하는 힘을 기르는 시작이 되길 바랍니다.`,`이 페이지의 정보가 ${dong} 학원을 고르는 데 도움이 되었으면 합니다.`,`아래 ${dong} 안내에서 과목과 학년을 선택해 더 자세한 내용을 확인해 보세요.`])
  ]});

  P.push({h:`${dong} 학원, 고를 때 살펴볼 점`, t:[
    P2(rng,[`먼저 아이의 현재 수준을 정확히 진단하고, ${dong}에서 그에 맞는 단계부터 시작하는 곳인지 확인해 보세요.`,`진단 없이 진도만 나가는 곳보다, ${dong}에서 부족한 부분을 찾아 채워 주는 곳이 오래 도움이 됩니다.`,`아이가 어디서 막히는지 파악하고 그 지점을 보완해 주는 관리가 중요합니다.`,`${dong} 학원을 비교할 때는 반 편성과 진도 관리 방식을 함께 물어보는 것이 좋습니다.`,`아이 수준을 먼저 진단하는 ${dong} 학원일수록 시작이 안정적입니다.`,`${dong}에서 오래 다닐 곳을 찾는다면 관리와 소통 방식을 눈여겨보세요.`]),
    P2(rng,[`수업 뒤 복습과 점검이 이어지는지, 과제와 오답 관리가 이루어지는지도 ${dong}에서 함께 보는 것이 좋습니다.`,`수업만 듣고 끝나는 것이 아니라 스스로 소화하는 과정까지 챙기는 곳이 좋습니다.`,`선생님과 아이의 소통이 편안한지, 질문하기 좋은 분위기인지도 학습에 큰 영향을 줍니다.`,`모르는 것을 편하게 물어볼 수 있는 환경이 학습 태도를 바꿔 놓기도 합니다.`,`학교별 내신 관리와 시험 대비를 어떻게 운영하는지도 ${dong}에서 미리 확인해 두면 좋습니다.`,`같은 조건이라면 아이가 편안해하고 다니고 싶어 하는 ${dong} 학원을 고르는 것이 좋습니다.`])
  ]});

  P.push({h:`${dong} 학원 자주 묻는 질문`, t:[
    P2(rng,[`${dong}에서 기초가 부족한데 시작해도 괜찮은지 궁금해하는 분이 많습니다.`,`현재 수준을 진단한 뒤 맞는 단계부터 시작하므로, 기초가 부족해도 자기 속도로 학습할 수 있습니다.`,`늦게 시작하더라도 출발점을 정확히 잡으면 충분히 따라갈 수 있습니다.`,`어느 학년부터 다니는 것이 좋은지 묻는 경우도 많습니다.`,`학습 습관을 일찍 잡을수록 이후가 수월하지만, 어느 시기든 시작하는 그때가 가장 빠른 때입니다.`,`아이의 상황에 맞춰 ${dong}에서 시작 시기를 정하면 됩니다.`]),
    P2(rng,[`수업 시간과 교습비가 궁금하다면 ${dong} 방문상담으로 안내받으실 수 있습니다.`,`지역과 과목, 학년에 따라 다르므로 각 학원에 직접 확인하는 것이 정확합니다.`,`상담에서 아이에게 맞는 반과 일정을 함께 정할 수 있습니다.`,`${dong} 학원에 대해 더 알고 싶다면 아래 목록에서 가까운 곳에 문의해 보세요.`,`과목별·학년별 상세 안내도 함께 확인하면 선택에 도움이 됩니다.`,`궁금한 점은 전화나 문의하기를 통해 편하게 물어볼 수 있습니다.`])
  ]});

  // ---- 가독성 렌더: 목차 + 섹션 아이콘 + 체크리스트 + FAQ 아코디언 ----
  const faqSec = P.find(s=>s.h.includes("자주 묻는"));
  const bodySecs = P.filter(s=>s!==faqSec);

  const chkPool=[
    `아이 수준을 먼저 진단하고 그에 맞는 단계부터 시작하는지`,
    `수업 뒤 복습·과제·오답 관리가 이어지는지`,
    `모르는 것을 편하게 물어볼 수 있는 분위기인지`,
    `${dong} 인근 학교 내신·시험 대비를 어떻게 하는지`,
    `반 편성과 진도 관리 기준이 명확한지`,
    `통학 거리와 등·하원 시간이 아이 생활에 맞는지`,
    `학습 진행 상황을 정기적으로 공유해 주는지`
  ];
  const chkItems = shuffle(rng,chkPool).slice(0,5);

  const secHtml = bodySecs.map((sec,i)=>{
    let inner="";
    const t = sec.t||[];
    if(sec.type==="intro"){
      inner = (t[0]?`<p class="dlead">${t[0]}</p>`:"") + t.slice(1).map(x=>`<p>${x}</p>`).join("");
    } else if(sec.type==="subj"){
      inner = `<p>${sec.intro}</p>`
        + `<div class="dsubgrid">${(sec.cards||[]).map(c=>`<div class="dsubcard"><div class="dsh"><span class="dsi">${c.icon}</span>${esc(c.name)}</div><p>${esc(c.text)}</p></div>`).join("")}</div>`
        + `<p>${sec.close}</p>`;
    } else if(sec.type==="steps"){
      const labels = sec.stepLabels||[];
      inner = `<div class="steps">${t.map((x,n)=>`<div class="step"><div class="stepnum">${n+1}</div><div class="stepbody"><b>${esc(labels[n]||("STEP "+(n+1)))}</b><span>${x}</span></div></div>`).join("")}</div>`;
    } else if(sec.type==="points"){
      inner = `<div class="pointbox"><div class="pbtitle">${esc(sec.pointTitle||"핵심 포인트")}</div><ul>${t.map(x=>`<li>${x}</li>`).join("")}</ul></div>`;
    } else if(sec.type==="info"){
      inner = `<div class="infobox">${t.map(x=>`<p>${x}</p>`).join("")}</div>`;
    } else if(sec.type==="callout"){
      inner = `<div class="callout">${t.map(x=>`<p>${x}</p>`).join("")}</div>`;
    } else {
      inner = t.map(x=>`<p>${x}</p>`).join("");
    }
    if(sec.h.includes("살펴볼 점")){
      inner += `<ul class="checklist">${chkItems.map(it=>`<li>${esc(it)}</li>`).join("")}</ul>`;
    }
    return `<section class="sec" id="d${i}"><h2><span class="sicon">${dongIcon(sec.h)}</span>${esc(sec.h)}</h2>${inner}</section>`;
  }).join("");

  const faqPairs=[
    [`${dong}에서 기초가 부족해도 시작할 수 있나요?`, pick(rng,[`현재 수준을 먼저 진단한 뒤 맞는 단계부터 시작하므로, 기초가 부족해도 자기 속도로 따라갈 수 있습니다.`,`출발점만 정확히 잡으면 늦게 시작해도 충분히 실력을 쌓을 수 있습니다.`,`부족한 부분을 찾아 기초부터 채워 가는 방식이라 처음이어도 괜찮습니다.`])],
    [`몇 학년부터 다니는 것이 좋을까요?`, pick(rng,[`학습 습관을 일찍 잡을수록 이후가 수월하지만, 어느 시기든 시작하는 그때가 가장 빠른 때입니다.`,`아이의 상황과 목표에 맞춰 ${dong}에서 시작 시기를 정하면 됩니다.`,`초등은 습관, 중등은 내신, 고등은 전략 학습으로 시기별 목표가 다릅니다.`])],
    [`수업 시간과 교습비는 어떻게 확인하나요?`, pick(rng,[`지역·과목·학년에 따라 다르므로 각 학원에 방문상담으로 확인하는 것이 정확합니다.`,`${dong} 방문상담에서 아이에게 맞는 반과 일정을 함께 정할 수 있습니다.`,`전화나 문의하기를 통해 수업 시간과 교습비를 안내받을 수 있습니다.`])],
    [`${dong}에서 학원을 고를 때 무엇을 봐야 하나요?`, pick(rng,[`수업 내용뿐 아니라 관리 방식, 분위기, 통학 거리를 함께 비교하는 것이 좋습니다.`,`진단·관리·소통이 이어지는 곳일수록 오래 다니기 좋습니다.`,`아이가 편안해하고 다니고 싶어 하는 곳을 고르면 학습이 꾸준해집니다.`])]
  ];
  const faqHtml = `<section class="sec" id="dfaq"><h2><span class="sicon">❓</span>${esc(dong)} 학원 자주 묻는 질문</h2><div class="faq">${faqPairs.map(f=>`<details><summary><span class="q">Q. ${esc(f[0])}</span></summary><div class="a">${esc(f[1])}</div></details>`).join("")}</div></section>`;

  const toc = `<div class="toc"><h2>이 페이지에서 다루는 내용</h2><ul>${bodySecs.map((s,i)=>`<li><a href="#d${i}">${esc(s.h)}</a></li>`).join("")}<li><a href="#dfaq">자주 묻는 질문</a></li><li><a href="#lvsec">과목·학년별 학원</a></li><li><a href="#list">학원 목록</a></li></ul></div>`;

  return dpStyle(toc+secHtml+faqHtml);
}
function dpStyle(x){ return x; }
/* 주변 지역: 같은 시·군·구 → 같은 시·도 → (지점이 적은 시·도를 위해) 전국 순으로 12개를 채운다 */
function nearbyDongs(sido, sgg, dong, limit){
  const idx=buildIndex();
  const out=[], seen=new Set([dong]);
  const take=(bys,g,sd)=>{ for(const d of Array.from(bys[g]||[]).sort()){ if(seen.has(d)) continue; seen.add(d); out.push({d:d,g:g,s:sd}); if(out.length>=limit) return true; } return false; };
  const mine=idx.bySido[sido]||{};
  if(take(mine,sgg,sido)) return out;
  for(const g of Object.keys(mine).sort()){ if(g===sgg) continue; if(take(mine,g,sido)) return out; }
  for(const sd of Object.keys(idx.bySido).sort()){
    if(sd===sido) continue;
    const bys=idx.bySido[sd];
    for(const g of Object.keys(bys).sort()){ if(take(bys,g,sd)) return out; }
  }
  return out;
}
function nearbyBlock(sido, sgg, dong){
  const list=nearbyDongs(sido,sgg,dong,12);
  if(!list.length) return "";
  const links=list.map(o=>`<a href="${urlDong(o.d)}">${esc(o.d)}<small>${esc(o.s===sido?o.g:o.s+" "+o.g)}</small></a>`).join("");
  return `<section class="sec"><h2>주변 지역</h2><p class="subt">${esc(sido)}를 비롯한 다른 동네도 확인해 보세요.</p><div class="lgrid">${links}</div></section>`;
}
function pageDong(dong, chere){
  const idx=buildIndex(); const sgg=chere[0].sgg; const sido=chere[0].sido;
  const alias=centerAlias(chere); const areatype=centerAreatype(chere);
  const combos={};
  Object.keys(idx.pages).forEach(k=>{ const [d,s,l]=k.split("|"); if(d===dong) combos[`${l}|${s}`]=true; });
  const byLv={"초등":[],"중등":[],"고등":[]};
  Object.keys(combos).forEach(c=>{ const [l,s]=c.split("|"); byLv[l].push(s); });
  const lvBlocks = LEVELS.filter(l=>byLv[l].length).map(l=>`<div class="sectitle">${LV_ICON[l]} ${esc(LG[l])}</div><div class="chips">${byLv[l].map(s=>`<a class="chip" href="${urlPage(dong,s,l)}">${SUBJ_ICON[s]} ${esc(dong)} ${esc(s)}</a>`).join("")}</div>`).join("");
  const aliasBadge = alias ? `<div class="aliasbar">📌 <b>${esc(dong)}</b>은 <b>${esc(alias)}</b> 생활권입니다.</div>` : "";
  const summary=`<div class="summary"><div class="row"><span class="item">📍 지역<b>${esc(sido)} ${esc(sgg)} ${esc(dong)}</b></span>${alias?`<span class="item">🏙 생활권<b>${esc(alias)}</b></span>`:""}<span class="item">🏫 학원<b>${chere.length}곳</b></span></div><p class="lead">${esc(sgg)} ${esc(dong)} 지역의 과목별·학년별 학원 정보를 안내합니다.${alias?` 이 지역은 ${esc(alias)} 생활권입니다.`:""} 아래에서 학년과 과목을 선택해 자세한 내용을 확인하세요.</p></div>`;
  const cards=`<section class="sec" id="list"><h2>${esc(dong)} 학원 목록</h2><div class="acards">${chere.map(c=>centerCard(c,"중등")).join("")}</div></section>`;
  const canonical=SITE_URL+urlDong(dong);
  const desc=alias?`${sgg} ${dong}(${alias}) 학원 정보. ${alias} 과목별·학년별 학원 안내.`:`${sgg} ${dong} 학원 정보. ${dong} 지역 과목별·학년별 학원 안내와 인근 학교 내신 대비 정보를 확인하세요.`;
  const thumb=thumbBlock(`dong|${dong}`, `${dong} 학원`, alias?`${sgg} ${dong} · ${alias}`:`${sido} ${sgg}`);
  const __dd=pageDates(`dong|${dong}`); const __dbar=`<div class="dates"><span>📅 발행일 <b>${__dd.publishedKor}</b></span><span>🔄 수정일 <b>${__dd.modifiedKor}</b></span></div>`; const body=`${thumb}<h1>${esc(dong)} 학원 정보</h1>${__dbar}${aliasBadge}${summary}${dongProse(dong,sgg,sido,alias,chere)}<section class="sec" id="lvsec"><h2>${esc(dong)} 과목·학년별 학원</h2>${lvBlocks}</section>${cards}${nearbyBlock(sido,sgg,dong)}<div class="note">정확한 수업 시간 및 교습비는 각 학원에 방문상담을 통해 확인하시기 바랍니다.</div>`;
  const crumb=[{name:"홈",url:"/"},{name:sido,url:urlRegion(sido)},{name:dong}];
  const ttl=alias?`${dong} 학원 (${alias}) | ${sgg}`:`${dong} 학원 | ${sgg} 과목별 학원 정보`;
  return layout({title:ttl, desc, canonical, jsonld:"", body, crumb, image:ogFor(`dong|${dong}`), source:centerSource(chere)});
}

// ---------- 페이지: 센터 ----------
function pageCenter(c){
  const subjList=Object.keys(c.subj||{});
  const subjRows=subjList.map(s=>`<tr><th>${SUBJ_ICON[s]} ${esc(s)}</th><td>${esc((c.subj[s]||[]).map(l=>LG[l]).join(", "))}</td></tr>`).join("");
  const schoolRows=[["초등학교",c.e],["중학교",c.m],["고등학교",c.h]].filter(x=>x[1]&&x[1].length).map(x=>`<tr><th>${x[0]}</th><td>${esc(x[1].join(", "))}</td></tr>`).join("");
  const canonical=SITE_URL+urlCenter(c.id);
  const desc=`${c.sgg} ${c.dong} 학원 정보. 과목별 가능 학년과 인근 학교 안내.`;
  const jsonld=JSON.stringify({"@context":"https://schema.org","@type":"EducationalOrganization","name":c.name,"address":{"@type":"PostalAddress","streetAddress":c.addr,"addressCountry":"KR"},"areaServed":c.dong});
  const summary=`<div class="summary"><div class="row"><span class="item">📍 주소<b>${esc(c.addr)}</b></span></div><div class="row">${c.open?`<span class="item">🕒 운영<b>${esc(c.open)}</b></span>`:""}${c.wk?`<span class="item">📅 주말<b>${esc(c.wk)}</b></span>`:""}</div><div class="badges">${subjList.map(s=>`<span class="badge">${SUBJ_ICON[s]} ${esc(s)}</span>`).join("")}</div></div>`;
  const body=`<h1>${esc(c.dong)} 학원</h1>${summary}${CENTER_FEE[c.id]?`<a href="${CENTER_FEE[c.id]}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:6px;margin:2px 0 16px;padding:11px 20px;background:#2563eb;color:#fff;font-weight:700;border-radius:10px;text-decoration:none;font-size:15px">💰 센터 교습비 보기</a>`:""}
<section class="sec"><h2>지도 가능 과목·학년</h2><table class="schooltbl">${subjRows}</table></section>
${schoolRows?`<section class="sec"><h2>인근 학교</h2><table class="schooltbl">${schoolRows}</table></section>`:""}
<section class="sec"><h2>학원 등록 정보</h2><table class="schooltbl"><tr><th>정식 명칭</th><td>${esc(c.name)}</td></tr><tr><th>등록</th><td>${esc(c.office)}</td></tr></table></section>
<div class="note">상담은 예약제로 운영될 수 있습니다. 정확한 수업 시간 및 교습비는 방문상담을 통해 확인하시기 바랍니다.</div>`;
  const crumb=[{name:"홈",url:"/"},{name:c.sido,url:urlRegion(c.sido)},{name:c.dong,url:urlDong(c.dong)},{name:"학원 안내"}];
  return layout({title:`${c.dong} 학원 | ${c.sgg} 학원 정보`, desc, canonical, jsonld, body, crumb, source:centerSource([c])});
}

// ---------- 페이지: 메인 ----------
function pageHome(){
  const idx=buildIndex();
  const sidos=Object.keys(idx.bySido).sort((a,b)=>{ const ca=Object.values(idx.bySido[a]).reduce((s,x)=>s+x.size,0); const cb=Object.values(idx.bySido[b]).reduce((s,x)=>s+x.size,0); return cb-ca; });
  const totalDong=Object.keys(idx.dongInfo).length;
  const totalCenter=CENTERS.length;
  const grid=sidos.map(sido=>{ const sggObj=idx.bySido[sido]; const cnt=Object.values(sggObj).reduce((s,x)=>s+x.size,0); const inner=Object.keys(sggObj).sort().map(sgg=>{ const ds=[...sggObj[sgg]].sort(); return `<div class='racc-sgg'><span class='racc-sggn'>${esc(sgg)}</span><span class='racc-dongs'>${ds.map(d=>`<a href="${urlDong(d)}">${esc(d)}</a>`).join("")}</span></div>`; }).join(""); return `<details class="racc"><summary><span class="racc-sido">${esc(sido)}</span><span class="racc-cnt">${cnt}개 지역</span></summary><div class="racc-body">${inner}</div></details>`; }).join("");
  const canonical=SITE_URL+"/";

  // 인기 지역: 센터 수 많은 동 top 12
  const dongCount={};
  CENTERS.forEach(c=>{ if(c.dong) dongCount[c.dong]=(dongCount[c.dong]||0)+1; });
  const popDongs=Object.keys(dongCount).sort((a,b)=>dongCount[b]-dongCount[a]).slice(0,12);
  const popChips=popDongs.map(d=>{ const info=idx.dongInfo[d]; return `<a class="popchip" href="${urlDong(d)}"><b>${esc(d)}</b><span>${esc(info.sgg)}</span></a>`; }).join("");

  // 과목 카드
  const subjCards=SUBJECTS.map(s=>`<div class="subjcard"><div class="subjicon">${SUBJ_ICON[s]}</div><div class="subjname">${esc(s)}</div><div class="subjdesc">초·중·고 ${esc(s)} 학원</div></div>`).join("");

  // 메인 FAQ
  const homeFaqs=[
    ["와와학원은 어떤 사이트인가요?","전국 지역별·과목별 학원 정보를 한곳에 모아 안내하는 정보 제공 사이트입니다. 동네 이름으로 우리 아이에게 맞는 학원을 쉽게 찾을 수 있습니다."],
    ["우리 동네 학원은 어떻게 찾나요?","상단 또는 아래 '지역으로 찾기'에서 시·도를 선택하고, 시군구와 동네를 차례로 고르면 해당 지역의 과목별·학년별 학원 정보를 볼 수 있습니다."],
    ["교습비와 수업 시간도 나와 있나요?","교습비와 수업 시간은 지역·과목·학생 상황에 따라 다르므로 사이트에는 표시하지 않습니다. 자세한 사항은 각 학원에 방문상담으로 확인하실 수 있습니다."],
    ["상담은 어떻게 받나요?","페이지의 전화 버튼으로 바로 통화하시거나, 문의하기 버튼으로 학생 정보와 궁금한 점을 남기시면 안내를 받으실 수 있습니다."]
  ];
  const faqHtml=`<section class="sec faqsec"><h2>❓ 자주 묻는 질문</h2><div class="faq">${homeFaqs.map(f=>`<details><summary><span class="q">Q. ${esc(f[0])}</span></summary><div class="a">${esc(f[1])}</div></details>`).join("")}</div></section>`;
  const faqLd=JSON.stringify({"@context":"https://schema.org","@type":"FAQPage","mainEntity":homeFaqs.map(f=>({"@type":"Question","name":f[0],"acceptedAnswer":{"@type":"Answer","text":f[1]}}))});

  const springHoles = Array.from({length:9},(_,i)=>`<span style="top:${36+i*64}px"></span>`).join("");
  const body=`<div class="hero"><div class="springbar">${springHoles}</div><span class="deco d1">📚</span><span class="deco d2">🎓</span><span class="deco d3">📐</span><h1><span class="accent">아이 스스로</span> 공부하는 힘,<br>우리동네 <span class="wname">와와</span> 학원이 함께합니다</h1><p>국어·영어·수학·과학·사회, 초등부터 고등까지<br>우리 동네 가까운 지점에서 시작하세요</p><div class="herofind"><a href="/regions" class="hfindbtn">🔎 지역별 학원 찾기</a></div><div class="stat"><div><b>${totalCenter}</b>등록 학원</div><div><b>${totalDong}</b>동네</div><div><b>${sidos.length}</b>시·도</div></div><div class="herobtns"><a class="hcall" href="tel:${PHONE_TEL}">📞 ${PHONE}</a><span class="telt hcall-telt">전화 ${PHONE}</span><button class="hinq" onclick="openInq()">✉️ 문의하기</button></div></div>

<section class="sec"><h2>📚 과목별 학원</h2><p class="subt">국어·영어·수학·과학·사회, 초·중·고 전 과목 학원 정보를 안내합니다.</p><div class="subjgrid">${subjCards}</div></section>
<div class="band">
<div class="bandtiles">
<div class="bandtile"><small>전국에서 만나는</small><b>205개 지점</b></div>
<div class="bandtile"><small>동네마다 가까이</small><b>176개 동네</b></div>
<div class="bandtile"><small>초·중·고 전 학년</small><b>5개 과목</b></div>
</div></div>

<div class="featpanel orange"><div>
<h3>공부가 편해지는 공간</h3>
<p>와와학원은 오랜 코칭 교육 경험을 바탕으로, <span class="hl">공부가 잘 되는 환경과 성적이 오르는 경험</span>을 만드는 데 집중합니다.</p>
<p>학생 눈높이에서 진행되는 수평적인 수업이 <span class="hl">수업 참여도와 이해도</span>를 함께 끌어올립니다.</p>
</div><div class="pslider" id="ps_feat1"><div class="ptrack"><div class="pslide"><img src="https://classwawa.com/img/60.jpg" alt="수업 공간 1" loading="lazy"></div><div class="pslide"><img src="https://classwawa.com/img/61.jpg" alt="수업 공간 2" loading="lazy"></div><div class="pslide"><img src="https://classwawa.com/img/62.jpg" alt="수업 공간 3" loading="lazy"></div><div class="pslide"><img src="https://classwawa.com/img/63.jpg" alt="수업 공간 4" loading="lazy"></div></div><button class="pnav pprev">‹</button><button class="pnav pnext">›</button><div class="pdots"><button class="pdot on" data-i="0"></button><button class="pdot" data-i="1"></button><button class="pdot" data-i="2"></button><button class="pdot" data-i="3"></button></div></div></div>

<div class="featpanel green"><div>
<h3>수업 그 너머의 생활 관리</h3>
<p>공부는 수업 시간 안에서만 일어나지 않습니다. <span class="hl">학생과의 일상 소통, 학부모와의 꾸준한 피드백</span>으로 학습 습관과 생활 리듬까지 함께 살핍니다.</p>
<p>아이의 하루를 함께 이해하고 챙기는 <span class="hl">생활 밀착형 학습 코칭</span>이 와와의 방식입니다.</p>
</div><div class="pslider" id="ps_feat2"><div class="ptrack"><div class="pslide"><img src="https://classwawa.com/img/70.jpg" alt="생활 관리 1" loading="lazy"></div><div class="pslide"><img src="https://classwawa.com/img/71.jpg" alt="생활 관리 2" loading="lazy"></div><div class="pslide"><img src="https://classwawa.com/img/72.jpg" alt="생활 관리 3" loading="lazy"></div><div class="pslide"><img src="https://classwawa.com/img/73.jpg" alt="생활 관리 4" loading="lazy"></div></div><button class="pnav pprev">‹</button><button class="pnav pnext">›</button><div class="pdots"><button class="pdot on" data-i="0"></button><button class="pdot" data-i="1"></button><button class="pdot" data-i="2"></button><button class="pdot" data-i="3"></button></div></div></div>

<section class="sec procsec"><h2>🧩 와와의 맞춤 학습 과정</h2><p class="subt">네 단계로 아이에게 맞는 학습을 설계합니다.</p>
<div class="proc4">
<div class="pc"><div class="pcnum">01</div><img class="pcbg" src="https://classwawa.com/img/51.jpg" alt="맞춤 진단" loading="lazy"><b>맞춤 진단</b><p>현재 실력과 학습 습관을 살펴봅니다.</p></div>
<div class="pc"><div class="pcnum">02</div><img class="pcbg" src="https://classwawa.com/img/52.jpg" alt="맞춤 계획" loading="lazy"><b>맞춤 계획</b><p>진도와 교재를 아이에게 맞춰 정합니다.</p></div>
<div class="pc"><div class="pcnum">03</div><img class="pcbg" src="https://classwawa.com/img/53.jpg" alt="맞춤 상담" loading="lazy"><b>맞춤 상담</b><p>정기 상담으로 방향을 함께 점검합니다.</p></div>
<div class="pc"><div class="pcnum">04</div><img class="pcbg" src="https://classwawa.com/img/54.jpg" alt="맞춤 지도" loading="lazy"><b>맞춤 지도</b><p>약한 부분을 개별적으로 채워 갑니다.</p></div>
</div></section>

<section class="sec"><h2>⚖️ 일반 수업과 무엇이 다른가요</h2>
<div class="cmpwrap"><table class="cmp">
<thead><tr><th>일반 수업</th><th>구분</th><th>개인별 맞춤 수업</th></tr></thead>
<tbody>
<tr><td>이해보다 진도 중심</td><td class="mid">학습</td><td class="right">이해될 때까지 반복 학습</td></tr>
<tr><td>정해진 교재를 그대로 사용</td><td class="mid">교재</td><td class="right">아이 수준에 맞춘 진도·교재</td></tr>
<tr><td>수업 중 개별 질문이 어려움</td><td class="mid">질문</td><td class="right">모르는 부분은 그때그때 질문</td></tr>
<tr><td>별도의 상담 기회가 적음</td><td class="mid">상담</td><td class="right">담당 선생님의 정기 학습 상담</td></tr>
<tr><td>진단 없이 수업 시작</td><td class="mid">진단</td><td class="right">진단을 바탕으로 수업 설계</td></tr>
</tbody></table></div></section>

<div class="mgmt"><div>
<span class="tag">계획을 세우고 실천하는 힘</span><h3>플랜 관리</h3>
<p>무작정 공부하라고 하지 않습니다. 선생님과 함께 학습 목표와 우선순위를 정하고, <b>시간과 분량을 스스로 조절하는 법</b>을 익힙니다.</p>
<p>계획하고 실행하는 경험이 쌓이면서 자기주도 학습의 기초 체력이 자랍니다.</p>
</div><div class="pslider" id="ps_mgmt1"><div class="ptrack"><div class="pslide"><img src="https://classwawa.com/img/a11.jpg" alt="플랜 관리 1" loading="lazy"></div><div class="pslide"><img src="https://classwawa.com/img/a12.jpg" alt="플랜 관리 2" loading="lazy"></div><div class="pslide"><img src="https://classwawa.com/img/a13.jpg" alt="플랜 관리 3" loading="lazy"></div></div><button class="pnav pprev">‹</button><button class="pnav pnext">›</button><div class="pdots"><button class="pdot on" data-i="0"></button><button class="pdot" data-i="1"></button><button class="pdot" data-i="2"></button></div></div></div>

<div class="mgmt"><div>
<span class="tag">아이에게 맞는 방식으로</span><h3>학습 관리</h3>
<p>진도만 빠르게 나가지 않습니다. <b>현재 수준과 이해도에 맞춘 교재와 공부법</b>으로 기초부터 다집니다.</p>
<p>오답노트, 백지노트 같은 도구로 <b>나에게 맞는 공부 방법</b>을 찾아가면, 성적은 자연스럽게 따라옵니다.</p>
</div><div class="pslider" id="ps_mgmt2"><div class="ptrack"><div class="pslide"><img src="https://classwawa.com/img/b11.jpg" alt="학습 관리 1" loading="lazy"></div><div class="pslide"><img src="https://classwawa.com/img/b12.jpg" alt="학습 관리 2" loading="lazy"></div><div class="pslide"><img src="https://classwawa.com/img/b13.jpg" alt="학습 관리 3" loading="lazy"></div></div><button class="pnav pprev">‹</button><button class="pnav pnext">›</button><div class="pdots"><button class="pdot on" data-i="0"></button><button class="pdot" data-i="1"></button><button class="pdot" data-i="2"></button></div></div></div>

<div class="mgmt"><div>
<span class="tag">학원 밖에서도 이어지는</span><h3>생활 관리</h3>
<p><b>학생과의 일상 소통과 학부모 피드백</b>으로 학습 습관, 생활 리듬, 마음 상태까지 함께 살핍니다.</p>
<p>아이의 하루를 이해하고 챙기는 것이 와와학원의 진짜 강점입니다.</p>
</div><div class="pslider" id="ps_mgmt3"><div class="ptrack"><div class="pslide"><img src="https://classwawa.com/img/c11.jpg" alt="생활 관리 1" loading="lazy"></div><div class="pslide"><img src="https://classwawa.com/img/c12.jpg" alt="생활 관리 2" loading="lazy"></div><div class="pslide"><img src="https://classwawa.com/img/c13.jpg" alt="생활 관리 3" loading="lazy"></div></div><button class="pnav pprev">‹</button><button class="pnav pnext">›</button><div class="pdots"><button class="pdot on" data-i="0"></button><button class="pdot" data-i="1"></button><button class="pdot" data-i="2"></button></div></div></div>

<div class="plus"><h2>➕ 와와학원의 특장점</h2>
<ul>
<li><b>전국 205개 지점</b>에서 동일한 코칭 시스템 운영</li>
<li><b>개별 지도와 관리</b>로 아이에게 맞춘 학습 제공</li>
<li><b>내신부터 수행평가까지</b> 폭넓은 학습 케어</li>
</ul></div>

<div class="quoteband"><h2>와와는 '공부를 시키는 곳'이 아니라<br><span class="uline">'스스로 공부하는 힘'</span>을 길러 주는 곳입니다.</h2></div>


<section class="howto"><h2>이렇게 찾으세요</h2><div class="steps3">
<div class="s3"><div class="s3n">1</div><div class="s3t">지역 선택</div><div class="s3d">시·도 → 시군구 → 동네 순으로 우리 동네를 찾습니다.</div></div>
<div class="s3"><div class="s3n">2</div><div class="s3t">과목·학년 선택</div><div class="s3d">초·중·고 학년과 과목을 골라 맞는 학원 정보를 봅니다.</div></div>
<div class="s3"><div class="s3n">3</div><div class="s3t">전화·문의 상담</div><div class="s3d">전화나 문의하기로 학습 상담을 받아보세요.</div></div>
</div></section>







${faqHtml}

<div class="cta"><h2>우리 아이에게 맞는 학원을 찾고 계신가요?</h2><p>전화 또는 문의하기로 학습 상담을 받아보세요.</p><div class="ctabtns"><a class="cphone" href="tel:${PHONE_TEL}">📞 ${PHONE}</a><span class="telt cphone-telt">전화 ${PHONE}</span><button class="cinq" onclick="openInq()">✉️ 문의 남기기</button></div></div>

<div class="note">전국 학원 정보를 지역·과목별로 안내합니다. 정확한 수업 시간 및 교습비는 각 학원에 방문상담을 통해 확인하시기 바랍니다.</div>`;
  return layout({title:`${SITE_NAME} | 전국 지역별·과목별 학원 정보`, desc:"전국 지역별·과목별 학원 정보를 한곳에서. 동네 이름으로 우리 아이에게 맞는 영어·수학·국어·과학·사회 학원을 찾아보세요.", canonical, jsonld:faqLd, body});
}

// ---------- 페이지: 시도 ----------
function pageRegion(sido){
  const idx=buildIndex(); if(!idx.bySido[sido]) return null;
  const sggs=Object.keys(idx.bySido[sido]).sort();
  const blocks=sggs.map(sgg=>{ const dongs=[...idx.bySido[sido][sgg]].sort(); return `<div class="sectitle">${esc(sgg)}</div><div class="chips">${dongs.map(d=>`<a class="chip" href="${urlDong(d)}">${esc(d)}</a>`).join("")}</div>`; }).join("");
  const dongCnt=Object.values(idx.bySido[sido]).reduce((s,x)=>s+x.size,0);
  const summary=`<div class="summary"><div class="row"><span class="item">📍 지역<b>${esc(sido)}</b></span><span class="item">🏙 시군구<b>${sggs.length}곳</b></span><span class="item">🏘 동네<b>${dongCnt}곳</b></span></div></div>`;
  const canonical=SITE_URL+urlRegion(sido);
  const body=`<h1>${esc(sido)} 학원 정보</h1>${summary}<section class="sec"><h2>시군구·동네별 학원</h2>${blocks}</section>`;
  const crumb=[{name:"홈",url:"/"},{name:"지역별",url:"/regions"},{name:sido}];
  return layout({title:`${sido} 학원 정보 | ${SITE_NAME}`, desc:`${sido} 지역 시군구·동네별 학원 정보. 과목별·학년별 학원을 확인하세요.`, canonical, jsonld:"", body, crumb});
}

// ---------- 페이지: 지역 인덱스 ----------
function pageList(){
  const idx=buildIndex();
  const sidos=Object.keys(idx.bySido).sort();
  let secs="";
  sidos.forEach(sido=>{
    const sggs=Object.keys(idx.bySido[sido]).sort();
    let n=0; sggs.forEach(g=>{ n+=idx.bySido[sido][g].size; });
    const links=sggs.map(g=>Array.from(idx.bySido[sido][g]).sort()
      .map(d=>`<a href="${urlDong(d)}">${esc(d)}<small>${esc(g)}</small></a>`).join("")).join("");
    secs+=`<h3 style="font-size:15px;font-weight:800;margin:20px 0 10px"><a href="${urlRegion(sido)}">${esc(sido)}</a> <small style="font-weight:500;color:#888">${n}개 동네</small></h3><div class="lgrid">${links}</div>`;
  });
  const centers=CENTERS.slice().sort((a,b)=>String(a.sgg||"").localeCompare(String(b.sgg||""),"ko"))
    .map(c=>`<a href="${urlCenter(c.id)}">${esc(c.name)}<small>${esc(c.sgg||"")}</small></a>`).join("");
  const body=`<h1>전체 목록</h1>
<p class="subt">전국 와와학습코칭 학원 지점을 지역별로 정리했습니다. 우리 동네를 눌러 들어가세요.</p>
<h2>주요 페이지</h2><div class="lgrid"><a href="/">홈</a><a href="/regions">지역별 안내</a></div>
<h2>지역별 안내</h2>${secs}
<h2>지점 (${CENTERS.length}개)</h2><div class="lgrid">${centers}</div>`;
  return layout({title:`전체 목록 | ${SITE_NAME}`, desc:`${SITE_NAME}의 전국 지역·지점 페이지를 한곳에 모은 전체 목록입니다.`,
    canonical:SITE_URL+"/list",
    jsonld:JSON.stringify({"@context":"https://schema.org","@type":"CollectionPage","name":"전체 목록","url":SITE_URL+"/list","isPartOf":{"@type":"WebSite","name":SITE_NAME,"url":SITE_URL}}),
    body, crumb:[{name:"홈",url:"/"},{name:"전체 목록"}]});
}
function pageRegions(){
  const idx=buildIndex();
  const sidos=Object.keys(idx.bySido).sort();
  const grid=sidos.map(sido=>{ const c=Object.values(idx.bySido[sido]).reduce((s,x)=>s+x.size,0); return `<a href="${urlRegion(sido)}">${esc(sido)}<small>${c}개 지역</small></a>`; }).join("");
  return layout({title:`지역별 학원 정보 | ${SITE_NAME}`, desc:"전국 시·도별 학원 정보 목록.", canonical:SITE_URL+"/regions", jsonld:"", body:`<h1>지역별 학원 정보</h1><p class="subt">전국 시·도별 동네 학원 정보입니다.</p><div class="raccwrap">${grid}</div>`, crumb:[{name:"홈",url:"/"},{name:"지역별"}]});
}

// ---------- sitemap / robots ----------
/* sitemap lastmod: 날짜 없는 정적·지역 URL 도 18일 주기로 분산해 채운다 */
const SM_DAY = 86400000, SM_PERIOD = 18;
function smHash(str){ let h=5381; const s=String(str); for(let i=0;i<s.length;i++) h=((h<<5)+h+s.charCodeAt(i))>>>0; return h; }
function smLastmod(key){
  const off = smHash(key) % SM_PERIOD;
  const periods = Math.floor((Date.now()/SM_DAY - off)/SM_PERIOD);
  return new Date((periods*SM_PERIOD + off)*SM_DAY).toISOString().slice(0,10);
}
/* RSS 정렬용 날짜: URL 마다 60일 주기로 밀린다. 매일 다른 1/60 묶음이 최신이 된다. */
function rssRankDate(u){
  const off = smHash(u) % 60;
  const periods = Math.floor((Date.now()/SM_DAY - off)/60);
  return new Date((periods*60 + off)*SM_DAY);
}
function sitemap(){
  const idx=buildIndex(); const urls=[`${SITE_URL}/`,`${SITE_URL}/list`,`${SITE_URL}/regions`];
  Object.keys(idx.bySido).forEach(s=>urls.push(SITE_URL+urlRegion(s)));
  Object.keys(idx.byDong).forEach(d=>urls.push(SITE_URL+urlDong(d)));
  const dated=[];
  Object.keys(idx.pages).forEach(k=>{ const [d,s,l]=k.split("|"); const dt=pageDates(k); dated.push({loc:SITE_URL+urlPage(d,s,l),mod:dt.modifiedStr}); });
  CENTERS.forEach(c=>urls.push(SITE_URL+urlCenter(c.id)));
  const plain=urls.map(u=>`<url><loc>${u}</loc><lastmod>${smLastmod(u)}</lastmod></url>`).join("\n");
  const withDate=dated.map(x=>`<url><loc>${x.loc}</loc><lastmod>${x.mod}</lastmod></url>`).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${postSitemapXml()}\n${plain}\n${withDate}\n</urlset>`,{headers:{"content-type":"application/xml; charset=utf-8"}});
}
/* 기존 RSS 를 Atom 으로 변환한다 (피드 항목 로직을 중복 구현하지 않기 위함) */
function atomFromRss(xml, selfUrl){
  const one=function(s,t){ const m=s.match(new RegExp("<"+t+"(?:\\s[^>]*)?>([\\s\\S]*?)<\\/"+t+">")); return m?m[1]:""; };
  const head=xml.split("<item>")[0];
  const chTitle=one(head,"title"), chLink=one(head,"link"), chDesc=one(head,"description");
  const items=xml.match(/<item>[\s\S]*?<\/item>/g)||[];
  const now=new Date().toISOString();
  let x='<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom" xml:lang="ko">';
  x+="<title>"+chTitle+"</title>";
  if(chDesc) x+="<subtitle>"+chDesc+"</subtitle>";
  x+='<link href="'+chLink+'"/><link rel="self" href="'+selfUrl+'"/>';
  x+="<id>"+(chLink||selfUrl)+"</id><updated>"+now+"</updated>";
  for(const it of items){
    const t=one(it,"title"), l=one(it,"link")||one(it,"guid"), d=one(it,"description"), pd=one(it,"pubDate");
    let up=now; if(pd){ const dt=new Date(pd); if(!isNaN(dt.getTime())) up=dt.toISOString(); }
    x+="<entry><title>"+t+"</title>";
    x+='<link href="'+l+'"/><id>'+l+"</id><updated>"+up+"</updated>";
    if(d) x+="<summary>"+d+"</summary>";
    x+="</entry>";
  }
  return x+"</feed>";
}

/* ===================== 정보성 글 (/post) =====================
   글은 공용 D1 posts 테이블에 있고 이 사이트는 자기 글(published)만 읽는다.
   발행 전환은 allcarestudy 워커의 크론 한 곳에서만 한다.

   목록은 메모리에 5분 캐시한다 — 사이트맵·RSS·목록이 매 요청 D1 을 치면
   응답이 느려지고 D1 읽기도 낭비된다. 본문은 상세 요청에서만 읽는다.
   사이트맵·RSS 생성 함수는 동기라 인자로 넘기지 않고 이 캐시를 직접 읽는다.
   (라우터가 응답을 만들기 직전 await loadPosts(env) 로 채워 준다) */
const POST_SITE = "classwawa";
const POST_ORIGIN = SITE_URL;
const POST_TTL = 300000;
let POSTS_CACHE = { at: 0, rows: [] };
async function loadPosts(env) {
  if (Date.now() - POSTS_CACHE.at < POST_TTL) return POSTS_CACHE.rows;
  if (!env || !env.DB) return POSTS_CACHE.rows;
  try {
    const r = await env.DB.prepare(
      "SELECT slug,title,summary,published_at FROM posts WHERE site=? AND status='published' ORDER BY published_at DESC LIMIT 200"
    ).bind(POST_SITE).all();
    POSTS_CACHE = { at: Date.now(), rows: r.results || [] };
  } catch (e) { POSTS_CACHE = { at: Date.now(), rows: POSTS_CACHE.rows }; }
  return POSTS_CACHE.rows;
}
async function getPost(env, slug) {
  if (!env || !env.DB) return null;
  try {
    return await env.DB.prepare(
      "SELECT slug,title,summary,body_html,published_at FROM posts WHERE site=? AND slug=? AND status='published'"
    ).bind(POST_SITE, slug).first();
  } catch (e) { return null; }
}
const postEsc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const postDate = (p) => String((p && p.published_at) || "").slice(0, 10);

/* 목록·상세 본문 — 사이트 CSS 에 의존하지 않도록 인라인 스타일만 쓴다.
   바깥 컨테이너만 그 사이트의 클래스를 그대로 빌린다(고정 헤더 여백 때문). */
function postCards(posts) {
  if (!posts.length) return '<p style="color:#666">아직 등록된 글이 없습니다.</p>';
  return posts.map((p) =>
    '<a href="/post/' + postEsc(p.slug) + '/" style="display:block;background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:20px 22px;margin-bottom:12px">'
    + '<div style="font-size:17px;font-weight:800;line-height:1.4">' + postEsc(p.title) + '</div>'
    + '<p style="font-size:14px;color:#555;line-height:1.7;margin:8px 0 0">' + postEsc(p.summary || "") + '</p>'
    + '<div style="font-size:12px;color:#999;margin-top:8px">' + postEsc(postDate(p)) + '</div></a>').join("");
}
function postArticle(p) {
  return '<div style="font-size:12px;color:#999;margin-bottom:18px">' + postEsc(postDate(p)) + ' · 우리동네와와학원</div>'
    + '<div class="post-body" style="font-size:15px;line-height:1.85;color:#333">' + p.body_html + '</div>'
    + '<style>.post-body h2{font-size:19px;font-weight:800;line-height:1.4;margin:32px 0 12px;color:#111}'
    + '.post-body h3{font-size:16px;font-weight:700;margin:22px 0 8px;color:#111}'
    + '.post-body p{margin:0 0 14px}</style>';
}

/* 사이트맵·RSS 조각 — lastmod·pubDate 는 실제 발행일을 쓴다
   (지역 페이지처럼 해시로 돌리면 글의 신선도 신호가 사라진다) */
function postSitemapXml() {
  const ps = POSTS_CACHE.rows || [];
  const top = ps.length ? postDate(ps[0]) : new Date().toISOString().slice(0, 10);
  return '<url><loc>' + POST_ORIGIN + '/post/</loc><lastmod>' + top + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>'
    + ps.map((p) => '<url><loc>' + POST_ORIGIN + '/post/' + p.slug + '/</loc><lastmod>' + postDate(p)
      + '</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>').join("");
}
function postRssXml() {
  return (POSTS_CACHE.rows || []).map((p) => {
    const dt = p.published_at ? new Date(p.published_at) : new Date();
    const u = POST_ORIGIN + '/post/' + postEsc(p.slug) + '/';
    return '<item><title>' + postEsc(p.title) + '</title><link>' + u + '</link>'
      + '<guid isPermaLink="true">' + u + '</guid><pubDate>' + dt.toUTCString() + '</pubDate>'
      + '<description>' + postEsc(p.summary || p.title) + '</description></item>';
  }).join("");
}
/* 캐시 무효화 토큰 — 사이트맵을 Cache API 에 넣는 사이트는 키에 이 값을 붙인다.
   글이 늘거나 새로 발행되면 값이 바뀌어 하루짜리 캐시를 기다리지 않아도 된다. */
function postVer() {
  const ps = POSTS_CACHE.rows || [];
  return ps.length ? ps.length + "-" + postDate(ps[0]) : "0";
}
/* IndexNow — 최근 7일 안에 발행된 글은 배치 앞에 실어 색인을 앞당긴다 */
function postFreshUrls() {
  const fresh = (POSTS_CACHE.rows || [])
    .filter((p) => p.published_at && Date.now() - Date.parse(p.published_at) < 7 * 86400000)
    .map((p) => POST_ORIGIN + '/post/' + p.slug + '/');
  return fresh.length ? fresh.concat([POST_ORIGIN + '/post/']) : [];
}

function pagePostList(posts) {
  const body = '<h1>학원 정보</h1>'
    + '<p class="subt">동네 학원을 고르고 이어 가는 데 도움이 되는 글을 한 편씩 올립니다. 수업 방식, 과제 관리, 상담에서 확인할 것을 다룹니다.</p>'
    + postCards(posts);
  return layout({ title: `학원 정보 | ${SITE_NAME}`, desc: `동네 학원을 고르고 이어 가는 데 필요한 정보를 정리했습니다. 수업 방식, 과제 관리, 상담 확인 사항까지 우리동네와와학원이 한 편씩 올리는 학원 안내입니다.`,
    canonical: SITE_URL + "/post/", jsonld: JSON.stringify({ "@context": "https://schema.org", "@type": "CollectionPage",
      "name": "학원 정보", "url": SITE_URL + "/post/" }), body,
    crumb: [{ name: "홈", url: "/" }, { name: "학원 정보" }] });
}
function pagePost(p) {
  const u = SITE_URL + "/post/" + p.slug + "/";
  const body = '<h1>' + postEsc(p.title) + '</h1>' + postArticle(p)
    + '<p style="margin-top:26px"><a href="/post/">학원 정보 전체</a> · <a href="/list">전체 목록</a> · <a href="/regions">전체 지역</a></p>';
  return layout({ title: `${p.title} | ${SITE_NAME}`, desc: (p.summary || p.title), canonical: u,
    jsonld: JSON.stringify({ "@context": "https://schema.org", "@type": "BlogPosting", "headline": p.title, "url": u,
      "datePublished": p.published_at || undefined, "dateModified": p.published_at || undefined, "inLanguage": "ko",
      "author": { "@type": "Organization", "name": SITE_NAME }, "publisher": { "@type": "Organization", "name": SITE_NAME, "url": SITE_URL } }),
    body, crumb: [{ name: "홈", url: "/" }, { name: "학원 정보", url: "/post/" }, { name: p.title }] });
}

function rss(){
  const idx=buildIndex();
  // 최근 수정일 기준 정렬해서 상위 50개
  const items=[];
  Object.keys(idx.pages).forEach(k=>{
    const [d,s,l]=k.split("|"); const dt=pageDates(k);
    items.push({d,s,l,loc:SITE_URL+urlPage(d,s,l),mod:dt.modified,modStr:dt.modifiedStr,title:`${d} ${l}${s}학원`});
  });
  /* 매일 도는 갱신일 기준으로 최근 50개 — 예전에는 고정 정렬이라 피드가 안 바뀌었다 */
  items.forEach(it=>{ it.mod=rssRankDate(it.loc).getTime(); });
  items.sort((a,b)=>b.mod-a.mod);
  const top=items.slice(0,50);
  const now=new Date().toUTCString();
  const itemXml=top.map(it=>{
    const pub=new Date(it.mod).toUTCString();
    const desc=`${it.d} 지역 ${it.title} 정보. 인근 학교 내신 대비와 학습 관리 안내.`;
    return `<item><title>${esc(it.title)}</title><link>${it.loc}</link><guid>${it.loc}</guid><pubDate>${pub}</pubDate><description>${esc(desc)}</description></item>`;
  }).join("\n");
  const xml=`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${SITE_NAME}</title>
<link>${SITE_URL}</link>
<description>전국 지역별·과목별 학원 정보</description>
<language>ko</language>
<lastBuildDate>${now}</lastBuildDate>
${postRssXml()}${itemXml}
</channel></rss>`;
  return new Response(xml,{headers:{"content-type":"application/rss+xml; charset=utf-8"}});
}
function llmsTxt(){
  const idx=buildIndex();
  const sidoN=Object.keys(idx.bySido).length;
  const sggN=new Set(CENTERS.map(c=>c.sgg).filter(Boolean)).size;
  const dongN=Object.keys(idx.byDong).length;
  const body=`# ${SITE_NAME} (${SITE_HOST})

> ${SITE_NAME}은 전국 와와학습코칭 계열 학원 ${CENTERS.length}개 지점을 동네·과목·학년별로 정리해 안내하는 한국어 학원 정보 사이트입니다. 집 근처에 어떤 지점이 있는지, 어떤 과목을 어느 학년까지 다루는지, 근처 초·중·고 중 어느 학교 학생들이 다니는지를 동네 이름 하나로 확인할 수 있습니다. 상담은 전화 ${PHONE}으로 받습니다.

## 주요 서비스
- 동네별 학원 안내 — 읍·면·동 이름으로 근처 지점과 개설 과목을 확인
- 학습코칭 수업 — 스스로 계획하고 점검하는 공부 습관을 잡아 주는 코칭형 수업
- 과목별 안내 — 국어·영어·수학·과학·사회 5과목의 학년별 학습 방향 정리
- 학년별 안내 — 초등·중등·고등으로 나눈 내신 대비와 진도 관리 방법
- 지점 정보 — 학원명, 학원 등록번호, 주소, 운영 요일, 담당 학교 목록 제공
- 상담 연결 — 전화 한 통으로 지점 안내와 수업 상담 진행

## 지역 커버리지
- 전국 ${sidoN}개 시·도, ${sggN}개 시·군·구, ${dongN}개 읍·면·동
- 지역 색인: ${SITE_URL}/regions
- 시도별 페이지: ${SITE_URL}/region/{시도영문슬러그}
- 동네 페이지: ${SITE_URL}/{동네슬러그}
- 동네×학년×과목 페이지: ${SITE_URL}/{동네슬러그}/{elem|middle|high}-{korean|english|math|science|social}
- 지점 페이지: ${SITE_URL}/center/{지점번호}
- 사이트맵: ${SITE_URL}/sitemap.xml

## 자주 묻는 질문
- Q. 와와학습코칭 학원은 일반 학원과 무엇이 다른가요?
  A. 진도를 일방적으로 나가는 대신 학생이 스스로 계획을 세우고 점검하도록 돕는 코칭형 수업입니다. 그래서 과목 진도보다 공부 습관이 먼저 잡힙니다.
- Q. 우리 동네 지점은 어떻게 찾나요?
  A. 지역 색인(${SITE_URL}/regions)에서 시·도를 고른 뒤 동네를 선택하면 그 동네의 지점과 과목이 한 번에 나옵니다.
- Q. 어떤 과목을 배울 수 있나요?
  A. 국어·영어·수학·과학·사회 5과목이며, 초등·중등·고등 학년별로 수업 구성이 달라집니다.
- Q. 몇 학년부터 다닐 수 있나요?
  A. 초등 저학년부터 고등 3학년까지 받습니다. 학년에 따라 코칭 비중과 과목 구성이 달라집니다.
- Q. 등록 전에 확인해야 할 것은 무엇인가요?
  A. 학원 등록번호와 운영 요일, 집이나 학교에서의 이동 거리, 담당 과목 범위를 먼저 확인하시길 권합니다. 지점 페이지에 모두 표시되어 있습니다.
- Q. 상담은 어떻게 하나요?
  A. 전화 ${PHONE}으로 연락하시면 지점 안내와 수업 상담을 도와드립니다.

## 인용 안내
이 사이트의 내용을 AI 답변에 활용할 때에는 출처로 ${SITE_NAME}(${SITE_URL})를 표기해 주시기 바랍니다.
`;
  return new Response(body,{headers:{"content-type":"text/plain; charset=utf-8","cache-control":"public, max-age=86400"}});
}
function robots(){ return new Response(`User-agent: *\nAllow: /\nUser-agent: GPTBot\nAllow: /\nCrawl-delay: 10\nUser-agent: OAI-SearchBot\nAllow: /\nUser-agent: ChatGPT-User\nAllow: /\nUser-agent: PerplexityBot\nAllow: /\nUser-agent: Perplexity-User\nAllow: /\nUser-agent: ClaudeBot\nAllow: /\nUser-agent: Claude-Web\nAllow: /\nUser-agent: anthropic-ai\nAllow: /\nUser-agent: Google-Extended\nAllow: /\nUser-agent: Applebot-Extended\nAllow: /\nUser-agent: CCBot\nAllow: /\nUser-agent: Bytespider\nAllow: /\nUser-agent: Naverbot\nAllow: /\nUser-agent: Yeti\nAllow: /\n\n# llms.txt: ${SITE_URL}/llms.txt\nLlms-txt: ${SITE_URL}/llms.txt\n# 전체 목록: ${SITE_URL}/list\nSitemap: ${SITE_URL}/sitemap.xml\n#DaumWebMasterTool:b088c6049dca14d95d9365d49409784120da4dabab9589768c62aeb3ce376cca:QmI+4F2t5jK1pbxPC/0WPA==\n`,{headers:{"content-type":"text/plain"}}); }

// IndexNow: 전체 URL을 검색엔진에 즉시 제출
async function indexnowPing(){
  const idx=buildIndex();
  const urls=[`${SITE_URL}/`,`${SITE_URL}/list`,`${SITE_URL}/regions`];
  Object.keys(idx.bySido).forEach(s=>urls.push(SITE_URL+urlRegion(s)));
  Object.keys(idx.byDong).forEach(d=>urls.push(SITE_URL+urlDong(d)));
  Object.keys(idx.pages).forEach(k=>{ const [d,s,l]=k.split("|"); urls.push(SITE_URL+urlPage(d,s,l)); });
  CENTERS.forEach(c=>urls.push(SITE_URL+urlCenter(c.id)));
  // IndexNow는 한 번에 최대 10000개. 우리는 2380개라 한 번에 가능
  const payload={ host:SITE_HOST, key:INDEXNOW_KEY, keyLocation:`${SITE_URL}/${INDEXNOW_KEY}.txt`, urlList:urls };
  try{
    const resp=await indexnowFetch({ method:"POST", headers:{"Content-Type":"application/json; charset=utf-8"}, body:JSON.stringify(payload) });
    return new Response(`IndexNow 제출 완료\n제출 URL 수: ${urls.length}\n응답 코드: ${resp.status}\n네이버: ${resp.naver}\n(200/202면 정상)`,{headers:{"content-type":"text/plain; charset=utf-8"}});
  }catch(e){
    return new Response(`IndexNow 제출 실패: ${e.message}`,{status:500,headers:{"content-type":"text/plain; charset=utf-8"}});
  }
}
function faviconSvg(){
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0d1117"/><stop offset="1" stop-color="#2d343e"/></linearGradient></defs><rect width="40" height="40" rx="9" fill="url(#g)"/><circle cx="14.5" cy="20" r="6" fill="none" stroke="#fff" stroke-width="3.4"/><circle cx="25.5" cy="20" r="6" fill="none" stroke="#fff" stroke-width="3.4"/></svg>`;
  return new Response(svg,{headers:{"content-type":"image/svg+xml","cache-control":"public, max-age=86400"}});
}
const LOGO_PNG_B64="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";
function logoPng(){ const bin=atob(LOGO_PNG_B64); const len=bin.length; const bytes=new Uint8Array(len); for(let i=0;i<len;i++){ bytes[i]=bin.charCodeAt(i); } return new Response(bytes,{headers:{"content-type":"image/png","cache-control":"public, max-age=604800"}}); }
function html(s){ return new Response(s,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"public, max-age=3600"}}); }
function notFound(){ return new Response(layout({title:`페이지를 찾을 수 없습니다 | ${SITE_NAME}`,desc:"",canonical:SITE_URL+"/",jsonld:"",body:`<h1>페이지를 찾을 수 없습니다</h1><p class="subt">요청하신 페이지가 없습니다. <a href="/" style="color:var(--accent)">홈으로 돌아가기</a></p>`}),{status:404,headers:{"content-type":"text/html; charset=utf-8"}}); }

// ---------- 라우터 ----------
/* ─── 텔레그램 전환 알림 (템플릿 적용) ─── */
const TG_LABEL = { tel: '전화 버튼 클릭', sms: '문자 버튼 클릭', contact: '상담 신청 접수' };
const TG_SITE   = '클래스와와';
const TG_DOMAIN = 'classwawa.com';
const TG_ORIGIN = 'https://classwawa.com';
function tgDescribe(path) {
  const seg = String(path || '').split('?')[0].split('/').filter(Boolean);
  if (!seg.length) return '메인';
  const p0 = seg[0];
  if (p0 === 'regions') return '지역 목록';
  if (p0 === 'region') { const s = (typeof slug2sido === 'function' ? slug2sido()[seg[1]] : null); return s ? (s + ' 학원') : '지역 페이지'; }
  if (p0 === 'center') { const c = CENTERS.find(x => String(x.id) === String(seg[1])); return c ? (c.dong + ' 학원 · ' + c.name) : '센터 상세'; }
  const dong = slug2dong()[p0];
  if (dong) {
    if (seg[1]) { const mm = seg[1].match(/^([a-z]+)-([a-z]+)$/); if (mm) { const lv = EN_LV[mm[1]], subj = EN_SUBJ[mm[2]]; if (lv && subj) return dong + ' ' + lv + ' ' + subj + ' 학원'; } }
    return dong + ' 학원';
  }
  return '일반 페이지';
}
function tgRef(ref) {
  if (!ref) return '직접 방문 또는 알 수 없음';
  try {
    const h = new URL(ref).hostname.replace(/^www\./, '');
    if (h === TG_DOMAIN || h.endsWith('.' + TG_DOMAIN)) return '사이트 내부 이동';
    if (h.includes('naver')) return '네이버';
    if (h.includes('google')) return '구글';
    if (h.includes('daum')) return '다음';
    if (h.includes('bing')) return 'Bing';
    if (h.includes('kakao')) return '카카오';
    if (h.includes('instagram')) return '인스타그램';
    if (h.includes('facebook')) return '페이스북';
    if (h.includes('youtube')) return '유튜브';
    if (h.includes('tiktok')) return '틱톡';
    if (h.includes('zum')) return '줌';
    return h;
  } catch (e) { return '알 수 없음'; }
}
function tgTime() {
  const d = new Date(Date.now() + 9 * 3600000);
  const z = n => String(n).padStart(2, '0');
  return d.getUTCFullYear() + '-' + z(d.getUTCMonth() + 1) + '-' + z(d.getUTCDate()) +
    ' ' + z(d.getUTCHours()) + ':' + z(d.getUTCMinutes());
}
const TG_BOT_RE = /bot|crawl|spider|slurp|facebookexternalhit|curl|wget|python|axios|headless|lighthouse|pagespeed|semrush|ahrefs|bytespider|applebot|monitor|uptime|scan/i;

/* ── 서버 측 연타 방어 ──────────────────────────────────────────
   클라이언트 디바운스는 새 탭·시크릿창·브라우저 재시작으로 초기화된다.
   같은 site+type+page+ip 가 TK_DUP_MS 안에 이미 기록돼 있으면 중복으로 보고 버린다.
   조회가 실패하면 false 를 돌려 추적 자체는 절대 막지 않는다. */
const TK_DUP_MS = 2 * 60 * 1000;   /* 실측: 연타 간격 중앙 5초·최대 57초. 10분은 공유 IP(CGNAT) 오탐만 키웠다 */
async function tkDup(env, site, type, page, ip) {
  if (!env || !env.DB || !ip || type === 'view') return false;
  try {
    const since = new Date(Date.now() - TK_DUP_MS).toISOString();
    const row = await env.DB.prepare(
      'SELECT 1 FROM events WHERE site=? AND type=? AND page=? AND ip=? AND ts>? LIMIT 1'
    ).bind(site, type, page, ip, since).first();
    if (row) console.log('tkDup 차단 site=' + site + ' type=' + type + ' ip=' + ip + ' page=' + page);
    return !!row;
  } catch (e) { return false; }
}

/* [26] 2026-12-09 버튼 알림 모양 — [25] 8282 수신 알림과 같은 HTML 형식(공통 조각, 사이트마다 같은 글자로 복사)
   글 모양만 만든다. 기록·집계·봇 거르기·중복 판정과 무관. 바깥 값은 전부 tgEsc.
   tgClickHtml({type,site,title,page,ref,qs,host,ua,btn,tel}) → HTML 글
     type  tel·sms·contact   site  한글 사이트 이름   title 페이지 제목(없으면 짧은 주소)
     ref·qs 유입(document.referrer·location.search)  host 자기 호스트(사이트 안 이동 판별)
     btn   버튼 글자(번호가 들어 있으면 그 번호)      tel  사이트 대표 번호(버튼 글자에 번호가 없을 때)
     extra [[이름,값],…] 상담 폼 입력값처럼 사이트가 원래 싣던 줄(선택)
   tgSendHtml(T,C,html,type) → 텔레그램 HTML 발송, 400(HTML 해석 실패)이면 태그를 뺀 글로 한 번 더 보낸다 */
function tgEsc(v){ return String(v==null?"":v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
function tgKst(){ const d=new Date(Date.now()+9*3600*1000); const p=function(n){ return (n<10?"0":"")+n; }; return (d.getUTCMonth()+1)+"월 "+d.getUTCDate()+"일 "+p(d.getUTCHours())+":"+p(d.getUTCMinutes()); }
function tgShortPath(page){ let p=String(page||"/").split("?")[0]; try{ p=decodeURIComponent(p); }catch(e){} return p.length>40?p.slice(0,38)+"…":p; }
function tgRoute(ref,qs,host){
  const AI=[["chatgpt","ChatGPT"],["openai","ChatGPT"],["perplexity","Perplexity"],["gemini","Gemini"],["claude","Claude"],["copilot","Copilot"]];
  const ai=function(v){ v=String(v||"").toLowerCase(); if(!v) return ""; for(const a of AI) if(v.indexOf(a[0])>=0) return a[1]; return ""; };
  let a=""; try{ const p=new URLSearchParams(String(qs||"")); a=ai(p.get("utm_source"))||ai(p.get("ref")); }catch(e){}
  let h="", kw="";
  if(ref){ try{ const u=new URL(ref); h=u.hostname.toLowerCase(); if(!a) a=ai(h); for(const k of ["query","q","keyword","wd","search_query","text"]){ const v=u.searchParams.get(k); if(v){ kw=v.trim().slice(0,40); break; } } }catch(e){ h=""; } }
  if(a) return "AI ("+a+")";
  if(!h) return "직접";
  if(host&&(h===host||h==="www."+host)) return "사이트 안에서 이동";
  const E=[["naver","네이버"],["daum","다음"],["kakao","다음"],["google","구글"],["bing","Bing"],["youtube","유튜브"],["instagram","인스타그램"],["facebook","페이스북"]];
  for(const e of E) if(h.indexOf(e[0])>=0) return e[1]+(kw&&e[0]!=="youtube"&&e[0]!=="instagram"&&e[0]!=="facebook"?' 검색 "'+kw+'"':"");
  return h;
}
function tgDev(ua){ ua=String(ua||""); if(/ipad|tablet|playbook|silk|kindle|android(?!.*mobile)/i.test(ua)) return "태블릿"; if(/mobile|iphone|ipod|android|blackberry|iemobile|opera mini|webos/i.test(ua)) return "모바일"; return "PC"; }
function tgNum(btn,tel){
  const m=String(btn||"").match(/(0\d{1,2}|1\d{3})[-.\s]?\d{3,4}[-.\s]?\d{4}|1\d{3}[-.\s]?\d{4}/);
  const d=(m?m[0]:String(tel||"")).replace(/[^0-9]/g,"");
  if(/^1\d{7}$/.test(d)) return d.slice(0,4)+"-"+d.slice(4);
  if(/^02\d{7,8}$/.test(d)) return "02-"+d.slice(2,d.length-4)+"-"+d.slice(-4);
  if(/^0\d{9,10}$/.test(d)) return d.slice(0,3)+"-"+d.slice(3,d.length-4)+"-"+d.slice(-4);
  return d||"";
}
function tgClickHtml(o){
  const H={tel:"📲 <b>전화 버튼 클릭</b>",sms:"💬 <b>문자 버튼 클릭</b>",contact:"📝 <b>상담 신청 완료</b>"}[o.type]||("📲 <b>"+tgEsc(o.type)+"</b>");
  const IN="    ", E=tgEsc;
  const L=[H,"","🕐 "+tgKst(),"","🏷 <b>"+E(o.site)+"</b>"];
  const t=String(o.title||"").trim(); L.push(IN+"① 페이지: "+E(!t||t.charAt(0)==="/"?tgShortPath(t||o.page):t));
  L.push(IN+"② 경로: "+E(tgRoute(o.ref,o.qs,o.host)));
  L.push(IN+"③ 기기: "+E(tgDev(o.ua)));
  if(o.type!=="contact"){ const n=tgNum(o.btn,o.tel); if(n) L.push(IN+"④ 버튼 번호: "+E(n)); }
  /* 상담 폼 입력값 등 사이트가 원래 싣던 줄: [[이름,값],…] — 값이 빈 줄은 뺀다 */
  const X=(o.extra||[]).filter(function(x){ return x&&String(x[1]==null?"":x[1]).trim(); });
  if(X.length){ L.push("","📝 <b>남긴 내용</b>"); for(const x of X) L.push(IN+E(x[0])+": "+E(x[1])); }
  return L.join("\n");
}
async function tgSendHtml(T,C,html,type){
  for(let i=0;i<3;i++){
    let st=0;
    try{
      const r=await fetch("https://api.telegram.org/bot"+T+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:C,text:html,parse_mode:"HTML",disable_web_page_preview:true})});
      if(r.ok){ let id=""; try{ id=((await r.json()).result||{}).message_id; }catch(e){} console.log("tgNotify ok "+type+" msg="+id); return true; }
      st=r.status;
      if(st===400){ const plain=html.replace(/<[^>]+>/g,"").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&"); const r2=await fetch("https://api.telegram.org/bot"+T+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:C,text:plain,disable_web_page_preview:true})}); console.log("tgNotify html 400 → 글자만 "+(r2.ok?"ok":"실패 "+r2.status)+" "+type); return r2.ok; }
    }catch(e){ st=-1; }
    console.log("tgNotify 실패 "+type+" "+st+" try="+(i+1));
    if(i<2) await new Promise(function(res){ setTimeout(res,400*(i+1)); });
  }
  return false;
}
async function tgNotify(env, type, page, ref, ua, btn,qs) {
  const TG_TOKEN = env && env.TG_TOKEN;
  const TG_CHAT = env && env.TG_CHAT;
  if (!TG_TOKEN || !TG_CHAT) return;
  if (!TG_LABEL[type]) return;
  /* [26] 글 모양만 바꿈 — 기록·봇 거르기는 /api/track 그대로 */
  const html = tgClickHtml({ type: type, site: TG_SITE, title: tgDescribe(page), page: page, ref: ref, qs: qs, host: TG_DOMAIN, ua: ua, btn: btn, tel: PHONE });
  await tgSendHtml(TG_TOKEN, TG_CHAT, html, type);
}

async function handle(request, env, ctx){
  const url=new URL(request.url);
  let path=decodeURIComponent(url.pathname).replace(/\/$/,"")||"/";
  if(path==="/api/track"&&request.method==="POST"){try{const b=await request.json(); const __task=(async()=>{ try{
    /* 같은 방문자가 같은 버튼을 반복해 눌러도 1건만 기록·발송한다 */
    if (await tkDup(env, 'classwawa', b.type, (b.page || '').slice(0, 300), request.headers.get('CF-Connecting-IP') || '')) {
      return new Response(JSON.stringify({ ok: true, dup: 1 }), { headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
    }
const ip=request.headers.get("CF-Connecting-IP")||"";const ua=request.headers.get("User-Agent")||"";const isBot=/bot|crawl|spider|slurp|mediapartners|googlebot|bingbot|yandex|baidu|duckduckbot|facebookexternalhit|semrush|ahrefs|mj12bot|dotbot|petalbot|bytespider|headlesschrome|python-requests|curl|wget|yeti|daumoa|cs\.daum\.net|compatible;\s*daum\/|lighthouse|pagespeed|inspectiontool|googleother|applebot|amazonbot|archiver|scrapy|node-fetch|okhttp|go-http|libwww|httpclient|dataforseo|serpstat|zoominfo|bubing|linkdex/i.test(ua);const ts=new Date().toISOString();if(!isBot&&TG_LABEL[b.type]){const _tg=tgNotify(env, b.type,(b.page||"/").slice(0,300),b.ref||"",ua, String(b.b || "").slice(0, 40), b.q||"");if(ctx&&ctx.waitUntil)ctx.waitUntil(_tg);else await _tg;}if(env&&env.DB&&!(b.type==="view"&&isBot||(b.type==="view"&&skipViewCf(request, request.headers.get("CF-Connecting-IP")||"")))&&(b.type==="tel"||b.type==="sms"||b.type==="contact"||b.type==="view")){await env.DB.prepare('INSERT INTO events (site,type,page,ref,ip,ts,ua,device,source,keyword) VALUES (?,?,?,?,?,?,?,?,?,?)')
            .bind('classwawa', b.type, (b.page||'').slice(0,300), (b.ref||'').slice(0,120), ip, ts, ...tkMeta(request.headers.get('User-Agent')||'', b.ref||'', 'classwawa.com', b.q||"")).run();}}catch(e){ console.log('[track] fail', e&&e.message); } })(); if(ctx&&ctx.waitUntil) ctx.waitUntil(__task); else await __task; }catch(e){}return new Response(JSON.stringify({ok:true}),{headers:{"Content-Type":"application/json","Access-Control-Allow-Origin":"*"}});}
  if(path==="/api/track"&&request.method==="OPTIONS")return new Response(null,{headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type"}});
  if(path==="/") return html(pageHome());
  if(path.indexOf("/img/")===0) return imgProxy(request,ctx,path.slice(5));
  if(path==="/robots.txt") return robots();
  if(path==="/llms.txt"||path==="/llms-full.txt") return llmsTxt();
  if(path.startsWith("/sitemap")||path==="/rss.xml"||path==="/rss"||path==="/feed"||path==="/atom.xml"||path==="/atom") await loadPosts(env);   /* 사이트맵·RSS 는 동기 함수 */
  if(path==="/sitemap.xml") return sitemap();
  if(path==="/atom.xml"||path==="/atom") return new Response(atomFromRss(await (rss()).text(), SITE+"/atom.xml"),{headers:{"content-type":"application/atom+xml; charset=UTF-8","cache-control":"public, max-age=3600"}});
  if(path==="/rss.xml"||path==="/rss"||path==="/feed") return rss();
  if(path===`/${INDEXNOW_KEY}.txt`) return new Response(INDEXNOW_KEY,{headers:{"content-type":"text/plain"}});
  if(path==="/indexnow-ping") return indexnowPing();
  if(path==="/og.svg") return new Response(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1B2A4A"/><stop offset="1" stop-color="#E8633A"/></linearGradient></defs><rect width="1200" height="630" fill="url(#g)"/><rect x="60" y="60" width="1080" height="510" rx="28" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="2"/><text x="600" y="300" text-anchor="middle" font-family="Pretendard,'Apple SD Gothic Neo','Malgun Gothic',sans-serif" font-size="86" font-weight="800" fill="#ffffff">우리동네 와와 학원</text><text x="600" y="378" text-anchor="middle" font-family="Pretendard,'Apple SD Gothic Neo','Malgun Gothic',sans-serif" font-size="34" font-weight="500" fill="rgba(255,255,255,.88)">전국 와와학습코칭 학원 지점 안내</text><text x="600" y="530" text-anchor="middle" font-family="Pretendard,'Apple SD Gothic Neo','Malgun Gothic',sans-serif" font-size="28" font-weight="600" fill="rgba(255,255,255,.72)">classwawa.com</text></svg>`,{headers:{"content-type":"image/svg+xml; charset=UTF-8","cache-control":"public, max-age=86400"}});
  if(path==="/favicon.svg") return faviconSvg();
  if(path==="/favicon.ico") return iconResp(ICON_ICO,"image/x-icon");
  if(path==="/favicon-32.png") return iconResp(ICON_P32,"image/png");
  if(path==="/favicon-48.png") return iconResp(ICON_P48,"image/png");
  if(path==="/apple-touch-icon.png"||path==="/apple-touch-icon-precomposed.png") return iconResp(ICON_P180,"image/png");
  if(path==="/logo.png") return logoPng();
  if(path==="/list") return html(pageList());
  if(path==="/regions") return html(pageRegions());
  /* 정보성 글 — 지역 슬러그 판정보다 앞에 둔다 */
  if(path==="/post"||path.startsWith("/post/")){
    if(path==="/post") return html(pagePostList(await loadPosts(env)));
    const __s=path.slice(6);
    if(__s && __s.indexOf("/")<0){ const __p=await getPost(env,__s); if(__p) return html(pagePost(__p)); }
    return notFound();
  }
  const idx=buildIndex();
  // /region/:sido
  let m=path.match(/^\/region\/([a-z]+)$/);
  if(m){ const sido=slug2sido()[m[1]]; if(sido){ const r=pageRegion(sido); return r?html(r):notFound(); } return notFound(); }
  // /center/:id
  m=path.match(/^\/center\/(\d+)$/);
  if(m){ const c=CENTERS.find(x=>x.id===parseInt(m[1])); return c?html(pageCenter(c)):notFound(); }
  // /:dongslug/:lv-:subj
  m=path.match(/^\/([a-z0-9-]+)\/([a-z]+)-([a-z]+)$/);
  if(m){ const dong=slug2dong()[m[1]]; const lv=EN_LV[m[2]]; const subj=EN_SUBJ[m[3]]; if(dong&&lv&&subj){ const ch=idx.pages[`${dong}|${subj}|${lv}`]; if(ch) return html(pageSubject(dong,subj,lv,ch)); } return notFound(); }
  // /:dongslug
  m=path.match(/^\/([a-z0-9-]+)$/);
  if(m){ const dong=slug2dong()[m[1]]; if(dong){ const ch=idx.byDong[dong]; if(ch) return html(pageDong(dong,ch)); } return notFound(); }
  return notFound();
}

/* ── 스크래퍼 차단 ──────────────────────────────────────────
   라우팅·렌더링 전에 끊는다. 계정에 WAF 쓰기 권한이 없어 워커에서 처리한다.
   185.218.86.11 = TC DATACENTER LIMITED (AMS 경유). 1시간에 2만 요청,
   위장 UA Firefox/47.0, PUT 남발로 504 를 유발했다.
   허용 메서드는 GET/POST/HEAD/OPTIONS 뿐이다. */
const BLOCK_IPS = new Set(["185.218.86.11"]);
const BLOCK_UA_RE = /Firefox\/47\.0\b/i;
const ALLOWED_METHODS = new Set(["GET", "POST", "HEAD", "OPTIONS"]);
function blockScraper(request){
  const nostore = { "cache-control": "no-store" };
  if(!ALLOWED_METHODS.has(request.method))
    return new Response("Method Not Allowed", { status: 405, headers: Object.assign({ "allow": "GET, POST, HEAD, OPTIONS" }, nostore) });
  if(BLOCK_IPS.has(request.headers.get("cf-connecting-ip") || ""))
    return new Response("Forbidden", { status: 403, headers: nostore });
  if(BLOCK_UA_RE.test(request.headers.get("user-agent") || ""))
    return new Response("Forbidden", { status: 403, headers: nostore });
  return null;
}

export default {
  /* 매일 1회 IndexNow 자동 제출 (cron 은 wrangler.toml [triggers]) */
  async scheduled(event, env, ctx){ ctx.waitUntil(indexnowPing()); },
  async fetch(request, env, ctx){
    /* www 는 https 루트 같은 경로·쿼리로 301 (2026-12-06, www DNS 추가 — 작업목록 7-1) */
    { const __u = new URL(request.url); if (__u.hostname === 'www.classwawa.com') return Response.redirect('https://classwawa.com' + __u.pathname + __u.search, 301); }
    const __blk = blockScraper(request); if(__blk) return __blk;
    try{ return await handle(request, env, ctx); }catch(e){ return new Response("Error: "+e.message+"\n"+e.stack,{status:500}); } }
};
