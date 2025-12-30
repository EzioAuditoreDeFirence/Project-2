console.log("Lets write JavaScript");

let currentSong = new Audio();
let songs = [];
let currFolder = ""; 
const play = document.getElementById("play");
const previous = document.getElementById("previous");
const next = document.getElementById("next");

function secondsToMinutesSeconds(seconds) {
  if (isNaN(seconds) || seconds < 0) return "00:00";

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return String(minutes).padStart(2, "0") + ":" + String(remainingSeconds).padStart(2, "0");
}


function normalizeHref(rawHref) {
  if (!rawHref) return rawHref;
  // rawHref might be like "%5Csongs%5Ccs%5Cfile.mp3" or "\songs\cs\file.mp3" or "/songs/cs/file.mp3"
  let decoded = decodeURIComponent(rawHref);
  decoded = decoded.replaceAll("\\", "/");
  decoded = decoded.replaceAll("%5C", "/");
  // collapse double slashes
  decoded = decoded.replace(/\/+/g, "/");
  return decoded;
}


async function getSongs(folder) {
  currFolder = folder; // folder should be like "songs/ncs"
  const url = `http://127.0.0.1:3000/${folder}/`;

  const a = await fetch(url);
  const response = await a.text();

  const div = document.createElement("div");
  div.innerHTML = response;

  const as = div.getElementsByTagName("a");
  songs = [];

  for (let i = 0; i < as.length; i++) {
    const element = as[i];

    // use attribute to preserve raw href if server encoded it
    const rawHref = element.getAttribute("href") || element.href;
    const fixed = normalizeHref(rawHref);

    // Accept mp3 files only
    if (fixed.endsWith(".mp3")) {
      const marker = `/${folder}/`;
      let fileName = fixed.includes(marker) ? fixed.split(marker)[1] : fixed.split("/").pop();

      // remove leading/trailing slashes just in case
      fileName = fileName.replace(/^\/+|\/+$/g, "");
      songs.push(fileName);
    }
  }

  // Render song list in sidebar
  const songUL = document.querySelector(".songList").getElementsByTagName("ul")[0];
  songUL.innerHTML = "";

  for (const song of songs) {
    const decodedSong = decodeURIComponent(song);
    songUL.innerHTML += `
      <li data-filename="${encodeURIComponent(song)}">
        <img class="invert" width="34" src="music.svg" alt="">
        <div class="info">
          <div class="song-name">${decodedSong}</div>
          <div>Harry</div>
        </div>
        <div class="playnow">
          <span>Play Now</span>
          <img class="invert" src="play.svg" alt="">
        </div>
      </li>`;
  }

  // attach click listeners to list items
  Array.from(songUL.getElementsByTagName("li")).forEach((li) => {
    li.addEventListener("click", () => {
      const encodedName = li.dataset.filename; // encoded
      const decodedName = decodeURIComponent(encodedName);
      playMusic(decodedName);
    });
  });

  return songs;
}

const playMusic = (track, pause = false) => {
  track = track.trim();
  const encoded = encodeURIComponent(track);

  currentSong.src = `/${currFolder}/${encoded}`;

  if (!pause) {
    currentSong.play().catch((e) => {
      // autoplay might be blocked, ignore
      console.warn("play() failed:", e);
    });
    if (play) play.src = "pause.svg";
  }

  document.querySelector(".songinfo").innerHTML = decodeURIComponent(track);
  document.querySelector(".songtime").innerHTML = "00:00 / 00:00";
};

async function displayAlbums() {
  const a = await fetch(`http://127.0.0.1:3000/songs/`);
  const response = await a.text();

  const div = document.createElement("div");
  div.innerHTML = response;
  const anchors = Array.from(div.getElementsByTagName("a"));
  const cardContainer = document.querySelector(".cardContainer");

  // clear
  cardContainer.innerHTML = "";

  // anchors typically include a "../" parent link; skip it
  anchors.forEach(async (aTag) => {
    // skip parent link or anything not pointing under /songs/
    const rawHref = aTag.getAttribute("href") || aTag.href;
    const clean = normalizeHref(rawHref);

    // only process links that contain "/songs/" and end with a slash (directory)
    if (!clean.includes("/songs/")) return;
    // skip parent
    if (aTag.innerText.trim() === ".." || aTag.innerText.trim() === "../") return;

    // extract folder name (last non-empty segment)
    const parts = clean.split("/").filter(Boolean);
    const folderName = parts[parts.length - 1]; // e.g. "cs" or "ncs"

    try {
      // try fetch info.json for title/description
      const infoResp = await fetch(`http://127.0.0.1:3000/songs/${folderName}/info.json`);
      const info = await infoResp.json();

      cardContainer.innerHTML += `
        <div data-folder="${folderName}" class="card">
          <div class="play">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
              xmlns="http://www.w3.org/2000/svg">
              <path d="M5 20V4L19 12L5 20Z" stroke="#141834" fill="#000" stroke-width="1.5"
                stroke-linejoin="round" />
            </svg>
          </div>
          <img aria-hidden="false" draggable="false" loading="lazy"
               src="/songs/${folderName}/cover.jpg"
               alt="${info.title || folderName}" class="card-cover" />
          <h2 style="margin-top: -14px;">${info.title || folderName}</h2>
          <p>${info.description || ""}</p>
        </div>
      `;
    } catch (err) {
      // if info.json missing, still create a simple card
      cardContainer.innerHTML += `
        <div data-folder="${folderName}" class="card">
          <div class="play"></div>
          <img src="/songs/${folderName}/cover.jpg" alt="${folderName}" class="card-cover" />
          <h2 style="margin-top: -14px;">${folderName}</h2>
          <p></p>
        </div>
      `;
    }
  });

  // Use event delegation so newly added cards respond without extra wiring
  cardContainer.addEventListener("click", async (ev) => {
    const card = ev.target.closest(".card");
    if (!card) return;

    const folder = card.dataset.folder;
    if (!folder) return;

    // load songs for this folder and auto-play first track
    const loaded = await getSongs(`songs/${folder}`);
    if (loaded && loaded.length) {
      playMusic(loaded[0], true); // pause=true -> set src but do not autoplay
    }
  });
}

// --------- UI controls & event listeners -------------
function getUsers() {
  try { return JSON.parse(localStorage.getItem("melodex_users") || "[]"); } catch { return []; }
}
function saveUsers(users) {
  localStorage.setItem("melodex_users", JSON.stringify(users));
}
function getSession() {
  try { return JSON.parse(localStorage.getItem("melodex_session") || "null"); } catch { return null; }
}
function saveSession(session) {
  localStorage.setItem("melodex_session", JSON.stringify(session));
}
function clearSession() {
  localStorage.removeItem("melodex_session");
}

function setupAuthHeader() {
  const buttons = document.querySelector(".buttons");
  if (!buttons) return;
  const loginBtn = buttons.querySelector(".loginbtn");
  const signupBtn = buttons.querySelector(".signupbtn");
  const session = getSession();

  if (session) {
    if (loginBtn) {
      loginBtn.textContent = session.name || session.email || "Account";
      loginBtn.disabled = true;
      loginBtn.style.cursor = "default";
    }
    if (signupBtn) {
      signupBtn.textContent = "Logout";
      signupBtn.classList.add("logoutbtn");
      signupBtn.onclick = () => {
        clearSession();
        window.location.href = "index.html";
      };
    }
  } else {
    if (loginBtn) {
      loginBtn.textContent = "Log in";
      loginBtn.disabled = false;
      loginBtn.style.cursor = "pointer";
      loginBtn.onclick = () => { window.location.href = "login.html"; };
    }
    if (signupBtn) {
      signupBtn.textContent = "Sign up";
      signupBtn.classList.remove("logoutbtn");
      signupBtn.onclick = () => { window.location.href = "signup.html"; };
    }
  }
}

function setupUIControls() {
  // play/pause
  if (play) {
    play.addEventListener("click", () => {
      if (currentSong.paused) {
        currentSong.play().catch(() => {});
        play.src = "pause.svg";
      } else {
        currentSong.pause();
        play.src = "play.svg";
      }
    });
  }

  // previous / next
  if (previous) {
    previous.addEventListener("click", () => {
      if (!songs || !songs.length) return;
      const currentName = decodeURIComponent(currentSong.src.split("/").slice(-1)[0] || "");
      const idx = songs.indexOf(currentName);
      if (idx > 0) playMusic(songs[idx - 1]);
    });
  }
  if (next) {
    next.addEventListener("click", () => {
      if (!songs || !songs.length) return;
      const currentName = decodeURIComponent(currentSong.src.split("/").slice(-1)[0] || "");
      const idx = songs.indexOf(currentName);
      if (idx >= 0 && idx < songs.length - 1) playMusic(songs[idx + 1]);
    });
  }

  // timeupdate -> progress
  currentSong.addEventListener("timeupdate", () => {
    const ct = currentSong.currentTime;
    const dur = currentSong.duration;
    const timeDisplay = document.querySelector(".songtime");
    const circle = document.querySelector(".circle");

    const leftPos = (isFinite(dur) && dur > 0) ? (ct / dur) * 100 : 0;
    if (circle) circle.style.left = leftPos + "%";
    if (timeDisplay) {
      const a = `${secondsToMinutesSeconds(ct)} / ${isFinite(dur) ? secondsToMinutesSeconds(dur) : "00:00"}`;
      timeDisplay.innerHTML = a;
    }
  });

  // seekbar click
  const seekbar = document.querySelector(".seekbar");
  if (seekbar) {
    seekbar.addEventListener("click", (e) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const percent = (e.clientX - rect.left) / rect.width;
      if (isFinite(currentSong.duration) && currentSong.duration > 0) {
        currentSong.currentTime = currentSong.duration * percent;
      }
      const circle = document.querySelector(".circle");
      if (circle) circle.style.left = percent * 100 + "%";
    });
  }

  // volume control (assumes an input range is present)
  const volumeInput = document.querySelector(".range input[type='range']");
  const volumeImg = document.querySelector(".volume>img");
  if (volumeInput) {
    volumeInput.addEventListener("input", (e) => {
      const val = parseInt(e.target.value || 0, 10);
      currentSong.volume = val / 100;
      if (volumeImg) {
        if (currentSong.volume > 0) volumeImg.src = volumeImg.src.replace("mute.svg", "volume.svg");
        else volumeImg.src = volumeImg.src.replace("volume.svg", "mute.svg");
      }
    });
  }
  if (volumeImg) {
    volumeImg.addEventListener("click", (e) => {
      const img = e.target;
      if (img.src.includes("volume.svg")) {
        img.src = img.src.replace("volume.svg", "mute.svg");
        currentSong.volume = 0;
        if (volumeInput) volumeInput.value = 0;
      } else {
        img.src = img.src.replace("mute.svg", "volume.svg");
        currentSong.volume = 0.1;
        if (volumeInput) volumeInput.value = 10;
      }
    });
  }

  // auto-next when song ends
  currentSong.addEventListener("ended", () => {
    if (!songs || !songs.length) return;
    const currentName = decodeURIComponent(currentSong.src.split("/").slice(-1)[0] || "");
    const idx = songs.indexOf(currentName);
    if (idx >= 0 && idx < songs.length - 1) {
      playMusic(songs[idx + 1]);
    } else {
      // ended last song
      if (play) play.src = "play.svg";
    }
  });
}

// ----------------- main -----------------
async function main() {
  // ensure some folder exists; load default
  try {
    await getSongs("songs/ncs");
    if (songs && songs.length) playMusic(songs[0], true);
  } catch (err) {
    console.warn("Couldn't load default songs:", err);
  }

  setupAuthHeader();
  displayAlbums();
  setupUIControls();
}
// HAMBURGER MENU FIX
function setupHamburger() {
    const ham = document.querySelector(".hamburger");
    const close = document.querySelector(".close");
    const left = document.querySelector(".left");

    if (ham) {
        ham.addEventListener("click", () => {
            left.style.left = "0";
        });
    }

    if (close) {
        close.addEventListener("click", () => {
            left.style.left = "-120%";
        });
    }
}

setupHamburger();


main();





