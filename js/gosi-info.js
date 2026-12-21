// 기관 추가 시 functions/api/gosi.js의 설정도 함께 변경합니다.
const DAEGU_LIST_URL = 'https://www.daegu.go.kr/index.do?menu_id=00940170&menu_link=/front/daeguSidoGosi/daeguSidoGosiList.do';

const GOSI_SOURCES = [
    {
        id: 'daegu',
        name: '대구시청 고시공고',
        desc: '부서명 검색 결과 통합 (중복 제거, 날짜순)',
        depts: ['도시', '주택', '건설', '건축', '토지'], // 부서명 부분검색 키워드 (검색별 결과를 병합)
        titles: ['재건축', '재개발'], // 제목 검색 키워드 (부서 검색과 별개로 병합)
        boardUrl: `${DAEGU_LIST_URL}&pageIndex=1`,
    },
    {
        id: 'daegu_build',
        name: '대구시청 도시/주택/건설 소식',
        desc: '도시·주택·건설 분야 소식 게시판 1페이지',
        depts: [], // 검색 필터 없이 전체 목록
        titles: [], // 이 게시판은 제목 검색 제외
        boardUrl: 'https://www.daegu.go.kr/build/index.do?menu_id=00001338',
    },
    {
        id: 'jung',
        name: '중구청 고시공고',
        desc: '담당부서 검색 결과 통합 (중복 제거, 날짜순)',
        depts: ['도시디자인', '주택', '건설'],
        titles: ['재건축', '재개발'],
        // 게시판이 iframe(새올 전자민원)이라 검색 상태 링크는 불가, 게시판 페이지로 이동
        boardUrl: 'https://www.jung.daegu.kr/new/pages/administration/page.html?mc=0159',
    },
    {
        id: 'suseong',
        name: '수성구청 고시공고',
        desc: '담당부서 검색 결과 통합 (중복 제거, 날짜순)',
        depts: ['도시디자인', '건축', '건설'],
        titles: ['재건축', '재개발'],
        boardUrl: 'https://www.suseong.kr/index.do?menu_id=00000064',
    },
    {
        id: 'dalseo',
        name: '달서구청 고시공고',
        desc: '담당부서 검색 결과 통합 (중복 제거, 날짜순)',
        depts: ['도시디자인', '건설', '건축', '토지정보'],
        titles: ['재건축', '재개발'],
        boardUrl: 'https://www.dalseo.daegu.kr/index.do?menu_id=10000104',
    },
    {
        id: 'dong',
        name: '동구청 고시공고',
        desc: '담당부서 검색 결과 통합 (중복 제거, 날짜순)',
        depts: ['도시', '주택', '건설', '토지'],
        titles: ['재건축', '재개발'],
        boardUrl: 'https://dong.daegu.kr/portal/saeol/gosi/list.do?seCode=01&mid=0201020000',
    },
    {
        id: 'seogu',
        name: '서구청 고시공고',
        desc: '담당부서 검색 결과 통합 (중복 제거, 날짜순)',
        depts: ['도시', '건축', '건설'],
        titles: ['재건축', '재개발'],
        boardUrl: 'https://www.dgs.go.kr/portal/saeol/gosi/list.do?seCode=01&endYn=N&mid=0601020100',
    },
    {
        id: 'dalseong',
        name: '달성군청 고시공고',
        desc: '최근 50건 중 담당부서 필터 (사이트 부서검색 미지원)',
        depts: ['건설', '도시', '건축', '토지'],
        titles: ['재건축', '재개발'],
        boardUrl: 'https://www.dalseong.daegu.kr/index.do?menu_id=00000194',
    }
    // TODO: 남구청, 북구청, 군위군청 추가 예정
];

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

// 기관 카드 골격 렌더링 (첫줄: 게시판 바로가기 링크)
function renderSourceCard(source) {
    const card = document.createElement('div');
    card.className = 'gosi-source';
    card.id = `gosi-source-${source.id}`;
    card.innerHTML = `
        <a class="gosi-source-header" href="${escapeHtml(source.boardUrl)}" target="_blank" rel="noopener">
            <div class="icon-box">
                <span class="material-icons-round">campaign</span>
            </div>
            <div class="source-info">
                <h2>${escapeHtml(source.name)}${source.depts.map(d => `<span class="gosi-filter-badge"><span class="material-icons-round" style="font-size:0.8rem;">filter_alt</span>${escapeHtml(d)}</span>`).join('')}${source.titles.map(t => `<span class="gosi-filter-badge"><span class="material-icons-round" style="font-size:0.8rem;">search</span>${escapeHtml(t)}</span>`).join('')}</h2>
                <p class="source-desc">${escapeHtml(source.desc)} · 원문 게시판 열기</p>
            </div>
            <span class="material-icons-round go-icon">open_in_new</span>
        </a>
        <ul class="gosi-list">
            <li class="gosi-empty">불러오는 중...</li>
        </ul>
    `;
    return card;
}

// 고시공고 목록 렌더링
function renderItems(source, items, updatedAt) {
    const list = document.querySelector(`#gosi-source-${source.id} .gosi-list`);
    if (!list) return;

    if (updatedAt) {
        const desc = document.querySelector(`#gosi-source-${source.id} .source-desc`);
        if (desc) {
            desc.textContent = `${source.desc} · ${updatedAt} 조회 · 원문 게시판 열기`;
        }
    }

    if (!items || items.length === 0) {
        list.innerHTML = '<li class="gosi-empty">현재 조회 범위에 일치하는 공고가 없습니다.</li>';
        return;
    }

    // 항목당 한 줄: [공고번호] 제목(말줄임) ... 부서 날짜
    list.innerHTML = items.map(item => `
        <li>
            <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener" title="${escapeHtml(item.title)}">
                <span class="gosi-item-no">${escapeHtml(item.no)}</span>
                <span class="gosi-item-title">${escapeHtml(item.title)}</span>
                <span class="gosi-item-dept">${escapeHtml(item.dept)}</span>
                <span class="gosi-item-date">${escapeHtml(item.date)}</span>
            </a>
        </li>
    `).join('');
}

function showRetry(source, list, message) {
    const notice = document.createElement('li');
    notice.className = 'gosi-error';
    notice.textContent = message + ' ';
    const retry = document.createElement('button');
    retry.textContent = '다시 조회';
    retry.onclick = () => loadSource(source);
    notice.appendChild(retry);
    list.prepend(notice);
}

async function loadSource(source) {
    const params = new URLSearchParams({ source: source.id, dept: source.depts.join(','), title: source.titles.join(','), page: '1' });
    const list = document.querySelector(`#gosi-source-${source.id} .gosi-list`);
    document.querySelector('#gosi-source-' + source.id + ' .source-desc').textContent = source.desc + ' · 원문 게시판 열기';
    list.textContent = '원문 게시판 조회 중…';
    try {
        const res = await fetch('/api/gosi?' + params, { cache: 'no-store', signal: AbortSignal.timeout(25000) });
        if (!res.ok) throw new Error('기관 응답 오류');
        const data = await res.json();
        if (!data.success || !Array.isArray(data.items)) throw new Error('응답 형식 오류');
        const time = new Date(data.updatedAt || Date.now()).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' });
        renderItems(source, data.items, time);
        if (data.failed?.length) {
            if (!data.items.length) list.textContent = '';
            showRetry(source, list, '일부 검색 실패 (' + data.failed.join(', ') + '). 조회된 공고만 표시합니다.');
        }
    } catch {
        list.textContent = '';
        showRetry(source, list, '공고를 불러오지 못했습니다. 위 기관명을 눌러 원문을 확인할 수 있습니다.');
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    const container = document.getElementById('gosi-sources');
    const loading = document.getElementById('loading');

    GOSI_SOURCES.forEach(source => container.appendChild(renderSourceCard(source)));

    await Promise.all(GOSI_SOURCES.map(loadSource));

    loading.classList.add('hidden');
});

// 뒤로 가기로 복원된 화면에서도 이전 목록을 재사용하지 않는다.
window.addEventListener('pageshow', event => {
    if (event.persisted) GOSI_SOURCES.forEach(loadSource);
});
