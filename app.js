const pageTitle = document.querySelector("#page-title");
const stateTabs = document.querySelector("#state-tabs");
const collegeGrid = document.querySelector("#college-grid");
const stateSummary = document.querySelector("#state-summary");
const searchInput = document.querySelector("#search-input");
const sortSelect = document.querySelector("#sort-select");
const loadedCount = document.querySelector("#loaded-count");
const overlay = document.querySelector("#detail-overlay");
const detailPanel = document.querySelector(".detail-panel");
const closeDetail = document.querySelector("#close-detail");
const mapViewport = document.querySelector("#map-viewport");
const mapCanvas = document.querySelector("#map-canvas");
const mapZoomIn = document.querySelector("#map-zoom-in");
const mapZoomOut = document.querySelector("#map-zoom-out");
const mapReset = document.querySelector("#map-reset");

const mapViewBox = {
  width: 959,
  height: 593,
};

const mapMarkerPositions = {
  "uc-berkeley": { x: 59, y: 246 },
  "uc-davis": { x: 67, y: 238 },
  "uc-irvine": { x: 104, y: 348 },
  ucla: { x: 91, y: 336 },
  "uc-merced": { x: 75, y: 275 },
  "uc-riverside": { x: 111, y: 342 },
  "uc-san-diego": { x: 109, y: 374 },
  "uc-santa-barbara": { x: 75, y: 327 },
  "uc-santa-cruz": { x: 52, y: 255 },
  brown: { x: 879, y: 176 },
  columbia: { x: 846, y: 203 },
  cornell: { x: 780, y: 164 },
  dartmouth: { x: 860, y: 123 },
  harvard: { x: 878, y: 162 },
  princeton: { x: 832, y: 218 },
  penn: { x: 808, y: 235 },
  yale: { x: 856, y: 184 },
};

const fallbackCampusImages = [
  {
    image: "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1000&q=80",
    imageSource: "https://unsplash.com/photos/person-writing-on-white-paper-8dE3lS8_f_8",
  },
  {
    image: "https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1000&q=80",
    imageSource: "https://unsplash.com/photos/low-angle-photo-of-university-building-xdWkFaHI97c",
  },
  {
    image: "https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?auto=format&fit=crop&w=1000&q=80",
    imageSource: "https://unsplash.com/photos/brown-wooden-book-shelf-lUaaKCUANVI",
  },
  {
    image: "https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=1000&q=80",
    imageSource: "https://unsplash.com/photos/brown-concrete-building-under-blue-sky-PILtrl9jkd8",
  },
  {
    image: "https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1000&q=80",
    imageSource: "https://unsplash.com/photos/people-walking-on-hallway-during-daytime-EeS69TTPQ18",
  },
];

const generatedStateColleges =
  typeof scorecardStateColleges !== "undefined" ? scorecardStateColleges : {};
const mapStateBoxes = typeof scorecardStateMapBoxes !== "undefined" ? scorecardStateMapBoxes : {};
const scorecardSource =
  typeof scorecardDataSource !== "undefined"
    ? scorecardDataSource
    : {
        year: "latest available",
        sourceName: "College Scorecard",
      };

const stateCollections = collegeStates.map((state) => {
  const generatedColleges = generatedStateColleges[state.id] || [];
  if (state.colleges.length || !generatedColleges.length) return state;

  return {
    ...state,
    status: "loaded",
    note: `Loaded now: ${generatedColleges.length} bachelor's-predominant public or private nonprofit colleges from ${scorecardSource.sourceName}. Community colleges are excluded by degree profile and name filters.`,
    colleges: generatedColleges,
  };
});

const ivyCollection = {
  id: "ivy",
  name: "Ivy League",
  note: "Loaded now: the eight Ivy League universities. These are private four-year universities grouped separately from the state-by-state public listings.",
  colleges: ivyLeagueColleges,
};

const collegeTabs = [stateCollections[0], ivyCollection, ...stateCollections.slice(1)];

let activeTabId = stateCollections[0].id;
let activeCollegeId = null;
let activeReturnElement = null;
let mapState = { scale: 1, x: 0, y: 0 };
let mapDrag = null;

function formatNumber(value) {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function parseNumber(value) {
  const parsed = Number(String(value || "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatCurrency(value) {
  return `$${formatNumber(Math.round(value))}`;
}

function getActiveCollection() {
  return collegeTabs.find((tab) => tab.id === activeTabId) || collegeTabs[0];
}

function normalizeStateCollege(college, state) {
  return {
    ...college,
    stateId: state.id,
    stateName: college.stateName || state.name,
    stateCode: college.stateCode || state.code || "",
    collection: "state",
  };
}

function normalizeIvyCollege(college) {
  return {
    ...college,
    collection: "ivy",
  };
}

function normalizeTabCollege(college, tab) {
  if (tab.id === "ivy") return normalizeIvyCollege(college);
  return normalizeStateCollege(college, tab);
}

function getStateColleges() {
  return stateCollections.flatMap((state) => state.colleges.map((college) => normalizeStateCollege(college, state)));
}

function getIvyColleges() {
  return ivyLeagueColleges.map(normalizeIvyCollege);
}

function getAllColleges() {
  return [...getStateColleges(), ...getIvyColleges()];
}

function findCollegeById(collegeId) {
  return getAllColleges().find((college) => college.id === collegeId);
}

function collegeMatchesQuery(college, query) {
  if (!query) return true;
  const haystack = [
    college.name,
    college.shortName,
    college.city,
    college.stateName,
    college.region,
    college.summary,
    college.cost?.tuition,
    college.cost?.totalResident,
    college.programs.join(" "),
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

function getActiveTabColleges() {
  const query = searchInput.value.trim().toLowerCase();
  const activeCollection = getActiveCollection();
  const colleges = activeCollection.colleges.map((college) => normalizeTabCollege(college, activeCollection));

  return sortColleges(colleges.filter((college) => collegeMatchesQuery(college, query)));
}

function sortColleges(colleges) {
  return [...colleges].sort((a, b) => {
    const rateA = Number.isFinite(a.admission.rate) ? a.admission.rate : Number.POSITIVE_INFINITY;
    const rateB = Number.isFinite(b.admission.rate) ? b.admission.rate : Number.POSITIVE_INFINITY;
    if (sortSelect.value === "admit-low") return rateA - rateB;
    if (sortSelect.value === "admit-high") {
      const highRateA = Number.isFinite(a.admission.rate) ? a.admission.rate : -1;
      const highRateB = Number.isFinite(b.admission.rate) ? b.admission.rate : -1;
      return highRateB - highRateA;
    }
    if (sortSelect.value === "tuition-low") {
      return (a.cost?.tuitionNumeric || Number.POSITIVE_INFINITY) - (b.cost?.tuitionNumeric || Number.POSITIVE_INFINITY);
    }
    if (sortSelect.value === "enrollment") {
      return parseNumber(b.admission.enrolled) - parseNumber(a.admission.enrolled);
    }
    return a.name.localeCompare(b.name);
  });
}

function getHousingFoodDisplay(cost) {
  if (!cost) return "See source";
  if (cost.onCampusHousingFood) return cost.onCampusHousingFood;
  if (cost.onCampusHousing && cost.onCampusFood) {
    return formatCurrency(parseNumber(cost.onCampusHousing) + parseNumber(cost.onCampusFood));
  }
  return "See source";
}

function getCollegeInitials(college) {
  return college.shortName
    .split(/\s+/)
    .filter((word) => /^[A-Za-z]/.test(word))
    .slice(0, 3)
    .map((word) => word[0].toUpperCase())
    .join("");
}

function getFallbackCampusImage(college) {
  const key = String(college.id || college.name || "");
  const hash = [...key].reduce((total, char) => total + char.charCodeAt(0), 0);
  return fallbackCampusImages[hash % fallbackCampusImages.length];
}

function getCollegeImageInfo(college) {
  if (college.image) {
    return {
      image: college.image,
      imageAlt: college.imageAlt || `${college.name} campus image`,
      imageSource: college.imageSource,
    };
  }

  const fallback = getFallbackCampusImage(college);
  return {
    image: fallback.image,
    imageAlt: `${college.name} campus-style image`,
    imageSource: fallback.imageSource,
  };
}

function renderImageFallback(college, className = "college-image-fallback") {
  return `
    <div class="${className}" aria-hidden="true">
      <span>${getCollegeInitials(college)}</span>
    </div>
  `;
}

function renderCollegeImage(college) {
  const fallback = renderImageFallback(college);
  const image = getCollegeImageInfo(college);

  return `
    <div class="college-image-frame">
      ${fallback}
      <img src="${image.image}" alt="${image.imageAlt}" loading="lazy" data-fallback-image />
    </div>
  `;
}

function renderDetailImage(college) {
  const fallback = renderImageFallback(college, "detail-image-fallback");
  const image = getCollegeImageInfo(college);

  return `
    <div class="detail-image-frame">
      ${fallback}
      <img src="${image.image}" alt="${image.imageAlt}" data-fallback-image />
    </div>
  `;
}

function renderTabs() {
  stateTabs.innerHTML = collegeTabs
    .map((tab) => {
      const active = tab.id === activeTabId ? "active" : "";
      const count = tab.colleges.length ? `${tab.colleges.length}` : "Soon";
      return `
        <button class="state-tab ${active}" type="button" data-tab-id="${tab.id}" aria-pressed="${tab.id === activeTabId}">
          <span>${tab.name}</span>
          <strong>${count}</strong>
        </button>
      `;
    })
    .join("");
}

function renderPageTitle() {
  const activeCollection = getActiveCollection();
  if (activeCollection.id === "ca") {
    pageTitle.textContent = "UC Campuses In California";
    return;
  }
  if (activeCollection.id === "ivy") {
    pageTitle.textContent = "Ivy League Schools";
    return;
  }
  pageTitle.textContent = `${activeCollection.name} Colleges`;
}

function renderSummary(colleges) {
  const activeCollection = getActiveCollection();
  const rates = colleges.map((college) => college.admission.rate).filter((rate) => Number.isFinite(rate));
  const minRate = rates.length ? `${Math.min(...rates)}%` : "N/A";
  const tuitionValues = colleges.map((college) => college.cost?.tuitionNumeric).filter((value) => Number.isFinite(value));
  const lowestTuition = tuitionValues.length ? formatCurrency(Math.min(...tuitionValues)) : "N/A";
  const summaryHeading =
    activeCollection.id === "ivy"
      ? "Ivy League schools loaded"
      : activeCollection.colleges.length
        ? "Four-year colleges loaded for this state"
        : "No colleges loaded yet";
  const countLabel = activeCollection.id === "ivy" ? "Ivy schools" : "colleges";

  stateSummary.innerHTML = `
    <div>
      <p class="eyebrow">${activeCollection.id === "ivy" ? "Private universities" : activeCollection.name}</p>
      <h2>${summaryHeading}</h2>
      <p>${activeCollection.note}</p>
    </div>
    <div class="summary-stats">
      <span><strong>${activeCollection.colleges.length}</strong> ${countLabel}</span>
      <span><strong>${minRate}</strong> lowest admit rate</span>
      <span><strong>${lowestTuition}</strong> lowest tuition</span>
    </div>
  `;
}

function renderCollegeCard(college) {
  const shownPrograms = college.programs.slice(0, 4);
  return `
    <button class="college-card" type="button" data-college-id="${college.id}">
      ${renderCollegeImage(college)}
      <span class="rate-badge">${college.admission.displayRate}</span>
      <div class="card-body">
        <p class="eyebrow">${college.city}, ${college.stateName || "California"}</p>
        <h3>${college.shortName}</h3>
        <p>${college.summary}</p>
        <div class="card-stats">
          <span><strong>${college.cost?.tuition || "See source"}</strong> tuition</span>
          <span><strong>${college.admission.displayRate}</strong> admit rate</span>
          <span><strong>${getHousingFoodDisplay(college.cost)}</strong> housing + food</span>
        </div>
        <div class="card-meta">
          <span>${college.cost?.year || "Latest"} cost estimate</span>
          <span>${college.type}</span>
        </div>
        <div class="program-chips">
          ${shownPrograms.map((program) => `<span>${program}</span>`).join("")}
        </div>
      </div>
    </button>
  `;
}

function renderGrid() {
  const activeCollection = getActiveCollection();
  const colleges = getActiveTabColleges();
  const loadedLabel =
    activeCollection.id === "ivy" ? "Ivy schools" : `${activeCollection.name} colleges`;
  loadedCount.textContent = `${activeCollection.colleges.length} ${loadedLabel} | ${getAllColleges().length} map markers`;
  renderPageTitle();
  renderSummary(colleges);

  if (!colleges.length) {
    const emptyTitle = activeCollection.id === "ivy" ? "No matching Ivy League schools" : "No matching colleges";
    collegeGrid.innerHTML = `
      <div class="empty-state">
        <h3>${emptyTitle}</h3>
        <p>Try a different tab or search term.</p>
      </div>
    `;
    return;
  }

  collegeGrid.innerHTML = colleges.map(renderCollegeCard).join("");
}

function buildCostRows(college) {
  const cost = college.cost || {};
  const estimatedTotalLabel = college.collection === "ivy" ? "Estimated total" : "Resident total";
  const rows = [
    ["Cost year", cost.year],
    ["Tuition", cost.tuition],
    ["Out-of-state tuition", cost.outOfStateTuition],
    ["Fees", cost.fees],
    ["On-campus rent/housing", cost.onCampusHousing],
    ["On-campus food", cost.onCampusFood],
    ["On-campus housing + food", cost.onCampusHousingFood],
    ["Off-campus rent/housing", cost.offCampusHousing],
    ["Off-campus food", cost.offCampusFood],
    ["Off-campus housing + food", cost.offCampusHousingFood],
    [estimatedTotalLabel, cost.totalResident],
    ["Nonresident supplement", cost.nonResidentSupplement],
    ["Nonresident total", cost.nonResidentTotal],
    ["Note", cost.note],
  ];

  return rows
    .filter((row) => row[1])
    .map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`)
    .join("");
}

function openCollege(collegeId, returnElement = null) {
  const college = findCollegeById(collegeId);
  if (!college) return;
  const image = getCollegeImageInfo(college);

  activeCollegeId = collegeId;
  activeReturnElement = returnElement;
  document.querySelector("#detail-media").innerHTML = renderDetailImage(college);
  document.querySelector("#detail-location").textContent = `${college.city}, ${college.stateName}`;
  document.querySelector("#detail-title").textContent = college.name;
  document.querySelector("#detail-summary").textContent = college.summary;
  document.querySelector("#detail-stats").innerHTML = `
    <div><span>Admit Rate</span><strong>${college.admission.displayRate}</strong></div>
    <div><span>Admission Year</span><strong>${college.admission.year}</strong></div>
    <div><span>Applicants</span><strong>${college.admission.applicants}</strong></div>
    <div><span>Admitted</span><strong>${college.admission.admitted}</strong></div>
    <div><span>Enrolled</span><strong>${college.admission.enrolled}</strong></div>
    <div><span>Founded</span><strong>${college.founded}</strong></div>
  `;
  document.querySelector("#detail-costs").innerHTML = buildCostRows(college);
  document.querySelector("#detail-programs").innerHTML = college.programs
    .map((program) => `<span>${program}</span>`)
    .join("");
  document.querySelector("#detail-fit").innerHTML = college.fit.map((item) => `<li>${item}</li>`).join("");
  const detailLinks = [
    ["Admission data source", college.sourceUrl],
    ["Programs", college.programsUrl],
    ["Cost source", college.cost?.sourceUrl || college.sourceUrl],
  ];
  if (image.imageSource) {
    detailLinks.push(["Image source", image.imageSource]);
  }
  document.querySelector("#detail-links").innerHTML = detailLinks
    .filter(([, url]) => url)
    .map(([label, url]) => `<a href="${url}" target="_blank" rel="noreferrer">${label}</a>`)
    .join("");

  overlay.hidden = false;
  detailPanel.scrollTop = 0;
  document.body.classList.add("modal-open");
  closeDetail.focus();
}

function hideDetail() {
  overlay.hidden = true;
  document.body.classList.remove("modal-open");
  if (activeReturnElement) {
    activeReturnElement.focus();
  } else if (activeCollegeId) {
    const card = document.querySelector(`[data-college-id="${activeCollegeId}"]`);
    card?.focus();
  }
  activeCollegeId = null;
  activeReturnElement = null;
}

let stateGeoBounds = null;

function clamp(value, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

function getStateGeoBounds() {
  if (stateGeoBounds) return stateGeoBounds;

  stateGeoBounds = getStateColleges().reduce((bounds, college) => {
    const stateCode = college.stateCode?.toLowerCase();
    if (!stateCode || !college.coordinates) return bounds;
    const { lat, lon } = college.coordinates;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return bounds;

    bounds[stateCode] ||= {
      minLat: lat,
      maxLat: lat,
      minLon: lon,
      maxLon: lon,
    };
    bounds[stateCode].minLat = Math.min(bounds[stateCode].minLat, lat);
    bounds[stateCode].maxLat = Math.max(bounds[stateCode].maxLat, lat);
    bounds[stateCode].minLon = Math.min(bounds[stateCode].minLon, lon);
    bounds[stateCode].maxLon = Math.max(bounds[stateCode].maxLon, lon);
    return bounds;
  }, {});

  return stateGeoBounds;
}

function projectCollege(college) {
  const positioned = mapMarkerPositions[college.id];
  if (positioned) {
    return {
      x: (positioned.x / mapViewBox.width) * 100,
      y: (positioned.y / mapViewBox.height) * 100,
    };
  }

  const stateCode = college.stateCode?.toLowerCase();
  const mapBox = mapStateBoxes[stateCode];
  const geoBounds = getStateGeoBounds()[stateCode];

  if (mapBox && geoBounds && college.coordinates) {
    const lonSpan = geoBounds.maxLon - geoBounds.minLon;
    const latSpan = geoBounds.maxLat - geoBounds.minLat;
    const xRatio = lonSpan ? (college.coordinates.lon - geoBounds.minLon) / lonSpan : 0.5;
    const yRatio = latSpan ? (geoBounds.maxLat - college.coordinates.lat) / latSpan : 0.5;
    const x = mapBox.x + mapBox.width * (0.15 + clamp(xRatio) * 0.7);
    const y = mapBox.y + mapBox.height * (0.15 + clamp(yRatio) * 0.7);

    return {
      x: (x / mapViewBox.width) * 100,
      y: (y / mapViewBox.height) * 100,
    };
  }

  const x = ((college.coordinates.lon + 127) / 61) * 100;
  const y = ((50 - college.coordinates.lat) / 26) * 100;
  return { x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) };
}

function renderMap() {
  const markers = getAllColleges()
    .filter((college) => college.coordinates)
    .map((college) => {
      const point = projectCollege(college);
      const markerType = college.collection === "ivy" ? "ivy" : "uc";
      return `
        <button
          class="map-marker ${markerType}"
          type="button"
          title="${college.name}"
          aria-label="Open ${college.name} details"
          data-map-college-id="${college.id}"
          style="left: ${point.x}%; top: ${point.y}%"
        >
          <span class="marker-star"></span>
          <span class="marker-label">${college.shortName}</span>
        </button>
      `;
    })
    .join("");

  mapCanvas.innerHTML = `
    <img class="map-image" src="./assets/us-map.svg" alt="Map of the United States with state borders" draggable="false" />
    <div class="map-caption">United States state-outline map</div>
    ${markers}
  `;
  updateMapTransform();
}

function updateMapTransform() {
  mapCanvas.style.transform = `translate(${mapState.x}px, ${mapState.y}px) scale(${mapState.scale})`;
}

function setMapZoom(nextScale) {
  mapState.scale = Math.min(3.2, Math.max(0.75, nextScale));
  updateMapTransform();
}

function renderAll() {
  renderTabs();
  renderGrid();
}

stateTabs.addEventListener("click", (event) => {
  const tab = event.target.closest("[data-tab-id]");
  if (!tab) return;
  activeTabId = tab.dataset.tabId;
  searchInput.value = "";
  renderAll();
});

document.addEventListener("click", (event) => {
  const card = event.target.closest("[data-college-id]");
  if (!card) return;
  openCollege(card.dataset.collegeId, card);
});

mapCanvas.addEventListener("click", (event) => {
  const marker = event.target.closest("[data-map-college-id]");
  if (!marker) return;
  openCollege(marker.dataset.mapCollegeId, marker);
});

searchInput.addEventListener("input", () => {
  renderGrid();
});

sortSelect.addEventListener("change", () => {
  renderGrid();
});

closeDetail.addEventListener("click", hideDetail);
overlay.addEventListener("click", (event) => {
  if (event.target === overlay) hideDetail();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !overlay.hidden) hideDetail();
});

document.addEventListener(
  "error",
  (event) => {
    if (event.target?.matches?.("[data-fallback-image]")) {
      event.target.hidden = true;
    }
  },
  true,
);

mapZoomIn.addEventListener("click", () => setMapZoom(mapState.scale + 0.25));
mapZoomOut.addEventListener("click", () => setMapZoom(mapState.scale - 0.25));
mapReset.addEventListener("click", () => {
  mapState = { scale: 1, x: 0, y: 0 };
  updateMapTransform();
});

mapViewport.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault();
    setMapZoom(mapState.scale + (event.deltaY < 0 ? 0.12 : -0.12));
  },
  { passive: false },
);

mapViewport.addEventListener("pointerdown", (event) => {
  if (event.target.closest("[data-map-college-id]")) return;
  mapDrag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    initialX: mapState.x,
    initialY: mapState.y,
  };
  mapViewport.setPointerCapture(event.pointerId);
  mapViewport.classList.add("dragging");
});

mapViewport.addEventListener("pointermove", (event) => {
  if (!mapDrag || event.pointerId !== mapDrag.pointerId) return;
  mapState.x = mapDrag.initialX + event.clientX - mapDrag.startX;
  mapState.y = mapDrag.initialY + event.clientY - mapDrag.startY;
  updateMapTransform();
});

mapViewport.addEventListener("pointerup", (event) => {
  if (!mapDrag || event.pointerId !== mapDrag.pointerId) return;
  mapDrag = null;
  mapViewport.classList.remove("dragging");
});

renderAll();
renderMap();
