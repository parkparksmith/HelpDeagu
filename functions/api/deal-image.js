// GET /api/deal-image?date=YYYYMMDD&no=글번호 - 오늘의 핫딜 상품 사진 주소 찾기
// 쇼핑몰 페이지의 og:image 를 읽어 { image, host } 로 돌려준다. 사진이 없으면 image 는 null.
// 아무 주소나 대신 읽어 주는 통로가 되지 않도록, 주소를 직접 받지 않고 핫딜 JSON 에 있는 글만 처리한다.

const RAW_BASE = 'https://raw.githubusercontent.com/parkparksmith/HelpDeagu/main/Json/HotDeal/';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const PAGE_TIMEOUT_MS = 7000;
const MAX_PAGE_BYTES = 800 * 1024;
const FOUND_TTL = 86400; // 사진을 찾은 결과는 하루 보관
const MISSING_TTL = 3600; // 못 찾은 결과는 일시 오류일 수 있어 한 시간만 보관

// 상품 사진이 아니라 쇼핑몰 공용 공유 이미지인 주소
const GENERIC_IMAGE = /localhost|logo|opengraph|og[-_]?im(g|age)|share[-_]?(image|default)|event-share|nplus-store\/og|1200x630/i;

export async function onRequestGet({ request, env, waitUntil }) {
    const url = new URL(request.url);
    const date = url.searchParams.get('date') || '';
    const no = url.searchParams.get('no') || '';
    if (!/^\d{8}$/.test(date) || !/^\d{1,12}$/.test(no)) {
        return json({ error: 'date, no 값이 올바르지 않습니다' }, 400, 0);
    }

    const cache = caches.default;
    const cacheKey = new Request(`${url.origin}/api/deal-image?date=${date}&no=${no}`);
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    const deals = await loadDeals(date, url.origin, env);
    if (!deals) return json({ error: '핫딜 정보를 읽지 못했습니다' }, 502, 0);
    const deal = deals.find((d) => String(d.No) === no);
    if (!deal) return json({ error: '해당 글이 없습니다' }, 404, 0);

    // 제휴 링크를 서버가 열면 클릭 수가 부풀 수 있어 원래 상품 주소(GetUrl)만 읽는다
    const pageUrl = String(deal.GetUrl || '').split(/\s+/).find((u) => /^https?:\/\//i.test(u));
    const result = pageUrl ? await findImage(pageUrl) : { image: null, host: null };

    const response = json(result, 200, result.image ? FOUND_TTL : MISSING_TTL);
    waitUntil(cache.put(cacheKey, response.clone()));
    return response;
}

async function loadDeals(date, origin, env) {
    const name = `HotDeal_${date}.json`;
    const sources = [
        () => fetch(RAW_BASE + name, { cf: { cacheTtl: 300 } }),
        () => env.ASSETS.fetch(new Request(`${origin}/Json/HotDeal/${name}`))
    ];
    for (const load of sources) {
        try {
            const response = await load();
            if (!response.ok) continue;
            const data = JSON.parse((await response.text()).replace(/^\uFEFF/, ''));
            if (Array.isArray(data.list)) return data.list;
        } catch (e) {
            // 다음 경로로 다시 시도
        }
    }
    return null;
}

async function findImage(pageUrl) {
    let host = new URL(pageUrl).hostname;
    try {
        const response = await fetch(pageUrl, {
            headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'ko-KR,ko;q=0.9' },
            signal: AbortSignal.timeout(PAGE_TIMEOUT_MS)
        });
        const finalUrl = response.url || pageUrl;
        host = new URL(finalUrl).hostname; // 짧은 주소는 도착한 쇼핑몰 기준으로 로고를 고른다
        if (!response.ok) return { image: null, host };
        return { image: extractImage(await readText(response), finalUrl), host };
    } catch (e) {
        return { image: null, host };
    }
}

// 큰 페이지를 끝까지 받지 않도록 앞부분만 읽는다
async function readText(response) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    let size = 0;
    while (size < MAX_PAGE_BYTES) {
        const { done, value } = await reader.read();
        if (done) return text;
        size += value.length;
        text += decoder.decode(value, { stream: true });
    }
    await reader.cancel();
    return text;
}

function extractImage(html, baseUrl) {
    for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
        if (!/property\s*=\s*["']og:image["']/i.test(tag)) continue;
        const content = tag.match(/content\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        const value = content && (content[1] || content[2] || '').replace(/&amp;/g, '&').trim();
        if (!value) continue;
        try {
            const image = new URL(value, baseUrl);
            if (!/^https?:$/.test(image.protocol) || GENERIC_IMAGE.test(image.href)) continue;
            image.protocol = 'https:'; // http 이미지는 https 사이트에서 막힌다
            return image.href;
        } catch (e) {
            // 잘못된 주소는 건너뜀
        }
    }
    return null;
}

function json(body, status, maxAge) {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': maxAge ? `public, max-age=${maxAge}` : 'no-store'
        }
    });
}
