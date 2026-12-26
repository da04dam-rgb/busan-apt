/* 국토부 실거래가를 브라우저에서 직접 불러오는 엔진
 * - 국토부(data.go.kr)는 해외 서버 접속을 막아서, 한국에 있는 휴대폰/PC 브라우저가 직접 호출합니다.
 * - 인증키와 받아온 거래는 이 기기의 브라우저(localStorage)에만 저장됩니다.
 */
(() => {
  const GU = {'부산진구': '26230', '동래구': '26260', '남구': '26290', '해운대구': '26350', '금정구': '26410', '연제구': '26470', '수영구': '26500', '강서구': '26440'};
  const AREA = [55, 120];          // 전용면적 ㎡ (24평형 ~ 42평형대)
  const START = '202401';          // 수집 시작 연월
  const REFRESH = 3;               // 매번 다시 받는 최근 개월 수
  const CONC = 2;                  // 동시 요청 수 (너무 많으면 국토부가 초당 한도로 막음)
  const L = gs => gs.map(g => GU[g]);

  // 관심 단지: match = 단지명 키워드 묶음(묶음 안 단어는 모두 포함, 묶음끼리는 하나만 맞으면 됨)
  const TARGETS = [
    {id: 'myeongryun-xi', name: '명륜자이', region: '금정·동래', lawd: L(['동래구']), dong: ['명륜동'], match: [['자이']]},
    {id: 'dongnae-raemian-ipark', name: '동래래미안아이파크', region: '금정·동래', lawd: L(['동래구']), match: [['래미안', '아이파크']]},
    {id: 'myeongryun-tradium', name: '명륜트라디움', region: '금정·동래', lawd: L(['동래구']), match: [['트라디움']]},
    {id: 'jangjeon-raemian', name: '장전래미안', region: '금정·동래', lawd: L(['금정구']), dong: ['장전동'], match: [['래미안']], exclude: ['포레스티지']},
    {id: 'busan-raemian-forestige', name: '온천래미안포레스티지', region: '금정·동래', lawd: L(['동래구', '금정구']), dong: ['온천동', '장전동'], match: [['포레스티지']]},
    {id: 'sajik-lotte-classic', name: '사직롯데캐슬더클래식', region: '금정·동래', lawd: L(['동래구']), match: [['롯데캐슬', '클래식']]},
    {id: 'sajik-asiad-ssangyong', name: '사직아시아드쌍용', region: '금정·동래', lawd: L(['동래구']), dong: ['사직동'], match: [['쌍용', '아시아드']]},
    {id: 'geoje-raycounty', name: '거제레이카운티', region: '연제·부산진', lawd: L(['연제구']), match: [['레이카운티']]},
    {id: 'yangjeong-skview-thesharp-xi', name: '양정SK뷰더샵자이', region: '연제·부산진', lawd: L(['부산진구']), dong: ['양정동'], match: [['자이', '더샵'], ['자이', 'SK'], ['더샵', 'SK']]},
    {id: 'kcc-yangjeong-switzen', name: 'KCC양정스위첸', region: '연제·부산진', lawd: L(['부산진구', '연제구']), match: [['양정', '스위첸'], ['KCC', '스위첸']]},
    {id: 'yeonsan-lotte-goldforet', name: '연산롯데캐슬골드포레', region: '연제·부산진', lawd: L(['연제구']), match: [['골드포레']]},
    {id: 'yangjeong-lotte-frontiel', name: '양정롯데캐슬프론티엘', region: '연제·부산진', lawd: L(['부산진구']), match: [['프론티엘']]},
    {id: 'dil', name: '디아이엘', region: '남구', lawd: L(['남구']), match: [['디아이엘'], ['DIL']]},
    {id: 'daeyeon-hillstate', name: '대연혁신힐스테이트', region: '남구', lawd: L(['남구']), dong: ['대연동'], match: [['힐스테이트']], exclude: ['써밋', '센트럴']},
    {id: 'daeyeon-summit', name: '대연써밋', region: '남구', lawd: L(['남구']), match: [['써밋']]},
    {id: 'daeyeon-skview-hills', name: '대연SK뷰힐스', region: '남구', lawd: L(['남구']), dong: ['대연동'], match: [['SKVIEW', 'HILLS'], ['SK뷰', '힐스']]},
    {id: 'daeyeon-lotte-legend', name: '대연롯데캐슬레전드', region: '남구', lawd: L(['남구']), match: [['롯데캐슬', '레전드']]},
    {id: 'namcheon-thesharp', name: '남천더샵', region: '수영구', lawd: L(['수영구']), dong: ['남천동'], match: [['더샵']]},
    {id: 'namcheon-xi', name: '남천자이', region: '수영구', lawd: L(['수영구']), dong: ['남천동'], match: [['자이']]},
    {id: 'namcheon-kcc-kolon', name: '남천KCC코오롱하늘채', region: '수영구', lawd: L(['수영구']), dong: ['남천동'], match: [['하늘채'], ['코오롱']]},
    {id: 'namcheon-kumho', name: '남천금호어울림', region: '수영구', lawd: L(['수영구']), dong: ['남천동'], match: [['어울림'], ['금호']]},
    {id: 'gwangan-xi', name: '광안자이', region: '수영구', lawd: L(['수영구']), dong: ['광안동'], match: [['자이']]},
    {id: 'gwangan-ssangyong', name: '광안쌍용', region: '수영구', lawd: L(['수영구']), dong: ['광안동'], match: [['쌍용']]},
    {id: 'define-gwangan', name: '드파인광안', region: '수영구', lawd: L(['수영구']), match: [['드파인']]},
    {id: 'centum-vista-dongwon', name: '센텀비스타동원', region: '수영구', lawd: L(['수영구', '해운대구']), match: [['센텀비스타']]},
    {id: 'thesharp-centum-foret', name: '더샵센텀포레', region: '수영구', lawd: L(['수영구', '해운대구']), match: [['센텀포레']]},
    {id: 'haeundae-xi-1', name: '해운대자이1차', region: '해운대구', lawd: L(['해운대구']), match: [['해운대자이']], exclude: ['2차']},
    {id: 'haeundae-xi-2', name: '해운대자이2차', region: '해운대구', lawd: L(['해운대구']), match: [['해운대자이2차']]},
    {id: 'dongbu-olympic', name: '동부올림픽', region: '해운대구', lawd: L(['해운대구']), match: [['동부', '올림픽']]},
    {id: 'centum-leel', name: '센텀르엘', region: '해운대구', lawd: L(['해운대구']), match: [['르엘']]},
    {id: 'venuev', name: '베뉴브', region: '해운대구', lawd: L(['해운대구']), match: [['베뉴브']]},
    {id: 'centum-park', name: '센텀파크', region: '해운대구', lawd: L(['해운대구']), match: [['센텀파크']]},
    {id: 'mj-ailin', name: '명지에일린의뜰', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['에일린']]},
    {id: 'mj-central-1', name: '금강펜테리움센트럴파크1차', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['1차', '센트럴파크']]},
    {id: 'mj-noble-1', name: '대방노블랜드오션뷰1차', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['노블랜드', '1차']]},
    {id: 'mj-verdium-1', name: '호반베르디움1차', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['베르디움', '1차']]},
    {id: 'mj-noble-2', name: '대방노블랜드오션뷰2차', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['노블랜드', '2차']]},
    {id: 'mj-central-2', name: '금강펜테리움센트럴파크2차', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['2차', '센트럴파크']]},
    {id: 'mj-hyupsung', name: '명지협성휴포레', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['협성휴포레']]},
    {id: 'mj-pradium', name: '중흥S-클래스프라디움', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['프라디움']]},
    {id: 'mj-summit-2', name: '호반써밋명지국제(2차)', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['베르디움', '2차'], ['호반', '써밋']]},
    {id: 'mj-western', name: '명지더웨스턴', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['더웨스턴']]},
    {id: 'mj-central-3', name: '금강펜테리움센트럴파크3차', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['센트럴파크3차']]},
    {id: 'mj-eduocean', name: '중흥S-클래스에듀오션', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['에듀오션']]},
    {id: 'mj-ecomyeongji', name: 'e편한세상명지', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['편한세상명지']]},
    {id: 'mj-thehill', name: '더힐시그니처(부영)', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['더힐시그니처']]},
    {id: 'mj-greencore', name: '삼정그린코아더베스트', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['그린코아더베스트']]},
    {id: 'myeongji-sharp-2', name: '더샵명지퍼스트월드2단지', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['퍼스트월드', '2단지']]},
    {id: 'myeongji-sharp-3', name: '더샵명지퍼스트월드3단지', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['퍼스트월드', '3단지']]},
    {id: 'mj-sweet', name: '스위트팰리스', region: '강서·명지', lawd: L(['강서구']), dong: ['명지동'], match: [['스위트팰리스']]},
    {id: 'mj-terrace', name: '중흥S-클래스더테라스', region: '강서·명지', lawd: L(['강서구']), match: [['더테라스']]},
    {id: 'eco-centerpoint', name: 'e편한세상에코델타센터포인트', region: '강서·에코델타', lawd: L(['강서구']), match: [['에코델타센터포인트']]},
    {id: 'eco-xi', name: '강서자이에코델타', region: '강서·에코델타', lawd: L(['강서구']), match: [['자이에코델타']]},
    {id: 'eco-verhill', name: '에코델타더베르힐', region: '강서·에코델타', lawd: L(['강서구']), match: [['더베르힐']]},
    {id: 'eco-dietre-first', name: '디에트르더퍼스트', region: '강서·에코델타', lawd: L(['강서구']), match: [['디에트르더퍼스트']]},
    {id: 'eco-sclass', name: '중흥S-클래스에코델타시티', region: '강서·에코델타', lawd: L(['강서구']), match: [['클래스에코델타시티']]},
    {id: 'eco-atera', name: '에코델타시티아테라', region: '강서·에코델타', lawd: L(['강서구']), match: [['아테라']]},
    {id: 'eco-riverkumkang', name: '금강펜테리움에코리버', region: '강서·에코델타', lawd: L(['강서구']), match: [['에코리버']]},
    {id: 'eco-rivercity', name: '중흥S-클래스리버시티', region: '강서·에코델타', lawd: L(['강서구']), match: [['리버시티']]},
    {id: 'eco-hobansummit', name: '호반써밋스마트시티', region: '강서·에코델타', lawd: L(['강서구']), match: [['호반써밋스마트시티']]},
    {id: 'eco-sujain', name: '에코델타스마트시티수자인', region: '강서·에코델타', lawd: L(['강서구']), match: [['수자인']]},
    {id: 'eco-centerpark', name: '푸르지오센터파크', region: '강서·에코델타', lawd: L(['강서구']), match: [['푸르지오센터파크']]},
    {id: 'eco-prugio-rin', name: '푸르지오린', region: '강서·에코델타', lawd: L(['강서구']), match: [['푸르지오린']]},
    {id: 'eco-granluce', name: '디에트르그랑루체', region: '강서·에코델타', lawd: L(['강서구']), match: [['그랑루체']]},
    {id: 'eco-eduriver', name: '중흥S-클래스에듀리버', region: '강서·에코델타', lawd: L(['강서구']), match: [['에듀리버']]},
    {id: 'eco-elium', name: '대방엘리움', region: '강서·에코델타', lawd: L(['강서구']), match: [['엘리움']]},
    {id: 'eco-trepark', name: '푸르지오트레파크', region: '강서·에코델타', lawd: L(['강서구']), match: [['트레파크']]},
    {id: 'eco-rosebien', name: '엘가로제비앙', region: '강서·에코델타', lawd: L(['강서구']), match: [['로제비앙']]},
  ];

  const EP = {
    T: 'https://apis.data.go.kr/1613000/RTMSDataSvcAptTrade/getRTMSDataSvcAptTrade',
    R: 'https://apis.data.go.kr/1613000/RTMSDataSvcAptRent/getRTMSDataSvcAptRent',
    S: 'https://apis.data.go.kr/1613000/RTMSDataSvcSilvTrade/getRTMSDataSvcSilvTrade',   // 분양권·입주권 전매
  };
  const KINDS = ['T', 'S', 'R'];
  const F = {
    apt: ['aptNm', '아파트'], dong: ['umdNm', '법정동'], area: ['excluUseAr', '전용면적'], floor: ['floor', '층'],
    y: ['dealYear', '년'], m: ['dealMonth', '월'], d: ['dealDay', '일'], price: ['dealAmount', '거래금액'],
    deposit: ['deposit', '보증금액'], rent: ['monthlyRent', '월세금액'], cancel: ['cdealType', '해제여부'],
    own: ['ownershipGbn', '구분'],
  };

  /* ── 저장소 (실패해도 동작) ── */
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
    keys() { try { return Object.keys(localStorage); } catch (e) { return []; } },
  };
  const KEY = 'rtms:key';
  const ck = (k, lawd, ym) => `rtms:${k}:${lawd}:${ym}`;

  /* ── 유틸 ── */
  const norm = s => String(s || '').replace(/[\s()\[\]·.,\-_/]/g, '').toUpperCase();
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const curYM = () => { const d = new Date(); return `${d.getFullYear()}${pad(d.getMonth() + 1)}`; };
  function months(start, end) {
    const out = []; let y = +start.slice(0, 4), m = +start.slice(4);
    while (y * 100 + m <= +end) { out.push(`${y}${pad(m)}`); if (++m > 12) { y++; m = 1; } }
    return out;
  }
  const num = s => { s = String(s || '').replace(/,/g, '').trim(); if (!s) return null; const v = Number(s); return isNaN(v) ? null : v; };
  const tag = (it, key) => { for (const t of F[key]) { const e = it.getElementsByTagName(t)[0]; if (e) return e.textContent.trim(); } return ''; };

  function match(t, lawd, dong, apt) {
    if (!t.lawd.includes(lawd)) return false;
    if (t.dong && !t.dong.includes(dong)) return false;
    const n = norm(apt);
    if ((t.exclude || []).some(x => n.includes(norm(x)))) return false;
    return t.match.some(g => g.every(k => n.includes(norm(k))));
  }
  const targetsFor = (lawd, dong, apt) => TARGETS.filter(t => match(t, lawd, dong, apt)).map(t => t.id);

  class Fatal extends Error {}
  class KeyErr extends Fatal {}
  let limitHits = 0;

  /* ── API 호출 ── */
  async function call(kind, lawd, ym, page, key) {
    const k = key.includes('%') ? key : encodeURIComponent(key);
    const url = `${EP[kind]}?serviceKey=${k}&LAWD_CD=${lawd}&DEAL_YMD=${ym}&pageNo=${page}&numOfRows=1000`;
    let last;
    for (let a = 0; a < 6; a++) {
      try {
        const r = await fetch(url);
        const text = await r.text();
        if (/SERVICE_KEY|SERVICE KEY/.test(text)) throw new KeyErr('인증키가 올바르지 않거나 아직 승인 전입니다. (' + ((text.match(/<returnAuthMsg>([^<]*)/) || [])[1] || r.status) + ')');
        if (/LIMITED_NUMBER_OF_SERVICE_REQUESTS/.test(text)) {   // 초당 한도면 잠깐 쉬었다 재시도
          limitHits++;
          if (limitHits > 40) throw new Fatal('국토부 API 호출 한도에 걸렸습니다. 잠시 뒤(또는 내일) 새로고침을 눌러 주세요.');
          await new Promise(r => setTimeout(r, 1500 * (a + 1)));
          last = new Error('호출 한도'); continue;
        }
        const doc = new DOMParser().parseFromString(text, 'text/xml');
        const code = (doc.getElementsByTagName('resultCode')[0] || {}).textContent || '';
        if (!['00', '000'].includes(code.trim())) {
          const msg = (doc.getElementsByTagName('resultMsg')[0] || doc.getElementsByTagName('returnAuthMsg')[0] || {}).textContent || text.slice(0, 120);
          if (['22', '30', '31', '32'].includes(code.trim())) throw new Fatal(`API 오류 ${code}: ${msg}`);
          throw new Error(`API 오류 ${code}: ${msg}`);
        }
        return {items: [...doc.getElementsByTagName('item')], total: +((doc.getElementsByTagName('totalCount')[0] || {}).textContent || 0)};
      } catch (e) {
        if (e instanceof Fatal) throw e;
        last = e; await new Promise(r => setTimeout(r, 800 * (a + 1)));
      }
    }
    throw last;
  }

  async function fetchMonth(kind, lawd, ym, key) {
    const recs = [], names = new Set();
    for (let page = 1; ; page++) {
      const {items, total} = await call(kind, lawd, ym, page, key);
      for (const it of items) {
        const apt = tag(it, 'apt'), dong = tag(it, 'dong'), area = num(tag(it, 'area'));
        names.add(`${dong} ${apt}`);
        if (area == null || area < AREA[0] || area > AREA[1]) continue;
        if (!targetsFor(lawd, dong, apt).length) continue;
        const y = tag(it, 'y'), m = pad(tag(it, 'm')), d = pad(tag(it, 'd'));
        const r = {k: kind, date: `${y}-${m}-${d}`, apt, dong, area, floor: num(tag(it, 'floor')), cancel: /^o$/i.test(tag(it, 'cancel'))};
        if (kind === 'T') r.price = num(tag(it, 'price'));
        else if (kind === 'S') { r.price = num(tag(it, 'price')); r.own = tag(it, 'own'); }
        else { r.price = num(tag(it, 'deposit')); r.rent = num(tag(it, 'rent')) || 0; }
        recs.push(r);
      }
      if (page * 1000 >= total || !items.length) break;
    }
    return {recs, names: [...names]};
  }

  const rkey = r => [r.k, r.date, r.apt, r.area, r.floor, r.price, r.rent].join('|');

  /* ── 동기화: 최근 3개월은 매번, 나머지는 처음 한 번만 ── */
  async function sync(onProgress) {
    const key = ls.get(KEY);
    if (!key) throw new Fatal('인증키가 없습니다.');
    const lawds = [...new Set(TARGETS.flatMap(t => t.lawd))].sort();
    const cur = curYM(), all = months(START, cur), refresh = new Set(all.slice(-REFRESH));
    const jobs = [];
    for (const kind of KINDS) for (const ym of [...all].reverse()) for (const lawd of lawds) {
      const c = ls.get(ck(kind, lawd, ym));
      if (!c || refresh.has(ym) || c.f < `${ym.slice(0, 4)}-${ym.slice(4)}-31`) jobs.push({kind, lawd, ym, old: c});
    }
    jobs.sort((a, b) => (refresh.has(b.ym) - refresh.has(a.ym)));
    let done = 0, failed = 0, fatal = null, added = 0, sFail = false;
    limitHits = 0;
    onProgress && onProgress(0, jobs.length);
    const t0 = today();
    async function worker() {
      while (jobs.length && !fatal) {
        const j = jobs.shift();
        try {
          const {recs, names} = await fetchMonth(j.kind, j.lawd, j.ym, key);
          const prev = new Map((j.old ? j.old.items : []).map(r => [rkey(r), r.seen]));
          for (const r of recs) {
            const k = rkey(r);
            r.seen = prev.has(k) ? prev.get(k) : (j.old ? t0 : null);
            if (j.old && !prev.has(k)) added++;
          }
          if (!ls.set(ck(j.kind, j.lawd, j.ym), {f: t0, items: recs, names})) failed++;
        } catch (e) {
          if (e instanceof KeyErr && j.kind === 'S') {   // 분양권 API만 미신청 → 나머지는 계속
            sFail = true;
            for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i].kind === 'S') jobs.splice(i, 1);
          } else if (e instanceof Fatal) fatal = e; else failed++;
        }
        done++;
        onProgress && onProgress(done, done + jobs.length);
      }
    }
    await Promise.all(Array.from({length: CONC}, worker));
    if (fatal) throw fatal;
    ls.set('rtms:synced', new Date().toISOString());
    if (sFail) ls.set('rtms:sErr', t0); else ls.del('rtms:sErr');
    return {failed, added};
  }

  /* ── 화면용 데이터 만들기 ── */
  function build() {
    const per = Object.fromEntries(TARGETS.map(t => [t.id, []]));
    const matched = Object.fromEntries(TARGETS.map(t => [t.id, new Set()]));
    const namesByGu = {}, inv = Object.fromEntries(Object.entries(GU).map(([g, c]) => [c, g]));
    const cov = {T: [], R: [], S: []};
    for (const k of ls.keys()) {
      const m = k.match(/^rtms:([TRS]):(\d{5}):(\d{6})$/);
      if (!m) continue;
      const [, kind, lawd, ym] = m, c = ls.get(k);
      if (!c) continue;
      cov[kind].push(ym);
      const g = (namesByGu[inv[lawd] || lawd] = namesByGu[inv[lawd] || lawd] || new Set());
      (c.names || []).forEach(n => g.add(n));
      for (const r of c.items) {
        if (r.cancel || (kind === 'R' && r.rent)) continue;    // 해제·월세 제외
        for (const id of targetsFor(lawd, r.dong, r.apt)) { per[id].push(r); matched[id].add(`${r.dong} ${r.apt}`); }
      }
    }
    const cutoff = (() => { const d = new Date(Date.now() - 14 * 864e5); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; })();
    const synced = ls.get('rtms:synced');
    const idx = {
      updated: synced ? new Date(synced).toLocaleString('ko-KR', {month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit'}) : '아직 없음',
      coverage: {T: cov.T.length ? [cov.T.sort()[0], cov.T[cov.T.length - 1]] : null, R: cov.R.length ? [cov.R.sort()[0], cov.R[cov.R.length - 1]] : null},
      sErr: !!ls.get('rtms:sErr'),
      area: AREA, targets: [], new: [], namesByGu: Object.fromEntries(Object.entries(namesByGu).map(([g, s]) => [g, [...s].sort()])),
    };
    const apts = {};
    for (const t of TARGETS) {
      const rows = per[t.id].sort((a, b) => (a.date + a.k).localeCompare(b.date + b.k));
      apts[t.id] = {id: t.id, name: t.name, trades: rows.map(r => [r.k, r.date, r.area, r.floor, r.price, r.seen, r.dong, r.apt])};
      const lastT = [...rows].reverse().find(r => r.k === 'T' || r.k === 'S'), lastR = [...rows].reverse().find(r => r.k === 'R');
      idx.targets.push({
        id: t.id, name: t.name, region: t.region,
        nT: rows.filter(r => r.k === 'T').length, nS: rows.filter(r => r.k === 'S').length, nR: rows.filter(r => r.k === 'R').length,
        lastT: lastT ? [lastT.date, lastT.area, lastT.price, lastT.k] : null, lastR: lastR ? [lastR.date, lastR.area, lastR.price] : null,
        matched: [...matched[t.id]].sort(),
      });
      for (const r of rows) if (r.seen && r.seen >= cutoff) idx.new.push([t.id, t.name, r.k, r.date, r.area, r.floor, r.price, r.seen]);
    }
    idx.new.sort((a, b) => (b[7] + b[3]).localeCompare(a[7] + a[3]));
    return {idx, apts};
  }

  function clearCache() { ls.keys().filter(k => /^rtms:[TRS]:|^rtms:synced$|^rtms:sErr$/.test(k)).forEach(ls.del); }

  window.LIVE = {
    TARGETS, sync, build, clearCache, Fatal,
    hasKey: () => !!ls.get(KEY),
    setKey: k => ls.set(KEY, k.replace(/\s+/g, '')),
    clearKey: () => ls.del(KEY),
    lastSync: () => ls.get('rtms:synced'),
  };
})();
