document.addEventListener('DOMContentLoaded', () => {
    const listEl = document.getElementById('live-list');
    const filterEl = document.getElementById('live-filters');
    const countEl = document.getElementById('live-count');
    const updatedEl = document.getElementById('live-updated');
    const sortEl = document.getElementById('live-sorts');
    const searchEl = document.getElementById('live-search');
    const refreshBtn = document.getElementById('live-refresh-btn');

    const ALL = '전체';
    const ETC = '기타';
    // GitHub Raw 를 먼저 사용해 재배포 없이 최신 데이터를 보여주고, 실패하면 배포본을 사용한다.
    const SOURCES = [
        'https://raw.githubusercontent.com/parkparksmith/HelpDeagu/main/Json/HotDeal/HotDeal_Current.Json',
        '../Json/HotDeal/HotDeal_Current.Json'
    ];

    // HotDeal4.0 의 카톡 "##추천" 순위와 같은 기준: 조회수 + 좋아요 × 100
    const LIKE_WEIGHT = 100;
    const score = deal => deal.views + deal.likes * LIKE_WEIGHT;
    // deals 는 이미 최신순이고 sort 는 안정 정렬이므로, 값이 같으면 최신 글이 먼저 나온다.
    const SORTERS = {
        latest: null,
        likes: (a, b) => b.likes - a.likes,
        score: (a, b) => score(b) - score(a)
    };

    let deals = [];
    let selectedSort = 'latest';
    let selectedStore = ALL;

    async function fetchCurrent() {
        let lastError;
        for (const source of SOURCES) {
            try {
                const response = await fetch(`${source}?t=${Date.now()}`, { signal: AbortSignal.timeout(10000) });
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const data = await response.json();
                if (!Array.isArray(data.list)) throw new Error('list 항목이 없습니다.');
                return data;
            } catch (error) {
                lastError = error;
            }
        }
        throw lastError;
    }

    // ShortenUrl > ProfitLink > GetUrl 순서로 첫 번째 유효한 http(s) 링크를 고른다.
    function pickUrl(item) {
        for (const value of [item.ShortenUrl, item.ProfitLink, item.GetUrl]) {
            const url = (value || '').trim().split(/[\r\n]+/)[0].trim();
            if (/^https?:\/\//i.test(url)) return url;
        }
        return null;
    }

    // "[쿠팡] 상품명", "네이버) 상품명" 두 형식에서 쇼핑몰 이름을 분리하고, 표기가 없으면 링크로 쿠팡만 구분한다.
    function parseTitle(rawTitle, url) {
        const title = (rawTitle || '').trim();
        const match = title.match(/^\[([^\]]+)\]\s*(.+)$/) || title.match(/^([가-힣a-zA-Z0-9]+)\)\s*(.+)$/);
        if (match) return { store: match[1].trim(), title: match[2] };
        return { store: /^https?:\/\/link\.coupang\.com\//i.test(url) ? '쿠팡' : ETC, title };
    }

    // 날짜 문자열은 한국 시간이므로 시간대 변환 없이 그대로 표시한다.
    function formatDate(value) {
        const match = (value || '').match(/^\d{4}-(\d{2})-(\d{2})T(\d{2}:\d{2})/);
        return match ? `${match[1]}.${match[2]} ${match[3]}` : '';
    }

    function createElement(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;
        return element;
    }

    function createStat(icon, label, value) {
        const stat = createElement('span', 'stat-item');
        stat.title = label;
        const iconEl = createElement('span', 'material-icons-round', icon);
        iconEl.setAttribute('aria-hidden', 'true');
        stat.append(iconEl, value);
        return stat;
    }

    function createRow(deal) {
        const row = createElement('a', 'live-item');
        row.href = deal.url;
        row.target = '_blank';
        row.rel = 'noopener noreferrer';

        const stats = createElement('div', 'hotdeal-stats');
        stats.append(
            createStat('schedule', '알림 시간', formatDate(deal.sentDate)),
            createStat('visibility', '조회수', deal.views.toLocaleString()),
            createStat('thumb_up', '좋아요', deal.likes.toLocaleString())
        );

        const body = createElement('div', 'live-item-body');
        body.append(createElement('h3', 'live-item-title', deal.title), stats);

        const arrow = createElement('span', 'material-icons-round live-item-arrow', 'chevron_right');
        arrow.setAttribute('aria-hidden', 'true');
        row.append(createElement('span', 'hotdeal-store', deal.store), body, arrow);
        return row;
    }

    function showMessage(className, icon, text) {
        const box = createElement('div', className);
        box.append(createElement('span', 'material-icons-round', icon), createElement('p', '', text));
        listEl.replaceChildren(box);
    }

    function renderFilters() {
        const counts = new Map();
        deals.forEach(deal => counts.set(deal.store, (counts.get(deal.store) || 0) + 1));
        if (!counts.has(selectedStore)) selectedStore = ALL;

        const stores = [...counts].sort((a, b) => b[1] - a[1]);
        filterEl.replaceChildren(...[[ALL, deals.length], ...stores].map(([store, count]) => {
            const button = createElement('button', 'live-filter', `${store} ${count}`);
            button.type = 'button';
            button.dataset.store = store;
            button.setAttribute('aria-pressed', String(store === selectedStore));
            return button;
        }));
    }

    function renderList() {
        // 단어를 띄어 쓰면 모두 포함된 글만 찾는다.
        const words = searchEl.value.toLowerCase().split(/\s+/).filter(Boolean);
        const visible = deals.filter(deal => {
            const text = `${deal.store} ${deal.title}`.toLowerCase();
            return (selectedStore === ALL || deal.store === selectedStore) && words.every(word => text.includes(word));
        });
        if (SORTERS[selectedSort]) visible.sort(SORTERS[selectedSort]);
        countEl.textContent = `핫딜 ${visible.length}건`;
        if (visible.length === 0) {
            showMessage('empty-state', 'sentiment_dissatisfied', deals.length ? '조건에 맞는 핫딜이 없습니다.' : '현재 등록된 핫딜이 없습니다.');
            return;
        }
        listEl.replaceChildren(...visible.map(createRow));
    }

    async function load() {
        refreshBtn.disabled = true;
        if (deals.length === 0) {
            const loading = createElement('div', 'loading-state');
            loading.append(createElement('div', 'spinner'), createElement('p', '', '핫딜 정보를 불러오는 중입니다...'));
            listEl.replaceChildren(loading);
        }

        try {
            const data = await fetchCurrent();
            deals = data.list
                .map(item => {
                    const url = pickUrl(item);
                    return {
                        ...parseTitle(item.Title, url),
                        url,
                        sentDate: item.SentDate || item.WroteDate,
                        views: item.ViewCount || 0,
                        likes: item.LikeCount || 0
                    };
                })
                .filter(deal => deal.url)
                .reverse(); // 파일은 발송한 순서로 쌓이므로 맨 뒤가 가장 최근이다.
            updatedEl.textContent = data.created_date ? `업데이트: ${data.created_date}` : '';
            renderFilters();
            renderList();
        } catch (error) {
            console.error('실시간 핫딜을 불러오지 못했습니다:', error);
            // 이미 보여주던 목록이 있으면 지우지 않고 실패 사실만 알린다.
            if (deals.length > 0) {
                updatedEl.textContent = '새로고침에 실패했습니다. 이전 목록을 표시합니다.';
            } else {
                showMessage('error-state', 'error_outline', '핫딜 정보를 불러오지 못했습니다. 잠시 후 새로고침해 주세요.');
            }
        } finally {
            refreshBtn.disabled = false;
        }
    }

    filterEl.addEventListener('click', event => {
        const button = event.target.closest('.live-filter');
        if (!button) return;
        selectedStore = button.dataset.store;
        filterEl.querySelectorAll('.live-filter').forEach(el => {
            el.setAttribute('aria-pressed', String(el === button));
        });
        renderList();
    });
    sortEl.addEventListener('click', event => {
        const button = event.target.closest('.live-sort');
        if (!button) return;
        selectedSort = button.dataset.sort;
        sortEl.querySelectorAll('.live-sort').forEach(el => {
            el.setAttribute('aria-pressed', String(el === button));
        });
        renderList();
    });
    searchEl.addEventListener('input', renderList);
    refreshBtn.addEventListener('click', load);

    load();
});
