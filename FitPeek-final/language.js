"use strict";

const fitPeekMessages = {
  reviewSource:["상품 페이지에서 확인","View product page"],
  outfitViews:["착용 비교","Outfit comparison"],
  bareAvatar:["내 체형","My avatar"],
  dressedAvatar:["착용 모습","With garment"],
  waistOpenPreview:["허리 여유가 부족해 앞여밈을 연 상태로 보여줘요.","The waistband is shown open because there is insufficient room to close it."],
  tightHips:["엉덩이 여유가 부족해 움직일 때 당길 수 있어요.","The seat may pull when you move."],
  shopLabel:["쇼핑몰 체험","Shop demo"],
  shopDemoLabel:["쇼핑몰 연동 데모","Storefront demo"],
  shopFit:["내 핏 보기","Try it on"],
  shopFitHint:["저장한 체형으로 입어 봅니다. 처음이면 기본 아바타가 열려요.","Try it on with your saved profile. First-time visitors start with a default avatar."],
  shopOriginal:["공식 상품 페이지","Official product page"],
  shopMore:["다른 상품 입어보기","Try other pieces"],
  shopFabric:["원단 확대","Fabric close-up"],
  shopCoat:["퍼 미드 코트","Fur mid coat"],
  shopCardigan:["리아 가디건","Rhea cardigan"],
  shopLoafer:["페니 스트랩 로퍼","Penny strap loafers"],
  shopBag:["링클 숄더백","Wrinkle shoulder bag"],
  shopCoatDescription:["블랙 퍼 미드 코트. 앞을 잠갔을 때와 열었을 때 내 체형에서 달라지는 실루엣을 확인해 보세요.","A black fur mid coat. Compare the silhouette on your avatar with the front fastened and open."],
  shopTopDescription:["오프숄더 니트 가디건. 내 체형에서 넥라인과 소매가 떨어지는 위치를 살펴보세요.","An off-the-shoulder knit cardigan. See where the neckline and sleeves sit on your avatar."],
  shopShoesDescription:["블랙 페니 스트랩 로퍼. 선택한 호수의 예상 길이와 착용 실루엣을 여러 각도에서 볼 수 있어요.","Black penny strap loafers. See the estimated length and silhouette for the selected size from different angles."],
  shopBagDescription:["브라운 숄더백. 어깨에 걸었을 때 가방이 놓이는 위치와 내 몸에 대한 비율을 확인해 보세요.","A brown shoulder bag. See where it sits and how it looks in proportion to your body."],
  backToShop:["상품으로 돌아가기","Back to product"],
  shopApply:["이 사이즈로 돌아가기","Use this size and return"],
  fittingEdit:["핏 비교","Compare fits"],
  chooseCategory:["비교할 종류를 골라 주세요.","Choose a category to compare fits."],
  sampleLoadError:["상품을 불러오지 못했어요. 다시 선택해 주세요.","Could not load this item. Select it to try again."],
  sampleLoading:["피팅을 준비하고 있어요.","Preparing the fitting…"],
  sampleTop:["상의","Tops"], sampleDenim:["데님","Denim"],
  baggySample:["GLOWNY 배기","GLOWNY Baggy"], bootcutSample:["PLAC 부츠컷","PLAC Bootcut"],
  tryOnSize:["착용 사이즈","Try-on size"], referenceSize:["비교 기준","Reference size"],
  denimMeasurements:["사이즈별 상품 실측 (cm)","Garment measurements (cm)"],
  measurement:["측정 항목","Measurement"], sizeDifference:["차이","Difference"],
  denimThighWidth:["허벅지 단면","Flat thigh"],
  referenceSizeHeading:["{size} 기준","{size} reference"], tryOnSizeHeading:["{size} 착용","{size} on avatar"],
  bootcutNote:["공식 실측과 앞·뒤 사진을 사용했어요. 허벅지와 무릎은 아바타 다리선을 따라가고 밑단에는 상품 실측을 적용해요.","Uses the official measurements and front and back photos. The thigh and knee follow the avatar contour, with the hem sized from the chart."],
  localImport:["로컬 아이템 등록 열기","Open local product importer"],
  coatClosed:["잠가 보기","Fastened"],coatOpen:["열어 보기","Open"],
  dress:["원피스","Dress"],skirt:["치마","Skirt"],shoe:["신발","Shoes"],bag:["가방","Bag"],itemWidth:["가로 폭","Width"],itemHeight:["세로 높이","Height"],itemDepth:["폭 (깊이)","Depth"],strapLength:["끈 길이","Strap length"],shoeLength:["신발 길이","Shoe length"],shaftHeight:["부츠 높이","Shaft height"],heelHeight:["굽 높이","Heel height"],outer:["아우터","Outerwear"],neckWidth:["목 너비","Neck width"], pants:["바지","Trousers"], thighFlat:["허벅지 단면 (선택)","Thigh width (optional)"], waistFlat:["허리 단면","Flat waist"], hipFlat:["힙 단면","Flat hip"], hemFlat:["밑단 단면","Flat hem"], rise:["앞밑위","Front rise"],skipFile:["사용 안 함","Ignore"],
  photoHint:["옷만 보이게 자른 앞·뒤 사진을 함께 올리면 양면에 반영돼요. 사이즈표도 함께 선택할 수 있어요.","Upload closely cropped front and back garment photos for both sides. You can select the size chart with them."],
  description: ["내 체형으로 옷을 입혀 보고 사이즈별 핏을 비교하는 FitPeek 피팅룸", "Try clothes on your own body shape and compare sizes in the FitPeek fitting room."],
  lookbook: ["FitPeek 룩북", "FitPeek lookbook"],
  home: ["FitPeek 홈", "FitPeek home"],
  lookbookPhotos: ["룩북 사진", "Lookbook photos"],
  ivoryLook: ["아이보리 셔츠 룩", "Ivory shirt look"],
  charcoalLook: ["차콜 티셔츠 룩", "Charcoal tee look"],
  oliveLook: ["올리브 셔츠 룩", "Olive shirt look"],
  pause: ["슬라이드 일시정지", "Pause slideshow"],
  play: ["슬라이드 자동 재생", "Play slideshow"],
  homeTitle: ["사고 싶은 옷, 내 체형에 먼저 입혀보세요", "See how it fits before you buy."],
  start: ["피팅룸 시작", "Get started"],
  profile: ["바디 프로필", "Body profile"],
  import: ["아이템 등록", "Import a product"],
  studioTitle: ["FitPeek — 피팅룸", "FitPeek — Fitting Room"],
  studioNav: ["피팅룸 메뉴", "Fitting room navigation"],
  yourPhoto: ["내가 선택한 전신사진", "Your selected full-body photo"],
  previewAria: ["3D 체형 미리보기. 드래그 또는 방향키로 회전", "3D body preview. Drag or use the arrow keys to rotate."],
  dragBody: ["드래그해서 체형 보기", "Drag to rotate your avatar"],
  height: ["키 (cm)", "Height (cm)"],
  weight: ["몸무게 (kg)", "Weight (kg)"],
  preset: ["체형 프리셋", "Body shape preset"],
  straight: ["스트레이트", "Straight"],
  wave: ["웨이브", "Wave"],
  natural: ["내추럴", "Natural"],
  proportions: ["내 비율 맞추기", "Body proportions"],
  armLength: ["팔 길이", "Arm length"],
  legLength: ["다리 길이", "Leg length"],
  lengthRange: ["짧게 ↔ 길게", "Shorter ↔ Longer"],
  mannequin: ["마네킹 형태", "Avatar style"],
  headless: ["목까지", "Headless"],
  withHead: ["머리 포함", "With head"],
  headSize: ["머리 크기", "Head size"],
  headRange: ["작게 ↔ 크게", "Smaller ↔ Larger"],
  upper: ["상체 볼륨", "Upper body volume"],
  lower: ["하체 볼륨", "Lower body volume"],
  volumeRange: ["슬림하게 ↔ 볼륨 있게", "Slimmer ↔ Fuller"],
  details: ["부위별 조절", "Fine-tune by area"],
  hips: ["골반 너비", "Hip width"],
  narrowWide: ["좁게 ↔ 넓게", "Narrower ↔ Wider"],
  thigh: ["허벅지 두께", "Thigh size"],
  calf: ["종아리 두께", "Calf size"],
  upperArm: ["팔뚝 두께", "Upper arm size"],
  thicknessRange: ["가늘게 ↔ 두껍게", "Slimmer ↔ Fuller"],
  shoulderWidth: ["어깨너비", "Shoulder width"],
  photoCompare: ["전신사진과 비교하기", "Compare with a full-body photo"],
  fullBodyPhoto: ["전신사진", "Full-body photo"],
  photoHelp: ["사진을 옆에 띄우고 비율을 직접 맞춰 보세요. 사진은 이 브라우저에서만 열려요.", "Compare the photo and avatar side by side to adjust your proportions. The photo stays in this browser."],
  save: ["프로필 등록", "Save profile"],
  profileHelp: ["체형 설정에서 조절한 아바타와 예상 치수가 피팅룸에도 적용돼요.", "Your avatar and its estimated measurements are also used in the fitting room."],
  sample: ["샘플 프로필 · 165cm / 57kg", "Sample profile · 165 cm / 57 kg"],
  importTitle: ["상품 등록", "Add an item"],
  sources: ["링크·사이즈표", "Link & size chart"],
  sourcesHelp: ["쇼핑몰 링크를 붙여넣거나 사이즈표를 첨부해 주세요.", "Add a product link or size chart from an online store."],
  productLink: ["상품 페이지 또는 사이즈표 이미지 링크", "Product page or size chart image URL"],
  readLink: ["링크에서 가져오기", "Import from link"],
  chartImage: ["사이즈표 이미지", "Size chart image"],
  scan: ["사이즈표 자동 인식", "Read size chart"],
  sourceFallback: ["링크를 읽을 수 없으면 상품 사진과 사이즈표를 각각 캡처해 올려 주세요. 표 인식에는 인터넷이 필요해요.", "If the link can’t be read, upload separate screenshots of the product photo and size chart. Reading the chart requires an internet connection."],
  productInfo: ["상품 정보", "Item details"],
  productName: ["상품명", "Product name"],
  topType: ["옷 종류", "Garment type"],
  shirt: ["셔츠", "Button-up shirt"],
  tee: ["반소매 티셔츠", "Short-sleeve T-shirt"],
  color: ["옷 색상", "Garment color"],
  productPhoto: ["상품 사진", "Product photo"],
  topHelp: ["상품에 맞는 종류와 기본 색을 확인해 주세요.", "Check the garment type and base color for the preview."],
  perSize: ["사이즈별 실측 (cm)", "Measurements by size (cm)"],
  sizeHelp: ["사이즈는 한 줄부터 입력할 수 있어요. 가슴 단면만 있으면 두 배를 입력해 주세요.", "Enter measurements for at least one size. If the chart lists flat chest width, double it to get the circumference."],
  viewFit: ["피팅룸", "Fitting room"],
  editProduct: ["상품 정보 수정", "Edit or reimport product details"],
  compareSize: ["비교할 사이즈", "Size to compare"],
  openFit: ["내 체형에 입혀보기", "See it on my avatar"],
  productMeasures: ["상품 실측표 (cm)", "Product measurements (cm)"],
  size: ["사이즈", "Size"],
  shoulder: ["어깨", "Shoulder"],
  chest: ["가슴둘레", "Chest circumference"],
  sleeve: ["소매", "Sleeve"],
  garmentLength: ["총장", "Length"],
  compareFit: ["사이즈 노트", "Size notes"],
  closeFit: ["핏 비교 닫기", "Close fit comparison"],
  fitAria: ["3D 가상 착용. 드래그 또는 방향키로 회전", "3D try-on. Drag or use the arrow keys to rotate."],
  angle: ["보기 각도", "View angle"],
  viewControls: ["3D 보기 각도", "3D viewing angles"],
  front: ["정면", "Front"],
  side: ["측면", "Side"],
  back: ["후면", "Back"],
  angleHelp: ["아바타를 드래그하거나 각도를 조절해 보세요.", "Drag the avatar or adjust the viewing angle."],
  sleeveFlat:["소매통 단면","Flat sleeve width"],
  profileSavedToast:["프로필이 등록되었습니다","Profile saved"],
  profileAppliedToast:["체형이 적용되었습니다","Body profile applied"],
  editProfile:["체형 다시 조절","Edit body profile"],closeEditor:["닫기","Close"],
  shoulderSlope:["어깨 경사","Shoulder slope"],shoulderSlopeRange:["내려간 ↔ 직각","Sloping ↔ square"],
  trapezius:["승모근 윤곽","Trapezius contour"],trapeziusRange:["완만하게 ↔ 도드라지게","Soft ↔ prominent"],
  bodyMeasures: ["내 치수", "Body measurements"],
  shoulderCm: ["어깨너비 (cm)", "Shoulder width (cm)"],
  chestCm: ["가슴둘레 (cm)", "Chest circumference (cm)"],
  sleeveCm: ["어깨부터 손목 (cm)", "Shoulder to wrist (cm)"],
  fitPreference: ["선호 핏", "Fit preference"],
  slim: ["슬림", "Slim"],
  regular: ["레귤러", "Regular"],
  relaxed: ["여유 있게", "Relaxed"],
  recalculate: ["내 치수로 다시 계산", "Recalculate with my measurements"],
  apply: ["이 사이즈 적용", "Apply this size"],
  previewHelp: ["실측으로 예상 실루엣을 만들고, 첨부한 앞·뒤 사진은 옷 표면에 투영해요.", "Measurements shape the estimated silhouette. Uploaded front and back photos are projected onto the garment."],
  sizeName: ["사이즈 이름", "Size name"],
  bodyPhotoError: ["사진을 열 수 없어요. JPG 또는 PNG로 다시 선택해 주세요", "Couldn’t open the photo. Choose a JPG or PNG file."],
  saved: ["등록 완료 · {height}cm / {weight}kg", "Profile saved · {height} cm / {weight} kg"],
  usePhoto: ["선택한 상품 사진을 사용할게요.", "Using the selected product photo."],
  invalidProduct: ["상품명과 12MB 이하의 JPG·PNG·WebP 상품 사진을 확인해 주세요.", "Enter a product name and add a JPG, PNG, or WebP image up to 12 MB."],
  invalidSize: ["비교할 사이즈마다 서로 다른 이름과 해당 치수를 모두 입력해 주세요.", "Give each size a unique name and enter all listed measurements."],
  needSize: ["핏을 확인할 사이즈의 치수를 한 줄 이상 입력해 주세요.", "Enter the measurements for at least one size."],
  productPhotoError: ["상품 사진을 열 수 없어요. 캡처한 사진을 올려 주세요.", "Couldn’t open the product photo. Upload a screenshot instead."],
  chestEase: ["가슴 여유", "Chest ease"],
  shoulderDifference: ["어깨너비 차이", "Shoulder width difference"],
  garmentSleeve: ["소매 실측", "Garment sleeve length"],
  wristDifference: ["손목 기준 소매", "Sleeve difference at wrist"],
  recommended: ["추천 {size} · 실측 비교 기준으로 가장 가까워요", "Recommended: {size} · Closest to your preferred fit"],
  noFit: ["추천 사이즈 없음 · 모두 가슴 여유가 부족해요", "No recommended size · All sizes are too tight at the chest"],
  applied: ["{size} 사이즈를 선택했어요.", "Size {size} selected."],
  webglError: ["이 브라우저에서 3D를 열 수 없어요. 그래픽 가속을 켜거나 다른 브라우저에서 다시 열어 주세요.", "3D is unavailable in this browser. Enable graphics acceleration or try another browser."],
  ocrFilled: ["{count}개 치수를 채웠어요. 저장하기 전에 원본과 비교해 주세요.", "Filled {count} measurements. Check them against the original chart before saving."],
  ambiguousChest: ["가슴 항목은 단면인지 둘레인지 확인해 직접 채워 주세요.", "Check whether the chest value is a flat width or circumference, then enter the circumference manually."],
  loadingOcr: ["글자 인식 도구를 불러오는 중이에요.", "Loading the text recognition tool…"],
  readingChart: ["표를 읽는 중 · {progress}%", "Reading chart · {progress}%"],
  chartUnclear: ["표를 확인하지 못했어요. 사이즈 이름과 항목명이 선명하게 보이도록 잘라 다시 올려 주세요.", "Couldn’t read the chart. Crop the image so the size names and column headers are clear, then upload it again."],
  chartError: ["사진을 읽지 못했어요. 인터넷 연결과 이미지 형식을 확인한 뒤 다시 시도해 주세요.", "Couldn’t read the image. Check your connection and file format, then try again."],
  chartFile: ["12MB 이하의 JPG·PNG·WebP 사이즈표를 선택해 주세요.", "Choose a JPG, PNG, or WebP size chart up to 12 MB."],
  invalidLink: ["https://로 시작하는 상품 페이지나 사이즈표 이미지 링크를 입력해 주세요.", "Enter a product page or size chart image URL that starts with https://."],
  readingLink: ["링크에서 상품 정보와 사이즈표를 읽는 중이에요.", "Reading product details and size chart from the link…"],
  linkedPhoto: ["링크의 대표 이미지를 가져왔어요. 직접 올린 사진이 있으면 그 사진을 사용해요.", "Imported the main product image. An uploaded photo will take priority."],
  missingChart: ["링크에서 읽을 수 있는 실측표가 없어요. 사이즈표 캡처를 올리거나 직접 입력해 주세요.", "No readable measurement table was found. Upload a screenshot or enter the measurements manually."],
  linkError: ["이 링크에서 사이즈표를 읽을 수 없어요. 표 부분을 캡처해서 올려 주세요.", "Couldn’t read the size chart from this link. Upload a screenshot of the chart."],
  languageLabel: ["언어", "Language"]
};

const fitPeekLanguage = (() => {
  const picker = document.getElementById("site-language");
  const params = new URLSearchParams(location.search);
  const requested = params.get("lang");
  let stored;
  try { stored = localStorage.getItem("fitpeek-language"); } catch {}
  const supported = value => value === "ko" || value === "en";
  let current = supported(requested) ? requested : supported(stored) ? stored : "ko";
  const liveMessages = new Map();

  function text(key, values = {}) {
    const message = fitPeekMessages[key]?.[current === "en" ? 1 : 0] ?? key;
    return message.replace(/\{(\w+)\}/g, (token, name) => values[name] ?? token);
  }

  function message(element, key, values = {}, extraKey) {
    if (!key) {
      liveMessages.delete(element);
      element.textContent = "";
      return;
    }
    const render = () => { element.textContent = text(key, values) + (extraKey ? " " + text(extraKey) : ""); };
    liveMessages.set(element, render);
    render();
  }

  function render() {
    document.documentElement.lang = current;
    picker.value = current;
    for (const element of document.querySelectorAll("[data-i18n]")) {
      if (!liveMessages.has(element)) element.textContent = text(element.dataset.i18n);
    }
    for (const attribute of ["aria-label", "alt", "content"]) {
      for (const element of document.querySelectorAll(`[data-i18n-${attribute}]`)) {
        element.setAttribute(attribute, text(element.getAttribute(`data-i18n-${attribute}`)));
      }
    }
    liveMessages.forEach(renderMessage => renderMessage());
    for (const link of document.querySelectorAll('a[href^="index.html"], a[href^="demo.html"]')) {
      const href = link.getAttribute("href");
      const target = new URL(href, location.href);
      target.searchParams.set("lang", current);
      link.setAttribute("href", href.split(/[?#]/, 1)[0] + target.search + target.hash);
    }
  }

  picker.addEventListener("change", () => {
    current = picker.value;
    try { localStorage.setItem("fitpeek-language", current); } catch {}
    params.set("lang", current);
    try { history.replaceState(null, "", location.pathname + "?" + params + location.hash); } catch {}
    render();
    document.dispatchEvent(new Event("fitpeek-language-change"));
  });
  window.addEventListener("pageshow", () => {
    // A page restored from history may still contain the previous language.
    try {
      const preference = localStorage.getItem("fitpeek-language");
      if (supported(preference) && preference !== current && !new URLSearchParams(location.search).has("lang")) {
        current = preference;
        render();
        document.dispatchEvent(new Event("fitpeek-language-change"));
      }
    } catch {}
  });
  render();
  return { text, message, render };
})();
