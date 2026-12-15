// Rewarded ads.
//
// - Android app (Play Store): the game runs inside Capacitor with the
//   @capacitor-community/admob plugin, so this shows a real AdMob rewarded video.
// - Web: if the page loads Google's H5 Games Ads (window.adBreak), that is used.
// - Otherwise, while ADS.testing is true, a short stand-in ad is shown so the whole flow
//   (unlocking pieces, extra hints, extra lives) can be tried in the browser.
//
// Before publishing: put your own AdMob ids below (and in capacitor.config.json) and set testing
// to false. The ids that are here now are Google's public test ids and never pay out.
export const ADS = {
  rewardedAndroid: "ca-app-pub-3940256099942544/5224354917", // Google test id: rewarded video
  testing: true,
  standInSeconds: 5,
};

const admob = () => window.Capacitor?.Plugins?.AdMob;
let ready = null;

/** Prepares the ad SDK once (and asks for consent where the law requires it). */
export function initAds() {
  if (ready) return ready;
  ready = (async () => {
    const plugin = admob();
    if (!plugin) return;
    try {
      await plugin.initialize({ initializeForTesting: ADS.testing });
      // UMP consent form for the EEA/UK; does nothing where it is not needed
      const info = await plugin.requestConsentInfo();
      if (info?.isConsentFormAvailable && info.status === "REQUIRED") await plugin.showConsentForm();
    } catch {
      /* no ads this session; the game still works */
    }
  })();
  return ready;
}

export function adsAvailable() {
  return !!admob() || typeof window.adBreak === "function" || ADS.testing;
}

/** Shows one rewarded ad. Resolves true only when the player watched it to the end. */
export async function showRewarded() {
  const plugin = admob();
  if (plugin) {
    try {
      await initAds();
      await plugin.prepareRewardVideoAd({ adId: ADS.rewardedAndroid, isTesting: ADS.testing });
      const reward = await plugin.showRewardVideoAd();
      return !!reward;
    } catch {
      return false;
    }
  }
  if (typeof window.adBreak === "function") return h5Reward();
  if (ADS.testing) return standIn();
  return false;
}

function h5Reward() {
  return new Promise((resolve) => {
    let earned = false;
    window.adBreak({
      type: "reward",
      name: "lunadoku-reward",
      beforeReward: (showAdFn) => showAdFn(),
      adViewed: () => (earned = true),
      adDismissed: () => (earned = false),
      adBreakDone: () => resolve(earned),
    });
  });
}

/** Test stand-in: a full-screen card with a countdown, so the reward flow can be tried anywhere. */
function standIn() {
  return new Promise((resolve) => {
    const el = document.createElement("div");
    el.className = "ad-standin";
    el.innerHTML = `<div class="ad-box"><small>TEST REKLAMI</small><b>Reklam</b>
      <p>Play Store sürümünde burada gerçek reklam oynar.</p>
      <div class="ad-bar"><i></i></div><span class="ad-left"></span>
      <button class="btn ghost ad-skip">Vazgeç</button></div>`;
    document.body.appendChild(el);
    const left = el.querySelector(".ad-left"), bar = el.querySelector(".ad-bar i");
    const total = ADS.standInSeconds * 1000, t0 = performance.now();
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      el.remove();
      resolve(ok);
    };
    el.querySelector(".ad-skip").addEventListener("click", () => finish(false));
    const tick = () => {
      if (done) return;
      const k = Math.min(1, (performance.now() - t0) / total);
      bar.style.width = `${k * 100}%`;
      left.textContent = k < 1 ? `${Math.ceil((total * (1 - k)) / 1000)} sn` : "Ödül kazanıldı!";
      if (k < 1) requestAnimationFrame(tick);
      else setTimeout(() => finish(true), 500);
    };
    tick();
  });
}
