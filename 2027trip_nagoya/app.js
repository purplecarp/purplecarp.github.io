(() => {
  'use strict';

  const days = [
    {
      date: "01.26（二）", title: "抵達名古屋",
      intro: "先到飯店放行李，再到榮吃壽司、拍夜景。",
      timeline: [
        ["11:00","桃園機場第一航廈集合","f2-p0","台灣時間・暫定"],
        ["14:55","JX838 桃園起飛","f2-p0","台灣時間・航班"],
        ["18:30","抵達中部國際機場","f2-p1","日本時間・航班"],
        ["19:30","入境、取行李後搭接駁車",null,"日本時間・預估"],
        ["20:20","名古屋京阪飯店放行李","f2-p4"],
        ["20:50","晚餐｜德兵衛迴轉壽司","f2-p3"],
        ["21:35","Oasis 21 地面夜景","f2-p2"]
      ],
      photos: ["oasis-21"]
    },
    {
      date: "01.27（三）", title: "熱田神宮與大須",
      intro: "早上逛神宮，午餐後走大須商店街。",
      timeline: [
        ["08:00","飯店早餐"],
        ["09:15","熱田神宮","f3-p0"],
        ["11:30","午餐｜寶壽司","f3-p1"],
        ["13:00","大須觀音","f3-p2"],
        ["13:30","大須商店街、糰子與大福","f3-p3"],
        ["18:00","晚餐｜うなぎのうな泰 錦店","f3-p9"]
      ],
      photos: ["atsuta", "osu-kannon", "osu-shopping"]
    },
    {
      date: "01.28（四）", title: "市場與名古屋城",
      intro: "早上逛市場與四間道，下午留給本丸御殿。",
      timeline: [
        ["08:45","柳橋中央市場","f4-p0"],
        ["10:00","四間道散步","f4-p2"],
        ["11:30","午餐｜柳橋きたろう生魚片","f4-p1"],
        ["13:15","名古屋城本丸御殿","f4-p4"],
        ["15:00","二之丸茶亭","f4-p5"],
        ["18:00","晚餐｜玄品河豚料理","f4-p6"]
      ],
      photos: ["yanagibashi", "shikemichi", "nagoya-castle", "ninomaru"]
    },
    {
      date: "01.29（五）", title: "白川鄉與飛驒高山",
      intro: "包車進白川鄉，傍晚入住高山。",
      timeline: [
        ["08:30","名古屋京阪飯店包車出發","f2-p4","原行程"],
        ["10:20","蛭野高原休息站","f5-p0"],
        ["11:10","白川鄉合掌村","f5-p1"],
        ["11:45","午餐｜鄉土料理 いろり","f5-p2"],
        ["13:00","和田家","f5-p3"],
        ["14:00","荻町城跡展望台","f5-p5"],
        ["15:05","白川鄉三小屋","f5-p6"],
        ["16:00","離開白川鄉，前往高山",null,"原行程"],
        ["17:15","東急 STAY 飛驒高山 結之湯入住","f5-p10"],
        ["18:30","晚餐｜丸明飛驒高山店","f5-p9"]
      ],
      photos: ["hirugano", "shirakawa-go", "wada-house", "ogimachi", "three-houses"]
    },
    {
      date: "01.30（六）", title: "高山朝市與老街",
      intro: "從宮川朝市走到三町老街，沿路吃飛驒牛、逛酒造。",
      timeline: [
        ["08:45","宮川朝市","f6-p0"],
        ["10:00","高山陣屋","f6-p1"],
        ["11:30","午餐｜飛驒牛壽司 こって牛","f6-p2"],
        ["12:30","飛驒老街","f6-p4"],
        ["13:30","舩坂酒造店","f6-p5"],
        ["15:00","老屋咖啡 青","f6-p7"],
        ["18:00","晚餐｜居酒屋まる一","f6-p6"]
      ],
      photos: ["miyagawa", "takayama-jinya", "takayama", "funasaka"]
    },
    {
      date: "01.31（日）", title: "犬山城下町",
      intro: "從高山南下犬山。飛驒大鐘乳石洞待確認。",
      timeline: [
        ["10:00","高山飯店包車出發","f5-p10","原行程"],
        ["13:00","午餐｜犬山城下町","f7-p6"],
        ["13:50","三光稻荷神社","f7-p2"],
        ["14:20","犬山城","f7-p3"],
        ["15:40","山田五平餅店","f7-p4"],
        ["16:00","昭和橫丁","f7-p6"],
        ["17:00","犬山出發，返回名古屋",null,"原行程"],
        ["18:30","晚餐｜矢場丼","f7-p8"]
      ],
      photos: ["inuyama-town", "sanko-inari", "inuyama-castle", "showa-yokocho", "hida-cave"]
    },
    {
      date: "02.01（一）", title: "榮商圈採買與返程",
      intro: "退房後在榮採買、吃文字燒，再回飯店集合。",
      timeline: [
        ["09:30","飯店退房、寄放行李","f2-p4"],
        ["10:15","榮商圈採買","f8-p0"],
        ["12:00","午餐｜月島もんじゃくうや","f8-p1"],
        ["14:50","名古屋京阪飯店集合","f2-p4","日本時間・原行程"],
        ["15:00","搭接駁車前往中部機場","f8-p2","日本時間・原行程"],
        ["16:15","預計抵達機場，辦理登機","f8-p2","日本時間・預估"],
        ["19:40","JX839 中部機場起飛","f8-p2","日本時間・航班"],
        ["22:15","抵達桃園國際機場","f8-p3","台灣時間・航班"]
      ],
      photos: ["sakae"]
    }
  ];

  const photos = {
    "oasis-21": {
      file: "oasis-21", title: "Oasis 21", place: "f2-p2",
      alt: "夜色中的 Oasis 21 玻璃屋頂與電視塔",
      intro: "從地面拍玻璃屋頂的燈光。旅行期間屋頂維修，夜間點燈照常。",
      author: "Arsine~jawiki", license: "PD",
      source: "https://commons.wikimedia.org/wiki/File:Oasis21_yakei_01.jpg",
      official: "https://www.sakaepark.co.jp/news/news-8135/"
    },
    "atsuta": {
      file: "atsuta", title: "熱田神宮", place: "f3-p0",
      alt: "熱田神宮拜殿與石板參道",
      intro: "沿林蔭參道走到拜殿，看看屋頂的千木、鰹木。",
      author: "Tomio344456", license: "BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:Atsuta-jingu_Shrine_Haiden%2C_Jingu_Atsuta_Ward_Nagoya_2023.jpg"
    },
    "nagoya-castle": {
      file: "nagoya-castle", title: "名古屋城本丸御殿", place: "f4-p4",
      alt: "本丸御殿的瓦屋頂與後方天守",
      intro: "本丸御殿可欣賞復原的障壁畫、木雕與彩繪。",
      author: "名古屋太郎", license: "BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:180330_Nagoya_Cstl_Honmaru_Goten.jpg",
      official: "https://www.nagoyajo.city.nagoya.jp/en/information/"
    },
    "shirakawa-go": {
      file: "shirakawa-go", title: "白川鄉合掌村", place: "f5-p1",
      alt: "荻町城跡展望台俯瞰積雪的合掌村",
      intro: "從展望台俯瞰陡斜茅草屋頂和山谷聚落。遇積雪時依當天接駁狀況調整。",
      author: "Ippukucho", license: "BY 3.0",
      source: "https://commons.wikimedia.org/wiki/File:ShirakawagoSnow.JPG",
      official: "https://shirakawa-go.gr.jp/download/"
    },
    "takayama": {
      file: "takayama", title: "飛驒高山老街", place: "f6-p4",
      alt: "高山市三町老街兩側的木造町家",
      intro: "三町通的木造町家沿街排列，酒造、味噌店和飛驒牛小吃集中在這一帶。",
      author: "Maarten Heerlien", license: "BY 2.0",
      source: "https://commons.wikimedia.org/wiki/File:One_of_the_three_main_streets_in_Sanmachi-Suji_(6156038234).jpg"
    },
    "inuyama-castle": {
      file: "inuyama-castle", title: "犬山城", place: "f7-p3",
      alt: "木曾川畔的犬山城與春季櫻花",
      intro: "木造天守坐落在木曾川畔。旅行期間天守四樓部分區域因修繕限制入場。",
      author: "Bariston", license: "BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:Inuyama_castle.jpg",
      official: "https://inuyama-castle.jp/news/detail/256/"
    },
    "osu-kannon": {
      file: "osu-kannon", title: "大須觀音", place: "f3-p2",
      alt: "大須觀音的紅色本堂",
      intro: "從本堂前的廣場進入大須商店街。",
      author: "Alan & Flora Botting", license: "BY-SA 2.0",
      source: "https://commons.wikimedia.org/wiki/File:Japan-_Nagoya-_Osu_Kannon_Temple_1.jpg"
    },
    "osu-shopping": {
      file: "osu-shopping", title: "大須商店街", place: "f3-p3",
      alt: "大須觀音通有屋頂的商店街",
      intro: "觀音通的拱廊連接小吃店、古著店和雜貨店。",
      author: "Asturio Cantabrio", license: "BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:Osu_Kannon_Street_2021-07_ac_(3).jpg"
    },
    "yanagibashi": {
      file: "yanagibashi", title: "柳橋中央市場", place: "f4-p0",
      alt: "柳橋中央市場的入口",
      intro: "走進名古屋站旁的市場，沿攤位看當日海鮮。",
      author: "円周率３パーセント", license: "BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:Yanagibashi_Central_Market_20191026-06.jpg"
    },
    "shikemichi": {
      file: "shikemichi", title: "四間道", place: "f4-p2",
      alt: "四間道沿街的傳統建築",
      intro: "留意石垣上的土藏、木造町家和屋頂小祠。",
      author: "663highland", license: "BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:230429_Shikemichi_Nagoya_Japan01s3.jpg"
    },
    "ninomaru": {
      file: "ninomaru", title: "二之丸茶亭", place: "f4-p5",
      alt: "名古屋城二之丸茶亭的外觀",
      intro: "逛完本丸御殿後，可到二之丸庭園附近喝茶休息。",
      author: "Gryffindor", license: "PD",
      source: "https://commons.wikimedia.org/wiki/File:Nagoya_Castle_2009_52.jpg"
    },
    "hirugano": {
      file: "hirugano", title: "蛭野高原休息站", place: "f5-p0",
      alt: "蛭野高原休息站的建築與上行線廣場",
      intro: "往白川鄉途中停靠上行休息站，稍作休息。",
      author: "V.E.learn", license: "BY-SA 3.0",
      source: "https://commons.wikimedia.org/wiki/File:Hiruganokougen-SA.nobori.01.JPG"
    },
    "wada-house": {
      file: "wada-house", title: "和田家", place: "f5-p3",
      alt: "白川鄉和田家的大型茅草屋頂",
      intro: "近看合掌造的厚茅草屋頂，入內可看傳統住家的構造。",
      author: "Bernard Gagnon", license: "BY-SA 3.0",
      source: "https://commons.wikimedia.org/wiki/File:Wada_House-02.jpg"
    },
    "ogimachi": {
      file: "ogimachi", title: "荻町城跡展望台", place: "f5-p5",
      alt: "透過樹木俯望荻町的屋舍與農田",
      intro: "在高處看聚落、農田與山谷的相對位置。",
      author: "DimiTalen", license: "CC0",
      source: "https://commons.wikimedia.org/wiki/File:Tree-lined_view_of_Ogimachi%2C_Shirakawa%2C_from_the_Ogimachi_Castle_observation_point.jpg"
    },
    "three-houses": {
      file: "three-houses", title: "白川鄉三小屋", place: "f5-p6",
      alt: "三棟並排、覆著積雪的合掌造民家",
      intro: "沿農田旁步道取景，三棟合掌屋的屋頂會一起入鏡。",
      author: "はま／BlueWind", license: "BlueWind",
      source: "https://blue-wind.net/photoimage/436"
    },
    "miyagawa": {
      file: "miyagawa", title: "宮川朝市", place: "f6-p0",
      alt: "宮川朝市的戶外攤位",
      intro: "沿宮川河岸逛攤，找醃菜、水果和在地小物。",
      author: "bryan...", license: "BY-SA 2.0",
      source: "https://commons.wikimedia.org/wiki/File:Hida-Takayama_Miyagawa_Morning_Market_(15668520238).jpg"
    },
    "takayama-jinya": {
      file: "takayama-jinya", title: "高山陣屋", place: "f6-p1",
      alt: "積雪中的高山陣屋表門",
      intro: "從表門走進昔日官署，看辦公空間和庭園。",
      author: "そらみみ", license: "BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:Gate_of_Takayama_Jinya_House_in_a_snowy_day.JPG"
    },
    "funasaka": {
      file: "funasaka", title: "舩坂酒造店", place: "f6-p5",
      alt: "舩坂酒造店門口擺放的酒瓶與招牌",
      intro: "留意老街酒造店門前吊掛的杉玉。",
      author: "Kat Clay", license: "BY 2.0",
      source: "https://commons.wikimedia.org/wiki/File:Sake_shop_-Takayama.jpg"
    },
    "inuyama-town": {
      file: "inuyama-town", title: "犬山城下町", place: "犬山城下町 愛知県",
      alt: "犬山城下町的街道與兩旁店家",
      intro: "沿犬山城南側老街散步，在町家和小吃店之間穿梭。",
      author: "Bariston", license: "BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:Inuyamajokamachi.JPG"
    },
    "sanko-inari": {
      file: "sanko-inari", title: "三光稻荷神社", place: "f7-p2",
      alt: "三光稻荷神社成排的紅色鳥居",
      intro: "紅色鳥居沿石階排列，參拜後可步行前往犬山城。",
      author: "そらみみ", license: "BY-SA 3.0",
      source: "https://commons.wikimedia.org/wiki/File:Toriis_of_Sanko_Inari_Shrine%2C_Inuyama.jpg"
    },
    "showa-yokocho": {
      file: "showa-yokocho", title: "昭和橫丁", place: "f7-p6",
      alt: "昭和橫丁內的老式公用電話",
      intro: "這裡聚集小吃攤，也擺設老公用電話等昭和物件。",
      author: "KKPCW", license: "BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:Old_type_pay_phone_at_Showa_Yokocho_-_1.jpg"
    },
    "hida-cave": {
      file: "hida-cave", title: "飛驒大鐘乳石洞（待確認）", place: "f7-p0",
      alt: "飛驒大鐘乳石洞遊客設施的外觀",
      intro: "若確定加排，可沿洞內步道欣賞鐘乳石。",
      author: "ブルーノ・プラス", license: "BY 4.0",
      source: "https://commons.wikimedia.org/wiki/File:Hida_Great_Limestone_Cave.jpg"
    },
    "sakae": {
      file: "sakae", title: "榮商圈", place: "f8-p0",
      alt: "榮交叉口與名古屋榮三越",
      intro: "以榮交叉口為起點，步行逛百貨與地下街。",
      author: "Tomio344456", license: "BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:View_of_Nagoya-Sakae_Mitsukoshi_and_Sakae_Intersection%2C_Nishiki_Naka_Ward_Nagoya_2022.jpg"
    }
  };

  const mealPlaceIds = {
    'f2-p3': '0x600370d6d0d6d3e3:0x7cfa9f81b91b033f',
    'f3-p1': '0x6003773314bde5b5:0xc712654e2d8617f4',
    'f3-p9': '0x600371d3f205f1db:0x7d0a6cdf25908262',
    'f4-p1': '0x600376deaaf9b03b:0xb2fd02ace3380aab',
    'f4-p6': '0x6003772aa27bffff:0xa41b9d4041f152bd',
    'f5-p2': '0x5ff871bedf5cfd45:0x49041b04b7d068d5',
    'f5-p9': '0x6002bad7c4100001:0xeb8ec1f60315c370',
    'f6-p2': '0x6002bada3ed8331b:0xec7a2535306cd9b8',
    'f6-p6': '0x6002bbc64eedbd1f:0x7faec231defb6a3c',
    'f7-p6': '0x60030e8bd69c0001:0xba046df57866ae96',
    'f7-p8': '0x600370d39c292a63:0x724d696b594c79f2',
    'f8-p1': '0x600371af61a6bc8d:0xda38ce18059f1ec8'
  };

  const places = new Map(window.TRIP_DATA.folders.flatMap(folder =>
    folder.places.map(place => [place.id, place])
  ));
  const tabs = document.querySelector('#day-tabs');
  const panels = document.querySelector('#day-panels');
  const showAll = document.querySelector('#show-all');

  function mapUrl(place, fallback) {
    const query = place ? `${place.lat},${place.lng}` : fallback;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }

  function timelineMarkup([time, title, id, status]) {
    const place = places.get(id);
    const label = place
      ? `<a href="${mapUrl(place)}" target="_blank" rel="noopener noreferrer">${title} <span aria-hidden="true">↗</span></a>`
      : title;
    const mealPlaceId = /^(午餐|晚餐)｜/.test(title) ? mealPlaceIds[id] : undefined;
    const mealPhotos = mealPlaceId
      ? `<a class="meal-photos" href="https://www.google.com/maps/place//data=!4m3!3m2!1s${mealPlaceId}!10e5" target="_blank" rel="noopener noreferrer" aria-label="${title}的 Google 地圖照片">看 Google 地圖照片 ↗</a>`
      : '';
    return `<li><time datetime="${time}">${time}</time><div>${label}${status ? `<small>${status}</small>` : ''}${mealPhotos}</div></li>`;
  }

  function photoMarkup(photo) {
    const mapsUrl = mapUrl(places.get(photo.place), photo.place);
    const licensing = {
      PD: ['公有領域'],
      CC0: ['CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/'],
      BlueWind: ['使用條款', 'https://blue-wind.net/content/%E3%81%94%E5%88%A9%E7%94%A8%E3%81%AB%E3%81%A4%E3%81%84%E3%81%A6']
    };
    const [licenseText, licenseUrl] = licensing[photo.license]
      ?? [`CC ${photo.license}`, `https://creativecommons.org/licenses/${photo.license.replace(' ', '/').toLowerCase()}/`];
    const license = licenseUrl
      ? `<a href="${licenseUrl}" target="_blank" rel="noopener noreferrer">${licenseText}</a>`
      : licenseText;
    const credit = photo.license === 'BlueWind' ? photo.author : `${photo.author}／Wikimedia Commons`;
    const resized = photo.file === 'oasis-21' ? '' : ' · 已縮圖';

    return `<figure class="sight-photo">
      <img src="photos/${photo.file}.jpg" alt="${photo.alt}" loading="lazy" decoding="async">
      <figcaption>
        <strong>${photo.title}</strong>
        <p>${photo.intro}${photo.official ? ` <a href="${photo.official}" target="_blank" rel="noopener noreferrer">官方資訊 ↗</a>` : ''}</p>
        <a class="photo-map" href="${mapsUrl}" target="_blank" rel="noopener noreferrer" aria-label="在 Google 地圖查看更多${photo.title}照片">Google 地圖照片 ↗</a>
        <small><a href="${photo.source}" target="_blank" rel="noopener noreferrer">${credit}</a> · ${license}${resized}</small>
      </figcaption>
    </figure>`;
  }

  function galleryMarkup(day, index) {
    return `<section class="sight-gallery" aria-label="${day.date}景點照片">
      <div class="gallery-track" id="gallery-${index}">
        ${day.photos.map(file => photoMarkup(photos[file])).join('')}
      </div>
    </section>`;
  }

  function setupGallery(gallery) {
    const track = gallery.querySelector('.gallery-track');
    const slides = [...track.querySelectorAll('.sight-photo')];
    if (slides.length < 2) return;

    track.tabIndex = 0;
    track.setAttribute('aria-label', '照片，可左右滑動或使用方向鍵');
    gallery.insertAdjacentHTML('beforeend', `<div class="gallery-controls">
      <button type="button" class="gallery-prev" aria-controls="${track.id}" aria-label="上一張照片">← 上一張</button>
      <span class="gallery-count" role="status"></span>
      <button type="button" class="gallery-next" aria-controls="${track.id}" aria-label="下一張照片">下一張 →</button>
    </div>`);
    const previous = gallery.querySelector('.gallery-prev');
    const next = gallery.querySelector('.gallery-next');
    const count = gallery.querySelector('.gallery-count');
    let current = 0;

    function update(index) {
      current = index;
      previous.setAttribute('aria-disabled', String(index === 0));
      next.setAttribute('aria-disabled', String(index === slides.length - 1));
      count.textContent = `${index + 1} / ${slides.length}`;
      slides.forEach((slide, slideIndex) => {
        slide.querySelectorAll('a').forEach(link => {
          link.tabIndex = slideIndex === index ? 0 : -1;
        });
      });
    }

    function move(step) {
      const index = Math.max(0, Math.min(slides.length - 1, current + step));
      if (index === current) return;
      track.scrollLeft = index * track.clientWidth;
      update(index);
    }

    previous.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    track.addEventListener('scroll', () => {
      if (!track.clientWidth) return;
      const index = Math.round(track.scrollLeft / track.clientWidth);
      if (index !== current) update(index);
    }, {passive: true});
    track.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    });
    update(0);
  }

  tabs.innerHTML = days.map((day, index) => `
    <button class="day-tab" id="tab-${index}" type="button" role="tab" aria-controls="day-${index}"
      aria-selected="${index === 0}" tabindex="${index === 0 ? 0 : -1}" data-day="${index}">
      <span><small>${day.date}</small><strong>${day.title}</strong></span>
    </button>`).join('');

  panels.innerHTML = days.map((day, index) => `
    <article class="day-panel" id="day-${index}" role="tabpanel" aria-labelledby="tab-${index}"${index ? ' hidden' : ''}>
      <header class="day-cover">
        <small>${day.date}</small>
        <h3>${day.title}</h3>
        <p>${day.intro}</p>
      </header>
      <div class="day-details has-photo">
        <ol class="day-timeline" aria-label="行程時間軸">${day.timeline.map(timelineMarkup).join('')}</ol>
        ${galleryMarkup(day, index)}
      </div>
    </article>`).join('');

  document.querySelectorAll('.sight-gallery').forEach(setupGallery);

  const dayTabs = [...tabs.querySelectorAll('.day-tab')];
  const dayPanels = [...panels.querySelectorAll('.day-panel')];
  let currentDay = 0;
  let expanded = false;

  function updateDays() {
    dayTabs.forEach((tab, index) => {
      tab.setAttribute('aria-selected', String(index === currentDay));
      tab.tabIndex = index === currentDay ? 0 : -1;
    });
    dayPanels.forEach((panel, index) => {
      panel.hidden = !expanded && index !== currentDay;
    });
  }

  function selectDay(index) {
    currentDay = index;
    updateDays();
    if (expanded) dayPanels[index].scrollIntoView({block: 'start'});
  }

  dayTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectDay(index));
    tab.addEventListener('keydown', event => {
      let next;
      switch (event.key) {
        case 'ArrowRight':
        case 'ArrowDown':
          next = (index + 1) % days.length;
          break;
        case 'ArrowLeft':
        case 'ArrowUp':
          next = (index + days.length - 1) % days.length;
          break;
        case 'Home':
          next = 0;
          break;
        case 'End':
          next = days.length - 1;
          break;
        default:
          return;
      }
      event.preventDefault();
      dayTabs[next].focus();
      selectDay(next);
    });
  });

  showAll.addEventListener('click', () => {
    expanded = !expanded;
    showAll.setAttribute('aria-pressed', String(expanded));
    showAll.textContent = expanded ? '收合行程 ↑' : '展開七天 ↓';
    updateDays();
  });

  window.addEventListener('beforeprint', () => {
    document.querySelectorAll('.sight-photo img').forEach(image => { image.loading = 'eager'; });
  });
  document.querySelector('#print').addEventListener('click', async () => {
    const photos = [...document.querySelectorAll('.sight-photo img')];
    photos.forEach(image => { image.loading = 'eager'; });
    await Promise.allSettled(photos.map(image => image.decode()));
    window.print();
  });
})();
